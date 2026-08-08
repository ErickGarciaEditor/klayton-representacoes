import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { createClient } from '@supabase/supabase-js'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const pdfPath = resolve('catalog-source/catalogo_essencias.pdf')
const csvPath = resolve(process.env.CATALOG_PRODUCTS_CSV ?? join(homedir(), 'Downloads', 'klayton_produtos_importacao_corrigido.csv'))
const outputDirectory = resolve('essencias-analysis', new Date().toISOString().replace(/[:.]/gu, '-'))
const pagesDirectory = join(outputDirectory, 'pages')
const standardFontDataUrl = `${resolve('node_modules/pdfjs-dist/standard_fonts')}/`

function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toUpperCase().replace(/[^A-Z0-9]/gu, '')
}

function parseCsv(content) {
  const rows = []
  let row = [], value = '', quoted = false
  for (let index = 0; index < content.length; index += 1) {
    const character = content[index]
    if (quoted) {
      if (character === '"' && content[index + 1] === '"') { value += '"'; index += 1 }
      else if (character === '"') quoted = false
      else value += character
    } else if (character === '"') quoted = true
    else if (character === ',') { row.push(value); value = '' }
    else if (character === '\n') { row.push(value.replace(/\r$/u, '')); rows.push(row); row = []; value = '' }
    else value += character
  }
  if (value || row.length) { row.push(value.replace(/\r$/u, '')); rows.push(row) }
  return rows
}

function loadCsvProducts(content) {
  const rows = parseCsv(content)
  const headers = rows.shift() ?? []
  const index = Object.fromEntries(headers.map((header, position) => [header, position]))
  return rows.filter((row) => normalize(row[index.source_catalog] ?? '') === 'ESSENCIASDENARGUILE').map((row) => ({
    sku: row[index.sku]?.trim() ?? '',
    normalizedSku: normalize(row[index.sku] ?? ''),
    name: row[index.name]?.trim() ?? '',
    brand: row[index.brand]?.trim() ?? '',
    category: row[index.category]?.trim() ?? '',
    sourcePage: Number(row[index.source_page]),
  }))
}

function detectSkus(textItems) {
  const pattern = /^[\s•●▪◦*\-]*((?:[A-Z]{1,5}\s*[-./]?\s*\d{2,8}|\d{3,8}))\s*[-–—:]/iu
  const found = []
  for (const item of textItems) {
    const match = item.text.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').match(pattern)
    if (match) found.push({ sku: normalize(match[1]), text: item.text.trim(), x: item.x, y: item.y })
  }
  return found
}

function multiplyTransform(first, second) {
  return [
    first[0] * second[0] + first[2] * second[1], first[1] * second[0] + first[3] * second[1],
    first[0] * second[2] + first[2] * second[3], first[1] * second[2] + first[3] * second[3],
    first[0] * second[4] + first[2] * second[5] + first[4], first[1] * second[4] + first[3] * second[5] + first[5],
  ]
}

function inspectOperators(operatorList, viewport) {
  const stack = []
  let transform = [1, 0, 0, 1, 0, 0]
  const raster = []
  const counts = { raster: 0, inlineRaster: 0, masks: 0, vectorPaths: 0, shadings: 0, forms: 0, currentCandidates: 0 }
  for (let index = 0; index < operatorList.fnArray.length; index += 1) {
    const operation = operatorList.fnArray[index]
    const args = operatorList.argsArray[index]
    if (operation === OPS.save) stack.push([...transform])
    else if (operation === OPS.restore) transform = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    else if (operation === OPS.transform) transform = multiplyTransform(transform, args.slice(0, 6).map(Number))
    else if (operation === OPS.paintImageXObject || operation === OPS.paintInlineImageXObject) {
      const width = Math.hypot(transform[0], transform[1])
      const height = Math.hypot(transform[2], transform[3])
      const candidate = width >= 24 && height >= 24 && width <= viewport.width * 0.72 && height <= viewport.height * 0.72
      raster.push({ x: transform[4], y: transform[5], width: Number(width.toFixed(2)), height: Number(height.toFixed(2)), candidate })
      counts.raster += 1
      if (operation === OPS.paintInlineImageXObject) counts.inlineRaster += 1
      if (candidate) counts.currentCandidates += 1
    } else if (operation === OPS.paintImageMaskXObject) counts.masks += 1
    else if (operation === OPS.constructPath) counts.vectorPaths += 1
    else if (operation === OPS.shadingFill) counts.shadings += 1
    else if (operation === OPS.paintFormXObjectBegin) counts.forms += 1
  }
  return { counts, raster }
}

async function loadSupabaseProducts() {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !key) throw new Error('Configure SUPABASE_URL e SUPABASE_SECRET_KEY para a comparação somente leitura.')
  const supabase = createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const products = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('products').select('id, sku, name').not('sku', 'is', null).range(from, from + 999)
    if (error) throw new Error(`Consulta somente leitura falhou: ${error.message}`)
    products.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }
  return new Map(products.map((product) => [normalize(product.sku ?? ''), product]))
}

function createHtml(report) {
  const cards = report.pages.map((page) => `<article><img src="pages/page-${String(page.page).padStart(2, '0')}.png" alt="Página ${page.page}"><div><h2>Página ${page.page}</h2><p>${page.pdfSkus} SKUs no texto · ${page.csvProducts} produtos no CSV</p><p>${page.graphics.raster} rasters · ${page.graphics.currentCandidates} candidatos atuais · ${page.graphics.vectorPaths} caminhos vetoriais · ${page.graphics.masks} máscaras</p><p>${page.deterministicIndividualImages} imagens individuais determinísticas</p></div></article>`).join('')
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Análise — Essências</title><style>*{box-sizing:border-box}body{margin:0;background:#f4f5f6;color:#102039;font-family:system-ui,sans-serif}header,main{width:min(calc(100% - 2rem),90rem);margin:auto}header{padding:2rem 0 1rem}h1{margin:0}.summary{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1rem}.summary span{border-radius:999px;background:#fff;padding:.5rem .75rem;font-size:.8rem}main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;padding-bottom:3rem}article{overflow:hidden;border:1px solid #dce1e6;border-radius:.6rem;background:#fff}article img{width:100%;aspect-ratio:595/842;object-fit:contain;background:#e9ecef}article div{padding:.8rem}h2{margin:0;font-size:1rem}p{margin:.4rem 0 0;color:#607084;font-size:.75rem;line-height:1.4}@media(max-width:800px){main{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:440px){main{grid-template-columns:1fr}}</style></head><body><header><h1>Diagnóstico estrutural — Essências</h1><div class="summary"><span>${report.summary.pages} páginas</span><span>${report.summary.pdfUniqueSkus} SKUs no PDF</span><span>${report.summary.csvProducts} produtos no CSV</span><span>${report.summary.currentCandidateImages} imagens candidatas atuais</span><span>${report.summary.automaticIndividualImages} associações individuais seguras</span></div></header><main>${cards}</main></body></html>`
}

await mkdir(pagesDirectory, { recursive: true })
const csvProducts = loadCsvProducts(await readFile(csvPath, 'utf8'))
const csvByPage = new Map()
for (const product of csvProducts) {
  if (!csvByPage.has(product.sourcePage)) csvByPage.set(product.sourcePage, [])
  csvByPage.get(product.sourcePage).push(product)
}
const supabaseProducts = await loadSupabaseProducts()
const loadingTask = getDocument({ url: pdfPath, disableWorker: true, standardFontDataUrl })
const document = await loadingTask.promise
const pages = []
const allPdfSkus = new Set()

try {
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    const renderViewport = page.getViewport({ scale: 1.25 })
    const textContent = await page.getTextContent()
    const textItems = textContent.items.filter((item) => 'str' in item).map((item) => ({ text: item.str, x: item.transform[4], y: item.transform[5] }))
    const skus = detectSkus(textItems)
    skus.forEach((sku) => allPdfSkus.add(sku.sku))
    const graphics = inspectOperators(await page.getOperatorList(), viewport)
    const pageCsvProducts = csvByPage.get(pageNumber) ?? []
    const candidateRatio = skus.length ? graphics.counts.currentCandidates / skus.length : 0
    const deterministicIndividualImages = skus.length > 0 && graphics.counts.currentCandidates === skus.length ? skus.length : 0
    const canvas = createCanvas(Math.ceil(renderViewport.width), Math.ceil(renderViewport.height))
    const context = canvas.getContext('2d')
    await page.render({ canvasContext: context, viewport: renderViewport }).promise
    await writeFile(join(pagesDirectory, `page-${String(pageNumber).padStart(2, '0')}.png`), canvas.toBuffer('image/png'))
    pages.push({
      page: pageNumber,
      pdfSkus: skus.length,
      csvProducts: pageCsvProducts.length,
      csvSkusFoundInPdf: pageCsvProducts.filter((product) => skus.some((sku) => sku.sku === product.normalizedSku)).length,
      supabaseProductsFound: pageCsvProducts.filter((product) => supabaseProducts.has(product.normalizedSku)).length,
      graphics: graphics.counts,
      rasterPlacements: graphics.raster,
      rasterPerSku: Number(candidateRatio.toFixed(4)),
      deterministicIndividualImages,
      sampleProducts: pageCsvProducts.slice(0, 8).map(({ sku, name, brand }) => ({ sku, name, brand })),
      sampleText: textItems.map((item) => item.text.trim()).filter(Boolean).slice(0, 20),
    })
    page.cleanup()
  }
} finally {
  await loadingTask.destroy()
}

const csvSkuSet = new Set(csvProducts.map((product) => product.normalizedSku))
const report = {
  generatedAt: new Date().toISOString(),
  readOnly: true,
  pdf: pdfPath,
  csv: csvPath,
  summary: {
    pages: pages.length,
    csvProducts: csvProducts.length,
    csvUniqueSkus: csvSkuSet.size,
    pdfUniqueSkus: allPdfSkus.size,
    pdfSkusMatchingCsv: [...allPdfSkus].filter((sku) => csvSkuSet.has(sku)).length,
    csvProductsFoundInSupabase: csvProducts.filter((product) => supabaseProducts.has(product.normalizedSku)).length,
    totalRasterOperations: pages.reduce((total, page) => total + page.graphics.raster, 0),
    currentCandidateImages: pages.reduce((total, page) => total + page.graphics.currentCandidates, 0),
    masks: pages.reduce((total, page) => total + page.graphics.masks, 0),
    vectorPaths: pages.reduce((total, page) => total + page.graphics.vectorPaths, 0),
    automaticIndividualImages: pages.reduce((total, page) => total + page.deterministicIndividualImages, 0),
  },
  pages,
}
await writeFile(join(outputDirectory, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
await writeFile(join(outputDirectory, 'index.html'), createHtml(report))
process.stdout.write(`${JSON.stringify({ outputDirectory, summary: report.summary }, null, 2)}\n`)
