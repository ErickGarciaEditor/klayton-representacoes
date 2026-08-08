import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const PRODUCT_IMAGES_BUCKET = 'product-images'
const MAX_APPLY_LIMIT = 100
const outputRoot = resolve('apply-output')

function readOption(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : null
}

function normalizeSku(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function isEligibleCandidate(row, confidence) {
  const requestedBand = confidence === 'high' ? 'alta' : 'média'
  const baseEligibility =
    row.confidenceBand === requestedBand &&
    !row.ambiguous &&
    Boolean(row.productId) &&
    Boolean(row.candidateImage) &&
    row.alreadyHasImage === 'não' &&
    Boolean(normalizeSku(row.skuRef ?? ''))

  if (!baseEligibility) return false
  return confidence === 'medium' || row.action === 'vincular imagem'
}

function buildDiagnostics(rows) {
  const mediumRows = rows.filter((row) => row.confidenceBand === 'média')
  return {
    totalRows: rows.length,
    highRows: rows.filter((row) => row.confidenceBand === 'alta').length,
    mediumRows: mediumRows.length,
    mediumWithCandidateImage: mediumRows.filter((row) => row.candidateImage).length,
    mediumWithProductId: mediumRows.filter((row) => row.productId).length,
    mediumAlreadyWithImage: mediumRows.filter((row) => row.alreadyHasImage === 'sim').length,
    eligibleMedium: mediumRows.filter((row) => isEligibleCandidate(row, 'medium')).length,
  }
}

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const serverKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serverKey) {
  throw new Error('A aplicação exige SUPABASE_URL (ou VITE_SUPABASE_URL) e SUPABASE_SECRET_KEY. SUPABASE_SERVICE_ROLE_KEY é aceita apenas como fallback legado.')
}

const supabase = createClient(supabaseUrl, serverKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`)
}

async function rollbackBatch(batchId) {
  if (!/^[a-zA-Z0-9-]+$/u.test(batchId)) throw new Error('batch_id inválido.')
  const batchDirectory = join(outputRoot, batchId)
  const reportPath = join(batchDirectory, 'report.json')
  const report = JSON.parse(await readFile(reportPath, 'utf8'))
  const results = []

  for (const entry of report.results.filter((item) => item.result === 'created')) {
    if (!entry.storagePath.includes(`/catalog-pdf-tests/${batchId}/`)) {
      results.push({ ...entry, rollbackResult: 'ignored: storage_path fora do lote' })
      continue
    }

    const { error: deleteRowError } = await supabase
      .from('product_images')
      .delete()
      .eq('id', entry.productImageId)
      .eq('product_id', entry.productId)
      .eq('storage_path', entry.storagePath)

    if (deleteRowError) {
      results.push({ ...entry, rollbackResult: `error: ${deleteRowError.message}` })
      continue
    }

    const { error: deleteObjectError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .remove([entry.storagePath])

    results.push({
      ...entry,
      rollbackResult: deleteObjectError ? `row deleted; storage error: ${deleteObjectError.message}` : 'reverted',
    })
  }

  const rollbackReport = { batchId, rolledBackAt: new Date().toISOString(), results }
  await writeJson(join(batchDirectory, 'rollback.json'), rollbackReport)
  process.stdout.write(`${JSON.stringify(rollbackReport, null, 2)}\n`)
}

function normalizeCatalogFile(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

async function resolveCatalogPdf(catalog) {
  const selectors = {
    headshop: (name) => normalizeCatalogFile(name) === 'headshoppdf',
    tabacaria: (name) => normalizeCatalogFile(name) === 'tabacariapdf',
    lifestyle: (name) => normalizeCatalogFile(name) === 'lifestylepdf',
    narguile: (name) => normalizeCatalogFile(name) === 'narguilepdf',
    terere: (name) => normalizeCatalogFile(name).startsWith('terereechimarrao'),
    essencias: (name) => normalizeCatalogFile(name).includes('catalogoessencias'),
  }
  const selector = selectors[catalog]
  if (!selector) throw new Error('--catalog inválido. Use: headshop, tabacaria, lifestyle, narguile, terere ou essencias.')
  const files = await readdir(resolve('catalog-source'))
  const pdf = files.find((name) => name.toLowerCase().endsWith('.pdf') && selector(name))
  if (!pdf) throw new Error(`PDF não encontrado para o catálogo ${catalog}.`)
  return pdf
}

function runDryRun({ limit, csvPath, pdf, summaryOnly = false }) {
  return new Promise((resolvePromise, rejectPromise) => {
    const args = ['scripts/dry-run-catalog-images.mjs', '--pdf', pdf]
    if (limit !== null) args.push('--limit', String(limit))
    if (csvPath) args.push('--csv', csvPath)
    if (summaryOnly) args.push('--summary-only')
    const child = spawn(process.execPath, args, { cwd: process.cwd(), env: process.env, stdio: ['ignore', 'pipe', 'inherit'] })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk.toString() })
    child.on('error', rejectPromise)
    child.on('close', (code) => {
      if (code !== 0) return rejectPromise(new Error(`Dry-run preparatório terminou com código ${code}.`))
      const match = output.match(/"outputDirectory"\s*:\s*"([^"]+)"/u)
      if (!match) return rejectPromise(new Error('O dry-run não informou o diretório do relatório.'))
      resolvePromise(match[1])
    })
  })
}

async function readDryRun({ catalog, csvPath, summaryOnly }) {
  const pdf = await resolveCatalogPdf(catalog)
  const directory = await runDryRun({ limit: null, csvPath, pdf, summaryOnly })
  return { pdf, directory, report: JSON.parse(await readFile(join(directory, 'report.json'), 'utf8')) }
}

async function showSummary(csvPath) {
  const catalogs = ['headshop', 'tabacaria', 'lifestyle', 'narguile', 'terere', 'essencias']
  const summaries = []
  for (const catalog of catalogs) {
    const { pdf, report } = await readDryRun({ catalog, csvPath, summaryOnly: true })
    summaries.push({
      catalog,
      pdf,
      csvProducts: report.summary.csvCatalogProducts,
      candidateImages: report.summary.totalCandidateImages,
      highConfidence: report.summary.highConfidence,
      highAvailable: report.summary.highAvailable,
      mediumConfidence: report.summary.mediumConfidence,
      lowConfidence: report.summary.lowConfidence,
      ambiguities: report.summary.ambiguities,
      productsWithImage: report.summary.productsWithImage,
    })
  }
  process.stdout.write(`${JSON.stringify({ readOnly: true, summaries }, null, 2)}\n`)
}

async function applyBatch(catalog, limit, confidence, csvPath, preflightOnly) {
  const { pdf, directory: dryRunDirectory, report: dryRunReport } = await readDryRun({ catalog, csvPath, summaryOnly: false })
  const requestedBand = confidence === 'high' ? 'alta' : 'média'
  const eligibleRows = dryRunReport.rows.filter((row) => isEligibleCandidate(row, confidence))
  const selectedRows = eligibleRows.slice(0, limit)
  const productsAlreadyWithImage = dryRunReport.rows.filter((row) => row.confidenceBand === requestedBand && row.alreadyHasImage === 'sim').length

  process.stdout.write(`${JSON.stringify({
    preflight: true,
    catalog,
    pdf,
    requestedConfidence: confidence,
    candidatesAvailable: eligibleRows.length,
    productsAlreadyWithImage,
    willApply: selectedRows.length,
    diagnostics: buildDiagnostics(dryRunReport.rows),
  }, null, 2)}\n`)

  if (preflightOnly) return

  const batchId = `image-test-${new Date().toISOString().replace(/[:.]/gu, '-')}-${randomUUID().slice(0, 8)}`
  const batchDirectory = join(outputRoot, batchId)
  await mkdir(batchDirectory, { recursive: true })
  const results = []
  let attempted = 0

  for (const row of selectedRows) {
    if (attempted >= MAX_APPLY_LIMIT) break
    attempted += 1
    const baseResult = {
      sku: row.skuRef,
      name: row.name,
      pdf: row.pdf,
      page: row.page,
      storagePath: null,
      productId: row.productId,
      productImageId: null,
      confidenceBand: row.confidenceBand,
    }

    if (!isEligibleCandidate(row, confidence)) {
      results.push({ ...baseResult, result: `ignored: not an unambiguous ${confidence}-confidence match` })
      continue
    }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, name, sku, images:product_images(id, storage_path)')
      .eq('id', row.productId)
      .single()

    if (productError || !product) {
      results.push({ ...baseResult, result: `error: ${productError?.message ?? 'product not found'}` })
      continue
    }
    if (normalizeSku(product.sku ?? '') !== normalizeSku(row.skuRef ?? '')) {
      results.push({ ...baseResult, result: 'ignored: product SKU changed after dry-run' })
      continue
    }
    if (product.images?.length) {
      results.push({ ...baseResult, result: 'ignored: product already has image' })
      continue
    }

    const imageBytes = await readFile(join(dryRunDirectory, row.candidateImage))
    const hash = createHash('sha256').update(imageBytes).digest('hex')
    const storagePath = `${product.id}/catalog-pdf-tests/${batchId}/${hash}.png`
    const resultWithPath = { ...baseResult, storagePath }
    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(storagePath, imageBytes, { contentType: 'image/png', cacheControl: '31536000', upsert: false })

    if (uploadError) {
      results.push({ ...resultWithPath, result: `error: storage upload failed: ${uploadError.message}` })
      continue
    }

    const { data: imagesAfterUpload, error: recheckError } = await supabase
      .from('product_images')
      .select('id')
      .eq('product_id', product.id)
      .limit(1)

    if (recheckError || imagesAfterUpload?.length) {
      const { error: cleanupError } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath])
      results.push({
        ...resultWithPath,
        result: recheckError
          ? `error: final image check failed: ${recheckError.message}${cleanupError ? `; storage cleanup failed: ${cleanupError.message}` : ''}`
          : `ignored: product received an image concurrently${cleanupError ? `; storage cleanup failed: ${cleanupError.message}` : ''}`,
      })
      continue
    }

    const { data: productImage, error: insertError } = await supabase
      .from('product_images')
      .insert({ product_id: product.id, storage_path: storagePath, alt_text: `Imagem do produto ${row.name}`, sort_order: 0 })
      .select('id')
      .single()

    if (insertError || !productImage) {
      const { error: cleanupError } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath])
      results.push({
        ...resultWithPath,
        result: `error: product_images insert failed: ${insertError?.message ?? 'missing inserted id'}${cleanupError ? `; storage cleanup failed: ${cleanupError.message}` : ''}`,
      })
      continue
    }

    results.push({ ...resultWithPath, productImageId: productImage.id, result: 'created' })
  }

  const report = {
    batchId,
    catalog,
    pdf,
    requestedConfidence: confidence,
    appliedAt: new Date().toISOString(),
    dryRunDirectory,
    requestedLimit: limit,
    absoluteLimit: MAX_APPLY_LIMIT,
    attempted,
    created: results.filter((item) => item.result === 'created').length,
    results,
  }
  await writeJson(join(batchDirectory, 'report.json'), report)
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
}

const rollbackId = readOption('--rollback')
if (rollbackId) {
  await rollbackBatch(rollbackId)
} else if (process.argv.includes('--summary')) {
  await showSummary(readOption('--csv'))
} else {
  const limit = Number(readOption('--limit'))
  const minConfidence = readOption('--min-confidence')
  const catalog = readOption('--catalog')
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_APPLY_LIMIT) throw new Error('--limit deve ser um inteiro entre 1 e 100.')
  if (!['high', 'medium'].includes(minConfidence)) throw new Error('Use --min-confidence high ou --min-confidence medium. LOW não é permitido.')
  if (!catalog) throw new Error('Informe --catalog antes de aplicar imagens.')
  await applyBatch(catalog, limit, minConfidence, readOption('--csv'), process.argv.includes('--preflight'))
}
