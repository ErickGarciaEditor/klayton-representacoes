# Migração do CSS — Design V2

## Regra

Migrar uma área por vez.

Após cada migração:

1. executar lint;
2. executar build;
3. testar desktop;
4. testar 390 px;
5. somente então remover estilos antigos equivalentes do global.css.

## Ordem

- [ ] Card de produto
- [ ] Grid e filtros do catálogo
- [ ] Página do catálogo
- [ ] Home
- [ ] Header público
- [ ] Sacola
- [ ] Login administrativo
- [ ] Shell administrativo
- [ ] Dashboard
- [ ] Gestão de produtos
- [ ] Pedidos
- [ ] Importações
- [ ] Formulários administrativos
- [ ] Limpeza final do global.css

## Arquivos centrais

- `design-tokens.css`: valores do sistema visual
- `design-system.css`: componentes genéricos `ds-*`
- `modules.css`: ponto central de importação
- `global.css`: legado ainda não migrado

## Proibição temporária

Não adicionar novos blocos grandes ao final de `global.css`.
Todo novo estilo deve entrar no módulo correspondente.
