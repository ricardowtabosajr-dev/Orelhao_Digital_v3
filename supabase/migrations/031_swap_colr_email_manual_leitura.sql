-- Corrige a leitura dos e-mails digitados à mão (030): a função era stable e dava "cannot execute DELETE in a read-only transaction"
-- porque a conferência da senha grava a contagem de tentativas. Passa a ser volatile, como swap_colr_ler.
create or replace function public.swap_colr_email_manual_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return coalesce((select jsonb_object_agg(m.cnpj, jsonb_build_object('e', m.email, 'por', m.por, 'em', m.em)) from public.swap_colr_email_manual m), '{}'::jsonb);
end $$;
revoke all on function public.swap_colr_email_manual_ler(text) from public, anon, authenticated;
grant execute on function public.swap_colr_email_manual_ler(text) to anon, authenticated;
