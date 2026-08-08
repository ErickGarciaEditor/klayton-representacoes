import {
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  createAdminBrand,
  type AdminSelectOption,
} from '../../../services/adminProducts'

interface AdminBrandFieldProps {
  brands: AdminSelectOption[]
  value: string
  onBrandsChange: (brands: AdminSelectOption[]) => void
  onChange: (brandId: string) => void
}

const CREATE_BRAND_VALUE = '__create_brand__'

export function AdminBrandField({
  brands,
  value,
  onBrandsChange,
  onChange,
}: AdminBrandFieldProps) {
  const selectRef = useRef<HTMLSelectElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  function openDialog() {
    setName('')
    setErrorMessage('')
    dialogRef.current?.showModal()
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }

  function closeDialog() {
    if (!isSaving) dialogRef.current?.close()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return

    setIsSaving(true)
    setErrorMessage('')

    try {
      const brand = await createAdminBrand(name)
      const nextBrands = brands.some((item) => item.id === brand.id)
        ? brands
        : [...brands, brand].sort((first, second) =>
            first.name.localeCompare(second.name, 'pt-BR'),
          )

      onBrandsChange(nextBrands)
      onChange(brand.id)
      dialogRef.current?.close()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Não foi possível criar a marca.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="admin-field">
      <label htmlFor="product-brand">Marca</label>
      <select
        ref={selectRef}
        id="product-brand"
        required
        value={value}
        onChange={(event) => {
          if (event.target.value === CREATE_BRAND_VALUE) {
            openDialog()
            return
          }
          onChange(event.target.value)
        }}
      >
        <option value="">Selecione uma marca</option>
        {brands.map((brand) => (
          <option key={brand.id} value={brand.id}>{brand.name}</option>
        ))}
        <option value={CREATE_BRAND_VALUE}>+ Criar nova marca</option>
      </select>

      <dialog
        ref={dialogRef}
        className="admin-brand-dialog"
        aria-labelledby="admin-brand-dialog-title"
        onCancel={(event) => {
          if (isSaving) event.preventDefault()
        }}
        onClose={() => selectRef.current?.focus()}
      >
        <form method="dialog" onSubmit={(event) => void handleSubmit(event)}>
          <header>
            <h2 id="admin-brand-dialog-title">Criar nova marca</h2>
            <button type="button" aria-label="Fechar" disabled={isSaving} onClick={closeDialog}>×</button>
          </header>
          <div className="admin-field">
            <label htmlFor="new-brand-name">Nome da marca</label>
            <input
              ref={inputRef}
              id="new-brand-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              autoComplete="organization"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          {errorMessage && <p className="admin-brand-dialog__error" role="alert">{errorMessage}</p>}
          <footer>
            <button className="button button--secondary" type="button" disabled={isSaving} onClick={closeDialog}>Cancelar</button>
            <button className="button button--primary" type="submit" disabled={isSaving}>{isSaving ? 'Salvando…' : 'Salvar marca'}</button>
          </footer>
        </form>
      </dialog>
    </div>
  )
}
