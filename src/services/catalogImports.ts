import * as tus from 'tus-js-client'
import { supabase } from '../lib/supabase'

const BUCKET_NAME = 'catalog-imports'
const MAX_FILE_SIZE = 100 * 1024 * 1024

export type ImportBatchStatus =
  | 'received'
  | 'processing'
  | 'ready_for_review'
  | 'completed'
  | 'error'

export interface ImportBatch {
  id: string
  fileName: string
  storagePath: string
  fileSizeBytes: number
  supplierName: string
  status: ImportBatchStatus
  totalItems: number
  newItems: number
  possibleUpdates: number
  duplicateItems: number
  reviewItems: number
  errorItems: number
  processingMessage: string | null
  errorMessage: string | null
  createdAt: string
}

interface ImportBatchDatabaseRow {
  id: string
  file_name: string
  storage_path: string
  file_size_bytes: number
  supplier_name: string
  status: ImportBatchStatus
  total_items: number
  new_items: number
  possible_updates: number
  duplicate_items: number
  review_items: number
  error_items: number
  processing_message: string | null
  error_message: string | null
  created_at: string
}

interface UploadCatalogParams {
  file: File
  onProgress: (percentage: number) => void
}

function mapImportBatch(row: ImportBatchDatabaseRow): ImportBatch {
  return {
    id: row.id,
    fileName: row.file_name,
    storagePath: row.storage_path,
    fileSizeBytes: row.file_size_bytes,
    supplierName: row.supplier_name,
    status: row.status,
    totalItems: row.total_items,
    newItems: row.new_items,
    possibleUpdates: row.possible_updates,
    duplicateItems: row.duplicate_items,
    reviewItems: row.review_items,
    errorItems: row.error_items,
    processingMessage: row.processing_message,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  }
}

function validatePdf(file: File): void {
  if (file.type !== 'application/pdf') {
    throw new Error('Selecione um arquivo PDF válido.')
  }

  if (file.size <= 0) {
    throw new Error('O arquivo selecionado está vazio.')
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      'O PDF ultrapassa o limite de 100 MB. Divida o arquivo antes de enviar.',
    )
  }
}

export async function validateCatalogPdfFile(file: File): Promise<void> {
  validatePdf(file)

  if (!file.name.toLocaleLowerCase('pt-BR').endsWith('.pdf')) {
    throw new Error('A extensão do catálogo deve ser .pdf.')
  }

  const signature = new TextDecoder().decode(
    new Uint8Array(await file.slice(0, 5).arrayBuffer()),
  )

  if (signature !== '%PDF-') {
    throw new Error('O conteúdo do arquivo não corresponde a um PDF válido.')
  }
}

function sanitizeFileName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.pdf$/i, '')

  const safeName = withoutExtension
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)

  return `${safeName || 'catalogo'}.pdf`
}

function getStorageProjectId(): string {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const hostname = new URL(supabaseUrl).hostname
  const projectId = hostname.split('.')[0]

  if (!projectId) {
    throw new Error('Não foi possível identificar o projeto do Supabase.')
  }

  return projectId
}

async function uploadPdfResumable(
  file: File,
  storagePath: string,
  onProgress: (percentage: number) => void,
): Promise<void> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError || !session?.access_token) {
    throw new Error(
      'Sua sessão expirou. Entre novamente no painel administrativo.',
    )
  }

  const projectId = getStorageProjectId()

  await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint:
        `https://${projectId}.storage.supabase.co` +
        '/storage/v1/upload/resumable',
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        authorization: `Bearer ${session.access_token}`,
        'x-upsert': 'false',
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: 6 * 1024 * 1024,
      metadata: {
        bucketName: BUCKET_NAME,
        objectName: storagePath,
        contentType: 'application/pdf',
        cacheControl: '3600',
      },
      onError(error) {
        reject(
          new Error(
            `Não foi possível enviar o PDF: ${error.message}`,
          ),
        )
      },
      onProgress(bytesUploaded, bytesTotal) {
        const percentage =
          bytesTotal > 0
            ? Math.round((bytesUploaded / bytesTotal) * 100)
            : 0

        onProgress(percentage)
      },
      onSuccess() {
        onProgress(100)
        resolve()
      },
    })

    void upload.findPreviousUploads().then((previousUploads) => {
      if (previousUploads.length > 0) {
        upload.resumeFromPreviousUpload(previousUploads[0])
      }

      upload.start()
    })
  })
}

export async function uploadCatalogPdf({
  file,
  onProgress,
}: UploadCatalogParams): Promise<ImportBatch> {
  validatePdf(file)

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    throw new Error(
      'Não foi possível confirmar o usuário administrativo.',
    )
  }

  const safeFileName = sanitizeFileName(file.name)
  const currentDate = new Date()
    .toISOString()
    .slice(0, 10)

  const storagePath =
    `${user.id}/${currentDate}/` +
    `${crypto.randomUUID()}-${safeFileName}`

  await uploadPdfResumable(
    file,
    storagePath,
    onProgress,
  )

  const { data, error } = await supabase
    .from('import_batches')
    .insert({
      file_name: file.name,
      storage_path: storagePath,
      file_size_bytes: file.size,
      mime_type: file.type,
      supplier_name: 'Santos Distribuidora',
      status: 'received',
      processing_message:
        'Catálogo recebido e aguardando processamento.',
      created_by: user.id,
    })
    .select(`
      id,
      file_name,
      storage_path,
      file_size_bytes,
      supplier_name,
      status,
      total_items,
      new_items,
      possible_updates,
      duplicate_items,
      review_items,
      error_items,
      processing_message,
      error_message,
      created_at
    `)
    .single()

  if (error) {
    await supabase.storage
      .from(BUCKET_NAME)
      .remove([storagePath])

    throw new Error(
      `O PDF foi enviado, mas o lote não pôde ser registrado: ${error.message}`,
    )
  }

  return mapImportBatch(data as ImportBatchDatabaseRow)
}

export async function getImportBatches(): Promise<ImportBatch[]> {
  const { data, error } = await supabase
    .from('import_batches')
    .select(`
      id,
      file_name,
      storage_path,
      file_size_bytes,
      supplier_name,
      status,
      total_items,
      new_items,
      possible_updates,
      duplicate_items,
      review_items,
      error_items,
      processing_message,
      error_message,
      created_at
    `)
    .order('created_at', { ascending: false })
    .limit(30)

  if (error) {
    throw new Error(
      `Não foi possível carregar as importações: ${error.message}`,
    )
  }

  return ((data ?? []) as ImportBatchDatabaseRow[])
    .map(mapImportBatch)
}
