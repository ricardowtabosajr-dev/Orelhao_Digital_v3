-- Método Satelital (sistema de vendas da antena satelital, trazido do projeto Starlink-Vendas em 20/12/2026).
-- Tudo dele fica separado do resto do sistema, em tabelas próprias (satelital_*), e só abre com a senha de
-- gestão geral (perfil 'geral', migração 015), a mesma do Painel de Gestão.
--   satelital_config     preços, regras, tabela de planos e composição (o que antes ficava no navegador)
--   satelital_propostas  registro de cada proposta Word emitida (número, versão, cliente, valores, dados)
-- Funções (senha errada devolve {"erro":"senha"}, nunca levanta erro: regra da 012):
--   satelital_ler(senha)                         -> {"config": {chave: valor, ...}}
--   satelital_gravar(senha, chave, valor)        -> {"ok": true}
--   satelital_proposta_registrar(senha, dados)   -> {"id": ..., "versao": n}
--   satelital_propostas(senha)                   -> {"lista": [...]}  (as 300 mais recentes)
--   satelital_proposta_aprovar(senha, id, valor) -> {"ok": true}     (desconto aprovado pela diretoria)
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depois: select * from public.auditoria_senhas();

create table if not exists public.satelital_config (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.satelital_propostas (
  id bigserial primary key,
  numero text not null,
  versao int not null default 1,
  arquivo text,
  cliente text,
  cnpj text,
  municipio text,
  uf text,
  data_proposta text,
  prazo int,
  total numeric,
  status text,
  pendente boolean not null default false,
  aprovado numeric,
  aprovado_em timestamptz,
  dados jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists satelital_propostas_criado on public.satelital_propostas (criado_em desc);
create index if not exists satelital_propostas_base on public.satelital_propostas (numero, municipio, uf, data_proposta);

alter table public.satelital_config enable row level security;
alter table public.satelital_propostas enable row level security;
revoke all on public.satelital_config from anon, authenticated;
revoke all on public.satelital_propostas from anon, authenticated;

create or replace function public.satelital_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object('config', coalesce((select jsonb_object_agg(chave, valor) from public.satelital_config), '{}'::jsonb));
end $$;

create or replace function public.satelital_gravar(p_senha text, p_chave text, p_valor jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_chave not in ('config', 'oferta_tabela', 'oferta_desc', 'composicao') or p_valor is null
     or octet_length(p_valor::text) > 200000 then
    return jsonb_build_object('erro', 'dados');
  end if;
  insert into public.satelital_config (chave, valor, atualizado_em) values (p_chave, p_valor, now())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.satelital_proposta_registrar(p_senha text, p_dados jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_id bigint; v_versao int;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_dados is null or coalesce(trim(p_dados->>'numero'), '') = '' or octet_length(p_dados::text) > 3000000 then
    return jsonb_build_object('erro', 'dados');
  end if;
  select coalesce(max(versao), 0) + 1 into v_versao from public.satelital_propostas
   where numero = trim(p_dados->>'numero') and municipio is not distinct from (p_dados->>'municipio')
     and uf is not distinct from (p_dados->>'uf') and data_proposta is not distinct from (p_dados->>'data');
  insert into public.satelital_propostas (numero, versao, arquivo, cliente, cnpj, municipio, uf, data_proposta, prazo, total, status, pendente, dados)
  values (trim(p_dados->>'numero'), v_versao,
          replace(coalesce(p_dados->>'arquivo', ''), '{v}', 'v' || v_versao),
          p_dados->>'cliente', p_dados->>'cnpj', p_dados->>'municipio', p_dados->>'uf', p_dados->>'data',
          nullif(p_dados->>'prazo', '')::int, nullif(p_dados->>'total', '')::numeric, p_dados->>'status',
          coalesce((p_dados->>'pendente')::boolean, false), p_dados->'proposta')
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'versao', v_versao);
end $$;

create or replace function public.satelital_propostas(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object('lista', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p.id, 'numero', p.numero, 'versao', p.versao, 'arquivo', p.arquivo, 'cliente', p.cliente, 'cnpj', p.cnpj,
             'municipio', p.municipio, 'uf', p.uf, 'data', p.data_proposta, 'prazo', p.prazo, 'total', p.total,
             'status', p.status, 'pendente', p.pendente, 'aprovado', p.aprovado, 'aprovado_em', p.aprovado_em,
             'tabela', p.dados->'tabela', 'pedido', p.dados->'pedido', 'criado_em', p.criado_em) order by p.criado_em desc)
      from (select * from public.satelital_propostas order by criado_em desc limit 300) p), '[]'::jsonb));
end $$;

create or replace function public.satelital_proposta_aprovar(p_senha text, p_id bigint, p_valor numeric) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_valor is null or p_valor < 0 then return jsonb_build_object('erro', 'dados'); end if;
  update public.satelital_propostas
     set aprovado = round(p_valor, 2), aprovado_em = now(), pendente = false, status = 'Desconto aprovado pela diretoria'
   where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.satelital_ler(text) from public;
revoke all on function public.satelital_gravar(text, text, jsonb) from public;
revoke all on function public.satelital_proposta_registrar(text, jsonb) from public;
revoke all on function public.satelital_propostas(text) from public;
revoke all on function public.satelital_proposta_aprovar(text, bigint, numeric) from public;
grant execute on function public.satelital_ler(text) to anon, authenticated;
grant execute on function public.satelital_gravar(text, text, jsonb) to anon, authenticated;
grant execute on function public.satelital_proposta_registrar(text, jsonb) to anon, authenticated;
grant execute on function public.satelital_propostas(text) to anon, authenticated;
grant execute on function public.satelital_proposta_aprovar(text, bigint, numeric) to anon, authenticated;
