import test from 'node:test'
import assert from 'node:assert/strict'
import { exportSlidesPalette } from '../src/slidesPalette.ts'

const color = (id: string, name: string, props: Record<string, unknown>) => ({ id, type: 'color' as const, properties: { name, ...props } })
function zipFiles(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), decoder = new TextDecoder(), files = new Map<string,string>()
  let end = -1
  for (let p = Math.max(0, bytes.length - 65557); p + 4 <= bytes.length; p++) if (view.getUint32(p, true) === 0x06054b50) end = p
  assert.notEqual(end, -1, 'PPTX has a ZIP end directory')
  let pos = view.getUint32(end + 16, true), count = view.getUint16(end + 10, true)
  for (let i=0; i<count; i++) {
    assert.equal(view.getUint32(pos, true), 0x02014b50)
    const size = view.getUint32(pos + 24, true), nameLength = view.getUint16(pos + 28, true), extraLength = view.getUint16(pos + 30, true), commentLength = view.getUint16(pos + 32, true), local = view.getUint32(pos + 42, true)
    const name = decoder.decode(bytes.slice(pos + 46, pos + 46 + nameLength)), localName = view.getUint16(local + 26, true), localExtra = view.getUint16(local + 28, true), dataStart = local + 30 + localName + localExtra
    files.set(name, decoder.decode(bytes.slice(dataStart, dataStart + size)))
    pos += 46 + nameLength + extraLength + commentLength
  }
  return files
}

test('creates a single-slide palette using only current repository colors', () => {
  const pptx = zipFiles(exportSlidesPalette({ repositoryName: 'North & Star', system: { colors: [color('white','Paper',{hex:'#FFFFFF'}), color('ink','Ink',{cmyk:[0,0,0,100]})], fonts: [], paragraphStyles: [], resources: [] } }))
  assert.ok(pptx.has('[Content_Types].xml'))
  assert.ok(pptx.has('ppt/presentation.xml'))
  const slide = pptx.get('ppt/slides/slide1.xml')!
  assert.equal((slide.match(/<p:sld\b/g) || []).length, 1)
  assert.match(slide, /North &amp; Star/)
  assert.match(slide, /srgbClr val="FFFFFF"/)
  assert.match(slide, /srgbClr val="000000"/)
  assert.match(slide, /Selected check/)
  assert.equal((slide.match(/name="Color \d+"/g) || []).length, 2)
  assert.doesNotMatch(slide, /Paper|Ink/)
})

test('wraps larger palettes and reports colors with no usable color value', () => {
  const many = Array.from({length: 30}, (_, i) => color(`c${i}`, `Color ${i}`, {hex:'#123456'}))
  const slide = zipFiles(exportSlidesPalette({ repositoryName: 'Vault', system: { colors: many, fonts: [], paragraphStyles: [], resources: [] } })).get('ppt/slides/slide1.xml')!
  assert.equal((slide.match(/name="Color \d+"/g) || []).length, 30)
  assert.throws(() => exportSlidesPalette({repositoryName:'Vault',system:{colors:[color('missing','Missing',{})],fonts:[],paragraphStyles:[],resources:[]}}), /Missing/)
})
