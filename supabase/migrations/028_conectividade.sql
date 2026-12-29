-- Projeto de Conectividade (23/12/2026): campanha de e-mail para os provedores (ISP).
-- Guarda quem foi escolhido, o que foi enviado, o que respondeu e o que falta fazer (aviso ao SDR em 3 dias úteis).
-- Nada aqui envia e-mail: o envio e a leitura da caixa são feitos pelo servidor do sistema.
-- Todas as funções seguem a regra de senhas do projeto: senha errada devolve {"erro":"senha"} e nunca levanta erro.
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depois: select * from public.auditoria_senhas();

create table if not exists public.conectividade_envio (
  id bigserial primary key,
  campanha text not null default 'projeto-conectividade',
  cnpj text not null,
  nome text not null,
  email text not null,
  email_tipo text,
  status text not null default 'pendente'
    check (status in ('pendente','enviado','respondeu','positivo','negativo','sem_resposta','removido','invalido','erro','cancelado')),
  assunto text,
  corpo text,
  destino_real text,
  conversa_id text,
  mensagem_id text,
  enviado_em timestamptz,
  resposta_em timestamptz,
  resposta_texto text,
  classificado_em timestamptz,
  classificado_por text,
  confirmacao_em timestamptz,
  sdr_avisado_em timestamptz,
  detalhe text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (campanha, cnpj, email)
);
create index if not exists conectividade_envio_status on public.conectividade_envio (campanha, status);
create index if not exists conectividade_envio_conversa on public.conectividade_envio (conversa_id);
alter table public.conectividade_envio enable row level security;
revoke all on public.conectividade_envio from anon, authenticated;

create table if not exists public.conectividade_saida (
  email text primary key,
  cnpj text,
  motivo text,
  em timestamptz not null default now()
);
alter table public.conectividade_saida enable row level security;
revoke all on public.conectividade_saida from anon, authenticated;

create table if not exists public.conectividade_evento (
  id bigserial primary key,
  envio_id bigint references public.conectividade_envio (id) on delete cascade,
  tipo text not null,
  detalhe jsonb,
  em timestamptz not null default now()
);
create index if not exists conectividade_evento_envio on public.conectividade_evento (envio_id, em desc);
alter table public.conectividade_evento enable row level security;
revoke all on public.conectividade_evento from anon, authenticated;

create table if not exists public.conectividade_config (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);
alter table public.conectividade_config enable row level security;
revoke all on public.conectividade_config from anon, authenticated;

insert into public.conectividade_config (chave, valor) values
  ('modo_teste', 'true'::jsonb),
  ('limite_diario', '25'::jsonb),
  ('dias_sem_resposta', '3'::jsonb)
on conflict (chave) do nothing;

create or replace function public.conectividade_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object(
    'config', coalesce((select jsonb_object_agg(c.chave, c.valor) from public.conectividade_config c), '{}'::jsonb),
    'envios', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'cnpj', e.cnpj, 'nome', e.nome, 'email', e.email, 'email_tipo', e.email_tipo, 'status', e.status,
        'assunto', e.assunto, 'corpo', case when e.status = 'pendente' then e.corpo end, 'destino_real', e.destino_real, 'enviado_em', e.enviado_em, 'resposta_em', e.resposta_em,
        'resposta_texto', e.resposta_texto, 'classificado_em', e.classificado_em, 'classificado_por', e.classificado_por,
        'confirmacao_em', e.confirmacao_em, 'sdr_avisado_em', e.sdr_avisado_em, 'detalhe', e.detalhe, 'criado_em', e.criado_em)
        order by e.atualizado_em desc)
      from (select * from public.conectividade_envio order by atualizado_em desc limit 3000) e), '[]'::jsonb),
    'saidas', coalesce((select jsonb_agg(jsonb_build_object('email', s.email, 'cnpj', s.cnpj, 'motivo', s.motivo, 'em', s.em)) from public.conectividade_saida s), '[]'::jsonb));
end $$;

create or replace function public.conectividade_config_gravar(p_senha text, p_chave text, p_valor jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_chave not in ('modo_teste', 'email_teste', 'confirmacao_para', 'sdr_email', 'limite_diario', 'dias_sem_resposta', 'modelo')
     or p_valor is null or octet_length(p_valor::text) > 20000 then
    return jsonb_build_object('erro', 'dados');
  end if;
  insert into public.conectividade_config (chave, valor, atualizado_em) values (p_chave, p_valor, now())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.conectividade_selecionar(p_senha text, p_itens jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_novos int := 0; v_ja int := 0; v_saida int := 0; r record;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 600 then return jsonb_build_object('erro', 'dados'); end if;
  for r in select * from jsonb_to_recordset(p_itens) as x(cnpj text, nome text, email text, email_tipo text, assunto text, corpo text) loop
    continue when r.email is null or r.cnpj is null or r.email !~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$';
    if exists (select 1 from public.conectividade_saida s where lower(s.email) = lower(r.email) or (s.cnpj is not null and s.cnpj = r.cnpj)) then
      v_saida := v_saida + 1; continue;
    end if;
    insert into public.conectividade_envio (cnpj, nome, email, email_tipo, assunto, corpo) values (r.cnpj, left(r.nome, 200), lower(left(r.email, 200)), left(r.email_tipo, 20), left(r.assunto, 300), left(r.corpo, 20000))
    on conflict (campanha, cnpj, email) do nothing;
    if found then v_novos := v_novos + 1; else v_ja := v_ja + 1; end if;
  end loop;
  return jsonb_build_object('ok', true, 'novos', v_novos, 'ja_existiam', v_ja, 'na_lista_de_saida', v_saida);
end $$;

create or replace function public.conectividade_marcar(p_senha text, p_id bigint, p_status text, p_dados jsonb, p_por text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare d jsonb := coalesce(p_dados, '{}'::jsonb); v_email text; v_cnpj text;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_status not in ('pendente','enviado','respondeu','positivo','negativo','sem_resposta','removido','invalido','erro','cancelado') then
    return jsonb_build_object('erro', 'dados');
  end if;
  update public.conectividade_envio e set
    status = p_status,
    assunto = coalesce(left(d->>'assunto', 300), e.assunto),
    corpo = coalesce(left(d->>'corpo', 20000), e.corpo),
    destino_real = coalesce(left(d->>'destino_real', 200), e.destino_real),
    conversa_id = coalesce(left(d->>'conversa_id', 300), e.conversa_id),
    mensagem_id = coalesce(left(d->>'mensagem_id', 300), e.mensagem_id),
    resposta_texto = coalesce(left(d->>'resposta_texto', 4000), e.resposta_texto),
    detalhe = coalesce(left(d->>'detalhe', 500), e.detalhe),
    enviado_em = case when p_status = 'enviado' then now() else e.enviado_em end,
    resposta_em = case when p_status in ('respondeu') then coalesce(e.resposta_em, now()) else e.resposta_em end,
    classificado_em = case when p_status in ('positivo','negativo') and e.status is distinct from p_status then now() else e.classificado_em end,
    classificado_por = case when p_status in ('positivo','negativo') and e.status is distinct from p_status then left(p_por, 80) else e.classificado_por end,
    confirmacao_em = case when (d->>'confirmacao') = 'true' then now() else e.confirmacao_em end,
    sdr_avisado_em = case when p_status = 'sem_resposta' or (d->>'sdr') = 'true' then now() else e.sdr_avisado_em end,
    atualizado_em = now()
  where e.id = p_id
  returning e.email, e.cnpj into v_email, v_cnpj;
  if not found then return jsonb_build_object('erro', 'dados'); end if;
  if p_status = 'removido' then
    insert into public.conectividade_saida (email, cnpj, motivo) values (lower(v_email), v_cnpj, left(coalesce(d->>'detalhe', 'pediu para sair'), 200))
    on conflict (email) do nothing;
  end if;
  insert into public.conectividade_evento (envio_id, tipo, detalhe) values (p_id, p_status, jsonb_build_object('por', left(p_por, 80)));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.conectividade_saida_registrar(p_senha text, p_email text, p_cnpj text, p_motivo text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_email is null or p_email !~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then return jsonb_build_object('erro', 'dados'); end if;
  insert into public.conectividade_saida (email, cnpj, motivo) values (lower(left(p_email, 200)), left(p_cnpj, 20), left(p_motivo, 200))
  on conflict (email) do nothing;
  update public.conectividade_envio set status = 'removido', atualizado_em = now() where lower(email) = lower(p_email) and status in ('pendente');
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.conectividade_ler(text) from public, anon, authenticated;
revoke all on function public.conectividade_config_gravar(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.conectividade_selecionar(text, jsonb) from public, anon, authenticated;
revoke all on function public.conectividade_marcar(text, bigint, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.conectividade_saida_registrar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.conectividade_ler(text) to anon, authenticated;
grant execute on function public.conectividade_config_gravar(text, text, jsonb) to anon, authenticated;
grant execute on function public.conectividade_selecionar(text, jsonb) to anon, authenticated;
grant execute on function public.conectividade_marcar(text, bigint, text, jsonb, text) to anon, authenticated;
grant execute on function public.conectividade_saida_registrar(text, text, text, text) to anon, authenticated;
