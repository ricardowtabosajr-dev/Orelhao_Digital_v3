-- Painel de Gestão: o Log do telefone (migração 013) passa a abrir também com a senha de gestão
-- geral (perfil 'geral', migração 015), além da senha própria do log ('log_password').
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depende das migrações 013 e 015.

create or replace function public.telefone_log_ler(p_senha text, p_limite int default 40)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if p_senha is null or p_senha = '' or not (
    exists (select 1 from public.app_config where key = 'log_password' and value = p_senha)
    or public.gestao_perfil(p_senha) = 'geral'
  ) then
    return null;
  end if;

  return (
    with s as (
      select sessao, min(criado_em) as inicio, max(criado_em) as fim
        from public.telefone_eventos
       where criado_em > now() - interval '15 days'
       group by sessao
       order by min(criado_em) desc
       limit least(greatest(coalesce(p_limite, 40), 1), 200)
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'sessao', s.sessao,
             'inicio', s.inicio,
             'fim',    s.fim,
             'ip',     (select e.ip    from public.telefone_eventos e where e.sessao = s.sessao and e.ip    is not null order by e.id limit 1),
             'local',  (select e.local from public.telefone_eventos e where e.sessao = s.sessao and e.local is not null order by e.id limit 1),
             'eventos', (select jsonb_agg(jsonb_build_object('seq', e.seq, 't', e.t_ms, 'tipo', e.tipo, 'dados', e.dados, 'em', e.criado_em)
                                          order by e.seq nulls last, e.id)
                           from public.telefone_eventos e where e.sessao = s.sessao)
           ) order by s.inicio desc), '[]'::jsonb)
      from s
  );
end $$;

grant execute on function public.telefone_log_ler(text, int) to anon, authenticated;
