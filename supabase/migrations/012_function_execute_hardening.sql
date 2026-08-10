-- Klayton Representações
-- Migration 012: hardening de EXECUTE das funções expostas

begin;

-- Função administrativa sem consumidor na aplicação. Permanece disponível
-- para execução privilegiada por postgres/service role quando necessária.
revoke all on function public.promote_catalog_import() from public;
revoke all on function public.promote_catalog_import() from anon;
revoke all on function public.promote_catalog_import() from authenticated;

-- RPC do pedido público: usuários anônimos e usuários com sessão ativa devem
-- continuar conseguindo concluir o mesmo fluxo público.
revoke all on function public.submit_public_order(
  text,
  text,
  text,
  text,
  text,
  jsonb
) from public;

grant execute on function public.submit_public_order(
  text,
  text,
  text,
  text,
  text,
  jsonb
) to anon, authenticated;

-- Função acionada exclusivamente pelo trigger de histórico de pedidos.
revoke all on function public.record_order_history() from public;
revoke all on function public.record_order_history() from anon;
revoke all on function public.record_order_history() from authenticated;

commit;
