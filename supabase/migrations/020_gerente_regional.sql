-- Gerentes das regionais (Gestão › Frente de Vendas): o nome aparece junto da regional, não na lista de consultores.
--   * chave = nome normalizado (minúsculas, sem acento, espaços simples); regional pode ficar vazia (ainda não definida).
--   * Leitura: gerente_regional_ler. Gravação: gerente_regional_gravar (lista inteira; quem não vier sai).
--     Senha de gestão geral (perfil 'geral', migrações 012/015). Os nomes são cadastrados pela tela
--     (Frente de Vendas › Regionalizar consultores), não ficam no repositório.
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depois: select * from public.auditoria_senhas();

create table if not exists public.gerente_regional (
  chave         text primary key,
  nome          text not null,
  regional      text check (regional in ('NNE', 'CO', 'SUL_SP', 'MG_ES_RJ')),
  atualizado_em timestamptz not null default now()
);
alter table public.gerente_regional enable row level security;  -- sem policies: só pelas funções abaixo

-- devolve null se a senha não abre; senão [{ chave, nome, regional }]
create or replace function public.gerente_regional_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('chave', g.chave, 'nome', g.nome, 'regional', g.regional) order by g.nome)
      from public.gerente_regional g
  ), '[]'::jsonb);
end;
$$;

-- grava a lista inteira [{ chave, nome, regional }]; devolve a data ou null se a senha não abre
create or replace function public.gerente_regional_gravar(p_senha text, p_lista jsonb) returns timestamptz
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  if jsonb_typeof(p_lista) is distinct from 'array' or jsonb_array_length(p_lista) > 100 then
    raise exception 'lista de gerentes inválida';
  end if;
  delete from public.gerente_regional g
   where g.chave not in (select coalesce(x ->> 'chave', '') from jsonb_array_elements(p_lista) x);
  insert into public.gerente_regional (chave, nome, regional, atualizado_em)
  select distinct on (x ->> 'chave') left(x ->> 'chave', 120), left(coalesce(nullif(x ->> 'nome', ''), x ->> 'chave'), 120),
         case when x ->> 'regional' in ('NNE', 'CO', 'SUL_SP', 'MG_ES_RJ') then x ->> 'regional' end, now()
    from jsonb_array_elements(p_lista) x
   where coalesce(x ->> 'chave', '') <> ''
  on conflict (chave) do update set nome = excluded.nome, regional = excluded.regional, atualizado_em = now();
  return now();
end;
$$;

revoke all on table public.gerente_regional from anon, authenticated;
revoke all on function public.gerente_regional_ler(text) from public;
revoke all on function public.gerente_regional_gravar(text, jsonb) from public;
grant execute on function public.gerente_regional_ler(text) to anon, authenticated;
grant execute on function public.gerente_regional_gravar(text, jsonb) to anon, authenticated;
