import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import {
  getAdminProductImages,
  removeAdminProductImage,
  reorderAdminProductImages,
  updateAdminProductImageAltText,
  uploadAdminProductImage,
  type AdminProductImage,
} from '../../services/productImages'

interface AdminProductImagesProps {
  productId: string
  productName: string
}

type LoadingState = 'loading' | 'success' | 'error'

export function AdminProductImages({
  productId,
  productName,
}: AdminProductImagesProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  const [images, setImages] = useState<AdminProductImage[]>([])
  const [status, setStatus] =
    useState<LoadingState>('loading')

  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [isUploading, setIsUploading] = useState(false)
  const [isReordering, setIsReordering] = useState(false)

  const [removingImageId, setRemovingImageId] =
    useState<string | null>(null)

  const [savingAltImageId, setSavingAltImageId] =
    useState<string | null>(null)

  const [altTextByImageId, setAltTextByImageId] =
    useState<Record<string, string>>({})

  useEffect(() => {
    let isCurrent = true

    async function loadImages() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const result =
          await getAdminProductImages(productId)

        if (!isCurrent) {
          return
        }

        setImages(result)

        setAltTextByImageId(
          Object.fromEntries(
            result.map((image) => [
              image.id,
              image.altText ?? '',
            ]),
          ),
        )

        setStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar as imagens.',
        )

        setStatus('error')
      }
    }

    void loadImages()

    return () => {
      isCurrent = false
    }
  }, [productId])

  async function handleFileSelection(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? [])

    event.target.value = ''

    if (files.length === 0 || isUploading) {
      return
    }

    setIsUploading(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const uploadedImages: AdminProductImage[] = []

      for (const file of files) {
        const uploadedImage =
          await uploadAdminProductImage(
            productId,
            productName,
            file,
          )

        uploadedImages.push(uploadedImage)
      }

      setImages((currentImages) => [
        ...currentImages,
        ...uploadedImages,
      ])

      setAltTextByImageId((currentAltTexts) => ({
        ...currentAltTexts,
        ...Object.fromEntries(
          uploadedImages.map((image) => [
            image.id,
            image.altText ?? '',
          ]),
        ),
      }))

      setSuccessMessage(
        uploadedImages.length === 1
          ? 'Imagem enviada com sucesso.'
          : `${uploadedImages.length} imagens enviadas com sucesso.`,
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível enviar a imagem.',
      )
    } finally {
      setIsUploading(false)
    }
  }

  async function persistOrder(
    nextImages: AdminProductImage[],
    successText: string,
  ) {
    if (isReordering) {
      return
    }

    setIsReordering(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await reorderAdminProductImages(
        productId,
        nextImages.map((image) => image.id),
      )

      setImages(
        nextImages.map((image, index) => ({
          ...image,
          sortOrder: index,
        })),
      )

      setSuccessMessage(successText)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível reorganizar as imagens.',
      )
    } finally {
      setIsReordering(false)
    }
  }

  async function handleMakePrimary(
    image: AdminProductImage,
  ) {
    const currentIndex = images.findIndex(
      (currentImage) => currentImage.id === image.id,
    )

    if (currentIndex <= 0) {
      return
    }

    const nextImages = [
      image,
      ...images.filter(
        (currentImage) => currentImage.id !== image.id,
      ),
    ]

    await persistOrder(
      nextImages,
      'Imagem principal atualizada.',
    )
  }

  async function handleMove(
    imageIndex: number,
    direction: 'left' | 'right',
  ) {
    const targetIndex =
      direction === 'left'
        ? imageIndex - 1
        : imageIndex + 1

    if (
      targetIndex < 0 ||
      targetIndex >= images.length
    ) {
      return
    }

    const nextImages = [...images]

    const currentImage = nextImages[imageIndex]
    const targetImage = nextImages[targetIndex]

    nextImages[imageIndex] = targetImage
    nextImages[targetIndex] = currentImage

    await persistOrder(
      nextImages,
      'Ordem das imagens atualizada.',
    )
  }

  async function handleRemove(
    image: AdminProductImage,
  ) {
    const confirmed = window.confirm(
      'Remover esta imagem do produto? Essa ação não poderá ser desfeita.',
    )

    if (!confirmed || removingImageId) {
      return
    }

    setRemovingImageId(image.id)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await removeAdminProductImage(image)

      const remainingImages = images.filter(
        (currentImage) => currentImage.id !== image.id,
      )

      setImages(remainingImages)

      setAltTextByImageId((currentAltTexts) => {
        const nextAltTexts = { ...currentAltTexts }

        delete nextAltTexts[image.id]

        return nextAltTexts
      })

      if (remainingImages.length > 0) {
        await reorderAdminProductImages(
          productId,
          remainingImages.map(
            (remainingImage) => remainingImage.id,
          ),
        )

        setImages(
          remainingImages.map(
            (remainingImage, index) => ({
              ...remainingImage,
              sortOrder: index,
            }),
          ),
        )
      }

      setSuccessMessage('Imagem removida.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível remover a imagem.',
      )
    } finally {
      setRemovingImageId(null)
    }
  }

  async function handleSaveAltText(
    image: AdminProductImage,
  ) {
    if (savingAltImageId) {
      return
    }

    setSavingAltImageId(image.id)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const altText =
        altTextByImageId[image.id] ?? ''

      await updateAdminProductImageAltText(
        image.id,
        altText,
      )

      setImages((currentImages) =>
        currentImages.map((currentImage) =>
          currentImage.id === image.id
            ? {
                ...currentImage,
                altText: altText.trim() || null,
              }
            : currentImage,
        ),
      )

      setSuccessMessage(
        'Descrição da imagem atualizada.',
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível atualizar a descrição.',
      )
    } finally {
      setSavingAltImageId(null)
    }
  }

  const hasBusyOperation =
    isUploading ||
    isReordering ||
    removingImageId !== null ||
    savingAltImageId !== null

  return (
    <section
      className="admin-product-images"
      aria-labelledby="admin-product-images-title"
    >
      <header className="admin-product-images__header">
        <div>
          <h3 id="admin-product-images-title">
            Imagens do produto
          </h3>

          <p>
            A primeira imagem é usada como imagem principal
            no catálogo.
          </p>
        </div>

        <div>
          <input
            ref={inputRef}
            className="admin-product-images__input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) =>
              void handleFileSelection(event)
            }
          />

          <button
            className="button button--secondary"
            type="button"
            disabled={hasBusyOperation}
            onClick={() => inputRef.current?.click()}
          >
            {isUploading
              ? 'Enviando…'
              : 'Selecionar imagens'}
          </button>
        </div>
      </header>

      <p className="admin-product-images__help">
        Formatos aceitos: JPG, PNG e WebP. Máximo de 5 MB
        por imagem.
      </p>

      {errorMessage && (
        <div
          className="admin-dashboard__feedback admin-dashboard__feedback--error"
          role="alert"
        >
          <strong>Ocorreu um problema.</strong>
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          className="admin-dashboard__feedback admin-dashboard__feedback--success"
          role="status"
        >
          {successMessage}
        </div>
      )}

      {status === 'loading' && (
        <div
          className="admin-dashboard__feedback"
          role="status"
        >
          Carregando imagens…
        </div>
      )}

      {status === 'success' && images.length === 0 && (
        <div className="admin-product-images__empty">
          <strong>Nenhuma imagem cadastrada.</strong>

          <p>
            Selecione uma foto para substituir o espaço
            “Imagem em preparação” no catálogo.
          </p>
        </div>
      )}

      {images.length > 0 && (
        <div className="admin-product-images__grid">
          {images.map((image, index) => (
            <article
              className="admin-product-image-card"
              key={image.id}
            >
              <div className="admin-product-image-card__preview">
                <img
                  src={image.publicUrl}
                  alt={
                    image.altText ||
                    `Imagem do produto ${productName}`
                  }
                />

                {index === 0 && (
                  <span className="admin-product-image-card__primary">
                    Imagem principal
                  </span>
                )}

                <span className="admin-product-image-card__position">
                  {index + 1} de {images.length}
                </span>
              </div>

              <div className="admin-product-image-card__content">
                <div className="admin-product-image-card__order-actions">
                  {index !== 0 && (
                    <button
                      type="button"
                      disabled={hasBusyOperation}
                      onClick={() =>
                        void handleMakePrimary(image)
                      }
                    >
                      Tornar principal
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={
                      hasBusyOperation ||
                      index === 0
                    }
                    aria-label="Mover imagem para a esquerda"
                    onClick={() =>
                      void handleMove(index, 'left')
                    }
                  >
                    ← Esquerda
                  </button>

                  <button
                    type="button"
                    disabled={
                      hasBusyOperation ||
                      index === images.length - 1
                    }
                    aria-label="Mover imagem para a direita"
                    onClick={() =>
                      void handleMove(index, 'right')
                    }
                  >
                    Direita →
                  </button>
                </div>

                <label htmlFor={`image-alt-${image.id}`}>
                  Descrição da imagem
                </label>

                <input
                  id={`image-alt-${image.id}`}
                  type="text"
                  maxLength={300}
                  value={
                    altTextByImageId[image.id] ?? ''
                  }
                  onChange={(event) =>
                    setAltTextByImageId(
                      (currentAltTexts) => ({
                        ...currentAltTexts,
                        [image.id]: event.target.value,
                      }),
                    )
                  }
                />

                <div className="admin-product-image-card__actions">
                  <button
                    type="button"
                    disabled={hasBusyOperation}
                    onClick={() =>
                      void handleSaveAltText(image)
                    }
                  >
                    {savingAltImageId === image.id
                      ? 'Salvando…'
                      : 'Salvar descrição'}
                  </button>

                  <button
                    className="admin-product-image-card__remove"
                    type="button"
                    disabled={hasBusyOperation}
                    onClick={() =>
                      void handleRemove(image)
                    }
                  >
                    {removingImageId === image.id
                      ? 'Removendo…'
                      : 'Remover'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
