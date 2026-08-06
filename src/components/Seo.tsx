import { useEffect } from 'react'

interface SeoProps {
  title: string
  description: string
  noIndex?: boolean
}

function getOrCreateMeta(
  selector: string,
  attributes: Record<string, string>,
): HTMLMetaElement {
  const existingElement =
    document.head.querySelector<HTMLMetaElement>(selector)

  if (existingElement) {
    return existingElement
  }

  const element = document.createElement('meta')

  Object.entries(attributes).forEach(([name, value]) => {
    element.setAttribute(name, value)
  })

  document.head.appendChild(element)

  return element
}

export function Seo({
  title,
  description,
  noIndex = false,
}: SeoProps) {
  useEffect(() => {
    document.title = title

    const descriptionMeta = getOrCreateMeta(
      'meta[name="description"]',
      {
        name: 'description',
      },
    )

    descriptionMeta.setAttribute('content', description)

    const robotsMeta = getOrCreateMeta(
      'meta[name="robots"]',
      {
        name: 'robots',
      },
    )

    robotsMeta.setAttribute(
      'content',
      noIndex
        ? 'noindex, nofollow'
        : 'index, follow',
    )

    const ogTitleMeta = getOrCreateMeta(
      'meta[property="og:title"]',
      {
        property: 'og:title',
      },
    )

    ogTitleMeta.setAttribute('content', title)

    const ogDescriptionMeta = getOrCreateMeta(
      'meta[property="og:description"]',
      {
        property: 'og:description',
      },
    )

    ogDescriptionMeta.setAttribute(
      'content',
      description,
    )

    const ogTypeMeta = getOrCreateMeta(
      'meta[property="og:type"]',
      {
        property: 'og:type',
      },
    )

    ogTypeMeta.setAttribute('content', 'website')
  }, [description, noIndex, title])

  return null
}
