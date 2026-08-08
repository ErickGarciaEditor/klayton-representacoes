import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react'
import { AdminShell } from '../../components/admin/AdminShell'
import { AdminImageImportReview } from '../../components/admin/imports/AdminImageImportReview'
import {
  getImportBatches,
  uploadCatalogPdf,
  validateCatalogPdfFile,
  type ImportBatch,
  type ImportBatchStatus,
} from '../../services/catalogImports'
import {
  processCatalogProductImages,
  type CatalogImageImportReport,
} from '../../services/catalogImageImports'
import {
  analyzeCatalogImage,
  confirmImageCandidates,
  MAX_IMAGE_IMPORT_SIZE,
  validateImageImportFile,
  type ImageImportCandidate,
} from '../../services/imageCatalogImports'
import type { AdminSelectOption } from '../../services/adminProducts'

type LoadingState = 'loading' | 'success' | 'error'

const statusLabels: Record<ImportBatchStatus, string> = {
  received: 'Recebido',
  processing: 'Processando',
  ready_for_review: 'Pronto para conferir',
  completed: 'Concluído',
  error: 'Erro',
}

function formatFileSize(bytes: number): string {
  const megabytes = bytes / (1024 * 1024)

  return `${megabytes.toLocaleString('pt-BR', {
    maximumFractionDigits: 1,
  })} MB`
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function AdminCatalogImports() {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null)
  const [batches, setBatches] =
    useState<ImportBatch[]>([])
  const [listStatus, setListStatus] =
    useState<LoadingState>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [processingStage, setProcessingStage] = useState<'upload' | 'images'>('upload')
  const [imageReport, setImageReport] = useState<CatalogImageImportReport | null>(null)
  const [reviewCandidates, setReviewCandidates] = useState<ImageImportCandidate[]>([])
  const [reviewBrands, setReviewBrands] = useState<AdminSelectOption[]>([])
  const [reviewCategories, setReviewCategories] = useState<AdminSelectOption[]>([])
  const [isConfirming, setIsConfirming] = useState(false)
  const [isImageReviewReady, setIsImageReviewReady] = useState(false)
  const imagePreviewUrl = useMemo(
    () => selectedFile && selectedFile.type !== 'application/pdf'
      ? URL.createObjectURL(selectedFile)
      : '',
    [selectedFile],
  )

  useEffect(() => () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl)
  }, [imagePreviewUrl])

  useEffect(() => {
    let isCurrent = true

    async function loadBatches() {
      try {
        const result = await getImportBatches()

        if (!isCurrent) {
          return
        }

        setBatches(result)
        setListStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar as importações.',
        )
        setListStatus('error')
      }
    }

    void loadBatches()

    return () => {
      isCurrent = false
    }
  }, [])

  async function selectFile(file: File | undefined) {
    setErrorMessage('')
    setSuccessMessage('')
    setReviewCandidates([])
    setIsImageReviewReady(false)

    if (!file) {
      return
    }

    const isPdf = file.type === 'application/pdf'

    if (!isPdf && !file.type.startsWith('image/')) {
      setSelectedFile(null)
      setErrorMessage('Selecione um PDF ou imagem JPG, JPEG, PNG ou WebP.')
      return
    }

    if (isPdf) {
      try {
        await validateCatalogPdfFile(file)
      } catch (error) {
        setSelectedFile(null)
        setErrorMessage(error instanceof Error ? error.message : 'PDF inválido.')
        return
      }
    } else {
      try {
        await validateImageImportFile(file)
      } catch (error) {
        setSelectedFile(null)
        setErrorMessage(error instanceof Error ? error.message : 'Imagem inválida.')
        return
      }
    }

    setSelectedFile(file)
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    void selectFile(event.target.files?.[0])
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    void selectFile(event.dataTransfer.files?.[0])
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!selectedFile || isUploading) {
      return
    }

    setErrorMessage('')
    setSuccessMessage('')
    setUploadProgress(0)
    setProcessingStage('upload')
    setImageReport(null)
    setIsUploading(true)

    try {
      if (selectedFile.type !== 'application/pdf') {
        const analysis = await analyzeCatalogImage(selectedFile, setUploadProgress)
        setReviewCandidates(analysis.candidates)
        setReviewBrands(analysis.brands)
        setReviewCategories(analysis.categories)
        setIsImageReviewReady(true)
        setSuccessMessage(
          analysis.candidates.length > 0
            ? 'Leitura concluída. Revise todos os candidatos antes de confirmar.'
            : 'Leitura concluída sem produtos legíveis.',
        )
        return
      }

      const batch = await uploadCatalogPdf({
        file: selectedFile,
        onProgress: setUploadProgress,
      })

      setProcessingStage('images')
      setUploadProgress(0)
      const report = await processCatalogProductImages(
        selectedFile,
        batch.id,
        setUploadProgress,
      )
      setImageReport(report)
      setBatches(await getImportBatches())

      setSelectedFile(null)
      setSuccessMessage(
        'PDF processado e relatório de imagens gerado.',
      )

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível enviar o catálogo.',
      )
    } finally {
      setIsUploading(false)
    }
  }

  async function handleConfirmImageImport() {
    if (isConfirming) return
    setIsConfirming(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      const result = await confirmImageCandidates(reviewCandidates)
      if (result.errors.length > 0) {
        setErrorMessage(`${result.errors.length} linha(s) falharam: ${result.errors.join(' ')}`)
      }
      setSuccessMessage(
        `${result.created} produto(s) criado(s); ${result.ignored} ignorado(s). Nenhuma imagem foi vinculada.`,
      )
      if (result.created > 0 && result.errors.length === 0) {
        setReviewCandidates([])
        setSelectedFile(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível confirmar a importação.')
    } finally {
      setIsConfirming(false)
    }
  }

  return (
    <AdminShell
      eyebrow="Catálogo"
      title="Importações"
      description="Envie catálogos em PDF ou prints para revisar produtos antes da importação."
    >
      <div className="admin-imports-page">
          <header className="admin-products__heading">
            <div>
              <p className="eyebrow">Catálogos da distribuidora</p>
              <h2>Enviar PDF ou imagem</h2>
              <p>
                Selecione um catálogo ou print do sistema da distribuidora.
              </p>
            </div>
          </header>

          <form
            className="catalog-import-form"
            onSubmit={handleSubmit}
          >
            <div
              className={`catalog-import-dropzone${
                isDragging
                  ? ' catalog-import-dropzone--dragging'
                  : ''
              }`}
              onDragEnter={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                id="catalog-file"
                type="file"
                accept="application/pdf,.pdf,image/jpeg,.jpg,.jpeg,image/png,.png,image/webp,.webp"
                onChange={handleFileChange}
                disabled={isUploading}
              />

              <div>
                <strong>
                  Arraste um PDF ou imagem para esta área
                </strong>

                <span>ou selecione o arquivo no computador</span>
              </div>

              <label
                className="button button--secondary"
                htmlFor="catalog-file"
              >
                Selecionar arquivo
              </label>

              <small>
                PDF até 100 MB; JPG, JPEG, PNG ou WebP até{' '}
                {Math.round(MAX_IMAGE_IMPORT_SIZE / 1024 / 1024)} MB.
              </small>
            </div>

            {selectedFile && (
              <div className="catalog-import-selected-file">
                <div>
                  <strong>{selectedFile.name}</strong>
                  <span>
                    {selectedFile.type || 'Tipo desconhecido'} ·{' '}
                    {formatFileSize(selectedFile.size)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => {
                    setSelectedFile(null)

                    if (fileInputRef.current) {
                      fileInputRef.current.value = ''
                    }
                  }}
                >
                  Remover
                </button>
              </div>
            )}

            {isUploading && (
              <div
                className="catalog-import-progress"
                role="status"
                aria-live="polite"
              >
                <div>
                  <span>{selectedFile?.type !== 'application/pdf' ? 'Lendo imagem e identificando produtos…' : processingStage === 'upload' ? 'Enviando catálogo…' : 'Extraindo e vinculando imagens…'}</span>
                  <strong>{uploadProgress}%</strong>
                </div>

                <progress
                  value={uploadProgress}
                  max="100"
                >
                  {uploadProgress}%
                </progress>

                <small>
                  Não feche esta página durante o processamento.
                </small>
              </div>
            )}

            {errorMessage && (
              <div
                className="admin-dashboard__feedback admin-dashboard__feedback--error"
                role="alert"
              >
                <strong>Não foi possível enviar o catálogo.</strong>
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div
                className="admin-product-form__success"
                role="status"
              >
                {successMessage}
              </div>
            )}

            {imageReport && (
              <section className="catalog-image-report" aria-labelledby="catalog-image-report-title">
                <h3 id="catalog-image-report-title">Relatório de imagens</h3>
                <dl>
                  <div><dt>Vinculadas</dt><dd>{imageReport.linked}</dd></div>
                  <div><dt>Ignoradas</dt><dd>{imageReport.ignored}</dd></div>
                  <div><dt>Sem produto</dt><dd>{imageReport.unmatched}</dd></div>
                  <div><dt>Baixa confiança</dt><dd>{imageReport.lowConfidence}</dd></div>
                  <div><dt>Erros</dt><dd>{imageReport.errors}</dd></div>
                </dl>
              </section>
            )}

            <div className="catalog-import-form__actions">
              <button
                className="button button--primary"
                type="submit"
                disabled={!selectedFile || isUploading}
              >
                {isUploading
                  ? `${processingStage === 'upload' ? 'Enviando' : 'Processando imagens'} ${uploadProgress}%`
                  : selectedFile?.type === 'application/pdf'
                    ? 'Enviar catálogo'
                    : 'Analisar imagem'}
              </button>
            </div>
          </form>

          {isImageReviewReady && selectedFile && selectedFile.type !== 'application/pdf' && (
            <AdminImageImportReview
              candidates={reviewCandidates}
              brands={reviewBrands}
              categories={reviewCategories}
              referenceImageUrl={imagePreviewUrl}
              disabled={isConfirming}
              onChange={setReviewCandidates}
              onConfirm={() => void handleConfirmImageImport()}
              onCancel={() => {
                setReviewCandidates([])
                setIsImageReviewReady(false)
                setSelectedFile(null)
                setSuccessMessage('Revisão cancelada. Nenhum dado foi gravado.')
                if (fileInputRef.current) fileInputRef.current.value = ''
              }}
            />
          )}

          <section className="catalog-import-history">
            <header>
              <div>
                <p className="eyebrow">Histórico</p>
                <h2>Catálogos enviados</h2>
              </div>

              <span>{batches.length} recentes</span>
            </header>

            {listStatus === 'loading' && (
              <div
                className="admin-dashboard__feedback"
                role="status"
              >
                Carregando histórico…
              </div>
            )}

            {listStatus === 'error' && batches.length === 0 && (
              <div
                className="admin-dashboard__feedback admin-dashboard__feedback--error"
                role="alert"
              >
                <strong>
                  Não foi possível carregar o histórico.
                </strong>
                <span>{errorMessage}</span>
              </div>
            )}

            {listStatus === 'success' &&
              batches.length === 0 && (
                <div className="admin-dashboard__feedback">
                  Nenhum catálogo foi enviado ainda.
                </div>
              )}

            {batches.length > 0 && (
              <div className="catalog-import-history__list">
                {batches.map((batch) => (
                  <article
                    className="catalog-import-batch"
                    key={batch.id}
                  >
                    <div className="catalog-import-batch__main">
                      <strong>{batch.fileName}</strong>

                      <span>
                        {batch.supplierName} ·{' '}
                        {formatFileSize(
                          batch.fileSizeBytes,
                        )}
                      </span>

                      <time dateTime={batch.createdAt}>
                        Enviado em {formatDate(batch.createdAt)}
                      </time>
                    </div>

                    <div className="catalog-import-batch__status">
                      <span
                        className={
                          `catalog-import-status ` +
                          `catalog-import-status--${batch.status}`
                        }
                      >
                        {statusLabels[batch.status]}
                      </span>

                      <small>
                        {batch.processingMessage ??
                          'Aguardando processamento.'}
                      </small>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
      </div>
    </AdminShell>
  )
}
