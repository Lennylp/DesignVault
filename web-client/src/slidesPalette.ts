import type { Color, DesignSystem } from './types'

export type PaletteExportSource = { repositoryName: string; system: DesignSystem }
const enc = new TextEncoder()
const xml = (value: unknown) => String(value ?? '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)
const hexColor = (color: Color): string | null => {
  const hex = String(color.properties.hex ?? '').trim().replace(/^#/, '')
  if (/^[\da-f]{6}$/i.test(hex)) return hex.toUpperCase()
  const cmyk = color.properties.cmyk
  if (Array.isArray(cmyk) && cmyk.length === 4 && cmyk.every(n => Number.isFinite(Number(n)) && Number(n) >= 0 && Number(n) <= 100)) {
    const [c, m, y, k] = cmyk.map(Number).map(n => n / 100)
    return [c, m, y].map(n => Math.round(255 * (1 - n) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase()
  }
  return null
}
const u16 = (n: number) => [n & 255, (n >>> 8) & 255]
const u32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]
function crc32(data: Uint8Array) { let crc = 0xffffffff; for (const byte of data) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0) } return (crc ^ 0xffffffff) >>> 0 }
function zipStore(files: [string, string][]): Uint8Array {
  const chunks: Uint8Array[] = [], central: Uint8Array[] = []; let offset = 0
  for (const [filename, value] of files) {
    const name = enc.encode(filename), data = enc.encode(value), crc = crc32(data)
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...name, ...data])
    chunks.push(local)
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]))
    offset += local.length
  }
  const centralSize = central.reduce((sum, item) => sum + item.length, 0), count = files.length
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(count), ...u16(count), ...u32(centralSize), ...u32(offset), ...u16(0)])
  const out = new Uint8Array(offset + centralSize + end.length); let cursor = 0
  for (const chunk of [...chunks, ...central, end]) { out.set(chunk, cursor); cursor += chunk.length }
  return out
}
const shape = (id: number, name: string, x: number, y: number, w: number, h: number, geom: string, fill: string | null, stroke: string | null, rotate = 0, text = '') => {
  const textBody = text ? `<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="de-DE" sz="1800" b="1"><a:solidFill><a:srgbClr val="202124"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>${xml(text)}</a:t></a:r><a:endParaRPr lang="de-DE"/></a:p></p:txBody>` : ''
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${xml(name)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${rotate ? ` rot="${rotate}"` : ''}><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>${fill ? `<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>` : '<a:noFill/>'}${stroke ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${stroke}"/></a:solidFill></a:ln>` : '<a:ln><a:noFill/></a:ln>'}</p:spPr>${textBody}</p:sp>`
}
function slideXml(name: string, colors: string[]) {
  const width = 12192000, height = 6858000, d = 914400, shapes: string[] = []; let id = 2
  shapes.push(shape(id++, 'Vault name', Math.round(.42*d), Math.round(.30*d), Math.round(6*d), Math.round(.38*d), 'rect', null, null, 0, name))
  // Small pencil glyph built from two editable vector shapes.
  shapes.push(shape(id++, 'Edit pencil', Math.round(12.58*d), Math.round(.25*d), Math.round(.28*d), Math.round(.07*d), 'parallelogram', '34373B', null, -2700000))
  shapes.push(shape(id++, 'Edit pencil tip', Math.round(12.53*d), Math.round(.31*d), Math.round(.08*d), Math.round(.08*d), 'triangle', '34373B', null, -2700000))
  const perRow = 22, diameter = Math.round(.43*d), gap = Math.round(.105*d), startX = Math.round(.42*d), startY = Math.round(.90*d), rowGap = Math.round(.62*d)
  colors.forEach((color, i) => {
    const col = i % perRow, row = Math.floor(i / perRow), x = startX + col * (diameter + gap), y = startY + row * rowGap
    shapes.push(shape(id++, `Color ${i + 1}`, x, y, diameter, diameter, 'ellipse', color, i === 0 ? '202124' : 'D1D1D1'))
    if (i === 0) {
      // Check mark is a pair of white line segments on the selected swatch.
      shapes.push(shape(id++, 'Selected check 1', x + Math.round(.115*d), y + Math.round(.22*d), Math.round(.105*d), Math.round(.035*d), 'parallelogram', 'FFFFFF', null, 1800000))
      shapes.push(shape(id++, 'Selected check 2', x + Math.round(.205*d), y + Math.round(.19*d), Math.round(.16*d), Math.round(.035*d), 'parallelogram', 'FFFFFF', null, -1800000))
    }
  })
  const rows = Math.max(1, Math.ceil(colors.length / perRow)), dividerY = startY + rows * rowGap - Math.round(.06*d)
  shapes.push(shape(id++, 'Palette divider', startX, dividerY, Math.round(12.1*d), Math.round(.008*d), 'rect', 'D1D1D1', null))
  const paletteOnly = `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`
  return { xml: paletteOnly, width, height: Math.max(height, dividerY + Math.round(.45*d)) }
}
const rel = (id: string, type: string, target: string) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`

/** Adapter boundary: a future Google Slides API client can consume the same repository snapshot. */
export function exportSlidesPalette({ repositoryName, system }: PaletteExportSource): Uint8Array {
  const colors = (system.colors ?? []).map(hexColor)
  if (!colors.length) throw new Error('Das Vault enthält keine Farben für die Palette.')
  const invalid = colors.findIndex(color => color === null)
  if (invalid >= 0) throw new Error(`Farbe „${system.colors[invalid].properties.name || system.colors[invalid].id}“ hat weder einen gültigen HEX- noch CMYK-Wert.`)
  const slide = slideXml(repositoryName, colors as string[])
  const files: [string, string][] = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rId1','officeDocument','ppt/presentation.xml')}</Relationships>`],
    ['ppt/presentation.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="${slide.width}" cy="${slide.height}" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rId1','slideMaster','slideMasters/slideMaster1.xml')}${rel('rId2','slide','slides/slide1.xml')}</Relationships>`],
    ['ppt/slideMasters/slideMaster1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rId1','slideLayout','../slideLayouts/slideLayout1.xml')}${rel('rId2','theme','../theme/theme1.xml')}</Relationships>`],
    ['ppt/slideLayouts/slideLayout1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rId1','slideMaster','../slideMasters/slideMaster1.xml')}</Relationships>`],
    ['ppt/theme/theme1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="DesignVault"><a:themeElements><a:clrScheme name="DesignVault"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="202124"/></a:dk2><a:lt2><a:srgbClr val="F5F5F5"/></a:lt2><a:accent1><a:srgbClr val="1450A0"/></a:accent1><a:accent2><a:srgbClr val="00A080"/></a:accent2><a:accent3><a:srgbClr val="F0C000"/></a:accent3><a:accent4><a:srgbClr val="8040A0"/></a:accent4><a:accent5><a:srgbClr val="D05040"/></a:accent5><a:accent6><a:srgbClr val="5080C0"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="Arial"><a:majorFont><a:latin typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Arial"/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`],
    ['ppt/slides/slide1.xml', slide.xml],
    ['ppt/slides/_rels/slide1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel('rId1','slideLayout','../slideLayouts/slideLayout1.xml')}</Relationships>`],
  ]
  return zipStore(files)
}
