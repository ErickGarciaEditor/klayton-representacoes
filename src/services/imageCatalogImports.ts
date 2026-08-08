import { supabase } from '../lib/supabase'
import {
  createAdminBrand,
  createAdminProduct,
  getAdminProductOptions,
  getEmptyAdminProductForm,
  type AdminSelectOption,
} from './adminProducts'

export const IMAGE_IMPORT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

const DEFAULT_MAX_IMAGE_SIZE_MB = 10
const MAX_OCR_TEXT_LENGTH = 250_000
const MAX_OCR_LINES = 2_000
const MAX_OCR_LINE_LENGTH = 500
export const MAX_IMAGE_IMPORT_SIZE =
  (Number(import.meta.env.VITE_IMAGE_IMPORT_MAX_MB) ||
    DEFAULT_MAX_IMAGE_SIZE_MB) *
  1024 *
  1024

export interface ExtractedImageField {
  value: string
  confidence: number
  origin: string
  uncertain: boolean
}

export interface ImageImportCandidate {
  id: string
  sku: ExtractedImageField
  name: ExtractedImageField
  brand: ExtractedImageField
  category: ExtractedImageField
  ncm: ExtractedImageField
  saleUnit: ExtractedImageField
  confidence: number
  needsReview: boolean
  selected: boolean
  brandId: string
  categoryId: string
  newBrandName: string
  matchStatus: 'new' | 'existing' | 'duplicate'
  matchedProductId: string | null
  matchedProductName: string | null
}

interface ExistingProductRow {
  id: string
  name: string
  sku: string | null
}

export interface ImageImportAnalysis {
  candidates: ImageImportCandidate[]
  brands: AdminSelectOption[]
  categories: AdminSelectOption[]
}

export interface ImageImportResult {
  created: number
  ignored: number
  errors: string[]
}

function normalizedExtension(name: string): string {
  return name.split('.').pop()?.toLocaleLowerCase('pt-BR') ?? ''
}

function expectedMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png'
  }
  if (
    new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

export async function validateImageImportFile(file: File): Promise<void> {
  const extension = normalizedExtension(file.name)
  const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp']
  if (!allowedExtensions.includes(extension)) {
    throw new Error('Use uma imagem JPG, JPEG, PNG ou WebP.')
  }
  if (!IMAGE_IMPORT_MIME_TYPES.includes(file.type as (typeof IMAGE_IMPORT_MIME_TYPES)[number])) {
    throw new Error('O tipo informado pelo arquivo não é uma imagem permitida.')
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_IMPORT_SIZE) {
    throw new Error(
      `A imagem deve ter até ${Math.round(MAX_IMAGE_IMPORT_SIZE / 1024 / 1024)} MB.`,
    )
  }
  const detectedMime = expectedMimeFromBytes(
    new Uint8Array(await file.slice(0, 16).arrayBuffer()),
  )
  if (!detectedMime || detectedMime !== file.type) {
    throw new Error('O conteúdo da imagem não corresponde ao tipo do arquivo.')
  }
}

function normalizeField(field?: Partial<ExtractedImageField>): ExtractedImageField {
  return {
    value: typeof field?.value === 'string' ? field.value.trim() : '',
    confidence: Math.max(0, Math.min(1, Number(field?.confidence) || 0)),
    origin: typeof field?.origin === 'string' ? field.origin.trim() : '',
    uncertain: field?.uncertain !== false,
  }
}

function normalizeComparison(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase('pt-BR')
}

function matchOption(value: string, options: AdminSelectOption[]): string {
  const normalized = normalizeComparison(value)
  return options.find((option) => normalizeComparison(option.name) === normalized)?.id ?? ''
}

function field(
  value: string,
  confidence: number,
  origin: string,
): ExtractedImageField {
  return normalizeField({
    value,
    confidence,
    origin,
    uncertain: confidence < 0.85 || !value,
  })
}

function isAsciiWordCharacter(value: string | undefined): boolean {
  if (!value) return false
  const code = value.charCodeAt(0)
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95
  )
}

function removeLeadingSku(value: string, sku: string): string {
  if (!sku || sku.length > 32 || value.length < sku.length) return value

  const prefix = value.slice(0, sku.length)
  if (prefix.toUpperCase() !== sku.toUpperCase()) return value

  const hasWordBoundary =
    isAsciiWordCharacter(value[sku.length - 1]) !==
    isAsciiWordCharacter(value[sku.length])

  return hasWordBoundary ? value.slice(sku.length) : value
}

export function createEmptyImageImportCandidate(): ImageImportCandidate {
  const empty = field('', 0, 'Preenchimento manual')
  return {
    id: crypto.randomUUID(),
    sku: { ...empty },
    name: { ...empty },
    brand: { ...empty },
    category: { ...empty },
    ncm: { ...empty },
    saleUnit: { ...empty },
    confidence: 0,
    needsReview: true,
    selected: false,
    brandId: '',
    categoryId: '',
    newBrandName: '',
    matchStatus: 'new',
    matchedProductId: null,
    matchedProductName: null,
  }
}

function rowsFromOcrText(text: string, ocrConfidence: number) {
  const lines = text
    .slice(0, MAX_OCR_TEXT_LENGTH)
    .split(/\r?\n/)
    .slice(0, MAX_OCR_LINES)
    .map((line) => line.slice(0, MAX_OCR_LINE_LENGTH).replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 3)

  return lines.flatMap((line, index) => {
    const explicitSku = /(?:REF(?:ER[EÊ]NCIA)?|SKU|C[ÓO]D(?:IGO)?)\s*[.:#-]?\s*([A-Z0-9][A-Z0-9./-]{1,30})/i.exec(line)?.[1]
    const leadingSku = /^([A-Z]{1,5}[- ]?\d{2,10}|\d{3,14})\b/i.exec(line)?.[1]
    const sku = (explicitSku ?? leadingSku ?? '').replace(/\s+/g, '')
    const ncm = /(?:NCM\s*[.:#-]?\s*)?(\d{4}[. ]?\d{2}[. ]?\d{2})\b/i.exec(line)?.[1] ?? ''

    if (!sku && !ncm) return []

    const name = line
      .replace(/(?:REF(?:ER[EÊ]NCIA)?|SKU|C[ÓO]D(?:IGO)?)\s*[.:#-]?\s*[A-Z0-9][A-Z0-9./-]{1,30}/i, ' ')
    const nameWithoutLeadingSku = removeLeadingSku(name, sku)
    const normalizedName = nameWithoutLeadingSku
      .replace(/(?:NCM\s*[.:#-]?\s*)?\d{4}[. ]?\d{2}[. ]?\d{2}\b/i, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    const confidence = Math.max(0, Math.min(1, ocrConfidence / 100))
    const origin = `Linha ${index + 1} do OCR: “${line.slice(0, 100)}”`

    return [{
      sku: field(sku, confidence, origin),
      name: field(normalizedName, normalizedName ? confidence : 0, origin),
      brand: field('', 0, origin),
      category: field('', 0, origin),
      ncm: field(ncm.replace(/\D/g, ''), ncm ? confidence : 0, origin),
      saleUnit: field('', 0, origin),
      confidence,
      needsReview: true,
    }]
  })
}

export async function analyzeCatalogImage(
  file: File,
  onProgress?: (percentage: number) => void,
): Promise<ImageImportAnalysis> {
  await validateImageImportFile(file)
  onProgress?.(2)
  const options = await getAdminProductOptions()
  let normalizedRows: ReturnType<typeof rowsFromOcrText>

  try {
    const { recognize } = await import('tesseract.js')
    const recognition = await recognize(file, 'por+eng', {
      logger(message) {
        if (message.status === 'recognizing text' && typeof message.progress === 'number') {
          onProgress?.(Math.max(5, Math.round(message.progress * 95)))
        }
      },
    })
    normalizedRows = rowsFromOcrText(
      recognition.data.text,
      recognition.data.confidence,
    )
  } catch {
    normalizedRows = []
  }

  onProgress?.(100)
  const skus = [...new Set(normalizedRows.map((row) => row.sku.value).filter(Boolean))]
  const existingBySku = new Map<string, ExistingProductRow[]>()
  if (skus.length > 0) {
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, name, sku')
      .in('sku', skus)
    if (productsError) throw new Error(`Não foi possível comparar os SKUs: ${productsError.message}`)
    for (const product of (products ?? []) as ExistingProductRow[]) {
      const key = normalizeComparison(product.sku ?? '')
      existingBySku.set(key, [...(existingBySku.get(key) ?? []), product])
    }
  }
  const candidates = normalizedRows.map<ImageImportCandidate>((row) => {
    const matches = existingBySku.get(normalizeComparison(row.sku.value)) ?? []
    const matchStatus = matches.length > 1 ? 'duplicate' : matches.length === 1 ? 'existing' : 'new'
    return {
      id: crypto.randomUUID(),
      ...row,
      selected: matchStatus === 'new' && Boolean(row.sku.value && row.name.value),
      brandId: matchOption(row.brand.value, options.brands),
      categoryId: matchOption(row.category.value, options.categories),
      newBrandName: '',
      matchStatus,
      matchedProductId: matches[0]?.id ?? null,
      matchedProductName: matches[0]?.name ?? null,
    }
  })
  return { candidates, ...options }
}

export async function confirmImageCandidates(
  candidates: ImageImportCandidate[],
): Promise<ImageImportResult> {
  const selected = candidates.filter((candidate) => candidate.selected)
  const result: ImageImportResult = { created: 0, ignored: candidates.length - selected.length, errors: [] }
  for (const candidate of selected) {
    try {
      if (candidate.matchStatus !== 'new' || !candidate.sku.value.trim()) {
        result.ignored += 1
        continue
      }
      const { data: existing, error } = await supabase
        .from('products')
        .select('id')
        .eq('sku', candidate.sku.value.trim())
        .limit(2)
      if (error) throw error
      if ((existing ?? []).length > 0) {
        result.ignored += 1
        continue
      }
      let brandId = candidate.brandId
      if (!brandId && candidate.newBrandName.trim()) {
        brandId = (await createAdminBrand(candidate.newBrandName)).id
      }
      if (!candidate.name.value.trim() || !brandId || !candidate.categoryId) {
        throw new Error(`${candidate.sku.value}: informe nome, marca e categoria.`)
      }
      await createAdminProduct({
        ...getEmptyAdminProductForm(),
        name: candidate.name.value,
        sku: candidate.sku.value,
        brandId,
        categoryId: candidate.categoryId,
      })
      result.created += 1
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : `Erro no SKU ${candidate.sku.value}.`)
    }
  }
  return result
}
