import { readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const sourceDirectory = resolve('catalog-source')
const files = (await readdir(sourceDirectory)).filter((name) => name.endsWith('.pdf'))
const skuPattern = /\b(?:ref(?:er[eê]ncia)?\.?|sku)\s*[:.-]?\s*([A-Z0-9][A-Z0-9._/-]{2,})/giu

for (const fileName of files) {
  const loadingTask = getDocument({ url: resolve(sourceDirectory, fileName), disableWorker: true })
  const document = await loadingTask.promise
  let textItems = 0
  let imageObjects = 0
  let pagesWithImages = 0
  const skus = new Set()

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const text = await page.getTextContent()
    const operatorList = await page.getOperatorList()
    let pageImages = 0
    textItems += text.items.length

    const pageText = text.items.filter((item) => 'str' in item).map((item) => item.str).join(' ')
    for (const match of pageText.matchAll(skuPattern)) skus.add(match[1].toUpperCase())
    for (const item of text.items) {
      if (!('str' in item)) continue
      for (const match of item.str.matchAll(skuPattern)) skus.add(match[1].toUpperCase())
    }

    for (const operation of operatorList.fnArray) {
      if (operation === OPS.paintImageXObject || operation === OPS.paintInlineImageXObject || operation === OPS.paintImageMaskXObject) pageImages += 1
    }
    imageObjects += pageImages
    if (pageImages > 0) pagesWithImages += 1
  }

  process.stdout.write(`${JSON.stringify({ fileName, pages: document.numPages, textItems, skuCount: skus.size, imageObjects, pagesWithImages })}\n`)
  await loadingTask.destroy()
}
