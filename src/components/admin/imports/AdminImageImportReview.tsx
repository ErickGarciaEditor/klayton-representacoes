import type { Dispatch, SetStateAction } from 'react'
import type {
  ImageImportCandidate,
} from '../../../services/imageCatalogImports'
import { createEmptyImageImportCandidate } from '../../../services/imageCatalogImports'
import type { AdminSelectOption } from '../../../services/adminProducts'

interface Props {
  candidates: ImageImportCandidate[]
  brands: AdminSelectOption[]
  categories: AdminSelectOption[]
  referenceImageUrl: string
  disabled: boolean
  onChange: Dispatch<SetStateAction<ImageImportCandidate[]>>
  onConfirm: () => void
  onCancel: () => void
}

function confidenceLabel(value: number): string {
  if (value >= 0.85) return 'Alta'
  if (value >= 0.65) return 'Média'
  return 'Baixa'
}

export function AdminImageImportReview({
  candidates,
  brands,
  categories,
  referenceImageUrl,
  disabled,
  onChange,
  onConfirm,
  onCancel,
}: Props) {
  function update(id: string, patch: Partial<ImageImportCandidate>) {
    onChange((rows) => rows.map((row) => row.id === id ? { ...row, ...patch } : row))
  }

  return (
    <section className="image-import-review" aria-labelledby="image-review-title">
      <header>
        <div>
          <p className="eyebrow">Revisão obrigatória</p>
          <h2 id="image-review-title">{candidates.length} produtos encontrados</h2>
        </div>
        <span>Nada foi gravado ainda.</span>
      </header>

      {referenceImageUrl && (
        <figure className="image-import-review__reference">
          <img src={referenceImageUrl} alt="Imagem selecionada para conferência da importação" />
          <figcaption>Imagem usada somente como referência local durante esta revisão.</figcaption>
        </figure>
      )}

      {candidates.length === 0 ? (
        <div className="admin-dashboard__feedback">
          Nenhum produto foi interpretado com segurança. Use a imagem acima como referência e adicione as linhas manualmente.
        </div>
      ) : (
        <div className="image-import-review__list">
          {candidates.map((row) => (
            <article className="image-import-candidate" key={row.id}>
              <div className="image-import-candidate__heading">
                <label>
                  <input
                    type="checkbox"
                    checked={row.selected}
                    disabled={disabled || row.matchStatus !== 'new'}
                    onChange={(event) => update(row.id, { selected: event.target.checked })}
                  />
                  Importar
                </label>
                <strong className={`image-import-match image-import-match--${row.matchStatus}`}>
                  {row.matchStatus === 'new'
                    ? 'Produto novo'
                    : row.matchStatus === 'existing'
                      ? 'Existente — não será sobrescrito'
                      : 'SKU duplicado — revisar'}
                </strong>
              </div>

              <div className="image-import-candidate__fields">
                <label>
                  SKU / referência
                  <input value={row.sku.value} disabled={disabled} onChange={(event) => update(row.id, { sku: { ...row.sku, value: event.target.value } })} />
                  <small>{row.sku.origin || 'Posição não identificada'} · confiança {confidenceLabel(row.sku.confidence)}</small>
                </label>
                <label>
                  Nome do produto
                  <input value={row.name.value} disabled={disabled} onChange={(event) => update(row.id, { name: { ...row.name, value: event.target.value } })} />
                  <small>{row.name.origin || 'Posição não identificada'} · confiança {confidenceLabel(row.name.confidence)}</small>
                </label>
                <label>
                  Marca existente
                  <select value={row.brandId} disabled={disabled} onChange={(event) => update(row.id, { brandId: event.target.value, newBrandName: '' })}>
                    <option value="">Selecione</option>
                    {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
                  </select>
                </label>
                {!row.brandId && (
                  <label>
                    Criar marca na confirmação
                    <input value={row.newBrandName} disabled={disabled} placeholder={row.brand.value || 'Nome da marca'} onChange={(event) => update(row.id, { newBrandName: event.target.value })} />
                  </label>
                )}
                <label>
                  Categoria
                  <select value={row.categoryId} disabled={disabled} onChange={(event) => update(row.id, { categoryId: event.target.value })}>
                    <option value="">Selecione</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
              </div>

              <dl className="image-import-candidate__evidence">
                <div><dt>Marca lida</dt><dd>{row.brand.value || '—'}</dd></div>
                <div><dt>Categoria lida</dt><dd>{row.category.value || '—'}</dd></div>
                <div><dt>NCM</dt><dd>{row.ncm.value || '—'}</dd></div>
                <div><dt>Forma de venda</dt><dd>{row.saleUnit.value || '—'}</dd></div>
                <div><dt>Confiança geral</dt><dd>{confidenceLabel(row.confidence)}</dd></div>
              </dl>
              {(row.needsReview || row.sku.uncertain || row.name.uncertain) && (
                <p className="image-import-candidate__warning">Revisão necessária: há texto truncado, ilegível ou de baixa confiança.</p>
              )}
              {row.matchedProductName && <p className="image-import-candidate__existing">Correspondência: {row.matchedProductName}</p>}
              <button
                className="image-import-candidate__remove"
                type="button"
                disabled={disabled}
                onClick={() => onChange((rows) => rows.filter((candidate) => candidate.id !== row.id))}
              >
                Remover linha
              </button>
            </article>
          ))}
        </div>
      )}

      <button
        className="image-import-review__add"
        type="button"
        disabled={disabled}
        onClick={() => onChange((rows) => [...rows, createEmptyImageImportCandidate()])}
      >
        + Adicionar produto manualmente
      </button>

      <footer>
        <button className="button button--secondary" type="button" disabled={disabled} onClick={onCancel}>Cancelar revisão</button>
        <button className="button button--primary" type="button" disabled={disabled || !candidates.some((row) => row.selected)} onClick={onConfirm}>
          {disabled ? 'Importando…' : 'Confirmar produtos selecionados'}
        </button>
      </footer>
    </section>
  )
}
