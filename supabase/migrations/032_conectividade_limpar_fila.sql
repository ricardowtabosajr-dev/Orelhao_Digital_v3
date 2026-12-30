-- Projeto de Conectividade: "Limpar fila" apaga de uma vez os envios que ainda estão pendentes (nunca saíram).
-- Apaga em vez de marcar como cancelado, para o mesmo provedor poder voltar à fila depois (a fila ignora quem já existe).
-- Quem já foi enviado, respondeu ou foi classificado não é tocado. Os eventos do envio saem junto (on delete cascade).
create or replace function public.conectividade_limpar_fila(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_n int;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  delete from public.conectividade_envio where status = 'pendente';
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'removidos', v_n);
end $$;
revoke all on function public.conectividade_limpar_fila(text) from public, anon, authenticated;
grant execute on function public.conectividade_limpar_fila(text) to anon, authenticated;
