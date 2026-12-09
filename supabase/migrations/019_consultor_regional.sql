-- Regionalização dos consultores (Gestão › Frente de Vendas › Ação TUPs por consultor).
-- Cada consultor pertence a UMA regional; a aba mostra só os consultores da regional aberta, com
-- todas as vendas deles (inclusive municípios de outras regionais).
--   * chave = nome normalizado (minúsculas, sem acento, espaços simples), o mesmo usado na planilha.
--   * Leitura: consultor_regional_ler. Gravação: consultor_regional_gravar (lista inteira; quem
--     não vier na lista sai da tabela). Senha de gestão geral (perfil 'geral', migrações 012/015).
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depois: select * from public.auditoria_senhas();

create table if not exists public.consultor_regional (
  chave         text primary key,
  nome          text not null,
  regional      text not null check (regional in ('NNE', 'CO', 'SUL_SP', 'MG_ES_RJ')),
  atualizado_em timestamptz not null default now()
);
alter table public.consultor_regional enable row level security;  -- sem policies: só pelas funções abaixo

-- devolve null se a senha não abre; senão [{ chave, nome, regional, em }]
create or replace function public.consultor_regional_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('chave', c.chave, 'nome', c.nome, 'regional', c.regional, 'em', c.atualizado_em) order by c.nome)
      from public.consultor_regional c
  ), '[]'::jsonb);
end;
$$;

-- grava a lista inteira [{ chave, nome, regional }]; devolve a data ou null se a senha não abre
create or replace function public.consultor_regional_gravar(p_senha text, p_lista jsonb) returns timestamptz
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  if jsonb_typeof(p_lista) is distinct from 'array' or jsonb_array_length(p_lista) > 1000 then
    raise exception 'lista de consultores inválida';
  end if;
  delete from public.consultor_regional c
   where c.chave not in (select coalesce(x ->> 'chave', '') from jsonb_array_elements(p_lista) x);
  insert into public.consultor_regional (chave, nome, regional, atualizado_em)
  select distinct on (x ->> 'chave') left(x ->> 'chave', 120), left(coalesce(nullif(x ->> 'nome', ''), x ->> 'chave'), 120), x ->> 'regional', now()
    from jsonb_array_elements(p_lista) x
   where coalesce(x ->> 'chave', '') <> '' and x ->> 'regional' in ('NNE', 'CO', 'SUL_SP', 'MG_ES_RJ')
  on conflict (chave) do update set
    nome = excluded.nome, regional = excluded.regional,
    atualizado_em = case when public.consultor_regional.regional is distinct from excluded.regional
                           or public.consultor_regional.nome is distinct from excluded.nome
                         then now() else public.consultor_regional.atualizado_em end;
  return now();
end;
$$;

revoke all on table public.consultor_regional from anon, authenticated;
revoke all on function public.consultor_regional_ler(text) from public;
revoke all on function public.consultor_regional_gravar(text, jsonb) from public;
grant execute on function public.consultor_regional_ler(text) to anon, authenticated;
grant execute on function public.consultor_regional_gravar(text, jsonb) to anon, authenticated;
