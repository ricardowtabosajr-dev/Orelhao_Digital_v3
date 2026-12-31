// Projeto de Conectividade: olha a caixa institucional, classifica as respostas e avisa a equipe.
//  - resposta normal -> status "respondeu" (uma pessoa marca positivo/negativo no Painel)
//  - "REMOVER" -> status "removido" e o endereço entra na lista de saída
//  - resposta automática -> ignorada; e-mail devolvido -> "invalido"
//  - positivo ainda sem confirmação -> e-mail aos responsáveis
//  - sem resposta há N dias úteis -> e-mail ao SDR
import { NextResponse } from 'next/server';
import { criarCorreio } from '../../../../lib/satelital/correio';
import { entrar, rpc, semCache } from '../../../../lib/satelital/conectServidor';
import { classificarResposta, semRespostaVencido, avisoPositivo, avisoSdr } from '../../../../lib/satelital/conectividade';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ER = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const html = (t) => '<div style="font:14px Arial;white-space:pre-wrap">' + String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</div>';

export async function POST(req) {
  const a = await entrar(req);
  if (a.resposta) return a.resposta;
  const { senha, dados } = a, cfg = dados.config || {}, correio = criarCorreio();
  const dias = Math.max(1, Number(cfg.dias_sem_resposta) || 3);
  const teste = cfg.modo_teste !== false;
  const marcar = (id, status, extra) => rpc('conectividade_marcar', { p_senha: senha, p_id: id, p_status: status, p_dados: extra || {}, p_por: 'Sistema' }).catch(() => null);
  const resumo = { lidas: 0, casadas: 0, respostas: 0, removidos: 0, devolvidos: 0, automaticas: 0, avisosPositivo: 0, avisosSdr: 0, erros: [] };

  // 1) respostas
  const envios = dados.envios || [];
  const porConversa = new Map(envios.filter((e) => e.conversa_id).map((e) => [e.conversa_id, e]));
  const desdeMs = Math.min(...envios.filter((e) => e.enviado_em).map((e) => new Date(e.enviado_em).getTime()), Date.now());
  let recebidas = [];
  try { recebidas = await correio.lerRecebidas({ desde: new Date(desdeMs - 3600e3).toISOString() }); }
  catch (err) { resumo.erros.push('Leitura da caixa: ' + err.message); }
  resumo.lidas = recebidas.length;
  for (const m of recebidas) {
    const e = porConversa.get(m.conversaId);
    if (e) resumo.casadas++;
    if (!e || e.status !== 'enviado') continue; // só a primeira resposta de quem está aguardando
    const tipo = classificarResposta(m), texto = String(m.texto || '').slice(0, 3900);
    if (tipo === 'automatica') { resumo.automaticas++; continue; }
    if (tipo === 'devolvida') { await marcar(e.id, 'invalido', { detalhe: 'E-mail devolvido.', resposta_texto: texto }); resumo.devolvidos++; e.status = 'invalido'; continue; }
    if (tipo === 'remover') {
      await marcar(e.id, 'removido', { detalhe: 'Pediu para sair da lista.', resposta_texto: texto });
      resumo.removidos++; e.status = 'removido'; continue;
    }
    await marcar(e.id, 'respondeu', { resposta_texto: texto }); e.status = 'respondeu'; e.resposta_texto = texto; resumo.respostas++;
  }

  // 2) aviso de retorno positivo (quando uma pessoa marcou "positivo" no Painel)
  const destConf = ER.test(cfg.confirmacao_para || '') ? cfg.confirmacao_para : (ER.test(cfg.email_teste || '') ? cfg.email_teste : '');
  for (const e of envios.filter((x) => x.status === 'positivo' && !x.confirmacao_em)) {
    if (!destConf) { resumo.erros.push('Sem destinatário de confirmação configurado.'); break; }
    try {
      const av = avisoPositivo(e);
      await correio.enviar({ para: destConf, assunto: (teste ? '[TESTE] ' : '') + av.assunto, html: html(av.texto), texto: av.texto });
      await marcar(e.id, 'positivo', { confirmacao: 'true' }); resumo.avisosPositivo++;
    } catch (err) { resumo.erros.push('Aviso positivo: ' + err.message); }
  }

  // 3) sem resposta no prazo -> SDR (enquanto não houver SDR, vai ao e-mail de teste/confirmação)
  const destSdr = ER.test(cfg.sdr_email || '') && !teste ? cfg.sdr_email : destConf;
  for (const e of envios.filter((x) => semRespostaVencido(x, dias, new Date(), teste))) {
    if (!destSdr) { resumo.erros.push('Sem destinatário do SDR configurado.'); break; }
    try {
      const av = avisoSdr(e, dias);
      await correio.enviar({ para: destSdr, assunto: (teste ? '[TESTE] ' : '') + av.assunto, html: html(av.texto), texto: av.texto });
      await marcar(e.id, 'sem_resposta', {}); resumo.avisosSdr++;
    } catch (err) { resumo.erros.push('Aviso SDR: ' + err.message); }
  }
  return NextResponse.json({ ok: true, modo: correio.modo, ...resumo }, { headers: semCache });
}
