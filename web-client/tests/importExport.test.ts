import test from 'node:test'
import assert from 'node:assert/strict'
import { parseImport, objectsOf, exportCss, mergeImport, exportJson, vaultFilename } from '../src/importExport.ts'

test('JSON import preserves stable IDs and all supported categories', async () => {
  const system = { colors: [{ id: 'color-a', type:'color', properties:{ name: 'A', hex: '#123456', rgb: [18,52,86] } }], fonts: [], paragraphStyles: [], resources: [] }
  const parsed = await parseImport(new File([JSON.stringify({ format: 'designvault', formatVersion: 1, version: 12, system })], 'brand.json'))
  assert.equal(parsed.colors[0].id, 'color-a')
  assert.equal(parsed.colors[0].properties.cmyk,undefined)
  assert.equal(objectsOf(parsed).length, 1)
  assert.match(exportCss(parsed), /--color-a: #123456/)
})

test('exports are named after the repository and carry its URL and snapshot version', () => {
  const repository={id:'repo-1',name:'North / Star',url:'https://example.test/vault/north-star'}
  const json=JSON.parse(exportJson(repository,17,{colors:[],fonts:[],paragraphStyles:[],resources:[]}))
  assert.equal(vaultFilename(repository.name,'json'),'North - Star.json')
  assert.equal(json.formatVersion,1)
  assert.equal(json.version,17)
  assert.equal(json.repository.url,repository.url)
  assert.equal(JSON.stringify(json).includes('token'),false)
})

test('CSS import parses HEX and rgb custom properties', async () => {
  const parsed = await parseImport(new File([':root { --primary: #abc; --secondary: rgb(1, 2, 3); }'], 'colors.css'))
  assert.deepEqual(parsed.colors.map(color => color.properties.hex), ['#AABBCC', '#010203'])
})

test('malformed and unsupported input fails with a useful message', async () => {
  await assert.rejects(parseImport(new File(['{'], 'broken.json')))
  await assert.rejects(parseImport(new File(['x'], 'image.png')), /Unterstützt werden/)
  await assert.rejects(parseImport(new File(['body {}'], 'empty.css')), /Keine unterstützten/)
})

test('import merge handles new, identical, skipped and explicitly updated IDs', () => {
  const color=(id:string,hex:string)=>({id,type:'color' as const,properties:{name:id,hex,rgb:[1,2,3]}})
  const existing={colors:[color('same','#111111'),color('conflict','#222222')],fonts:[],paragraphStyles:[],resources:[]}
  const incoming={colors:[color('new','#333333'),color('same','#111111'),color('conflict','#444444')],fonts:[],paragraphStyles:[],resources:[]}
  const result=mergeImport(existing,incoming,['new','same','conflict'],{conflict:'update'})
  assert.deepEqual({added:result.added,skipped:result.skipped,updated:result.updated},{added:1,skipped:1,updated:1})
  assert.equal(result.system.colors.find(item=>item.id==='conflict')?.properties.hex,'#444444')
  const skipped=mergeImport(existing,incoming,['conflict'],{conflict:'skip'})
  assert.equal(skipped.system.colors.find(item=>item.id==='conflict')?.properties.hex,'#222222')
  assert.equal(skipped.skipped,1)
})
