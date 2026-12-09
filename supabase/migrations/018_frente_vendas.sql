-- Frente de Vendas (Gestão): municípios, orelhões, localidades e clientes de carteira por regional,
-- vindo da página orelhao-digital.pages.dev/frente-vendas (planilha "municipios-orelhoes-carteira").
-- Os DADOS (principalmente quem é cliente de carteira) são internos: ficam só aqui, nunca no repositório.
--   * Abre com a senha de gestão geral (perfil 'geral', migração 015; freio de tentativas da 012).
--   * Leitura: vendas_ler. Carga/atualização: vendas_gravar (botão "Atualizar dados" da tela).
--   * dados = { origem, planilha, itens: [[uf, regional, município, cnpj, orelhões, carteira 0/1, [localidades]]] }
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depende das migrações 012 e 015.
-- Depois: select * from public.auditoria_senhas();  (tem de voltar vazio)

create table if not exists public.frente_vendas (
  id            int primary key default 1 check (id = 1),
  dados         jsonb,
  arquivo       text,
  atualizado_em timestamptz
);
alter table public.frente_vendas enable row level security;  -- sem policies: só pelas funções abaixo

-- devolve null se a senha não abre; {} se ainda não houve carga
create or replace function public.vendas_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  return coalesce((
    select jsonb_build_object('dados', v.dados, 'arquivo', v.arquivo, 'atualizado_em', v.atualizado_em)
      from public.frente_vendas v where v.id = 1
  ), '{}'::jsonb);
end;
$$;

-- grava a carga inteira; devolve a data da gravação ou null se a senha não abre
create or replace function public.vendas_gravar(p_senha text, p_dados jsonb, p_arquivo text default null)
returns timestamptz
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  if p_dados is null or jsonb_typeof(p_dados -> 'itens') is distinct from 'array'
     or jsonb_array_length(p_dados -> 'itens') = 0 or length(p_dados::text) > 5000000 then
    raise exception 'dados da Frente de Vendas inválidos';
  end if;
  insert into public.frente_vendas (id, dados, arquivo, atualizado_em)
  values (1, p_dados, left(p_arquivo, 300), now())
  on conflict (id) do update set dados = excluded.dados, arquivo = excluded.arquivo, atualizado_em = now();
  return now();
end;
$$;

revoke all on table public.frente_vendas from anon, authenticated;
revoke all on function public.vendas_ler(text) from public;
revoke all on function public.vendas_gravar(text, jsonb, text) from public;
grant execute on function public.vendas_ler(text) to anon, authenticated;
grant execute on function public.vendas_gravar(text, jsonb, text) to anon, authenticated;
