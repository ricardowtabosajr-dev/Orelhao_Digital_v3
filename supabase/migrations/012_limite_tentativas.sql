-- Limite de tentativas de senha (anti força-bruta) para TODAS as funções com senha.
-- Conta os erros por IP + grupo de senha; depois de muitos erros numa janela curta, bloqueia
-- aquele IP naquele grupo por um tempo. Acerto zera a contagem daquele IP.
-- Parâmetros: 8 erros em 10 min -> bloqueia 15 min.
--
-- Grupos (coluna "chave" da contagem):
--   * 'edit_password' -> edição do orelhão, posição e fotos
--   * 'sdr_password'  -> Ação TUPs e Ferramenta SDR
--   * 'gestao'        -> botão Gestão (todos os perfis), Uso do sistema, Obrigação TUP, Log do telefone
--
-- IMPORTANTE: um erro levantado (raise) desfaz tudo o que a função gravou, inclusive a contagem.
-- Por isso, com senha errada, as funções daqui DEVOLVEM um valor (null / false / {"erro":"senha"})
-- em vez de levantar erro — só assim o erro fica contado. Só o bloqueio levanta erro
-- ("Muitas tentativas"), e nesse caso não há nada a gravar.
--
-- Rode no SQL Editor do Supabase (pode rodar por cima). Depende das migrações 008, 009, 013, 015, 016 e 017.

-- ===== contagem e freio =====

create table if not exists public.tentativas_senha (
  ip             text not null,
  chave          text not null,
  erros          int  not null default 0,
  janela_inicio  timestamptz not null default now(),
  bloqueado_ate  timestamptz,
  atualizado_em  timestamptz not null default now(),
  primary key (ip, chave)
);
alter table public.tentativas_senha enable row level security;  -- sem policies: só as funções mexem nela

-- IP de quem chamou. Conferido no Supabase de verdade (01/12/2026):
--   * cf-connecting-ip: posto pela Cloudflare; quem tenta forjar é recusado (403) -> confiável
--   * x-forwarded-for: o visitante escreve o começo; só o ÚLTIMO item é o real -> reserva
--   * x-real-ip: não chega
create or replace function public.cliente_ip() returns text
language plpgsql stable security definer set search_path = public as $$
declare
  h  json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip text;
begin
  ip := nullif(btrim(h ->> 'cf-connecting-ip'), '');
  if ip is null then ip := nullif(btrim(regexp_replace(coalesce(h ->> 'x-forwarded-for', ''), '^.*,', '')), ''); end if;
  return coalesce(left(ip, 64), 'sem-ip');
end $$;

-- O freio: recebe o grupo e se a senha conferiu.
-- Bloqueado -> levanta "Muitas tentativas" (mesmo com a senha certa).
-- Certa -> zera a contagem e devolve true. Errada -> conta o erro e devolve false.
create or replace function public.senha_freio(p_chave text, p_ok boolean) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_ip        text     := public.cliente_ip();
  v_bloqueado timestamptz;
  v_limite    int      := 8;
  v_janela    interval := interval '10 minutes';
  v_bloqueio  interval := interval '15 minutes';
begin
  delete from public.tentativas_senha where atualizado_em < now() - (v_janela + v_bloqueio + interval '1 hour');

  select bloqueado_ate into v_bloqueado from public.tentativas_senha where ip = v_ip and chave = p_chave;
  if v_bloqueado is not null and v_bloqueado > now() then
    raise exception 'Muitas tentativas. Tente novamente em alguns minutos.' using errcode = '28000';
  end if;

  if coalesce(p_ok, false) then
    delete from public.tentativas_senha where ip = v_ip and chave = p_chave;
    return true;
  end if;

  insert into public.tentativas_senha as t (ip, chave, erros, janela_inicio, atualizado_em)
  values (v_ip, p_chave, 1, now(), now())
  on conflict (ip, chave) do update set
    erros         = case when t.janela_inicio < now() - v_janela then 1 else t.erros + 1 end,
    janela_inicio = case when t.janela_inicio < now() - v_janela then now() else t.janela_inicio end,
    bloqueado_ate = case
                      when t.janela_inicio < now() - v_janela then null
                      when t.erros + 1 >= v_limite then now() + v_bloqueio
                      else t.bloqueado_ate end,
    atualizado_em = now();
  return false;
end $$;

-- Atalho: confere a senha de uma linha do app_config com o freio.
create or replace function public.senha_valida(p_chave text, p_senha text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  return public.senha_freio(p_chave,
    coalesce(p_senha, '') <> '' and p_senha is not distinct from (select value from public.app_config where key = p_chave));
end $$;

-- internas: no Supabase toda função nova já nasce liberada para anon/authenticated,
-- então é preciso tirar de todos (senão qualquer um zeraria a própria contagem)
revoke all on function public.cliente_ip() from public, anon, authenticated;
revoke all on function public.senha_freio(text, boolean) from public, anon, authenticated;
revoke all on function public.senha_valida(text, text) from public, anon, authenticated;
revoke all on table public.tentativas_senha from anon, authenticated;

-- funções internas das migrações 008, 009 e 017 que ficaram abertas à chave pública
-- (o "revoke ... from public" de lá não tira a liberação automática do Supabase; conferido em 01/12/2026):
--   sdr_exige_senha  -> deixava testar senhas sem limite (levanta erro, o erro não fica contado)
--   sdr_registro_json -> devolvia o registro do SDR de um município SEM senha
revoke all on function public.sdr_exige_senha(text) from public, anon, authenticated;
revoke all on function public.sdr_senha_ok(text) from public, anon, authenticated;
revoke all on function public.sdr_registro_json(text) from public, anon, authenticated;
revoke all on function public.obrigacao_pode(text) from public, anon, authenticated;

-- ===== edição do orelhão, posição e fotos (002, 003, 004): só troca a linha da senha =====

create or replace function public.atualizar_posicao(
  p_id bigint, p_lat double precision, p_lng double precision, p_senha text
) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.senha_valida('edit_password', p_senha) then
    return false;
  end if;
  if p_lat not between -35 and 6 or p_lng not between -75 and -32 then
    raise exception 'Coordenadas fora do Brasil';
  end if;
  update public.orelhoes
     set lat = p_lat, lng = p_lng, origem = 'original',
         origem_desc = 'Posição corrigida manualmente (Street View)'
   where id = p_id;
  return found;
end $$;

create or replace function public.atualizar_orelhao(
  p_id bigint,
  p_senha text,
  p_lat double precision default null,
  p_lng double precision default null,
  p_cod_localidade text default null,
  p_cod_ibge text default null,
  p_status text default null,
  p_cod_tup text default null
) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_antes jsonb;
begin
  if not public.senha_valida('edit_password', p_senha) then
    return false;
  end if;
  if p_lat is not null and (p_lng is null or p_lat not between -35 and 6 or p_lng not between -75 and -32) then
    raise exception 'Coordenadas fora do Brasil';
  end if;

  select to_jsonb(o) - 'geom' into v_antes from public.orelhoes o where id = p_id;
  if v_antes is null then return false; end if;

  update public.orelhoes set
    cod_localidade = nullif(trim(p_cod_localidade), ''),
    cod_ibge       = nullif(trim(p_cod_ibge), ''),
    status         = nullif(trim(p_status), ''),
    cod_tup        = nullif(trim(p_cod_tup), ''),
    lat            = coalesce(p_lat, lat),
    lng            = coalesce(p_lng, lng),
    origem         = case when p_lat is not null then 'original' else origem end,
    origem_desc    = case when p_lat is not null then 'Posição corrigida manualmente' else origem_desc end
  where id = p_id;

  insert into public.orelhoes_historico (orelhao_id, antes, depois)
  select p_id, v_antes, to_jsonb(o) - 'geom' from public.orelhoes o where id = p_id;

  return true;
end $$;

create or replace function public.autorizar_foto(p_id bigint, p_senha text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_token uuid;
begin
  if not public.senha_valida('edit_password', p_senha) then return null; end if;
  if not exists (select 1 from public.orelhoes where id = p_id) then return null; end if;
  delete from public.fotos_autorizacoes where expira < now();
  insert into public.fotos_autorizacoes (orelhao_id) values (p_id) returning token into v_token;
  return v_token;
end $$;

create or replace function public.apagar_foto(p_foto_id bigint, p_senha text) returns text
language plpgsql security definer set search_path = public as $$
declare v_caminho text;
begin
  if not public.senha_valida('edit_password', p_senha) then return null; end if;
  delete from public.orelhoes_fotos where id = p_foto_id returning caminho into v_caminho;
  if v_caminho is not null then insert into public.fotos_autorizacoes (caminho) values (v_caminho); end if;
  return v_caminho;
end $$;

-- ===== Ação TUPs (008) e Ferramenta SDR (009) =====
-- Senha errada: devolve null / false / {"erro":"senha"} em vez de levantar erro (para o erro ficar contado).

create or replace function public.sdr_senha_ok(p_senha text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  return public.senha_valida('sdr_password', p_senha);
end $$;

alter function public.acao_tups_entrar(text) volatile;
alter function public.sdr_exige_senha(text) volatile;

create or replace function public.acao_tups_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.sdr_senha_ok(p_senha) then return jsonb_build_object('erro', 'senha'); end if;
  return (select jsonb_build_object('dados', dados, 'atualizado_por', atualizado_por, 'arquivo', arquivo,
                                    'gravado_em', gravado_em, 'tem_anterior', anterior is not null)
            from public.acao_tups_leitura where id = 1);
end $$;

create or replace function public.acao_tups_gravar(p_senha text, p_dados jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare agora timestamptz := now();
begin
  if not public.sdr_senha_ok(p_senha) then return null; end if;
  if p_dados is null or jsonb_typeof(p_dados -> 'municipios') <> 'array' then raise exception 'leitura inválida'; end if;
  insert into public.acao_tups_leitura (id, dados, atualizado_por, arquivo, gravado_em, anterior)
  values (1, p_dados, p_dados ->> 'atualizadoPor', p_dados ->> 'arquivo', agora, null)
  on conflict (id) do update
    set anterior = public.acao_tups_leitura.dados,
        dados = excluded.dados, atualizado_por = excluded.atualizado_por,
        arquivo = excluded.arquivo, gravado_em = excluded.gravado_em;
  return agora;
end $$;

create or replace function public.acao_tups_desfazer(p_senha text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.sdr_senha_ok(p_senha) then return null; end if;
  update public.acao_tups_leitura
     set dados = anterior, anterior = dados, atualizado_por = anterior ->> 'atualizadoPor',
         arquivo = anterior ->> 'arquivo', gravado_em = now()
   where id = 1 and anterior is not null;
  return found;
end $$;

create or replace function public.sdr_ler(p_senha text, p_desde timestamptz default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.sdr_senha_ok(p_senha) then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object(
    'agora', now(),
    'registros', coalesce((select jsonb_agg(public.sdr_registro_json(r.chave)) from public.sdr_registros r
                            where p_desde is null or r.atualizado_em > p_desde), '[]'::jsonb),
    'atendentes', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'papel', papel) order by nome) from public.sdr_atendentes), '[]'::jsonb));
end $$;

create or replace function public.sdr_entrar(p_senha text, p_nome text, p_papel text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.sdr_senha_ok(p_senha) then return false; end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'informe o nome'; end if;
  insert into public.sdr_atendentes (nome, papel, visto_em) values (trim(p_nome), case when p_papel = 'consultor' then 'consultor' else 'sdr' end, now())
  on conflict (nome) do update set papel = excluded.papel, visto_em = now();
  return true;
end $$;

create or replace function public.sdr_salvar(p_senha text, p_chave text, p_uf text, p_municipio text, p_campos jsonb,
                                             p_atendente text, p_status text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare atual public.sdr_registros;
begin
  if not public.sdr_senha_ok(p_senha) then return jsonb_build_object('erro', 'senha'); end if;
  if coalesce(trim(p_atendente), '') = '' then raise exception 'informe quem está pesquisando'; end if;
  if p_status is not null and p_status not in ('retorno', 'sem_contato', 'agenda', 'sem_interesse', 'interessante', 'retornar') then
    raise exception 'situação inválida';
  end if;
  select * into atual from public.sdr_registros where chave = p_chave;
  insert into public.sdr_registros (chave, uf, municipio, dados, status, atendente, atualizado_em)
  values (p_chave, upper(p_uf), p_municipio, coalesce(p_campos, '{}'::jsonb), p_status, p_atendente, now())
  on conflict (chave) do update
    set dados = public.sdr_registros.dados || coalesce(p_campos, '{}'::jsonb),
        status = coalesce(p_status, public.sdr_registros.status),
        atendente = p_atendente, atualizado_em = now();
  if atual.chave is not null and p_status is null and coalesce(atual.atendente, '') <> p_atendente then
    insert into public.sdr_acoes (chave, tipo, status, atendente) values (p_chave, 'pesquisa', 'nota', p_atendente);
  end if;
  if p_status is not null and p_status is distinct from atual.status then
    insert into public.sdr_acoes (chave, tipo, status, atendente) values (p_chave, 'status', p_status, p_atendente);
  end if;
  return public.sdr_registro_json(p_chave);
end $$;

create or replace function public.sdr_desfazer(p_senha text, p_acao bigint, p_atendente text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not public.sdr_senha_ok(p_senha) then return jsonb_build_object('erro', 'senha'); end if;
  update public.sdr_acoes set desfeita = true where id = p_acao returning chave into k;
  if k is null then raise exception 'ação não encontrada'; end if;
  update public.sdr_registros
     set status = (select status from public.sdr_acoes where chave = k and tipo = 'status' and not desfeita order by em desc limit 1),
         atendente = p_atendente, atualizado_em = now()
   where chave = k;
  return public.sdr_registro_json(k);
end $$;

create or replace function public.sdr_importar(p_senha text, p_estado jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare k text; r jsonb; a jsonb; n integer := 0;
begin
  if not public.sdr_senha_ok(p_senha) then return null; end if;
  for k, r in select * from jsonb_each(coalesce(p_estado -> 'contatos', '{}'::jsonb)) loop
    insert into public.sdr_registros (chave, uf, municipio, dados, status, atendente, atualizado_em)
    values (k, upper(r ->> 'uf'), r ->> 'mun',
            (r - 'mun' - 'uf' - 'acoes' - 'status' - 'atendente' - 'atualizadoEm' - 'contatoEm' - 'pesquisaEm'),
            nullif(r ->> 'status', ''), r ->> 'atendente', coalesce((r ->> 'atualizadoEm')::timestamptz, now()))
    on conflict (chave) do nothing;
    if found then
      n := n + 1;
      for a in select * from jsonb_array_elements(coalesce(r -> 'acoes', '[]'::jsonb)) loop
        insert into public.sdr_acoes (chave, em, tipo, status, atendente)
        values (k, (a ->> 'em')::timestamptz, coalesce(a ->> 'tipo', 'status'), a ->> 'status', a ->> 'atendente');
      end loop;
    end if;
  end loop;
  insert into public.sdr_atendentes (nome) select trim(x) from jsonb_array_elements_text(coalesce(p_estado -> 'atendentes', '[]'::jsonb)) x
   where trim(x) <> '' on conflict (nome) do nothing;
  return n;
end $$;

-- ===== Gestão (015, 016, 017): um único freio, grupo 'gestao' =====

-- qual perfil a senha abre (null = senha errada); conta o erro uma vez só
create or replace function public.gestao_perfil(p_senha text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare v_perfil text;
begin
  if coalesce(p_senha, '') = '' then return null; end if;
  select substr(c.key, 14) into v_perfil from public.app_config c
   where c.key like 'gestao\_senha:%' and c.value = p_senha order by c.key limit 1;
  if v_perfil is null and p_senha is not distinct from (select value from public.app_config where key = 'sdr_password') then
    v_perfil := 'acao';
  end if;
  if not public.senha_freio('gestao', v_perfil is not null) then return null; end if;
  return v_perfil;
end $$;

alter function public.uso_ler(text, int) volatile;
alter function public.uso_planilha(text) volatile;
alter function public.obrigacao_pode(text) volatile;
alter function public.obrigacao_ler(text) volatile;

-- Log do telefone: senha própria do log ou de gestão geral, contadas juntas no grupo 'gestao'
create or replace function public.telefone_log_ler(p_senha text, p_limite int default 40)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_ok boolean;
begin
  if coalesce(p_senha, '') = '' then return null; end if;
  v_ok := exists (select 1 from public.app_config where key = 'log_password' and value = p_senha)
       or exists (select 1 from public.app_config where key = 'gestao_senha:geral' and value = p_senha);
  if not public.senha_freio('gestao', v_ok) then return null; end if;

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

-- ===== auditoria: a regra vale para as senhas que vierem =====
-- Lista toda função que foge da regra. Rode no SQL Editor depois de qualquer migração nova:
--   select * from public.auditoria_senhas();      (vazio = tudo dentro da regra)
create or replace function public.auditoria_senhas()
returns table (funcao text, problema text)
language sql stable security definer set search_path = public as $$
  select p.proname::text,
         case
           when 'p_senha' = any (p.proargnames) and p.prosrc !~ '(senha_valida|senha_freio|sdr_senha_ok|gestao_perfil|obrigacao_pode)'
             then 'recebe senha mas não passa pelo freio'
           when p.prosrc ~* 'app_config' and p.prosrc ~* '(password|senha)'
             then 'confere senha direto no app_config (use senha_valida)'
           else 'levanta erro com senha errada (o erro não fica contado; devolva null/false)'
         end
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname not in ('senha_valida', 'senha_freio', 'gestao_perfil', 'telefone_log_ler', 'auditoria_senhas')
     and (   ('p_senha' = any (p.proargnames) and p.prosrc !~ '(senha_valida|senha_freio|sdr_senha_ok|gestao_perfil|obrigacao_pode)')
          or (p.prosrc ~* 'app_config' and p.prosrc ~* '(password|senha)')
          or ('p_senha' = any (p.proargnames) and p.proname <> 'sdr_exige_senha' and p.prosrc ~* 'senha incorreta'))
   order by 1;
$$;
revoke all on function public.auditoria_senhas() from public, anon, authenticated;
