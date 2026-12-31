-- Projeto de Conectividade: piloto automático (parte 1 de 2: banco).
-- Cria o registro das execuções do robô, deixa o robô (perfil de gestão "robo", chave longa e aleatória criada na
-- migração 036) ler a campanha e marcar os envios, e acrescenta as configurações do piloto automático.
-- O robô também lê a base de provedores do Swap COLR e coloca os próximos na fila (a fila se monta sozinha).
-- O piloto nasce DESLIGADO (auto_ligado ausente = desligado). Só uma pessoa com a senha geral liga.

create table if not exists public.conectividade_execucao (
  id bigserial primary key,
  em timestamptz not null default now(),
  origem text not null default 'robo',
  tipo text not null,
  enviados int not null default 0,
  resumo text,
  dados jsonb
);
create index if not exists conectividade_execucao_em on public.conectividade_execucao (em desc);
alter table public.conectividade_execucao enable row level security;
revoke all on public.conectividade_execucao from anon, authenticated;

create or replace function public.conectividade_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if coalesce(public.gestao_perfil(p_senha), '') not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object(
    'config', coalesce((select jsonb_object_agg(c.chave, c.valor) from public.conectividade_config c), '{}'::jsonb),
    'envios', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'cnpj', e.cnpj, 'nome', e.nome, 'email', e.email, 'email_tipo', e.email_tipo, 'status', e.status,
        'assunto', e.assunto, 'corpo', case when e.status = 'pendente' then e.corpo end, 'conversa_id', e.conversa_id, 'destino_real', e.destino_real, 'enviado_em', e.enviado_em, 'resposta_em', e.resposta_em,
        'resposta_texto', e.resposta_texto, 'classificado_em', e.classificado_em, 'classificado_por', e.classificado_por,
        'confirmacao_em', e.confirmacao_em, 'sdr_avisado_em', e.sdr_avisado_em, 'detalhe', e.detalhe, 'criado_em', e.criado_em)
        order by e.atualizado_em desc)
      from (select * from public.conectividade_envio order by atualizado_em desc limit 3000) e), '[]'::jsonb),
    'saidas', coalesce((select jsonb_agg(jsonb_build_object('email', s.email, 'cnpj', s.cnpj, 'motivo', s.motivo, 'em', s.em)) from public.conectividade_saida s), '[]'::jsonb),
    'execucoes', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'em', x.em, 'origem', x.origem, 'tipo', x.tipo, 'enviados', x.enviados, 'resumo', x.resumo, 'dados', x.dados) order by x.em desc)
      from (select * from public.conectividade_execucao order by em desc limit 60) x), '[]'::jsonb));
end $$;
revoke all on function public.conectividade_ler(text) from public, anon, authenticated;
grant execute on function public.conectividade_ler(text) to anon, authenticated;

create or replace function public.conectividade_marcar(p_senha text, p_id bigint, p_status text, p_dados jsonb, p_por text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare d jsonb := coalesce(p_dados, '{}'::jsonb); v_email text; v_cnpj text;
begin
  if coalesce(public.gestao_perfil(p_senha), '') not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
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
revoke all on function public.conectividade_marcar(text, bigint, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.conectividade_marcar(text, bigint, text, jsonb, text) to anon, authenticated;

create or replace function public.conectividade_config_gravar(p_senha text, p_chave text, p_valor jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_perfil text := coalesce(public.gestao_perfil(p_senha), '');
begin
  if v_perfil not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
  if p_valor is null or octet_length(p_valor::text) > 20000 then return jsonb_build_object('erro', 'dados'); end if;
  if v_perfil = 'robo' then
    if not (p_chave = 'auto_parada' or (p_chave = 'auto_ligado' and p_valor = 'false'::jsonb)) then
      return jsonb_build_object('erro', 'dados');
    end if;
  elsif p_chave not in ('modo_teste', 'email_teste', 'confirmacao_para', 'sdr_email', 'limite_diario', 'dias_sem_resposta', 'modelo',
                        'auto_ligado', 'auto_por_execucao', 'auto_janelas', 'notificar_para', 'auto_parada', 'auto_publico') then
    return jsonb_build_object('erro', 'dados');
  end if;
  insert into public.conectividade_config (chave, valor, atualizado_em) values (p_chave, p_valor, now())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.conectividade_config_gravar(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.conectividade_config_gravar(text, text, jsonb) to anon, authenticated;

create or replace function public.conectividade_execucao_registrar(p_senha text, p_origem text, p_tipo text, p_enviados int, p_resumo text, p_dados jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if coalesce(public.gestao_perfil(p_senha), '') not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
  insert into public.conectividade_execucao (origem, tipo, enviados, resumo, dados)
  values (left(coalesce(p_origem, 'robo'), 20), left(coalesce(p_tipo, 'execucao'), 30), greatest(0, coalesce(p_enviados, 0)), left(p_resumo, 1000),
          case when p_dados is not null and octet_length(p_dados::text) <= 20000 then p_dados end);
  delete from public.conectividade_execucao where em < now() - interval '120 days';
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.conectividade_execucao_registrar(text, text, text, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.conectividade_execucao_registrar(text, text, text, int, text, jsonb) to anon, authenticated;

-- trava: só uma execução do robô por vez (devolve true para quem pegou a vez)
create or replace function public.conectividade_robo_trava(p_senha text, p_segundos int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_n int;
begin
  if coalesce(public.gestao_perfil(p_senha), '') not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
  insert into public.conectividade_config (chave, valor, atualizado_em)
  values ('auto_trava', to_jsonb(now() + make_interval(secs => least(600, greatest(30, coalesce(p_segundos, 300))))), now())
  on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()
    where (public.conectividade_config.valor #>> '{}')::timestamptz < now();
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'vez', v_n > 0);
end $$;
revoke all on function public.conectividade_robo_trava(text, int) from public, anon, authenticated;
grant execute on function public.conectividade_robo_trava(text, int) to anon, authenticated;

-- o robô lê a base de provedores (e os e-mails digitados à mão) e coloca os próximos na fila

create or replace function public.swap_colr_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if coalesce(public.gestao_perfil(p_senha), '') not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object(
    'tups', (select b.dados from public.swap_colr_base b where b.chave = 'tups'),
    'tups_info', (select jsonb_build_object('arquivo', b.arquivo, 'por', b.por, 'em', b.atualizado_em) from public.swap_colr_base b where b.chave = 'tups'),
    'isps', (select b.dados from public.swap_colr_base b where b.chave = 'isps'),
    'marcas', coalesce((select jsonb_agg(jsonb_build_object('term', m.term, 'lat', m.lat, 'lng', m.lng, 'sv_lat', m.sv_lat, 'sv_lng', m.sv_lng,
                                                         'sv_heading', m.sv_heading, 'sv_pitch', m.sv_pitch, 'fonte', m.fonte, 'por', m.por, 'em', m.marcado_em))
                         from public.swap_colr_marca m), '[]'::jsonb));
end $$;
revoke all on function public.swap_colr_ler(text) from public, anon, authenticated;
grant execute on function public.swap_colr_ler(text) to anon, authenticated;

create or replace function public.swap_colr_email_manual_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if coalesce(public.gestao_perfil(p_senha), '') not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
  return coalesce((select jsonb_object_agg(m.cnpj, jsonb_build_object('e', m.email, 'por', m.por, 'em', m.em)) from public.swap_colr_email_manual m), '{}'::jsonb);
end $$;
revoke all on function public.swap_colr_email_manual_ler(text) from public, anon, authenticated;
grant execute on function public.swap_colr_email_manual_ler(text) to anon, authenticated;

create or replace function public.conectividade_selecionar(p_senha text, p_itens jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_novos int := 0; v_ja int := 0; v_saida int := 0; r record;
begin
  if coalesce(public.gestao_perfil(p_senha), '') not in ('geral', 'robo') then return jsonb_build_object('erro', 'senha'); end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 600 then return jsonb_build_object('erro', 'dados'); end if;
  for r in select * from jsonb_to_recordset(p_itens) as x(cnpj text, nome text, email text, email_tipo text, assunto text, corpo text) loop
    continue when r.email is null or r.cnpj is null or r.email !~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$';
    if exists (select 1 from public.conectividade_saida s where lower(s.email) = lower(r.email) or (s.cnpj is not null and s.cnpj = r.cnpj)) then
      v_saida := v_saida + 1; continue;
    end if;
    insert into public.conectividade_envio (cnpj, nome, email, email_tipo, assunto, corpo) values (r.cnpj, left(r.nome, 200), lower(left(r.email, 200)), left(r.email_tipo, 20), left(r.assunto, 300), left(r.corpo, 20000))
    on conflict (campanha, cnpj, email) do update
      set status = 'pendente', assunto = excluded.assunto, corpo = excluded.corpo, detalhe = null, atualizado_em = now(),
          enviado_em = null, destino_real = null, conversa_id = null, mensagem_id = null, resposta_em = null, resposta_texto = null,
          classificado_em = null, classificado_por = null, confirmacao_em = null, sdr_avisado_em = null
      where (public.conectividade_envio.status in ('erro', 'cancelado') and public.conectividade_envio.enviado_em is null)
         or public.conectividade_envio.detalhe = 'Enviado em modo de teste';
    if found then v_novos := v_novos + 1; else v_ja := v_ja + 1; end if;
  end loop;
  return jsonb_build_object('ok', true, 'novos', v_novos, 'ja_existiam', v_ja, 'na_lista_de_saida', v_saida);
end $$;
revoke all on function public.conectividade_selecionar(text, jsonb) from public, anon, authenticated;
grant execute on function public.conectividade_selecionar(text, jsonb) to anon, authenticated;
