create table if not exists public.satelital_config_hist (
  id bigserial primary key,
  chave text not null,
  antes jsonb,
  depois jsonb,
  alterado_em timestamptz not null default now()
);
create index if not exists satelital_config_hist_em on public.satelital_config_hist (chave, alterado_em desc);
alter table public.satelital_config_hist enable row level security;
revoke all on public.satelital_config_hist from anon, authenticated;

create or replace function public.satelital_gravar(p_senha text, p_chave text, p_valor jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_antes jsonb;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_chave not in ('config', 'oferta_tabela', 'oferta_desc', 'composicao', 'oferta_promo') or p_valor is null
     or octet_length(p_valor::text) > 200000 then
    return jsonb_build_object('erro', 'dados');
  end if;
  select valor into v_antes from public.satelital_config where chave = p_chave;
  if v_antes is distinct from p_valor then
    insert into public.satelital_config_hist (chave, antes, depois) values (p_chave, v_antes, p_valor);
  end if;
  insert into public.satelital_config (chave, valor, atualizado_em) values (p_chave, p_valor, now())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.satelital_historico(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object('lista', coalesce((
    select jsonb_agg(jsonb_build_object('chave', h.chave, 'antes', h.antes, 'depois', h.depois, 'em', h.alterado_em) order by h.alterado_em desc)
      from (select * from public.satelital_config_hist order by alterado_em desc limit 200) h), '[]'::jsonb));
end $$;

create or replace function public.satelital_proposta_recusar(p_senha text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  update public.satelital_propostas
     set pendente = false, aprovado = null, aprovado_em = now(), status = 'Desconto recusado pela diretoria'
   where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.satelital_gravar(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.satelital_historico(text) from public, anon, authenticated;
revoke all on function public.satelital_proposta_recusar(text, bigint) from public, anon, authenticated;
grant execute on function public.satelital_gravar(text, text, jsonb) to anon, authenticated;
grant execute on function public.satelital_historico(text) to anon, authenticated;
grant execute on function public.satelital_proposta_recusar(text, bigint) to anon, authenticated;
