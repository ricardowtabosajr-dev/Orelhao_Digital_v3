-- Uso do sistema (mapa): registro silencioso do que é consultado — abertura, estado, município,
-- orelhão e funções da Administração —, para o painel "Uso do sistema" (Administração) cruzar
-- com a planilha da Ação TUPs e mostrar o consultor provável. Não pede login nem muda o mapa.
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima).
--
-- * Gravação: só pela função uso_gravar (chamada pela rota /api/uso-log), com limite de tamanho
--   e de quantidade. Ninguém lê a tabela pela chave pública (RLS sem policies).
-- * Leitura: só pela função uso_ler, com a mesma senha da Ação TUPs (sdr_password, migração 008).
-- * IP gravado mascarado (ex.: 177.32.x.x); estado/cidade aproximados pela rede (Vercel).
-- * Registros com mais de 180 dias são apagados sozinhos.

create table if not exists public.uso_eventos (
  id         bigserial primary key,
  aparelho   text not null,              -- código anônimo guardado no navegador (sem nome)
  sessao     text not null,              -- uma sessão = uma abertura do mapa
  tipo       text not null,              -- abertura | estado | regiao | municipio | orelhao | busca | admin
  uf         text,                       -- UF consultada no mapa
  municipio  text,                       -- município consultado no mapa
  dados      jsonb,
  ip         text,                       -- mascarado
  ip_uf      text,                       -- UF aproximada de onde a pessoa acessa
  ip_cidade  text,                       -- cidade aproximada de onde a pessoa acessa
  criado_em  timestamptz not null default now()
);
create index if not exists uso_eventos_criado_idx on public.uso_eventos (criado_em desc);
create index if not exists uso_eventos_aparelho_idx on public.uso_eventos (aparelho, criado_em desc);
alter table public.uso_eventos enable row level security;  -- sem policies: inacessível via API pública

-- Grava um lote de eventos. Devolve quantos gravou (0 = recusado).
create or replace function public.uso_gravar(
  p_aparelho text, p_sessao text, p_eventos jsonb,
  p_ip text default null, p_ip_uf text default null, p_ip_cidade text default null
) returns int
language plpgsql volatile security definer set search_path = public as $$
declare
  v_n     int;
  v_total int;
begin
  if p_aparelho is null or p_aparelho !~ '^[A-Za-z0-9-]{8,64}$' then return 0; end if;
  if p_sessao is null or p_sessao !~ '^[A-Za-z0-9-]{8,64}$' then return 0; end if;
  if p_eventos is null or jsonb_typeof(p_eventos) <> 'array' then return 0; end if;
  v_n := jsonb_array_length(p_eventos);
  if v_n = 0 or v_n > 50 then return 0; end if;

  -- no máximo 3000 eventos por aparelho em 24 h (evita enxurrada)
  select count(*) into v_total from public.uso_eventos
   where aparelho = p_aparelho and criado_em > now() - interval '24 hours';
  if v_total + v_n > 3000 then return 0; end if;

  -- limpeza ocasional do que passou de 180 dias
  if random() < 0.02 then
    delete from public.uso_eventos where criado_em < now() - interval '180 days';
  end if;

  insert into public.uso_eventos (aparelho, sessao, tipo, uf, municipio, dados, ip, ip_uf, ip_cidade, criado_em)
  select p_aparelho, p_sessao,
         left(coalesce(nullif(x->>'tipo', ''), '?'), 30),
         nullif(left(upper(coalesce(x->>'uf', '')), 2), ''),
         nullif(left(coalesce(x->>'municipio', ''), 80), ''),
         case
           when x->'dados' is null or jsonb_typeof(x->'dados') = 'null' then null
           when length((x->'dados')::text) <= 1000 then x->'dados'
           else jsonb_build_object('cortado', left((x->'dados')::text, 1000))
         end,
         left(p_ip, 64), nullif(left(upper(coalesce(p_ip_uf, '')), 2), ''), left(p_ip_cidade, 80),
         -- "idade" = há quantos ms o evento aconteceu no navegador (o envio é em lotes)
         now() - make_interval(secs => least(greatest(coalesce(case when x->>'idade' ~ '^[0-9]{1,9}$' then (x->>'idade')::int end, 0), 0), 600000) / 1000.0)
  from jsonb_array_elements(p_eventos) x;
  return v_n;
end;
$$;

-- Lê os eventos dos últimos p_dias (mais novos primeiro), com a senha da Ação TUPs.
-- Devolve null se a senha estiver errada.
create or replace function public.uso_ler(p_senha text, p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.sdr_senha_ok(p_senha) then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'a', e.aparelho, 's', e.sessao, 'tp', e.tipo, 'uf', e.uf, 'mun', e.municipio, 'd', e.dados,
             'ip', e.ip, 'iu', e.ip_uf, 'ic', e.ip_cidade, 'em', e.criado_em) order by e.criado_em desc)
    from (select * from public.uso_eventos
           where criado_em > now() - make_interval(days => least(greatest(coalesce(p_dias, 30), 1), 180))
           order by criado_em desc limit 20000) e
  ), '[]'::jsonb);
end;
$$;

revoke all on table public.uso_eventos from anon, authenticated;
revoke all on function public.uso_gravar(text, text, jsonb, text, text, text) from public;
revoke all on function public.uso_ler(text, int) from public;
grant execute on function public.uso_gravar(text, text, jsonb, text, text, text) to anon, authenticated;
grant execute on function public.uso_ler(text, int) to anon, authenticated;
