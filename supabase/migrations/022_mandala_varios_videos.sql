-- Vários vídeos por painel da Mandala (até 6), cada um com título e ordem. Continua a migração 021.
-- O vídeo que já existe em cada painel vira o nº 1. Na Mandala, o painel mostra "Assistir vídeos (N)" e uma faixa
-- "◀ 2 de 3 · título ▶"; o vídeo seguinte nunca começa sozinho.
--   envio:    mandala_video_autorizar (igual à 021) -> upload -> mandala_video_registrar (agora ACRESCENTA, não troca)
--   tirar:    mandala_video_apagar(id, senha)            -> {"caminho": ...}  (antes era por painel)
--   ordem:    mandala_video_ordenar(painel, ids, senha) -> {"ok": true}
--   título:   mandala_video_titulo(id, título, senha)   -> {"ok": true}
-- Senha errada: {"erro":"senha"} (nunca levanta erro, regra da 012).
-- Rode no SQL Editor do Supabase. Depois: select * from public.auditoria_senhas();  (tem de voltar vazio)

alter table public.mandala_videos add column if not exists id uuid not null default gen_random_uuid();
alter table public.mandala_videos add column if not exists ordem int not null default 1;
alter table public.mandala_videos drop constraint if exists mandala_videos_pkey;
alter table public.mandala_videos add primary key (id);
create index if not exists mandala_videos_painel_ordem on public.mandala_videos (painel, ordem);

-- o Storage só aceita o arquivo se o painel ainda tem menos de 6 vídeos
create or replace function public.mandala_video_envio_permitido(p_caminho text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mandala_videos_autorizacoes a
    where a.painel is not null and a.expira > now()
      and p_caminho ~ '^[a-z0-9]{2,30}/[0-9a-f-]{36}\.(mp4|webm)$'
      and a.painel = split_part(p_caminho, '/', 1)
      and a.token::text = split_part(split_part(p_caminho, '/', 2), '.', 1)
      and (select count(*) from public.mandala_videos v where v.painel = a.painel) < 6
  )
$$;

-- registra o vídeo enviado no fim da lista do painel; devolve {"id": ...} (null se o token não vale ou já há 6)
create or replace function public.mandala_video_registrar(p_token uuid, p_caminho text, p_titulo text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_painel text; v_id uuid;
begin
  select painel into v_painel from public.mandala_videos_autorizacoes
   where token = p_token and painel is not null and expira > now();
  if v_painel is null or split_part(p_caminho, '/', 1) <> v_painel
     or split_part(split_part(p_caminho, '/', 2), '.', 1) <> p_token::text then return null; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'mandala-videos' and name = p_caminho) then return null; end if;
  if (select count(*) from public.mandala_videos where painel = v_painel) >= 6 then return null; end if;
  insert into public.mandala_videos (painel, caminho, titulo, ordem, atualizado_em)
  values (v_painel, p_caminho, nullif(trim(p_titulo), ''),
          coalesce((select max(ordem) from public.mandala_videos where painel = v_painel), 0) + 1, now())
  returning id into v_id;
  delete from public.mandala_videos_autorizacoes where token = p_token;
  return jsonb_build_object('id', v_id);
end $$;

-- tira UM vídeo (pelo id) e renumera os que ficam; senha errada: {"erro":"senha"}
drop function if exists public.mandala_video_apagar(text, text);
create or replace function public.mandala_video_apagar(p_id uuid, p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_caminho text; v_painel text;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  delete from public.mandala_videos where id = p_id returning caminho, painel into v_caminho, v_painel;
  if v_caminho is not null then
    insert into public.mandala_videos_autorizacoes (caminho) values (v_caminho);
    update public.mandala_videos m set ordem = x.n
      from (select id, row_number() over (order by ordem, atualizado_em) as n from public.mandala_videos where painel = v_painel) x
     where m.id = x.id;
  end if;
  return jsonb_build_object('caminho', v_caminho);
end $$;

-- nova ordem dos vídeos de um painel: p_ids na ordem desejada
create or replace function public.mandala_video_ordenar(p_painel text, p_ids uuid[], p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  update public.mandala_videos m set ordem = x.n
    from unnest(p_ids) with ordinality as x(id, n)
   where m.id = x.id and m.painel = p_painel;
  return jsonb_build_object('ok', true);
end $$;

-- muda o título que aparece na faixa do vídeo
create or replace function public.mandala_video_titulo(p_id uuid, p_titulo text, p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  update public.mandala_videos set titulo = nullif(trim(left(p_titulo, 80)), '') where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.mandala_video_envio_permitido(text) from public;
revoke all on function public.mandala_video_registrar(uuid, text, text) from public;
revoke all on function public.mandala_video_apagar(uuid, text) from public;
revoke all on function public.mandala_video_ordenar(text, uuid[], text) from public;
revoke all on function public.mandala_video_titulo(uuid, text, text) from public;
grant execute on function public.mandala_video_envio_permitido(text) to anon, authenticated;
grant execute on function public.mandala_video_registrar(uuid, text, text) to anon, authenticated;
grant execute on function public.mandala_video_apagar(uuid, text) to anon, authenticated;
grant execute on function public.mandala_video_ordenar(text, uuid[], text) to anon, authenticated;
grant execute on function public.mandala_video_titulo(uuid, text, text) to anon, authenticated;
