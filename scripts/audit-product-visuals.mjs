import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const csvPath = resolve(process.env.CATALOG_PRODUCTS_CSV ?? join(homedir(), 'Downloads', 'klayton_produtos_importacao_corrigido.csv'))
const catalogNames = ['headshop', 'tabacaria', 'lifestyle', 'narguile', 'terere', 'essencias']

function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toUpperCase().replace(/[^A-Z0-9]/gu, '')
}

function catalogKey(value) {
  const normalized = normalize(value)
  if (normalized === 'HEADSHOP') return 'headshop'
  if (normalized === 'TABACARIA') return 'tabacaria'
  if (normalized === 'LIFESTYLE') return 'lifestyle'
  if (normalized === 'NARGUILES') return 'narguile'
  if (normalized === 'TEREREECHIMARRAO') return 'terere'
  if (normalized === 'ESSENCIASDENARGUILE') return 'essencias'
  return null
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

function loadCsvIndex(content) {
  const rows = parseCsv(content)
  const headers = rows.shift() ?? []
  const index = Object.fromEntries(headers.map((header, position) => [header, position]))
  const bySku = new Map()
  for (const row of rows.filter((candidate) => candidate.some(Boolean))) {
    const sku = normalize(row[index.sku] ?? '')
    if (!sku) continue
    const record = {
      sku: row[index.sku]?.trim() ?? '',
      name: row[index.name]?.trim() ?? '',
      brand: row[index.brand]?.trim() ?? '',
      catalog: catalogKey(row[index.source_catalog] ?? ''),
      sourcePage: Number(row[index.source_page]),
    }
    if (!bySku.has(sku)) bySku.set(sku, [])
    bySku.get(sku).push(record)
  }
  return bySku
}

function relatedName(relation) {
  if (Array.isArray(relation)) return relation[0]?.name ?? ''
  return relation?.name ?? ''
}

function percentage(value, total) {
  return total ? Number(((value / total) * 100).toFixed(2)) : 0
}

function emptyCoverage(catalog) {
  return { catalog, totalProducts: 0, realImages: 0, essenceBrandFallbacks: 0, neutralFallbacks: 0, unusableVisuals: 0, realImageCoveragePercent: 0, totalVisualCoveragePercent: 0 }
}

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
if (!supabaseUrl || !key) throw new Error('Configure SUPABASE_URL e SUPABASE_SECRET_KEY para a auditoria somente leitura.')
const supabase = createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } })
const csvBySku = loadCsvIndex(await readFile(csvPath, 'utf8'))
const products = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await supabase.from('products').select('id, name, sku, source_catalog, source_page, brand:brands(name), category:categories(name), images:product_images(id, storage_path, sort_order)').range(from, from + 999)
  if (error) throw new Error(`Consulta somente leitura falhou: ${error.message}`)
  products.push(...(data ?? []))
  if (!data || data.length < 1000) break
}

const coverage = new Map(catalogNames.map((catalog) => [catalog, emptyCoverage(catalog)]))
const essenceBrands = new Set()
const unusableProducts = []
const inconsistencies = { blankStoragePaths: [], duplicateStoragePaths: [], productsWithoutSku: [], productsNotMappedToCsv: [], ambiguousCatalogMappings: [], sourceMetadataMismatches: [] }
const resolvedCatalogMappings = []
const storagePathOwners = new Map()
const totals = { totalProducts: products.length, realImages: 0, essenceBrandFallbacks: 0, neutralFallbacks: 0, unusableVisuals: 0 }

for (const product of products) {
  const normalizedSku = normalize(product.sku ?? '')
  const csvMatches = csvBySku.get(normalizedSku) ?? []
  const productSourceCatalog = catalogKey(product.source_catalog ?? '')
  const productSourcePage = Number(product.source_page)
  const exactSourceMatch = csvMatches.find((record) =>
    record.catalog === productSourceCatalog &&
    record.sourcePage === productSourcePage,
  )
  const catalogMatches = csvMatches.filter((record) => record.catalog === productSourceCatalog)
  const csvProduct = exactSourceMatch ?? (catalogMatches.length === 1 ? catalogMatches[0] : csvMatches.length === 1 ? csvMatches[0] : null)
  const catalog = csvProduct?.catalog ?? null
  if (!normalizedSku) inconsistencies.productsWithoutSku.push({ productId: product.id, name: product.name })
  else if (!csvProduct || !catalog) inconsistencies.productsNotMappedToCsv.push({ productId: product.id, sku: product.sku, name: product.name })
  const competingCatalogs = [...new Set(csvMatches.map((record) => record.catalog).filter(Boolean))]
  if (competingCatalogs.length > 1) {
    if (exactSourceMatch) {
      resolvedCatalogMappings.push({ productId: product.id, sku: product.sku, competingCatalogs, sourceCatalog: product.source_catalog, sourcePage: product.source_page, assignedCatalog: catalog })
    } else {
      inconsistencies.ambiguousCatalogMappings.push({ productId: product.id, sku: product.sku, competingCatalogs, sourceCatalog: product.source_catalog, sourcePage: product.source_page })
    }
  }
  if (normalizedSku && csvMatches.length && !exactSourceMatch && (productSourceCatalog || Number.isInteger(productSourcePage))) {
    inconsistencies.sourceMetadataMismatches.push({ productId: product.id, sku: product.sku, sourceCatalog: product.source_catalog, sourcePage: product.source_page, csvSources: csvMatches.map((record) => ({ catalog: record.catalog, sourcePage: record.sourcePage })) })
  }

  const images = Array.isArray(product.images) ? product.images : product.images ? [product.images] : []
  const validImages = images.filter((image) => typeof image.storage_path === 'string' && image.storage_path.trim())
  for (const image of images) {
    if (!image.storage_path?.trim()) inconsistencies.blankStoragePaths.push({ productId: product.id, productImageId: image.id, sku: product.sku })
    else {
      if (!storagePathOwners.has(image.storage_path)) storagePathOwners.set(image.storage_path, [])
      storagePathOwners.get(image.storage_path).push({ productId: product.id, productImageId: image.id, sku: product.sku })
    }
  }

  const category = normalize(relatedName(product.category))
  const brand = relatedName(product.brand).trim()
  let visual
  if (validImages.length) visual = 'realImages'
  else if (category.includes('ESSENCIA') && brand && normalize(brand) !== 'NAOINFORMADA') {
    visual = 'essenceBrandFallbacks'
    essenceBrands.add(brand)
  } else if ((brand && normalize(brand) !== 'NAOINFORMADA') || product.name?.trim()) visual = 'neutralFallbacks'
  else visual = 'unusableVisuals'

  totals[visual] += 1
  if (catalog && coverage.has(catalog)) {
    coverage.get(catalog).totalProducts += 1
    coverage.get(catalog)[visual] += 1
  }
  if (visual === 'unusableVisuals') unusableProducts.push({ productId: product.id, sku: product.sku, name: product.name, catalog })
}

for (const [storagePath, owners] of storagePathOwners) {
  if (owners.length > 1) inconsistencies.duplicateStoragePaths.push({ storagePath, owners })
}

for (const item of coverage.values()) {
  item.realImageCoveragePercent = percentage(item.realImages, item.totalProducts)
  item.totalVisualCoveragePercent = percentage(item.totalProducts - item.unusableVisuals, item.totalProducts)
}
const mappedProducts = [...coverage.values()].reduce((total, item) => total + item.totalProducts, 0)
const report = {
  generatedAt: new Date().toISOString(),
  readOnly: true,
  summary: {
    ...totals,
    mappedProducts,
    unmappedProducts: totals.totalProducts - mappedProducts,
    realImageCoveragePercent: percentage(totals.realImages, totals.totalProducts),
    totalVisualCoveragePercent: percentage(totals.totalProducts - totals.unusableVisuals, totals.totalProducts),
  },
  coverageByCatalog: [...coverage.values()],
  essenceFallbackBrands: [...essenceBrands].sort((first, second) => first.localeCompare(second, 'pt-BR')),
  productsWithoutUsableVisual: unusableProducts,
  resolvedCatalogMappings,
  inconsistencyCounts: Object.fromEntries(
    Object.entries(inconsistencies).map(([key, entries]) => [key, entries.length]),
  ),
  inconsistencies,
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
