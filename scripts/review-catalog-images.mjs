import { spawn } from 'node:child_process'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join, resolve, sep } from 'node:path'

const REVIEW_LIMIT = 100
const allowedCatalogs = new Set(['headshop', 'tabacaria', 'lifestyle', 'narguile', 'terere'])

function readOption(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : null
}

function runDryRun(catalog) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(
      process.execPath,
      ['scripts/dry-run-catalog-images.mjs', '--catalog', catalog],
      { cwd: process.cwd(), env: process.env, stdio: ['ignore', 'pipe', 'inherit'] },
    )
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk.toString() })
    child.on('error', rejectPromise)
    child.on('close', (code) => {
      if (code !== 0) return rejectPromise(new Error(`Dry-run terminou com código ${code}.`))
      const match = output.match(/"outputDirectory"\s*:\s*"([^"]+)"/u)
      if (!match) return rejectPromise(new Error('O dry-run não informou o diretório do relatório.'))
      resolvePromise(match[1])
    })
  })
}

function htmlDocument(items, metadata) {
  const payload = JSON.stringify({ items, metadata }).replace(/</gu, '\\u003c')
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Revisão MEDIUM — ${metadata.catalog}</title>
  <style>
    :root{font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#102039;background:#f5f6f7}*{box-sizing:border-box}body{margin:0}header{position:sticky;z-index:2;top:0;border-bottom:1px solid #dce1e6;background:#fff;padding:1rem}header>div,main{width:min(calc(100% - 2rem),90rem);margin:auto}h1{margin:0;font-size:1.35rem}.summary{margin:.35rem 0 0;color:#667386;font-size:.8rem}.filters{display:grid;grid-template-columns:minmax(14rem,1fr) 12rem;gap:.65rem;margin-top:1rem}.filters input,.filters select{width:100%;min-height:2.75rem;border:1px solid #cdd4dc;border-radius:.4rem;background:#fff;padding:0 .75rem;font:inherit}main{padding:1rem 0 3rem}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.8rem}.card{min-width:0;overflow:hidden;border:1px solid #dce1e6;border-radius:.55rem;background:#fff}.card.is-reviewed{opacity:.58}.media{display:grid;aspect-ratio:1;place-items:center;background:#f0f2f3}.media img{width:100%;height:100%;padding:.65rem;object-fit:contain}.body{padding:.85rem}.tags{display:flex;flex-wrap:wrap;gap:.35rem}.tag{border-radius:99px;background:#fff1d7;padding:.25rem .5rem;color:#795500;font-size:.65rem;font-weight:750}.tag.catalog{background:#eaf1fb;color:#214e86}.body h2{min-height:2.5em;margin:.65rem 0 0;font-size:.85rem;line-height:1.25}.sku{margin:.35rem 0 0;color:#506073;font-size:.72rem;font-weight:750}.details{display:grid;gap:.3rem;margin:.7rem 0 0;color:#657386;font-size:.68rem;line-height:1.4}.reason{margin:.7rem 0 0;border-top:1px solid #e5e8eb;padding-top:.7rem;color:#47576a;font-size:.68rem;line-height:1.45}.review{display:flex;min-height:2.75rem;align-items:center;gap:.55rem;margin-top:.75rem;border-radius:.35rem;background:#f6f7f8;padding:.5rem;font-size:.72rem;font-weight:700}.review input{width:1.1rem;height:1.1rem}.empty{border:1px solid #dce1e6;background:#fff;padding:3rem;text-align:center}@media(max-width:1000px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:700px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.filters{grid-template-columns:1fr}}@media(max-width:390px){header>div,main{width:calc(100% - 1rem)}.grid{gap:.45rem}.body{padding:.65rem}.body h2{font-size:.75rem}}
  </style>
</head>
<body>
  <header><div><h1>Revisão visual — confiança média</h1><p class="summary" id="summary"></p><div class="filters"><input id="search" type="search" placeholder="Filtrar por SKU, nome ou página"><select id="review-filter"><option value="all">Todos</option><option value="pending">Pendentes</option><option value="reviewed">Revisados</option></select></div></div></header>
  <main><div class="grid" id="grid"></div></main>
  <script>
    const data=${payload};
    const reviewed=new Set(JSON.parse(localStorage.getItem('catalog-image-review:'+data.metadata.id)||'[]'));
    const grid=document.querySelector('#grid'),search=document.querySelector('#search'),reviewFilter=document.querySelector('#review-filter'),summary=document.querySelector('#summary');
    const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    function render(){const term=search.value.trim().toLowerCase(),mode=reviewFilter.value;const visible=data.items.filter(item=>{const isReviewed=reviewed.has(item.id);return(!term||[item.sku,item.name,item.page,item.catalog].join(' ').toLowerCase().includes(term))&&(mode==='all'||(mode==='reviewed'&&isReviewed)||(mode==='pending'&&!isReviewed))});summary.textContent=data.metadata.catalog+' · '+visible.length+' de '+data.items.length+' associações MEDIUM';grid.innerHTML=visible.length?visible.map(item=>'<article class="card '+(reviewed.has(item.id)?'is-reviewed':'')+'"><div class="media"><img src="'+encodeURI(item.image)+'" alt="Imagem candidata de '+escapeHtml(item.name)+'"></div><div class="body"><div class="tags"><span class="tag">MEDIUM '+Math.round(item.confidence*100)+'%</span><span class="tag catalog">'+escapeHtml(item.catalog)+'</span></div><h2>'+escapeHtml(item.name)+'</h2><p class="sku">SKU '+escapeHtml(item.sku)+'</p><div class="details"><span>PDF: '+escapeHtml(item.pdf)+' · página '+escapeHtml(item.page)+'</span><span>Bloco: '+escapeHtml(item.block||'—')+' · coluna '+escapeHtml(item.column||'—')+'</span><span>Distância à borda: '+escapeHtml(item.distance?.textToImageEdge??'—')+'</span></div><p class="reason">'+escapeHtml(item.reason)+'</p><label class="review"><input type="checkbox" data-id="'+escapeHtml(item.id)+'" '+(reviewed.has(item.id)?'checked':'')+'> Conferido visualmente</label></div></article>').join(''):'<p class="empty">Nenhuma associação corresponde aos filtros.</p>';grid.querySelectorAll('[data-id]').forEach(input=>input.addEventListener('change',()=>{input.checked?reviewed.add(input.dataset.id):reviewed.delete(input.dataset.id);localStorage.setItem('catalog-image-review:'+data.metadata.id,JSON.stringify([...reviewed]));render()}))}
    search.addEventListener('input',render);reviewFilter.addEventListener('change',render);render();
  </script>
</body>
</html>`
}

const catalog = readOption('--catalog')
const confidence = readOption('--confidence')
const limit = Number(readOption('--limit'))
const offsetValue = readOption('--offset')
const offset = offsetValue === null ? 0 : Number(offsetValue)
if (!allowedCatalogs.has(catalog)) throw new Error('--catalog deve ser headshop, tabacaria, lifestyle, narguile ou terere.')
if (confidence !== 'medium') throw new Error('Esta revisão somente leitura exige --confidence medium.')
if (!Number.isInteger(limit) || limit < 1 || limit > REVIEW_LIMIT) throw new Error('--limit deve ser um inteiro entre 1 e 100.')
if (!Number.isInteger(offset) || offset < 0) throw new Error('--offset deve ser um inteiro maior ou igual a zero.')

const dryRunDirectory = resolve(await runDryRun(catalog))
const report = JSON.parse(await readFile(join(dryRunDirectory, 'report.json'), 'utf8'))
const selectedRows = report.rows.filter((row) =>
  row.confidenceBand === 'média' &&
  !row.ambiguous &&
  row.productId &&
  row.alreadyHasImage === 'não' &&
  row.candidateImage,
).slice(offset, offset + limit)

const timestamp = new Date().toISOString().replace(/[:.]/gu, '-')
const reviewDirectory = resolve('review-output', timestamp)
const imageDirectory = join(reviewDirectory, 'images')
await mkdir(imageDirectory, { recursive: true })
const items = []

for (const [index, row] of selectedRows.entries()) {
  const sourceImage = resolve(dryRunDirectory, row.candidateImage)
  if (!sourceImage.startsWith(`${dryRunDirectory}${sep}`)) throw new Error('Caminho de imagem inválido no relatório do dry-run.')
  const imageName = `${String(index + 1).padStart(3, '0')}-${basename(sourceImage)}`
  await copyFile(sourceImage, join(imageDirectory, imageName))
  items.push({
    id: `${row.pdf}:${row.page}:${row.skuRef}`,
    image: `images/${imageName}`,
    sku: row.skuRef,
    name: row.name ?? row.productName,
    catalog: row.sourceCatalog ?? catalog,
    pdf: row.pdf,
    page: row.page,
    confidence: row.confidence,
    reason: row.reason,
    block: row.block,
    column: row.column,
    distance: row.distance,
  })
}

const metadata = { id: timestamp, catalog, confidence, offset, requestedLimit: limit, generatedAt: new Date().toISOString(), dryRunDirectory }
await writeFile(join(reviewDirectory, 'index.html'), htmlDocument(items, metadata))
await writeFile(join(reviewDirectory, 'report.json'), `${JSON.stringify({ readOnly: true, metadata, items }, null, 2)}\n`)
process.stdout.write(`${JSON.stringify({ readOnly: true, reviewDirectory, html: join(reviewDirectory, 'index.html'), selected: items.length }, null, 2)}\n`)
