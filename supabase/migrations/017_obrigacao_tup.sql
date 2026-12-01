-- Obrigação TUP (Gestão): Apresentação + Central de obrigação TUP, cópia da página do link.
-- Os DADOS (terminais, CNLs, comprovações) são internos: ficam só aqui, nunca no repositório.
--   * Abre com a senha do perfil 'obrigacao' (app_config 'gestao_senha:obrigacao') ou com a de
--     gestão geral (perfil 'geral', migração 015).
--   * Leitura: obrigacao_ler. Carga/atualização: obrigacao_gravar (botão "Atualizar dados").
--   * central_gz = dados da Central em JSON compactado (gzip) e em base64 (~0,8 MB).
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depende da migração 015.

create table if not exists public.obrigacao_tup (
  id            int primary key default 1 check (id = 1),
  apresentacao  jsonb,          -- resumo dos slides
  central_gz    text,           -- dados da Central (gzip + base64)
  arquivo       text,           -- de onde veio a última carga
  atualizado_em timestamptz
);
alter table public.obrigacao_tup enable row level security;  -- sem policies: só pelas funções abaixo

create or replace function public.obrigacao_pode(p_senha text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.gestao_perfil(p_senha) in ('obrigacao', 'geral'), false);
$$;

-- devolve null se a senha não abre; {} se ainda não houve carga
create or replace function public.obrigacao_ler(p_senha text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.obrigacao_pode(p_senha) then return null; end if;
  return coalesce((
    select jsonb_build_object('apresentacao', o.apresentacao, 'central', o.central_gz,
                              'arquivo', o.arquivo, 'atualizado_em', o.atualizado_em)
      from public.obrigacao_tup o where o.id = 1
  ), '{}'::jsonb);
end;
$$;

-- grava o que vier (o que vier null fica como está); devolve a data da gravação ou null se a senha não abre
create or replace function public.obrigacao_gravar(
  p_senha text, p_apresentacao jsonb default null, p_central text default null, p_arquivo text default null
) returns timestamptz
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.obrigacao_pode(p_senha) then return null; end if;
  if p_central is not null and (length(p_central) > 4000000 or p_central !~ '^[A-Za-z0-9+/=]+$') then
    raise exception 'dados da Central inválidos';
  end if;
  if p_apresentacao is not null and length(p_apresentacao::text) > 200000 then
    raise exception 'dados da Apresentação grandes demais';
  end if;
  insert into public.obrigacao_tup (id, apresentacao, central_gz, arquivo, atualizado_em)
  values (1, p_apresentacao, p_central, left(p_arquivo, 300), now())
  on conflict (id) do update set
    apresentacao  = coalesce(excluded.apresentacao, public.obrigacao_tup.apresentacao),
    central_gz    = coalesce(excluded.central_gz, public.obrigacao_tup.central_gz),
    arquivo       = coalesce(excluded.arquivo, public.obrigacao_tup.arquivo),
    atualizado_em = now();
  return now();
end;
$$;

revoke all on table public.obrigacao_tup from anon, authenticated;
revoke all on function public.obrigacao_pode(text) from public;
revoke all on function public.obrigacao_ler(text) from public;
revoke all on function public.obrigacao_gravar(text, jsonb, text, text) from public;
grant execute on function public.obrigacao_ler(text) to anon, authenticated;
grant execute on function public.obrigacao_gravar(text, jsonb, text, text) to anon, authenticated;
