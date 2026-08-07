const steps = [
  {
    number: '01',
    title: 'Encontre',
    description:
      'Pesquise pelo nome, marca, categoria ou referência.',
  },
  {
    number: '02',
    title: 'Selecione',
    description:
      'Adicione os produtos e ajuste as quantidades.',
  },
  {
    number: '03',
    title: 'Envie',
    description:
      'Finalize a solicitação e converse pelo WhatsApp.',
  },
]

export function HomeProcessSection() {
  return (
    <section
      className="home-process-v2"
      id="como-comprar"
      aria-labelledby="home-process-title"
    >
      <div className="ds-container">
        <header className="home-section-heading">
          <div>
            <p className="ds-kicker">
              Compra simplificada
            </p>

            <h2 id="home-process-title">
              Do catálogo ao atendimento em três passos.
            </h2>
          </div>
        </header>

        <ol className="home-process-v2__list">
          {steps.map((step) => (
            <li key={step.number}>
              <span aria-hidden="true">
                {step.number}
              </span>

              <div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
