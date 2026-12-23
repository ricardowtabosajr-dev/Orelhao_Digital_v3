-- Método Satelital: painel da diretoria e mapa das propostas (20/12/2026).
-- Só troca a função da lista de propostas para devolver também o consultor e a localização do cliente
-- (que já ficam gravados dentro de "dados"). Não muda tabela nem senha; a versão anterior continua funcionando.
-- Rode no SQL Editor do Supabase (pode rodar de novo por cima). Depois: select * from public.auditoria_senhas();

create or replace function public.satelital_propostas(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object('lista', coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p.id, 'numero', p.numero, 'versao', p.versao, 'arquivo', p.arquivo, 'cliente', p.cliente, 'cnpj', p.cnpj,
             'municipio', p.municipio, 'uf', p.uf, 'data', p.data_proposta, 'prazo', p.prazo, 'total', p.total,
             'status', p.status, 'pendente', p.pendente, 'aprovado', p.aprovado, 'aprovado_em', p.aprovado_em,
             'tabela', p.dados->'tabela', 'pedido', p.dados->'pedido', 'criado_em', p.criado_em,
             'consultor', p.dados->>'consultor', 'lat', p.dados->'lat', 'lon', p.dados->'lon') order by p.criado_em desc)
      from (select * from public.satelital_propostas order by criado_em desc limit 300) p), '[]'::jsonb));
end $$;

revoke all on function public.satelital_propostas(text) from public;
grant execute on function public.satelital_propostas(text) to anon, authenticated;
