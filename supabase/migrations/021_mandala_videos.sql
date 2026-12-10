-- Vídeos oficiais da Mandala (Portfólio de Soluções): um vídeo por painel, igual para todos.
-- Os arquivos ficam no Storage do Supabase (bucket "mandala-videos", leitura pública, até 50 MB, mp4/webm).
-- Enviar e apagar exigem a senha de gestão geral (perfil 'geral', migração 015), com o freio da 012.
-- Mesmo esquema das fotos dos orelhões (migração 004): a senha libera UM arquivo por 30 minutos.
--   1. mandala_video_autorizar(painel, senha) -> devolve um código (token); senha errada: null
--   2. o site envia o arquivo para mandala-videos/<painel>/<token>.mp4 (o Storage confere o token)
--   3. mandala_video_registrar(token, caminho, título) -> o vídeo passa a aparecer no painel;
--      o arquivo anterior do painel (se havia) fica liberado para remoção e o site o apaga
-- Para tirar: mandala_video_apagar(painel, senha) devolve {"caminho": ...} e libera a remoção do arquivo.
-- Rode no SQL Editor do Supabase. Depois: select * from public.auditoria_senhas();  (tem de voltar vazio)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mandala-videos', 'mandala-videos', true, 52428800, array['video/mp4', 'video/webm'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.mandala_videos (
  painel         text primary key,              -- id do painel na Mandala (wifi, starlink, colr...)
  caminho        text not null unique,          -- caminho do arquivo no bucket "mandala-videos"
  titulo         text,
  atualizado_em  timestamptz not null default now()
);
alter table public.mandala_videos enable row level security;
drop policy if exists "mandala_videos: leitura pública" on public.mandala_videos;
create policy "mandala_videos: leitura pública" on public.mandala_videos for select using (true);

-- autorizações temporárias (sem policies: só as funções abaixo mexem)
create table if not exists public.mandala_videos_autorizacoes (
  token   uuid primary key default gen_random_uuid(),
  painel  text,                 -- envio: painel do arquivo
  caminho text,                 -- remoção: arquivo a apagar
  expira  timestamptz not null default now() + interval '30 minutes'
);
alter table public.mandala_videos_autorizacoes enable row level security;
revoke all on table public.mandala_videos_autorizacoes from anon, authenticated;

create or replace function public.mandala_video_autorizar(p_painel text, p_senha text) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_token uuid;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return null; end if;
  if coalesce(p_painel, '') !~ '^[a-z0-9]{2,30}$' then return null; end if;
  delete from public.mandala_videos_autorizacoes where expira < now();
  insert into public.mandala_videos_autorizacoes (painel) values (p_painel) returning token into v_token;
  return v_token;
end $$;

-- usada pela policy do Storage: o arquivo <painel>/<token>.<ext> só entra com token válido
create or replace function public.mandala_video_envio_permitido(p_caminho text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mandala_videos_autorizacoes a
    where a.painel is not null and a.expira > now()
      and p_caminho ~ '^[a-z0-9]{2,30}/[0-9a-f-]{36}\.(mp4|webm)$'
      and a.painel = split_part(p_caminho, '/', 1)
      and a.token::text = split_part(split_part(p_caminho, '/', 2), '.', 1)
  )
$$;

create or replace function public.mandala_video_remocao_permitida(p_caminho text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mandala_videos_autorizacoes where caminho = p_caminho and expira > now())
$$;

-- registra o vídeo enviado; devolve {"antigo": caminho do arquivo que ele substituiu, ou null}
create or replace function public.mandala_video_registrar(p_token uuid, p_caminho text, p_titulo text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_painel text; v_antigo text;
begin
  select painel into v_painel from public.mandala_videos_autorizacoes
   where token = p_token and painel is not null and expira > now();
  if v_painel is null or split_part(p_caminho, '/', 1) <> v_painel
     or split_part(split_part(p_caminho, '/', 2), '.', 1) <> p_token::text then return null; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'mandala-videos' and name = p_caminho) then return null; end if;
  select caminho into v_antigo from public.mandala_videos where painel = v_painel;
  insert into public.mandala_videos (painel, caminho, titulo, atualizado_em)
  values (v_painel, p_caminho, nullif(trim(p_titulo), ''), now())
  on conflict (painel) do update set caminho = excluded.caminho, titulo = excluded.titulo, atualizado_em = now();
  delete from public.mandala_videos_autorizacoes where token = p_token;
  if v_antigo is not null then insert into public.mandala_videos_autorizacoes (caminho) values (v_antigo); end if;
  return jsonb_build_object('antigo', v_antigo);
end $$;

-- tira o vídeo do painel; senha errada: {"erro":"senha"}
create or replace function public.mandala_video_apagar(p_painel text, p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_caminho text;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  delete from public.mandala_videos where painel = p_painel returning caminho into v_caminho;
  if v_caminho is not null then insert into public.mandala_videos_autorizacoes (caminho) values (v_caminho); end if;
  return jsonb_build_object('caminho', v_caminho);
end $$;

revoke all on function public.mandala_video_autorizar(text, text) from public;
revoke all on function public.mandala_video_registrar(uuid, text, text) from public;
revoke all on function public.mandala_video_apagar(text, text) from public;
revoke all on function public.mandala_video_envio_permitido(text) from public;
revoke all on function public.mandala_video_remocao_permitida(text) from public;
grant execute on function public.mandala_video_autorizar(text, text) to anon, authenticated;
grant execute on function public.mandala_video_registrar(uuid, text, text) to anon, authenticated;
grant execute on function public.mandala_video_apagar(text, text) to anon, authenticated;
grant execute on function public.mandala_video_envio_permitido(text) to anon, authenticated;
grant execute on function public.mandala_video_remocao_permitida(text) to anon, authenticated;

-- policies do Storage para o bucket "mandala-videos"
drop policy if exists "mandala-videos: ver" on storage.objects;
drop policy if exists "mandala-videos: enviar com token" on storage.objects;
drop policy if exists "mandala-videos: apagar liberado" on storage.objects;
create policy "mandala-videos: ver" on storage.objects for select to anon, authenticated
  using (bucket_id = 'mandala-videos');
create policy "mandala-videos: enviar com token" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'mandala-videos' and public.mandala_video_envio_permitido(name));
create policy "mandala-videos: apagar liberado" on storage.objects for delete to anon, authenticated
  using (bucket_id = 'mandala-videos' and public.mandala_video_remocao_permitida(name));
