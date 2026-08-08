import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { encode } from 'fast-png'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const HIGH_CONFIDENCE = 0.82
const MEDIUM_CONFIDENCE = 0.6
const AMBIGUITY_MARGIN = 0.12
const PDF_OBJECT_TIMEOUT_MS = 2000
const PAGE_TIMEOUT_MS = 30000
const DEBUG_PAGE_LIMIT = 3
const sourceDirectory = resolve('catalog-source')
const outputDirectory = resolve('dry-run-output', new Date().toISOString().replace(/[:.]/g, '-'))
const imagesDirectory = join(outputDirectory, 'images')
const standardFontDataUrl = `${resolve('node_modules/pdfjs-dist/standard_fonts')}/`
const defaultCsvPath = join(homedir(), 'Downloads', 'klayton_produtos_importacao_corrigido.csv')

function readOption(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : null
}

const limitValue = readOption('--limit')
const limit = limitValue === null ? Number.POSITIVE_INFINITY : Number(limitValue)
if (!(limit > 0) || (!Number.isInteger(limit) && Number.isFinite(limit))) {
  throw new Error('--limit deve ser um número inteiro maior que zero.')
}

const selectedPdf = readOption('--pdf')
const selectedCatalog = readOption('--catalog')
const summaryOnly = process.argv.includes('--summary-only')
const csvPath = resolve(readOption('--csv') ?? defaultCsvPath)
const debugText = process.argv.includes('--debug-text')
const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const secretKey = process.env.SUPABASE_SECRET_KEY
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY
const adminAccessToken = process.env.SUPABASE_ADMIN_ACCESS_TOKEN

if (!supabaseUrl) throw new Error('Configure SUPABASE_URL para executar o dry-run.')
if (!secretKey && !serviceRoleKey && !(publishableKey && adminAccessToken)) {
  throw new Error('Configure SUPABASE_SECRET_KEY (preferencial), SUPABASE_SERVICE_ROLE_KEY (legado) ou SUPABASE_PUBLISHABLE_KEY + SUPABASE_ADMIN_ACCESS_TOKEN. O dry-run usa a credencial somente para consultas de leitura.')
}

const supabase = createClient(supabaseUrl, secretKey ?? serviceRoleKey ?? publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: adminAccessToken ? { headers: { Authorization: `Bearer ${adminAccessToken}` } } : undefined,
})

function normalizeSku(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function parseCsv(content) {
  const rows = []
  let row = []
  let value = ''
  let quoted = false
  for (let index = 0; index < content.length; index += 1) {
    const character = content[index]
    if (quoted) {
      if (character === '"' && content[index + 1] === '"') {
        value += '"'
        index += 1
      } else if (character === '"') quoted = false
      else value += character
    } else if (character === '"') quoted = true
    else if (character === ',') {
      row.push(value)
      value = ''
    } else if (character === '\n') {
      row.push(value.replace(/\r$/u, ''))
      rows.push(row)
      row = []
      value = ''
    } else value += character
  }
  if (value || row.length) {
    row.push(value.replace(/\r$/u, ''))
    rows.push(row)
  }
  return rows
}

function normalizeCatalog(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

const pdfCatalogAliases = new Map([
  ['CATALOGOESSENCIAS', 'ESSENCIASDENARGUILE'],
  ['NARGUILE', 'NARGUILES'],
])

function catalogKeyFromPdf(pdfName) {
  const key = normalizeCatalog(basename(pdfName, '.pdf'))
  return pdfCatalogAliases.get(key) ?? key
}

async function loadCsvSource() {
  const parsedRows = parseCsv(await readFile(csvPath, 'utf8'))
  const headers = parsedRows.shift() ?? []
  const requiredHeaders = ['sku', 'name', 'brand', 'category', 'source_catalog', 'source_page']
  for (const header of requiredHeaders) {
    if (!headers.includes(header)) throw new Error(`Coluna obrigatória ausente no CSV: ${header}`)
  }
  const index = Object.fromEntries(headers.map((header, position) => [header, position]))
  const records = parsedRows.filter((row) => row.some(Boolean)).map((row, csvIndex) => ({
    csvRow: csvIndex + 2,
    sku: row[index.sku]?.trim() ?? '',
    normalizedSku: normalizeSku(row[index.sku] ?? ''),
    name: row[index.name]?.trim() ?? '',
    brand: row[index.brand]?.trim() ?? '',
    category: row[index.category]?.trim() ?? '',
    sourceCatalog: row[index.source_catalog]?.trim() ?? '',
    sourcePage: Number(row[index.source_page]),
  })).filter((record) => record.normalizedSku && Number.isInteger(record.sourcePage))

  const byCatalogPage = new Map()
  const globalSkuCounts = new Map()
  let contextualDuplicateRows = 0
  for (const record of records) {
    globalSkuCounts.set(record.normalizedSku, (globalSkuCounts.get(record.normalizedSku) ?? 0) + 1)
    const pageKey = `${normalizeCatalog(record.sourceCatalog)}:${record.sourcePage}`
    if (!byCatalogPage.has(pageKey)) byCatalogPage.set(pageKey, new Map())
    const pageRecords = byCatalogPage.get(pageKey)
    if (pageRecords.has(record.normalizedSku)) {
      pageRecords.get(record.normalizedSku).duplicateCsvRows.push(record.csvRow)
      contextualDuplicateRows += 1
    } else pageRecords.set(record.normalizedSku, { ...record, duplicateCsvRows: [] })
  }
  const duplicateSkus = [...globalSkuCounts.values()].filter((count) => count > 1).length
  const duplicateRows = [...globalSkuCounts.values()].reduce((total, count) => total + Math.max(0, count - 1), 0)
  return { records, byCatalogPage, duplicateSkus, duplicateRows, contextualDuplicateRows }
}

function multiplyTransform(first, second) {
  return [
    first[0] * second[0] + first[2] * second[1],
    first[1] * second[0] + first[3] * second[1],
    first[0] * second[2] + first[2] * second[3],
    first[1] * second[2] + first[3] * second[3],
    first[0] * second[4] + first[2] * second[5] + first[4],
    first[1] * second[4] + first[3] * second[5] + first[5],
  ]
}

function groupTextLines(items) {
  const lines = []
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.find((candidate) => Math.abs(candidate[0].y - item.y) <= 3)
    if (line) line.push(item)
    else lines.push([item])
  }
  return lines.map((line) => line.sort((a, b) => a.x - b.x))
}

const SKU_VALUE_SOURCE = String.raw`(?:[A-Z]{1,5}\s*[-./]?\s*\d{2,8}|\d{3,8})`
const EXPLICIT_SKU_PATTERN = new RegExp(
  String.raw`\b(?:REF(?:ERENCIA)?|SKU)\b\s*[:.\-]?\s*(${SKU_VALUE_SOURCE})`,
  'giu',
)
const LIST_SKU_PATTERN = new RegExp(
  String.raw`^[\s•●▪◦*\-]*(${SKU_VALUE_SOURCE})\s*[-–—:]`,
  'iu',
)

function normalizeDetectionText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

function findSkus(items) {
  const found = []

  function addMatches(text, x, y, includeListPattern = true) {
    const normalizedText = normalizeDetectionText(text)
    if (!normalizedText) return

    const matches = [...normalizedText.matchAll(EXPLICIT_SKU_PATTERN)]
    const listMatch = includeListPattern
      ? normalizedText.match(LIST_SKU_PATTERN)
      : null

    if (listMatch) matches.push(listMatch)

    for (const match of matches) {
      const sku = normalizeSku(match[1])
      if (!sku || found.some((candidate) => candidate.sku === sku && Math.abs(candidate.x - x) < 4 && Math.abs(candidate.y - y) < 4)) continue
      found.push({
        sku,
        x,
        y,
        textEvidence: normalizedText.slice(0, 180),
      })
    }
  }

  for (const item of items) addMatches(item.text, item.x, item.y)

  // Alguns PDFs separam "Ref.", o código e o hífen em objetos de texto.
  for (const line of groupTextLines(items)) {
    for (let index = 0; index < line.length; index += 1) {
      const window = line.slice(index, index + 4)
      if (window.length < 2) continue
      addMatches(
        window.map((item) => item.text).join(' '),
        window[0].x,
        window[0].y,
        /\b(?:ref|sku)/iu.test(window[0].text) || /^[\s•●▪◦*\-]*$/u.test(window[0].text),
      )
    }
  }

  return found
}

function resolvePdfObject(page, name) {
  return new Promise((resolveObject) => {
    let settled = false
    const timeoutId = setTimeout(() => finish(null), PDF_OBJECT_TIMEOUT_MS)
    const finish = (value) => {
      if (settled) return
      settled = true
      clearTimeout(timeoutId)
      resolveObject(value?.width && value?.height && value?.data ? value : null)
    }
    try {
      const immediate = page.objs.get(name, finish)
      if (immediate) finish(immediate)
    } catch {
      finish(null)
    }
  })
}

function withTimeout(promise, timeoutMs, description) {
  return new Promise((resolvePromise, rejectPromise) => {
    const timeoutId = setTimeout(
      () => rejectPromise(new Error(`Timeout de ${timeoutMs}ms ao ${description}.`)),
      timeoutMs,
    )
    promise.then(
      (value) => {
        clearTimeout(timeoutId)
        resolvePromise(value)
      },
      (error) => {
        clearTimeout(timeoutId)
        rejectPromise(error)
      },
    )
  })
}

async function extractPage(page, pageNumber) {
  const viewport = page.getViewport({ scale: 1 })
  const textContent = await page.getTextContent()
  const textItems = textContent.items.filter((item) => 'str' in item).map((item) => ({ text: item.str, x: item.transform[4], y: item.transform[5] }))
  const operatorList = await page.getOperatorList()
  const stack = []
  const images = []
  let transform = [1, 0, 0, 1, 0, 0]

  for (let index = 0; index < operatorList.fnArray.length; index += 1) {
    const operation = operatorList.fnArray[index]
    const args = operatorList.argsArray[index]
    if (operation === OPS.save) stack.push([...transform])
    else if (operation === OPS.restore) transform = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    else if (operation === OPS.transform) transform = multiplyTransform(transform, args.slice(0, 6).map(Number))
    else if (operation === OPS.paintImageXObject || operation === OPS.paintInlineImageXObject) {
      const pixels = operation === OPS.paintImageXObject && typeof args[0] === 'string' ? await resolvePdfObject(page, args[0]) : args[0]
      if (!pixels || pixels.width < 80 || pixels.height < 80) continue
      const width = Math.hypot(transform[0], transform[1])
      const height = Math.hypot(transform[2], transform[3])
      if (width < 24 || height < 24 || width > viewport.width * 0.72 || height > viewport.height * 0.72) continue
      images.push({ page: pageNumber, index: images.length + 1, x: transform[4] + (transform[0] + transform[2]) / 2, y: transform[5] + (transform[1] + transform[3]) / 2, width, height, pixels })
    }
  }
  return {
    skus: findSkus(textItems),
    images,
    textItems,
    rawText: textItems.map((item) => item.text).filter(Boolean).join(' | '),
    viewport: { width: viewport.width, height: viewport.height },
  }
}

async function processPage(document, pageNumber) {
  let page = null
  try {
    page = await withTimeout(
      document.getPage(pageNumber),
      PAGE_TIMEOUT_MS,
      `abrir a página ${pageNumber}`,
    )
    return await withTimeout(
      extractPage(page, pageNumber),
      PAGE_TIMEOUT_MS,
      `extrair a página ${pageNumber}`,
    )
  } finally {
    page?.cleanup()
  }
}

function uniquePageSkus(skus) {
  const unique = new Map()
  for (const sku of skus) {
    const current = unique.get(sku.sku)
    if (!current || sku.textEvidence.length < current.textEvidence.length) unique.set(sku.sku, sku)
  }
  return [...unique.values()]
}

function buildColumns(skus, pageWidth) {
  const centers = []
  const threshold = Math.max(90, pageWidth * 0.16)
  for (const sku of [...skus].sort((a, b) => a.x - b.x)) {
    const column = centers.find((candidate) => Math.abs(candidate.center - sku.x) <= threshold)
    if (column) {
      column.values.push(sku.x)
      column.center = column.values.reduce((sum, value) => sum + value, 0) / column.values.length
    } else centers.push({ center: sku.x, values: [sku.x] })
  }
  return centers.sort((a, b) => a.center - b.center)
}

function nearestColumn(x, columns) {
  let bestIndex = 0
  for (let index = 1; index < columns.length; index += 1) {
    if (Math.abs(columns[index].center - x) < Math.abs(columns[bestIndex].center - x)) bestIndex = index
  }
  return bestIndex
}

function associatePage(skus, images, viewport, csvCandidates) {
  const uniqueSkus = uniquePageSkus(skus)
    .filter((sku) => csvCandidates.has(normalizeSku(sku.sku)))
  const columns = buildColumns(uniqueSkus, viewport.width)
  const columnWidth = viewport.width / Math.max(columns.length, 1)
  const pairs = []

  for (const sku of uniqueSkus) {
    const column = nearestColumn(sku.x, columns)
    const sameColumnSkus = uniqueSkus.filter((candidate) => nearestColumn(candidate.x, columns) === column)
    for (const image of images) {
      const imageColumn = nearestColumn(image.x, columns)
      if (imageColumn !== column) continue

      const horizontal = Math.abs(image.x - sku.x)
      const imageBottom = image.y - image.height / 2
      const imageTop = image.y + image.height / 2
      const verticalToEdge = Math.min(Math.abs(sku.y - imageBottom), Math.abs(sku.y - imageTop))
      const verticalCenter = Math.abs(image.y - sku.y)
      const isTextBelowImage = sku.y <= image.y + image.height * 0.35
      const competingDistances = sameColumnSkus
        .filter((candidate) => candidate.sku !== sku.sku)
        .map((candidate) => Math.min(
          Math.abs(candidate.y - imageBottom),
          Math.abs(candidate.y - imageTop),
        ))
        .sort((a, b) => a - b)
      const nearestCompetitorDistance = competingDistances[0] ?? Number.POSITIVE_INFINITY
      const separation = nearestCompetitorDistance - verticalToEdge

      const horizontalScore = Math.max(0, 1 - horizontal / Math.max(columnWidth * 0.65, 80))
      const verticalScore = Math.max(0, 1 - verticalToEdge / Math.max(viewport.height * 0.12, 80))
      const blockScore = Math.max(0, Math.min(1, 0.5 + separation / Math.max(viewport.height * 0.12, 80)))
      const score = Math.max(0, Math.min(1,
        0.3 + horizontalScore * 0.2 + verticalScore * 0.35 + blockScore * 0.15 + (isTextBelowImage ? 0.08 : 0),
      ))

      const csvProduct = csvCandidates.get(normalizeSku(sku.sku))
      pairs.push({
        sku,
        csvProduct,
        image,
        column,
        score,
        distance: {
          horizontal: Number(horizontal.toFixed(2)),
          vertical: Number(verticalCenter.toFixed(2)),
          textToImageEdge: Number(verticalToEdge.toFixed(2)),
        },
      })
    }
  }

  const assignments = new Map()
  const usedImages = new Set()
  const usedSkus = new Set()
  for (const pair of pairs.sort((a, b) => b.score - a.score)) {
    if (usedImages.has(pair.image) || usedSkus.has(pair.sku.sku)) continue
    const competitors = pairs
      .filter((candidate) => candidate.image === pair.image && candidate.sku.sku !== pair.sku.sku)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((candidate) => ({ skuRef: candidate.sku.sku, name: candidate.csvProduct?.name ?? null, score: Number(candidate.score.toFixed(4)) }))
    const closestCompetitor = competitors[0]
    const ambiguous = Boolean(closestCompetitor && pair.score - closestCompetitor.score < AMBIGUITY_MARGIN)
    assignments.set(pair.sku.sku, {
      ...pair,
      block: `coluna-${pair.column + 1}`,
      competitors,
      ambiguous,
    })
    usedImages.add(pair.image)
    usedSkus.add(pair.sku.sku)
  }
  return { skus: uniqueSkus, assignments, columns: columns.map((column) => Number(column.center.toFixed(2))) }
}

function confidenceBand(score) {
  if (score >= HIGH_CONFIDENCE) return 'alta'
  if (score >= MEDIUM_CONFIDENCE) return 'média'
  return 'baixa'
}

function pngBytes(image) {
  const channels = image.data.length / (image.width * image.height)
  if (![1, 2, 3, 4].includes(channels)) return null
  return encode({ width: image.width, height: image.height, data: image.data, channels })
}

async function loadProducts() {
  const products = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('products').select('id, name, sku, brand:brands(name), images:product_images(storage_path)').not('sku', 'is', null).range(from, from + 999)
    if (error) throw new Error(`Falha na consulta somente leitura: ${error.message}`)
    products.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }
  const bySku = new Map()
  for (const product of products.filter((candidate) => candidate.sku)) {
    const sku = normalizeSku(product.sku)
    if (!bySku.has(sku)) bySku.set(sku, [])
    bySku.get(sku).push(product)
  }
  return bySku
}

function selectExistingProduct(products, csvProduct) {
  if (!products?.length) return null
  return products.find((product) => normalizeDetectionText(product.name) === normalizeDetectionText(csvProduct.name)) ?? products[0]
}

await mkdir(imagesDirectory, { recursive: true })
const productMap = await loadProducts()
const csvSource = await loadCsvSource()
let pdfFiles = (await readdir(sourceDirectory)).filter((name) => name.toLowerCase().endsWith('.pdf')).sort()
if (selectedPdf) pdfFiles = pdfFiles.filter((name) => name === selectedPdf || basename(name, '.pdf') === basename(selectedPdf, '.pdf'))
if (selectedCatalog) {
  const catalogSelectors = {
    headshop: (name) => normalizeCatalog(name) === 'HEADSHOPPDF',
    tabacaria: (name) => normalizeCatalog(name) === 'TABACARIAPDF',
    lifestyle: (name) => normalizeCatalog(name) === 'LIFESTYLEPDF',
    narguile: (name) => normalizeCatalog(name) === 'NARGUILEPDF',
    terere: (name) => normalizeCatalog(name).startsWith('TEREREECHIMARRAO'),
    essencias: (name) => normalizeCatalog(name).includes('CATALOGOESSENCIAS'),
  }
  const selector = catalogSelectors[selectedCatalog]
  if (!selector) throw new Error('--catalog inválido. Use: headshop, tabacaria, lifestyle, narguile, terere ou essencias.')
  pdfFiles = pdfFiles.filter(selector)
}
if (pdfFiles.length === 0) throw new Error('Nenhum PDF correspondente foi encontrado em catalog-source/.')

const rows = []
const pageErrors = []
const pageDetections = []
const textDebug = []
const specialLayoutPages = []
const candidateCsvKeys = new Set()
const selectedCatalogKeys = new Set(pdfFiles.map(catalogKeyFromPdf))
const csvCatalogProducts = csvSource.records.filter((record) => selectedCatalogKeys.has(normalizeCatalog(record.sourceCatalog))).length
const summary = { csvRowsLoaded: csvSource.records.length, csvCatalogProducts, csvDuplicateSkus: csvSource.duplicateSkus, csvDuplicateRows: csvSource.duplicateRows, csvContextualDuplicateRows: csvSource.contextualDuplicateRows, csvCandidatesUsed: 0, pagesProcessed: 0, pagesWithErrors: 0, totalCandidateImages: 0, skusFound: 0, highConfidence: 0, highAvailable: 0, mediumConfidence: 0, lowConfidence: 0, productsNotFound: 0, productsWithImage: 0, ambiguities: 0 }

outer: for (const pdfName of pdfFiles) {
  const loadingTask = getDocument({
    url: resolve(sourceDirectory, pdfName),
    disableWorker: true,
    standardFontDataUrl,
  })
  let document = null
  const essenceLayout = /ess[eê]ncias/i.test(pdfName.normalize('NFC'))
  try {
    document = await withTimeout(
      loadingTask.promise,
      PAGE_TIMEOUT_MS,
      `abrir o PDF ${pdfName}`,
    )
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const csvPageKey = `${catalogKeyFromPdf(pdfName)}:${pageNumber}`
      const csvCandidates = csvSource.byCatalogPage.get(csvPageKey) ?? new Map()
      for (const candidate of csvCandidates.values()) candidateCsvKeys.add(`${csvPageKey}:${candidate.normalizedSku}`)
      let extracted
      try {
        extracted = await processPage(document, pageNumber)
        summary.pagesProcessed += 1
      } catch (error) {
        summary.pagesWithErrors += 1
        pageErrors.push({
          pdf: pdfName,
          page: pageNumber,
          error: error instanceof Error ? error.message : String(error),
        })
        continue
      }
      const { skus, images, textItems, rawText, viewport } = extracted
      summary.totalCandidateImages += images.length
      summary.skusFound += skus.length
      if (skus.length > 0) {
        pageDetections.push({
          pdf: pdfName,
          page: pageNumber,
          detections: skus.map(({ sku, textEvidence }) => ({ skuRef: sku, textEvidence })),
        })
      }
      if (debugText && textDebug.length < DEBUG_PAGE_LIMIT && textItems.some((item) => item.text.trim())) {
        textDebug.push({
          pdf: pdfName,
          page: pageNumber,
          rawText,
          items: textItems.slice(0, 120),
          detections: skus.map(({ sku, textEvidence }) => ({ skuRef: sku, textEvidence })),
        })
      }
      if (essenceLayout || (skus.length > 0 && images.length * 2 < skus.length)) {
        specialLayoutPages.push({
          pdf: pdfName,
          page: pageNumber,
          candidateImages: images.length,
          detectedSkus: uniquePageSkus(skus).map(({ sku, textEvidence }) => ({ skuRef: sku, textEvidence })),
          action: 'não associar automaticamente',
          reason: 'Lista de SKUs com poucas imagens sem correspondência individual identificável.',
        })
        continue
      }

      const association = associatePage(skus, images, viewport, csvCandidates)
      for (const sku of association.skus) {
        if (rows.length >= limit) break outer
        const match = association.assignments.get(sku.sku)
        const best = match ? { image: match.image, score: match.score } : null
        const csvProduct = csvCandidates.get(normalizeSku(sku.sku))
        const product = selectExistingProduct(productMap.get(normalizeSku(sku.sku)), csvProduct)
        const ambiguous = match?.ambiguous ?? false
        const score = best?.score ?? 0
        const hasImage = Boolean(product?.images?.length)
        let reason = 'SKU filtrado pelo CSV para o mesmo catálogo/página e imagem única no bloco posicional.'
        let action = 'vincular imagem'
        if (!product) { reason = 'SKU/ref não encontrado nos produtos existentes.'; action = 'não vincular'; summary.productsNotFound += 1 }
        else if (hasImage) { reason = 'Produto já possui imagem; não seria sobrescrita.'; action = 'ignorar'; summary.productsWithImage += 1 }
        else if (!best) { reason = 'Nenhuma imagem individual candidata na página.'; action = 'revisar manualmente' }
        else if (ambiguous) { reason = 'Duas ou mais imagens têm score posicional semelhante.'; action = 'revisar manualmente'; summary.ambiguities += 1 }
        else if (score < HIGH_CONFIDENCE) { reason = 'Score abaixo do limite de associação automática.'; action = 'revisar manualmente' }
        const band = confidenceBand(score)
        if (band === 'alta') summary.highConfidence += 1
        else if (band === 'média') summary.mediumConfidence += 1
        else summary.lowConfidence += 1
        if (band === 'alta' && product && !hasImage && !ambiguous && best) summary.highAvailable += 1
        const imagePath = best && !summaryOnly ? await saveCandidate(pdfName, best.image) : null
        rows.push(makeRow(pdfName, pageNumber, sku.sku, csvProduct, product, imagePath, score, reason, hasImage, action, ambiguous, [{ skuRef: sku.sku, textEvidence: sku.textEvidence }], match ? { imagePosition: { x: Number(match.image.x.toFixed(2)), y: Number(match.image.y.toFixed(2)), width: Number(match.image.width.toFixed(2)), height: Number(match.image.height.toFixed(2)) }, skuPosition: { x: Number(match.sku.x.toFixed(2)), y: Number(match.sku.y.toFixed(2)) }, distance: match.distance, column: match.column + 1, block: match.block, competingSkus: match.competitors, pageColumns: association.columns } : null))
      }
    }
  } catch (error) {
    summary.pagesWithErrors += 1
    pageErrors.push({
      pdf: pdfName,
      page: null,
      error: error instanceof Error ? error.message : String(error),
    })
  } finally {
    await loadingTask.destroy().catch(() => undefined)
  }
}

async function saveCandidate(pdfName, image) {
  const bytes = pngBytes(image.pixels)
  if (!bytes) return null
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const safePdf = basename(pdfName, '.pdf').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-')
  const fileName = `${safePdf}-p${image.page}-i${image.index}-${hash}.png`
  await writeFile(join(imagesDirectory, fileName), bytes)
  return `images/${fileName}`
}

function makeRow(pdf, page, sku, csvProduct, product, candidateImage, confidence, reason, hasImage, action, ambiguous, detections = [], association = null) {
  return { sourceCatalog: csvProduct?.sourceCatalog ?? catalogKeyFromPdf(pdf), sourcePage: csvProduct?.sourcePage ?? page, skuRef: sku, name: csvProduct?.name ?? product?.name ?? null, brand: csvProduct?.brand ?? null, category: csvProduct?.category ?? null, duplicateCsvRows: csvProduct?.duplicateCsvRows ?? [], pdf, page, textEvidence: detections[0]?.textEvidence ?? null, detectedSkus: detections, productId: product?.id ?? null, productName: product?.name ?? null, candidateImage, imagePosition: association?.imagePosition ?? null, skuPosition: association?.skuPosition ?? null, distance: association?.distance ?? null, column: association?.column ?? null, block: association?.block ?? null, competingSkus: association?.competingSkus ?? [], pageColumns: association?.pageColumns ?? [], confidence: Number(confidence.toFixed(4)), confidenceBand: confidenceBand(confidence), reason, alreadyHasImage: hasImage ? 'sim' : 'não', action, ambiguous }
}

summary.csvCandidatesUsed = candidateCsvKeys.size
const report = { generatedAt: new Date().toISOString(), dryRun: true, summaryOnly, limit: Number.isFinite(limit) ? limit : null, rows, pageDetections, specialLayoutPages, textDebug, pageErrors, summary }
await writeFile(join(outputDirectory, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
if (debugText) process.stdout.write(`${JSON.stringify({ textDebug }, null, 2)}\n`)
process.stdout.write(`${JSON.stringify({ outputDirectory, analyzed: rows.length, summary }, null, 2)}\n`)
