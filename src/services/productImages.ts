import { supabase } from '../lib/supabase'

const PRODUCT_IMAGES_BUCKET = 'product-images'
const MAX_IMAGE_SIZE_IN_BYTES = 5 * 1024 * 1024

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

export interface AdminProductImage {
  id: string
  productId: string
  storagePath: string
  publicUrl: string
  altText: string | null
  sortOrder: number
  createdAt: string
}

interface ProductImageDatabaseRow {
  id: string
  product_id: string
  storage_path: string
  alt_text: string | null
  sort_order: number
  created_at: string
}

function getPublicImageUrl(storagePath: string): string {
  const { data } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(storagePath)

  return data.publicUrl
}

function mapProductImage(
  row: ProductImageDatabaseRow,
): AdminProductImage {
  return {
    id: row.id,
    productId: row.product_id,
    storagePath: row.storage_path,
    publicUrl: getPublicImageUrl(row.storage_path),
    altText: row.alt_text,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  }
}

function getFileExtension(file: File): string {
  const extensionsByMimeType: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  }

  return extensionsByMimeType[file.type] ?? 'jpg'
}

export function validateAdminProductImageFile(file: File): void {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      'Formato não permitido. Envie uma imagem JPG, PNG ou WebP.',
    )
  }

  if (file.size <= 0) {
    throw new Error('O arquivo selecionado está vazio.')
  }

  if (file.size > MAX_IMAGE_SIZE_IN_BYTES) {
    throw new Error(
      'A imagem deve ter no máximo 5 MB.',
    )
  }
}

async function getNextSortOrder(
  productId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from('product_images')
    .select('sort_order')
    .eq('product_id', productId)
    .order('sort_order', {
      ascending: false,
    })
    .limit(1)

  if (error) {
    throw new Error(
      `Não foi possível preparar a imagem: ${error.message}`,
    )
  }

  const highestSortOrder = data?.[0]?.sort_order

  return typeof highestSortOrder === 'number'
    ? highestSortOrder + 1
    : 0
}

export async function getAdminProductImages(
  productId: string,
): Promise<AdminProductImage[]> {
  const { data, error } = await supabase
    .from('product_images')
    .select(`
      id,
      product_id,
      storage_path,
      alt_text,
      sort_order,
      created_at
    `)
    .eq('product_id', productId)
    .order('sort_order', {
      ascending: true,
    })
    .order('created_at', {
      ascending: true,
    })

  if (error) {
    throw new Error(
      `Não foi possível carregar as imagens: ${error.message}`,
    )
  }

  return (
    (data ?? []) as ProductImageDatabaseRow[]
  ).map(mapProductImage)
}

export async function uploadAdminProductImage(
  productId: string,
  productName: string,
  file: File,
): Promise<AdminProductImage> {
  validateAdminProductImageFile(file)

  const extension = getFileExtension(file)
  const storagePath =
    `${productId}/${crypto.randomUUID()}.${extension}`

  const sortOrder = await getNextSortOrder(productId)

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    })

  if (uploadError) {
    throw new Error(
      `Não foi possível enviar a imagem: ${uploadError.message}`,
    )
  }

  const altText = `Imagem do produto ${productName.trim()}`

  const { data, error: insertError } = await supabase
    .from('product_images')
    .insert({
      product_id: productId,
      storage_path: storagePath,
      alt_text: altText,
      sort_order: sortOrder,
    })
    .select(`
      id,
      product_id,
      storage_path,
      alt_text,
      sort_order,
      created_at
    `)
    .single()

  if (insertError) {
    await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .remove([storagePath])

    throw new Error(
      `A imagem foi enviada, mas não pôde ser associada ao produto: ${insertError.message}`,
    )
  }

  return mapProductImage(
    data as ProductImageDatabaseRow,
  )
}

export async function removeAdminProductImage(
  image: AdminProductImage,
): Promise<void> {
  const { error: storageError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .remove([image.storagePath])

  if (storageError) {
    throw new Error(
      `Não foi possível remover o arquivo: ${storageError.message}`,
    )
  }

  const { error: databaseError } = await supabase
    .from('product_images')
    .delete()
    .eq('id', image.id)
    .eq('product_id', image.productId)

  if (databaseError) {
    throw new Error(
      `O arquivo foi removido, mas o registro não pôde ser apagado: ${databaseError.message}`,
    )
  }
}

export async function updateAdminProductImageAltText(
  imageId: string,
  altTextInput: string,
): Promise<void> {
  const altText = altTextInput
    .trim()
    .slice(0, 300)

  const { error } = await supabase
    .from('product_images')
    .update({
      alt_text: altText || null,
    })
    .eq('id', imageId)

  if (error) {
    throw new Error(
      `Não foi possível atualizar a descrição da imagem: ${error.message}`,
    )
  }
}

export async function reorderAdminProductImages(
  productId: string,
  orderedImageIds: string[],
): Promise<void> {
  if (orderedImageIds.length === 0) {
    return
  }

  const updates = orderedImageIds.map(
    async (imageId, sortOrder) => {
      const { error } = await supabase
        .from('product_images')
        .update({
          sort_order: sortOrder,
        })
        .eq('id', imageId)
        .eq('product_id', productId)

      if (error) {
        throw new Error(error.message)
      }
    },
  )

  try {
    await Promise.all(updates)
  } catch (error) {
    throw new Error(
      `Não foi possível reorganizar as imagens: ${
        error instanceof Error
          ? error.message
          : 'erro desconhecido'
      }`,
      {
        cause: error,
      },
    )
  }
}
