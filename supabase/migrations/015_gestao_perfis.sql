-- Botão "Gestão" (Administração): a senha digitada decide qual painel abre.
--   * senha da Ação TUPs (sdr_password, migração 008)       → perfil 'acao'  (painel Ação TUPs)
--   * senha cadastrada como 'gestao_senha:geral' no app_config → perfil 'geral' (Uso do sistema)
--   * novos perfis no futuro: outra linha 'gestao_senha:<perfil>' no app_config + a tela no sistema.
-- As senhas NÃO ficam neste arquivo (o repositório é público): são cadastradas à parte no SQL Editor.
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima).

-- qual perfil a senha abre (null = senha errada)
create or replace function public.gestao_perfil(p_senha text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when coalesce(p_senha, '') = '' then null
    else coalesce(
      (select substr(c.key, 14) from public.app_config c
        where c.key like 'gestao\_senha:%' and c.value = p_senha order by c.key limit 1),
      case when public.sdr_senha_ok(p_senha) then 'acao' end)
  end;
$$;

-- Uso do sistema (migração 014): agora só com a senha de gestão geral
create or replace function public.uso_ler(p_senha text, p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'a', e.aparelho, 's', e.sessao, 'tp', e.tipo, 'uf', e.uf, 'mun', e.municipio, 'd', e.dados,
             'ip', e.ip, 'iu', e.ip_uf, 'ic', e.ip_cidade, 'em', e.criado_em) order by e.criado_em desc)
    from (select * from public.uso_eventos
           where criado_em > now() - make_interval(days => least(greatest(coalesce(p_dias, 30), 1), 180))
           order by criado_em desc limit 20000) e
  ), '[]'::jsonb);
end;
$$;

-- a planilha da Ação TUPs para o cruzamento do Uso do sistema (só leitura, senha de gestão geral)
create or replace function public.uso_planilha(p_senha text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.gestao_perfil(p_senha) = 'geral'
    then (select jsonb_build_object('dados', l.dados) from public.acao_tups_leitura l where l.id = 1) end;
$$;

revoke all on function public.gestao_perfil(text) from public;
revoke all on function public.uso_ler(text, int) from public;
revoke all on function public.uso_planilha(text) from public;
grant execute on function public.gestao_perfil(text) to anon, authenticated;
grant execute on function public.uso_ler(text, int) to anon, authenticated;
grant execute on function public.uso_planilha(text) to anon, authenticated;
