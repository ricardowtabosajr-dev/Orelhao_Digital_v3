-- Swap COLR: e-mail de provedor digitado à mão (um por CNPJ).
-- Fica numa tabela própria, fora da base de ISPs: "Atualizar base" troca a base inteira e não pode apagar o que foi digitado.
-- O site junta este e-mail aos contatos do provedor, então ele aparece no mapa, no Painel de provedores e na campanha.
create table if not exists public.swap_colr_email_manual (
  cnpj text primary key,
  email text not null,
  por text not null default '',
  em timestamptz not null default now()
);
alter table public.swap_colr_email_manual enable row level security;
revoke all on public.swap_colr_email_manual from anon, authenticated;

-- volatile (e não stable): a conferência da senha grava a contagem de tentativas, e função stable roda só para leitura.
-- devolve { "<cnpj>": { "e": "...", "por": "...", "em": "..." } }
create or replace function public.swap_colr_email_manual_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return coalesce((select jsonb_object_agg(m.cnpj, jsonb_build_object('e', m.email, 'por', m.por, 'em', m.em)) from public.swap_colr_email_manual m), '{}'::jsonb);
end $$;

-- grava (ou troca) o e-mail do CNPJ; e-mail vazio apaga. Com senha errada ou dado inválido devolve o erro, nunca levanta.
create or replace function public.swap_colr_email_manual_gravar(p_senha text, p_cnpj text, p_email text, p_por text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_cnpj text := regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g'); v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  if length(v_cnpj) <> 14 then return jsonb_build_object('erro', 'cnpj'); end if;
  if v_email = '' then
    delete from public.swap_colr_email_manual where cnpj = v_cnpj;
    return jsonb_build_object('ok', true, 'removido', true);
  end if;
  if length(v_email) > 200 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('erro', 'email'); end if;
  insert into public.swap_colr_email_manual (cnpj, email, por, em) values (v_cnpj, v_email, left(coalesce(p_por, ''), 80), now())
  on conflict (cnpj) do update set email = excluded.email, por = excluded.por, em = excluded.em;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.swap_colr_email_manual_ler(text) from public, anon, authenticated;
revoke all on function public.swap_colr_email_manual_gravar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.swap_colr_email_manual_ler(text) to anon, authenticated;
grant execute on function public.swap_colr_email_manual_gravar(text, text, text, text) to anon, authenticated;
