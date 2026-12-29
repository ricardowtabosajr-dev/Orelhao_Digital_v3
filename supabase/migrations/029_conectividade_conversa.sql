-- Projeto de Conectividade: a leitura passa a devolver o id da conversa (o monitor da caixa casa a resposta com o envio por ele).
create or replace function public.conectividade_ler(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  return jsonb_build_object(
    'config', coalesce((select jsonb_object_agg(c.chave, c.valor) from public.conectividade_config c), '{}'::jsonb),
    'envios', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'cnpj', e.cnpj, 'nome', e.nome, 'email', e.email, 'email_tipo', e.email_tipo, 'status', e.status,
        'assunto', e.assunto, 'corpo', case when e.status = 'pendente' then e.corpo end, 'conversa_id', e.conversa_id, 'destino_real', e.destino_real, 'enviado_em', e.enviado_em, 'resposta_em', e.resposta_em,
        'resposta_texto', e.resposta_texto, 'classificado_em', e.classificado_em, 'classificado_por', e.classificado_por,
        'confirmacao_em', e.confirmacao_em, 'sdr_avisado_em', e.sdr_avisado_em, 'detalhe', e.detalhe, 'criado_em', e.criado_em)
        order by e.atualizado_em desc)
      from (select * from public.conectividade_envio order by atualizado_em desc limit 3000) e), '[]'::jsonb),
    'saidas', coalesce((select jsonb_agg(jsonb_build_object('email', s.email, 'cnpj', s.cnpj, 'motivo', s.motivo, 'em', s.em)) from public.conectividade_saida s), '[]'::jsonb));
end $$;
revoke all on function public.conectividade_ler(text) from public, anon, authenticated;
grant execute on function public.conectividade_ler(text) to anon, authenticated;
