import type { DesignSystem, ObjectTypeDefinition } from './types'

export type ImportedObject = { id: string; type: string; name: string; value: unknown }
export type ConflictChoice = 'update' | 'skip'

function attr(node: Element, ...names: string[]) { for (const name of names) { const value = node.getAttribute(name); if (value) return value } return '' }
function stable(prefix: string, value: string) { return `${prefix}-${value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'}` }
function blank(definitions:Record<string,ObjectTypeDefinition>): DesignSystem { const system:Record<string,any>={};for(const definition of Object.values(definitions))system[definition.category]=[];return system as DesignSystem }
function validSystem(value:any,definitions:Record<string,ObjectTypeDefinition>):value is DesignSystem {
  return value&&Object.entries(definitions).every(([type,definition])=>Array.isArray(value[definition.category])&&value[definition.category].every((item:any)=>item&&item.type===type&&typeof item.id==='string'&&item.properties&&typeof item.properties==='object'&&!Array.isArray(item.properties)))
}
function readJson(text: string, definitions:Record<string,ObjectTypeDefinition>): DesignSystem {
  const parsed = JSON.parse(text)
  const system = parsed?.system ?? parsed?.snapshot ?? parsed
  if (!validSystem(system,definitions)) throw new Error('JSON enthält nicht die im Objektschema definierten Kategorien und Objekttypen.')
  const result = blank(definitions)
  for (const definition of Object.values(definitions)) result[definition.category]=[...system[definition.category]]
  return result
}
function cssColor(value: string): { hex: string } | null {
  const m = value.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)
  if (m) { const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]; return { hex: `#${h.toUpperCase()}` } }
  const rgb = value.match(/^rgb\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*\)$/i)
  if (rgb) { const channels = rgb.slice(1).map(Number); if (channels.every(n => n <= 255)) return { hex: `#${channels.map(n => n.toString(16).padStart(2,'0')).join('').toUpperCase()}` } }
  return null
}
function readCss(text: string, definitions:Record<string,ObjectTypeDefinition>): DesignSystem {
  const result = blank(definitions); const names = new Set<string>(); const colorType=Object.entries(definitions).find(([,definition])=>definition.category==='colors')?.[0]||'color'
  for (const m of text.matchAll(/(--[\w-]+)\s*:\s*([^;]+);?/g)) {
    const color = cssColor(m[2]); if (!color) continue
    const name = m[1].replace(/^--/, '').replace(/-/g, ' '); const id = stable('color', m[1].slice(2))
    if (names.has(id)) continue; names.add(id)
    result[definitions[colorType].category].push({ id, type:colorType as 'color', properties:{ name, ...color } })
  }
  if (!result[definitions[colorType].category].length) throw new Error('Keine unterstützten CSS-Farbwerte gefunden.')
  return result
}

async function unzipEntries(file: File): Promise<Map<string,string>> {
  const bytes = new Uint8Array(await file.arrayBuffer()); const view = new DataView(bytes.buffer); let end = -1
  for (let p = Math.max(0, bytes.length - 65557); p + 4 <= bytes.length; p++) if (view.getUint32(p, true) === 0x06054b50) end = p
  if (end < 0) throw new Error('Die IDML-Datei ist kein gültiges ZIP-Archiv.')
  const count = view.getUint16(end + 10, true); let pos = view.getUint32(end + 16, true); const entries = new Map<string,string>(); const decoder = new TextDecoder()
  for (let i=0; i<count; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) throw new Error('IDML-ZIP-Verzeichnis ist beschädigt.')
    const method = view.getUint16(pos+10,true), compressed = view.getUint32(pos+20,true), nameLen=view.getUint16(pos+28,true), extraLen=view.getUint16(pos+30,true), commentLen=view.getUint16(pos+32,true), local=view.getUint32(pos+42,true)
    const name=decoder.decode(bytes.slice(pos+46,pos+46+nameLen)); const localName=view.getUint16(local+26,true), localExtra=view.getUint16(local+28,true); const start=local+30+localName+localExtra
    if (/^(Resources\/.*\.xml|designmap\.xml)$/i.test(name)) {
      const data=bytes.slice(start,start+compressed); let content: Uint8Array
      if (method===0) content=data
      else if (method===8 && typeof DecompressionStream !== 'undefined') {
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat))
        content = new Uint8Array(await new Response(stream).arrayBuffer())
      } else throw new Error('Dieses IDML-Kompressionsverfahren wird in diesem Browser nicht unterstützt.')
      entries.set(name, decoder.decode(content))
    }
    pos += 46+nameLen+extraLen+commentLen
  }
  return entries
}
async function readIdml(file: File, definitions:Record<string,ObjectTypeDefinition>): Promise<DesignSystem> {
  const entries=await unzipEntries(file), result=blank(definitions); const parser=new DOMParser();const colorType=Object.entries(definitions).find(([,definition])=>definition.category==='colors')?.[0]||'color'
  for (const text of entries.values()) {
    const doc=parser.parseFromString(text,'application/xml'); if (doc.querySelector('parsererror')) continue
    for (const node of Array.from(doc.getElementsByTagName('*'))) {
      const tag=node.localName, name=attr(node,'Name','name'); if (!name) continue
      if (/Color$/i.test(tag) && !/ColorGroup/i.test(tag) && !/Registration|Paper|None/i.test(name)) {
        const model=attr(node,'space','ColorSpace').toUpperCase(), raw=attr(node,'colorValue','ColorValue').trim().split(/[\s,]+/).map(Number); let rgb: number[]|null=null
        if (model.includes('RGB') && raw.length>=3 && raw.slice(0,3).every(n=>Number.isFinite(n))) rgb=raw.slice(0,3).map(n=>Math.max(0,Math.min(255,Math.round(n))))
        if (model.includes('CMYK') && raw.length>=4 && raw.slice(0,4).every(n=>Number.isFinite(n))) { const [c,m,y,k]=raw.slice(0,4).map(n=>n/100); rgb=[c,m,y].map(v=>Math.round(255*(1-v)*(1-k))) }
        if (rgb) result[definitions[colorType].category].push({ id:stable('color',attr(node,'Self')||name), type:colorType as 'color', properties:{ name, hex:`#${rgb.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase()}`, ...(model.includes('CMYK')?{cmyk:raw.slice(0,4)}:{}) } })
      }
    }
  }
  const colorCategory=definitions[colorType].category
  if (!(result[colorCategory]||[]).length) throw new Error('In der IDML-Datei wurden keine unterstützten Farben oder Absatzformate gefunden.')
  return result
}

export async function parseImport(file: File, definitions:Record<string,ObjectTypeDefinition>): Promise<DesignSystem> {
  const ext=file.name.split('.').pop()?.toLowerCase()
  if (ext==='json') return readJson(await file.text(),definitions)
  if (ext==='css') return readCss(await file.text(),definitions)
  if (ext==='idml') return readIdml(file,definitions)
  throw new Error('Unterstützt werden IDML, JSON und CSS.')
}
export function objectsOf(system: DesignSystem, definitions:Record<string,ObjectTypeDefinition>): ImportedObject[] {
  const out: ImportedObject[]=[]
  for (const definition of Object.values(definitions)) for (const value of (system[definition.category]||[]) as any[]) out.push({id:value.id,type:value.type,name:definition.displayName.map(key=>value.properties[key]).filter(Boolean).join(' ')||value.id,value})
  return out
}
export function mergeImport(existing: DesignSystem, incoming: DesignSystem, selectedIds: string[], choices: Record<string, ConflictChoice>, definitions:Record<string,ObjectTypeDefinition>) {
  const selected=new Set(selectedIds), next:DesignSystem={...existing}, counts={added:0,skipped:0,updated:0}
  for (const [objectType,definition] of Object.entries(definitions)) {
    const category=definition.category
    const values=[...(existing[category]||[])] as any[]
    for (const item of objectsOf(incoming,definitions).filter(entry=>entry.type===objectType&&selected.has(entry.id))) {
      const index=values.findIndex(value=>value.id===item.id)
      if(index<0){values.push(item.value);counts.added++;continue}
      if(JSON.stringify(values[index])===JSON.stringify(item.value)){counts.skipped++;continue}
      if(choices[item.id]==='update'){values[index]=item.value;counts.updated++}else counts.skipped++
    }
    ;(next as any)[category]=values
  }
  return { system:next, ...counts }
}
export function exportCss(system: DesignSystem, definitions:Record<string,ObjectTypeDefinition>): string {
  const [type,definition]=Object.entries(definitions).find(([,item])=>item.category==='colors')||[]
  const valueKey=definition&&Object.entries(definition.properties).find(([,property])=>property.format==='hex')?.[0]
  const rows=type&&valueKey?((system[definition.category]||[]) as any[]).filter(c=>c.type===type).flatMap(c=>{const hex=String(c.properties[valueKey]||'');if(/^#[\da-f]{6}$/i.test(hex))return [`  --${c.id.replace(/[^\w-]/g,'-')}: ${hex};`];return []}):[]
  const fontType=Object.entries(definitions).find(([,item])=>item.category==='fonts')?.[0]
  const fonts=fontType?((system.fonts||[]) as any[]).filter(font=>font.type===fontType):[]
  const fontFaces=fonts.flatMap(font=>{
    const family=String(font.properties?.family||'').trim(),style=String(font.properties?.style||'Regular').trim(),url=String(font.properties?.file||'').trim()
    if(!family||!url||!(/^(?:https?:\/\/|\/)/i.test(url)))return []
    const weight=/bold|heavy|black/i.test(style)?700:/light/i.test(style)?300:400
    const fontStyle=/italic|oblique/i.test(style)?'italic':'normal'
    const format=/\.woff2(?:\?|$)/i.test(url)?'woff2':/\.woff(?:\?|$)/i.test(url)?'woff':/\.ttf(?:\?|$)/i.test(url)?'truetype':'opentype'
    return [`@font-face {\n  font-family: "${family.replace(/["\\\n\r]/g,'\\$&')}";\n  src: url("${url.replace(/["\\\n\r]/g,'\\$&')}") format("${format}");\n  font-style: ${fontStyle};\n  font-weight: ${weight};\n  font-display: swap;\n}`]
  })
  const stylesType=Object.entries(definitions).find(([,item])=>item.category==='paragraphStyles')?.[0]
  const cssName=(value:unknown)=>String(value||'').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase()||'style'
  const styleRules=stylesType?((system.paragraphStyles||[]) as any[]).filter(style=>style.type===stylesType).map(item=>{
    const p=item.properties||{}, declarations:string[]=[]
    const font=fonts.find(value=>value.id===p.fontId)
    if(font?.properties?.family)declarations.push(`  font-family: "${String(font.properties.family).replace(/["\\\n\r]/g,'\\$&')}";`)
    if(p.fontStyle)declarations.push(`  font-style: ${/italic|oblique/i.test(String(p.fontStyle))?'italic':'normal'};`)
    if(Number.isFinite(Number(p.pointSize)))declarations.push(`  font-size: ${Number(p.pointSize)}pt;`)
    if(p.leading&&p.leading!=='auto'&&Number.isFinite(Number(p.leading)))declarations.push(`  line-height: ${Number(p.leading)}pt;`)
    if(Number.isFinite(Number(p.tracking))&&Number(p.tracking)!==0)declarations.push(`  letter-spacing: ${Number(p.tracking)/1000}em;`)
    for(const [key,property] of [['leftIndent','margin-left'],['rightIndent','margin-right'],['spaceBefore','margin-top'],['spaceAfter','margin-bottom']] as const)if(Number.isFinite(Number(p[key]))&&Number(p[key])!==0)declarations.push(`  ${property}: ${Number(p[key])}pt;`)
    if(p.justification)declarations.push(`  text-align: ${({left:'left',center:'center',right:'right',justify:'justify'} as Record<string,string>)[String(p.justification)]||'left'};`)
    if(p.underline)declarations.push('  text-decoration: underline;')
    if(p.strikeThru)declarations.push('  text-decoration: line-through;')
    const colorType=Object.entries(definitions).find(([,value])=>value.category==='colors')?.[0]
    const color=(system.colors||[] as any[]).find((value:any)=>value.id===p.colorId&&value.type===colorType)
    const hex=String(color?.properties?.hex||'');if(/^#[\da-f]{6}$/i.test(hex))declarations.push(`  color: ${hex};`)
    return `.dv-${cssName(p.name||item.id)} {\n${declarations.join('\n')}\n}`
  }).filter(Boolean):[]
  return [`:root {\n${rows.join('\n')}\n}`,...fontFaces,...styleRules].filter(Boolean).join('\n\n')+'\n'
}
export function vaultFilename(name: string, extension: 'json'|'css'|'pptx'): string {
  const safe=name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/[. ]+$/g,'').trim().slice(0,120) || 'DesignVault'
  return `${safe}.${extension}`
}
export function exportJson(repository: { id: string; name: string; url: string }, version: number, system: DesignSystem): string {
  return JSON.stringify({
    format: 'designvault', formatVersion: 1,
    repository: { id: repository.id, name: repository.name, url: repository.url },
    version, system,
  }, null, 2)
}
