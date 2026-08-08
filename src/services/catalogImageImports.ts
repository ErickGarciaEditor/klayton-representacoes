import { encode } from 'fast-png'
import { supabase } from '../lib/supabase'

const PRODUCT_IMAGES_BUCKET = 'product-images'
const AUTO_LINK_THRESHOLD = 0.82
const AMBIGUITY_MARGIN = 0.12

type ReportKind =
  | 'linked'
  | 'ignored'
  | 'unmatched'
  | 'low_confidence'
  | 'error'

export interface CatalogImageImportReport {
  linked: number
  ignored: number
  unmatched: number
  lowConfidence: number
  errors: number
  totalCandidates: number
}

interface PositionedText {
  text: string
  x: number
  y: number
  width: number
  height: number
}

interface PositionedSku {
  sku: string
  page: number
  x: number
  y: number
}

interface PdfImageData {
  width: number
  height: number
  data: Uint8Array | Uint8ClampedArray
}

interface ImageCandidate {
  page: number
  x: number
  y: number
  width: number
  height: number
  pixels: PdfImageData
}

interface ProductRow {
  id: string
  name: string
  sku: string | null
  images: { storage_path: string }[] | null
}

interface MatchResult {
  kind: ReportKind
  sku: string | null
  product: ProductRow | null
  image: ImageCandidate
  confidence: number
  reason: string
}

interface PdfTextItem {
  str: string
  transform: number[]
  width: number
  height: number
}

interface PdfPageLike {
  getViewport: (options: { scale: number }) => { width: number; height: number }
  getTextContent: () => Promise<{ items: unknown[] }>
  getOperatorList: () => Promise<{ fnArray: number[]; argsArray: unknown[][] }>
  objs: { get: (name: string, callback?: (value: unknown) => void) => unknown }
}

function normalizeSku(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

function multiplyTransform(first: number[], second: number[]): number[] {
  return [
    first[0] * second[0] + first[2] * second[1],
    first[1] * second[0] + first[3] * second[1],
    first[0] * second[2] + first[2] * second[3],
    first[1] * second[2] + first[3] * second[3],
    first[0] * second[4] + first[2] * second[5] + first[4],
    first[1] * second[4] + first[3] * second[5] + first[5],
  ]
}

function groupTextLines(items: PositionedText[]): PositionedText[][] {
  const lines: PositionedText[][] = []
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.find((candidate) => Math.abs(candidate[0].y - item.y) <= 3)
    if (line) line.push(item)
    else lines.push([item])
  }
  return lines.map((line) => line.sort((a, b) => a.x - b.x))
}

function findSkus(items: PositionedText[], page: number): PositionedSku[] {
  const result: PositionedSku[] = []
  const pattern = /(?:ref(?:er[eê]ncia)?\.?|sku)\s*[:.-]?\s*([A-Z0-9][A-Z0-9._/-]{2,})/giu
  for (const line of groupTextLines(items)) {
    const lineText = line.map((item) => item.text).join(' ')
    for (const match of lineText.matchAll(pattern)) {
      result.push({ sku: match[1], page, x: line[0].x, y: line[0].y })
    }
  }
  return result
}

async function resolvePdfObject(page: PdfPageLike, name: string): Promise<PdfImageData | null> {
  return new Promise((resolve) => {
    const finish = (value: unknown) => {
      if (!value || typeof value !== 'object') return resolve(null)
      const image = value as Partial<PdfImageData>
      if (!image.width || !image.height || !image.data) return resolve(null)
      resolve(image as PdfImageData)
    }
    try {
      const immediate = page.objs.get(name, finish)
      if (immediate) finish(immediate)
    } catch {
      resolve(null)
    }
  })
}

async function extractPage(
  page: PdfPageLike,
  pageNumber: number,
  operations: { save: number; restore: number; transform: number; paintImageXObject: number; paintInlineImageXObject: number },
): Promise<{ skus: PositionedSku[]; images: ImageCandidate[] }> {
  const viewport = page.getViewport({ scale: 1 })
  const textContent = await page.getTextContent()
  const textItems = textContent.items
    .filter((item): item is PdfTextItem => typeof item === 'object' && item !== null && 'str' in item && 'transform' in item)
    .map((item) => ({ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height }))
  const operatorList = await page.getOperatorList()
  const stack: number[][] = []
  let transform = [1, 0, 0, 1, 0, 0]
  const images: ImageCandidate[] = []

  for (let index = 0; index < operatorList.fnArray.length; index += 1) {
    const operation = operatorList.fnArray[index]
    const args = operatorList.argsArray[index]
    if (operation === operations.save) stack.push([...transform])
    else if (operation === operations.restore) transform = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    else if (operation === operations.transform && args.length >= 6) transform = multiplyTransform(transform, args.slice(0, 6).map(Number))
    else if (operation === operations.paintImageXObject || operation === operations.paintInlineImageXObject) {
      const pixels = operation === operations.paintImageXObject && typeof args[0] === 'string'
        ? await resolvePdfObject(page, args[0])
        : (args[0] as PdfImageData | null)
      if (!pixels || pixels.width < 80 || pixels.height < 80) continue
      const width = Math.hypot(transform[0], transform[1])
      const height = Math.hypot(transform[2], transform[3])
      if (width < 24 || height < 24 || width > viewport.width * 0.72 || height > viewport.height * 0.72) continue
      images.push({ page: pageNumber, x: transform[4] + (transform[0] + transform[2]) / 2, y: transform[5] + (transform[1] + transform[3]) / 2, width, height, pixels })
    }
  }
  return { skus: findSkus(textItems, pageNumber), images }
}

function matchPage(skus: PositionedSku[], images: ImageCandidate[], products: Map<string, ProductRow>, essenceLayout: boolean): MatchResult[] {
  if (essenceLayout || (skus.length > 0 && images.length * 2 < skus.length)) {
    return images.map((image) => ({ kind: 'low_confidence', sku: null, product: null, image, confidence: 0, reason: 'Página com lista de SKUs sem imagem individual identificável.' }))
  }
  const usedImages = new Set<ImageCandidate>()
  return skus.map((sku): MatchResult => {
    const product = products.get(normalizeSku(sku.sku)) ?? null
    const ranked = images
      .filter((image) => !usedImages.has(image))
      .map((image) => {
        const horizontal = Math.abs(image.x - sku.x)
        const vertical = sku.y - image.y
        const distance = Math.hypot(horizontal * 1.35, vertical)
        const positionScore = Math.max(0, 1 - distance / 360)
        const aboveBonus = vertical < -12 ? 0 : 0.08
        return { image, score: Math.min(1, positionScore + aboveBonus) }
      })
      .sort((a, b) => b.score - a.score)
    if (!product) return { kind: 'unmatched', sku: sku.sku, product: null, image: ranked[0]?.image ?? images[0], confidence: ranked[0]?.score ?? 0, reason: 'SKU não encontrado nos produtos existentes.' }
    if (product.images && product.images.length > 0) return { kind: 'ignored', sku: sku.sku, product, image: ranked[0]?.image ?? images[0], confidence: 1, reason: 'Produto já possui imagem; nenhuma substituição foi feita.' }
    const best = ranked[0]
    const second = ranked[1]
    if (!best || best.score < AUTO_LINK_THRESHOLD || (second && best.score - second.score < AMBIGUITY_MARGIN)) {
      return { kind: 'low_confidence', sku: sku.sku, product, image: best?.image ?? images[0], confidence: best?.score ?? 0, reason: 'Posição da imagem ambígua para associação automática.' }
    }
    usedImages.add(best.image)
    return { kind: 'linked', sku: sku.sku, product, image: best.image, confidence: best.score, reason: 'SKU exato e imagem única no bloco posicional.' }
  }).filter((match) => Boolean(match.image))
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    Uint8Array.from(bytes).buffer,
  )
  return Array.from(new Uint8Array(digest)).map((value) => value.toString(16).padStart(2, '0')).join('')
}

function encodeImage(image: PdfImageData): Uint8Array {
  const pixelCount = image.width * image.height
  const channels = image.data.length / pixelCount
  if (![1, 2, 3, 4].includes(channels)) throw new Error('Formato de pixels não suportado.')
  return encode({ width: image.width, height: image.height, data: image.data, channels })
}

async function loadProducts(): Promise<Map<string, ProductRow>> {
  const rows: ProductRow[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('products').select('id, name, sku, images:product_images(storage_path)').not('sku', 'is', null).range(from, from + 999)
    if (error) throw new Error(`Não foi possível consultar os produtos: ${error.message}`)
    rows.push(...((data ?? []) as ProductRow[]))
    if (!data || data.length < 1000) break
  }
  return new Map(rows.filter((row) => row.sku).map((row) => [normalizeSku(row.sku ?? ''), row]))
}

export async function processCatalogProductImages(
  file: File,
  batchId: string,
  onProgress: (percentage: number) => void,
): Promise<CatalogImageImportReport> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url,
  ).href
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const document = await loadingTask.promise
  const products = await loadProducts()
  const report: CatalogImageImportReport = { linked: 0, ignored: 0, unmatched: 0, lowConfidence: 0, errors: 0, totalCandidates: 0 }
  const seenHashes = new Set<string>()
  const normalizedFileName = file.name.slice(0, 255)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
  const essenceLayout = normalizedFileName.includes('essencias')

  await supabase.from('import_batches').update({ status: 'processing', processing_started_at: new Date().toISOString(), processing_message: 'Extraindo imagens incorporadas e relacionando por SKU e posição.' }).eq('id', batchId)

  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber) as unknown as PdfPageLike
      const extracted = await extractPage(page, pageNumber, pdfjs.OPS)
      const matches = matchPage(extracted.skus, extracted.images, products, essenceLayout)
      report.totalCandidates += matches.length

      for (const match of matches) {
        let kind = match.kind
        let reason = match.reason
        let hash: string | null = null
        try {
          if (kind === 'linked' && match.product) {
            const png = encodeImage(match.image.pixels)
            hash = await sha256(png)
            if (seenHashes.has(hash)) {
              kind = 'ignored'
              reason = 'Imagem incorporada duplicada no mesmo PDF.'
            } else {
              seenHashes.add(hash)
              const storagePath = `${match.product.id}/pdf-${hash}.png`
              const { error: uploadError } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(storagePath, png, { contentType: 'image/png', cacheControl: '31536000', upsert: false })
              if (uploadError) {
                if (/already exists|duplicate/i.test(uploadError.message)) {
                  kind = 'ignored'
                  reason = 'Imagem idêntica já existe no Storage.'
                } else throw uploadError
              } else {
                const { error: imageError } = await supabase.from('product_images').insert({ product_id: match.product.id, storage_path: storagePath, alt_text: `Imagem do produto ${match.product.name}`, sort_order: 0 })
                if (imageError) {
                  await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath])
                  throw imageError
                }
              }
            }
          }
        } catch (error) {
          kind = 'error'
          reason = error instanceof Error ? error.message : 'Erro desconhecido ao vincular imagem.'
        }

        if (kind === 'linked') report.linked += 1
        else if (kind === 'ignored') report.ignored += 1
        else if (kind === 'unmatched') report.unmatched += 1
        else if (kind === 'low_confidence') report.lowConfidence += 1
        else report.errors += 1

        await supabase.from('import_items').insert({ batch_id: batchId, source_page: match.image.page, raw_data: { pipeline: 'product_images', result: kind, image_hash: hash, image_box: { x: match.image.x, y: match.image.y, width: match.image.width, height: match.image.height } }, extracted_sku: match.sku, matched_product_id: match.product?.id ?? null, status: kind === 'linked' ? 'approved' : kind === 'ignored' ? 'ignored' : kind === 'error' ? 'error' : 'needs_review', confidence: match.confidence, review_notes: reason, error_message: kind === 'error' ? reason : null, approved_product_id: kind === 'linked' ? match.product?.id : null })
      }
      onProgress(Math.round((pageNumber / document.numPages) * 100))
    }

    await supabase.from('import_batches').update({ status: report.lowConfidence > 0 || report.unmatched > 0 ? 'ready_for_review' : 'completed', processing_finished_at: new Date().toISOString(), processing_message: `${report.linked} vinculadas, ${report.ignored} ignoradas, ${report.unmatched} sem produto, ${report.lowConfidence} com baixa confiança e ${report.errors} erros.` }).eq('id', batchId)
    return report
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : 'Falha desconhecida no pipeline de imagens.'
    await supabase.from('import_batches').update({
      status: 'error',
      processing_finished_at: new Date().toISOString(),
      processing_message: 'O processamento de imagens não foi concluído.',
      error_message: message,
    }).eq('id', batchId)
    throw error
  } finally {
    await loadingTask.destroy()
  }
}
