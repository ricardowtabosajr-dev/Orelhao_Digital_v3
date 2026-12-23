create table if not exists public.swap_colr_base (
  chave text primary key,
  dados jsonb not null,
  arquivo text,
  por text,
  atualizado_em timestamptz not null default now()
);
alter table public.swap_colr_base enable row level security;
revoke all on public.swap_colr_base from anon, authenticated;

create table if not exists public.swap_colr_marca (
  term text primary key,
  lat double precision not null,
  lng double precision not null,
  sv_lat double precision,
  sv_lng double precision,
  sv_heading double precision,
  sv_pitch double precision,
  fonte text,
  por text,
  marcado_em timestamptz not null default now()
);
alter table public.swap_colr_marca enable row level security;
revoke all on public.swap_colr_marca from anon, authenticated;

create or replace function public.swap_colr_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object(
    'tups', (select b.dados from public.swap_colr_base b where b.chave = 'tups'),
    'tups_info', (select jsonb_build_object('arquivo', b.arquivo, 'por', b.por, 'em', b.atualizado_em) from public.swap_colr_base b where b.chave = 'tups'),
    'isps', (select b.dados from public.swap_colr_base b where b.chave = 'isps'),
    'marcas', coalesce((select jsonb_agg(jsonb_build_object('term', m.term, 'lat', m.lat, 'lng', m.lng, 'sv_lat', m.sv_lat, 'sv_lng', m.sv_lng,
                                                         'sv_heading', m.sv_heading, 'sv_pitch', m.sv_pitch, 'fonte', m.fonte, 'por', m.por, 'em', m.marcado_em))
                         from public.swap_colr_marca m), '[]'::jsonb));
end $$;

create or replace function public.swap_colr_gravar(p_senha text, p_chave text, p_dados jsonb, p_arquivo text, p_por text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_chave not in ('tups', 'isps') or p_dados is null or jsonb_typeof(p_dados) <> 'object' then
    return jsonb_build_object('erro', 'dados');
  end if;
  insert into public.swap_colr_base (chave, dados, arquivo, por, atualizado_em)
  values (p_chave, p_dados, left(p_arquivo, 120), left(p_por, 80), now())
  on conflict (chave) do update set dados = excluded.dados, arquivo = excluded.arquivo, por = excluded.por, atualizado_em = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.swap_colr_marcar(p_senha text, p_term text, p_lat double precision, p_lng double precision,
  p_sv_lat double precision, p_sv_lng double precision, p_sv_heading double precision, p_sv_pitch double precision, p_fonte text, p_por text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if p_term !~ '^\d{10,11}$' or p_lat is null or p_lng is null or p_lat not between -34 and 6 or p_lng not between -75 and -28 then
    return jsonb_build_object('erro', 'dados');
  end if;
  insert into public.swap_colr_marca (term, lat, lng, sv_lat, sv_lng, sv_heading, sv_pitch, fonte, por, marcado_em)
  values (p_term, p_lat, p_lng, p_sv_lat, p_sv_lng, p_sv_heading, p_sv_pitch, left(p_fonte, 40), left(p_por, 80), now())
  on conflict (term) do update set lat = excluded.lat, lng = excluded.lng, sv_lat = excluded.sv_lat, sv_lng = excluded.sv_lng,
    sv_heading = excluded.sv_heading, sv_pitch = excluded.sv_pitch, fonte = excluded.fonte, por = excluded.por, marcado_em = now();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.swap_colr_ler(text) from public, anon, authenticated;
revoke all on function public.swap_colr_gravar(text, text, jsonb, text, text) from public, anon, authenticated;
revoke all on function public.swap_colr_marcar(text, text, double precision, double precision, double precision, double precision, double precision, double precision, text, text) from public, anon, authenticated;
grant execute on function public.swap_colr_ler(text) to anon, authenticated;
grant execute on function public.swap_colr_gravar(text, text, jsonb, text, text) to anon, authenticated;
grant execute on function public.swap_colr_marcar(text, text, double precision, double precision, double precision, double precision, double precision, double precision, text, text) to anon, authenticated;
