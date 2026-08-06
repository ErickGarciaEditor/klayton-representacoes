import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import {
  getImportBatches,
  uploadCatalogPdf,
  type ImportBatch,
  type ImportBatchStatus,
} from '../../services/catalogImports'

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
  const { user, signOut } = useAuth()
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

  function selectFile(file: File | undefined) {
    setErrorMessage('')
    setSuccessMessage('')

    if (!file) {
      return
    }

    if (file.type !== 'application/pdf') {
      setSelectedFile(null)
      setErrorMessage('Selecione somente arquivos PDF.')
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setSelectedFile(null)
      setErrorMessage('O PDF deve ter no máximo 50 MB.')
      return
    }

    setSelectedFile(file)
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    selectFile(event.target.files?.[0])
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    selectFile(event.dataTransfer.files?.[0])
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
    setIsUploading(true)

    try {
      const batch = await uploadCatalogPdf({
        file: selectedFile,
        onProgress: setUploadProgress,
      })

      setBatches((currentBatches) => [
        batch,
        ...currentBatches,
      ])

      setSelectedFile(null)
      setSuccessMessage(
        'PDF recebido. Ele já aparece no histórico de importações.',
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

  return (
    <main className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Klayton Representações</p>
          <h1>Importar catálogo</h1>
          <p>{user?.email}</p>
        </div>

        <button
          className="button button--primary"
          type="button"
          onClick={() => void signOut()}
        >
          Sair
        </button>
      </header>

      <div className="admin-dashboard__layout">
        <aside className="admin-sidebar">
          <nav aria-label="Navegação administrativa">
            <Link
              className="admin-sidebar__link"
              to="/admin/dashboard"
            >
              Visão geral
            </Link>

            <Link
              className="admin-sidebar__link"
              to="/admin/produtos"
            >
              Produtos
            </Link>

            <Link
              className="admin-sidebar__link"
              to="/admin/produtos/novo"
            >
              Novo produto
            </Link>

            <Link
              className="admin-sidebar__link admin-sidebar__link--active"
              to="/admin/importacoes"
            >
              Importar catálogo
            </Link>

            <Link
              className="admin-sidebar__link"
              to="/admin/pedidos"
            >
              Pedidos
            </Link>
          </nav>

          <p className="admin-sidebar__note">
            Envie apenas catálogos recebidos da distribuidora.
          </p>
        </aside>

        <section className="admin-dashboard__content">
          <header className="admin-products__heading">
            <div>
              <p className="eyebrow">Catálogos da distribuidora</p>
              <h2>Enviar um novo PDF</h2>
              <p>
                Selecione o catálogo recebido da Santos Distribuidora.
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
                id="catalog-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                disabled={isUploading}
              />

              <div>
                <strong>
                  Arraste o PDF para esta área
                </strong>

                <span>ou selecione o arquivo no computador</span>
              </div>

              <label
                className="button button--secondary"
                htmlFor="catalog-pdf"
              >
                Selecionar PDF
              </label>

              <small>
                Somente PDF, com tamanho máximo de 50 MB.
              </small>
            </div>

            {selectedFile && (
              <div className="catalog-import-selected-file">
                <div>
                  <strong>{selectedFile.name}</strong>
                  <span>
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
                  <span>Enviando catálogo…</span>
                  <strong>{uploadProgress}%</strong>
                </div>

                <progress
                  value={uploadProgress}
                  max="100"
                >
                  {uploadProgress}%
                </progress>

                <small>
                  Não feche esta página enquanto o envio estiver em andamento.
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

            <div className="catalog-import-form__actions">
              <button
                className="button button--primary"
                type="submit"
                disabled={!selectedFile || isUploading}
              >
                {isUploading
                  ? `Enviando ${uploadProgress}%`
                  : 'Enviar catálogo'}
              </button>
            </div>
          </form>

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
        </section>
      </div>
    </main>
  )
}
