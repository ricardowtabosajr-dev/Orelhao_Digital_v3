-- Projeto de Conectividade: envio de TESTE não trava o provedor.
-- O e-mail enviado em modo de teste fica marcado (detalhe = 'Enviado em modo de teste'). Esses itens podem voltar à fila
-- e "Limpar fila" também os apaga. Envio de verdade continua com a regra: um e-mail por provedor.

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

create or replace function public.conectividade_limpar_fila(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_n int;
begin
  if public.gestao_perfil(p_senha) is distinct from 'geral' then return jsonb_build_object('erro', 'senha'); end if;
  delete from public.conectividade_envio
   where (status in ('pendente', 'erro', 'cancelado') and enviado_em is null) or detalhe = 'Enviado em modo de teste';
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'removidos', v_n);
end $$;
revoke all on function public.conectividade_limpar_fila(text) from public, anon, authenticated;
grant execute on function public.conectividade_limpar_fila(text) to anon, authenticated;
