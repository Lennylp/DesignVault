import test from 'node:test'
import assert from 'node:assert/strict'
import { parseImport, objectsOf, exportCss, mergeImport, exportJson, vaultFilename } from '../src/importExport.ts'

const definitions={
  color:{category:'colors',label:'Farben',singularLabel:'Farbe',required:['name'],displayName:['name'],properties:{name:{label:'Name',type:'text',required:true},hex:{label:'RGB',type:'text',initial:'#000000',format:'hex'}}},
  font:{category:'fonts',label:'Fonts',singularLabel:'Font',required:['family'],displayName:['family'],properties:{family:{label:'Familie',type:'text'}}},
  paragraphStyle:{category:'paragraphStyles',label:'Absatzformate',singularLabel:'Absatzformat',required:['name'],displayName:['name'],properties:{name:{label:'Name',type:'text'}}},
  resource:{category:'resources',label:'Ressourcen',singularLabel:'Ressource',required:['name'],displayName:['name'],properties:{name:{label:'Name',type:'text'}}},
  brandAsset:{category:'brandAssets',label:'Markenelemente',singularLabel:'Markenelement',required:['name'],displayName:['name'],properties:{name:{label:'Name',type:'text',required:true},usage:{label:'Verwendung',type:'textarea'}}},
}

test('JSON import preserves stable IDs and all supported categories', async () => {
  const system = { colors: [{ id: 'color-a', type:'color', properties:{ name: 'A', hex: '#123456', rgb: [18,52,86] } }], fonts: [], paragraphStyles: [], resources: [], brandAssets:[] }
  const parsed = await parseImport(new File([JSON.stringify({ format: 'designvault', formatVersion: 1, version: 12, system })], 'brand.json'),definitions)
  assert.equal(parsed.colors[0].id, 'color-a')
  assert.equal(parsed.colors[0].properties.cmyk,undefined)
  assert.equal(objectsOf(parsed,definitions).length, 1)
  assert.match(exportCss(parsed,definitions), /--color-a: #123456/)
})

test('exports are named after the repository and carry its URL and snapshot version', () => {
  const repository={id:'repo-1',name:'North / Star',url:'https://example.test/vault/north-star'}
  const json=JSON.parse(exportJson(repository,17,{colors:[],fonts:[],paragraphStyles:[],resources:[],brandAssets:[]}))
  assert.equal(vaultFilename(repository.name,'json'),'North - Star.json')
  assert.equal(json.formatVersion,1)
  assert.equal(json.version,17)
  assert.equal(json.repository.url,repository.url)
  assert.equal(JSON.stringify(json).includes('token'),false)
})

test('a JSON-defined object type is preserved through import and merge', () => {
  const imported={colors:[],fonts:[],paragraphStyles:[],resources:[],brandAssets:[{id:'brand-logo',type:'brandAsset',properties:{name:'Logo',usage:'Header'}}]}
  assert.equal(objectsOf(imported,definitions)[0].type,'brandAsset')
  const result=mergeImport({colors:[],fonts:[],paragraphStyles:[],resources:[],brandAssets:[]},imported,['brand-logo'],{},definitions)
  assert.deepEqual(result.system.brandAssets,imported.brandAssets)
  assert.equal(result.added,1)
})

test('CSS import parses HEX and rgb custom properties', async () => {
  const parsed = await parseImport(new File([':root { --primary: #abc; --secondary: rgb(1, 2, 3); }'], 'colors.css'),definitions)
  assert.deepEqual(parsed.colors.map(color => color.properties.hex), ['#AABBCC', '#010203'])
})

test('CSS export includes linked fonts and paragraph style classes', () => {
  const css = exportCss({
    colors: [{id:'color-ink',type:'color',properties:{name:'Ink',hex:'#123456'}}],
    fonts: [{id:'font-sans',type:'font',properties:{family:'North Sans',style:'Italic',file:'https://example.test/north-sans.woff2'}}],
    paragraphStyles: [{id:'style-body',type:'paragraphStyle',properties:{name:'Body Text',fontId:'font-sans',pointSize:12,leading:16,tracking:20,colorId:'color-ink',justification:'left'}}],
    resources: [], brandAssets: [],
  }, definitions)
  assert.match(css, /--color-ink: #123456/)
  assert.match(css, /@font-face/)
  assert.match(css, /format\("woff2"\)/)
  assert.match(css, /\.dv-body-text \{/)
  assert.match(css, /font-size: 12pt/)
  assert.match(css, /color: #123456/)
})

test('malformed and unsupported input fails with a useful message', async () => {
  await assert.rejects(parseImport(new File(['{'], 'broken.json'),definitions))
  await assert.rejects(parseImport(new File(['x'], 'image.png'),definitions), /Unterstützt werden/)
  await assert.rejects(parseImport(new File(['body {}'], 'empty.css'),definitions), /Keine unterstützten/)
})

test('import merge handles new, identical, skipped and explicitly updated IDs', () => {
  const color=(id:string,hex:string)=>({id,type:'color' as const,properties:{name:id,hex,rgb:[1,2,3]}})
  const existing={colors:[color('same','#111111'),color('conflict','#222222')],fonts:[],paragraphStyles:[],resources:[],brandAssets:[]}
  const incoming={colors:[color('new','#333333'),color('same','#111111'),color('conflict','#444444')],fonts:[],paragraphStyles:[],resources:[],brandAssets:[]}
  const result=mergeImport(existing,incoming,['new','same','conflict'],{conflict:'update'},definitions)
  assert.deepEqual({added:result.added,skipped:result.skipped,updated:result.updated},{added:1,skipped:1,updated:1})
  assert.equal(result.system.colors.find(item=>item.id==='conflict')?.properties.hex,'#444444')
  const skipped=mergeImport(existing,incoming,['conflict'],{conflict:'skip'},definitions)
  assert.equal(skipped.system.colors.find(item=>item.id==='conflict')?.properties.hex,'#222222')
  assert.equal(skipped.skipped,1)
})
