// Projeto de Conectividade: o núcleo do servidor, usado pelos botões do Painel E pelo piloto automático (robô).
// O mesmo código envia a fila e confere a caixa, seja quem for que chamou: assim o automático faz exatamente
// o que o botão faz (modo de teste, limite do dia, lista de saída, campos por preencher, cabeçalho embutido).
import { rpc } from './conectServidor';
import { SITE_EMAIL, classificarResposta, semRespostaVencido, avisoPositivo, avisoSdr, avisoResposta } from './conectividade';

export const ER = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
export const TESTE_MARCA = 'Enviado em modo de teste'; // o envio de teste não trava o provedor (migração 034)
const semTags = (h) => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const htmlTexto = (t) => '<div style="font:14px Arial;white-space:pre-wrap">' + String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</div>';
const SAIRAM = ['enviado', 'respondeu', 'positivo', 'negativo', 'sem_resposta', 'removido'];

// O cabeçalho do papel timbrado vai embutido no e-mail (cid:), porque o Outlook bloqueia imagem de endereço externo.
// Se não der para baixar a imagem agora, o e-mail sai com o endereço normal (o texto e o rodapé aparecem do mesmo jeito).
const URL_CAB = `${SITE_EMAIL}/email/cabecalho.png`;
let cabCache = null;
async function cabecalhoEmbutido() {
  if (cabCache) return cabCache;
  try {
    const r = await fetch(URL_CAB, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    cabCache = { nome: 'cabecalho.png', tipo: 'image/png', base64: Buffer.from(await r.arrayBuffer()).toString('base64'), cid: 'cabecalho' };
  } catch { return null; }
  return cabCache;
}

// quantos e-mails de verdade já saíram hoje (teste não gasta o limite do dia)
export function enviadosHoje(envios, agora = new Date()) {
  const hoje = agora.toDateString();
  return envios.filter((e) => e.enviado_em && new Date(e.enviado_em).toDateString() === hoje && SAIRAM.includes(e.status) && e.detalhe !== TESTE_MARCA).length;
}

// Envia até "max" e-mails da fila, sem passar do limite do dia.
// Devolve { erro } (configuração impede) ou { enviados, falhas, resultado, aviso, teste, limite, jaHoje }.
export async function enviarFila({ senha, dados, correio, max = 30, por = 'Sistema' }) {
  const cfg = dados.config || {};
  const teste = cfg.modo_teste !== false, emailTeste = String(cfg.email_teste || '').trim();
  const limite = Math.max(1, Math.min(200, Number(cfg.limite_diario) || 25));
  if (teste && !ER.test(emailTeste)) return { erro: 'Modo de teste ligado, mas falta o e-mail de teste nas configurações.' };

  const envios = dados.envios || [];
  const jaHoje = enviadosHoje(envios);
  const vagas = Math.max(0, limite - jaHoje);
  const fila = envios.filter((e) => e.status === 'pendente').slice(0, Math.min(max, vagas));
  if (!fila.length) return { enviados: 0, falhas: 0, resultado: [], teste, limite, jaHoje, aviso: vagas ? 'Não há e-mails na fila.' : `Limite de ${limite} envios por dia atingido.` };

  const saidas = new Set((dados.saidas || []).map((s) => String(s.email).toLowerCase()));
  let ok = 0, falhas = 0; const resultado = [];
  for (const e of fila) {
    let status = 'enviado', extra = {};
    try {
      if (saidas.has(String(e.email).toLowerCase())) { status = 'cancelado'; extra = { detalhe: 'Endereço na lista de saída.' }; }
      else if (!ER.test(e.email || '')) { status = 'invalido'; extra = { detalhe: 'Endereço inválido.' }; }
      else if (/\[[^\]\n<>]{2,80}\]/.test(`${e.assunto}\n${semTags(e.corpo)}`) || /\{[a-z_]+\}/.test(`${e.assunto}\n${e.corpo}`)) { status = 'erro'; extra = { detalhe: 'Texto ainda tem campos por preencher.' }; }
      else {
        const para = teste ? emailTeste : e.email;
        const assunto = (teste ? '[TESTE] ' : '') + e.assunto;
        const html = (teste ? `<p style="background:#fff3cd;padding:6px 10px;font:12px Arial">TESTE: este e-mail iria para ${e.email}</p>` : '') + e.corpo;
        const cab = html.includes(URL_CAB) && correio.modo === 'graph' ? await cabecalhoEmbutido() : null;
        const r = await correio.enviar({ para, assunto, html: cab ? html.split(URL_CAB).join('cid:cabecalho') : html, anexos: cab ? [cab] : [], texto: semTags(html) });
        extra = { conversa_id: r.conversaId, mensagem_id: r.mensagemId, destino_real: para, detalhe: teste ? TESTE_MARCA : '' };
      }
    } catch (err) { status = 'erro'; extra = { detalhe: String(err.message || err).slice(0, 400), codigo: err.codigo || '' }; }
    try { await rpc('conectividade_marcar', { p_senha: senha, p_id: e.id, p_status: status, p_dados: extra, p_por: por }); } catch { /* o próximo ciclo mostra */ }
    status === 'enviado' ? ok++ : falhas++;
    resultado.push({ id: e.id, nome: e.nome, status, detalhe: extra.detalhe || '', codigo: extra.codigo || '' });
    if (status === 'enviado') await espera(1200);
  }
  return { enviados: ok, falhas, resultado, teste, limite, jaHoje: jaHoje + ok };
}

// Confere a caixa: respostas, "REMOVER", devolvidos, aviso de positivo e aviso ao SDR.
// avisarResposta: manda na hora um e-mail aos responsáveis a cada resposta nova (usado pelo piloto automático).
export async function conferirCaixa({ senha, dados, correio, avisarResposta = false }) {
  const cfg = dados.config || {};
  const dias = Math.max(1, Number(cfg.dias_sem_resposta) || 3);
  const teste = cfg.modo_teste !== false;
  const marcar = (id, status, extra) => rpc('conectividade_marcar', { p_senha: senha, p_id: id, p_status: status, p_dados: extra || {}, p_por: 'Sistema' }).catch(() => null);
  const resumo = { lidas: 0, casadas: 0, respostas: 0, removidos: 0, devolvidos: 0, automaticas: 0, avisosPositivo: 0, avisosSdr: 0, avisosResposta: 0, erros: [] };
  const destConf = ER.test(cfg.confirmacao_para || '') ? cfg.confirmacao_para : (ER.test(cfg.email_teste || '') ? cfg.email_teste : '');
  const avisar = async (av, para) => correio.enviar({ para, assunto: (teste ? '[TESTE] ' : '') + av.assunto, html: htmlTexto(av.texto), texto: av.texto });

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
    if (avisarResposta && destConf) {
      try { await avisar(avisoResposta(e), destConf); resumo.avisosResposta++; } catch (err) { resumo.erros.push('Aviso de resposta: ' + err.message); }
    }
  }

  // 2) aviso de retorno positivo (quando uma pessoa marcou "positivo" no Painel)
  for (const e of envios.filter((x) => x.status === 'positivo' && !x.confirmacao_em)) {
    if (!destConf) { resumo.erros.push('Sem destinatário de confirmação configurado.'); break; }
    try { await avisar(avisoPositivo(e), destConf); await marcar(e.id, 'positivo', { confirmacao: 'true' }); resumo.avisosPositivo++; }
    catch (err) { resumo.erros.push('Aviso positivo: ' + err.message); }
  }

  // 3) sem resposta no prazo -> SDR (com o modo de teste ligado, vai ao e-mail de teste/confirmação)
  const destSdr = ER.test(cfg.sdr_email || '') && !teste ? cfg.sdr_email : destConf;
  for (const e of envios.filter((x) => semRespostaVencido(x, dias, new Date(), teste))) {
    if (!destSdr) { resumo.erros.push('Sem destinatário do SDR configurado.'); break; }
    try { await avisar(avisoSdr(e, dias), destSdr); await marcar(e.id, 'sem_resposta', {}); resumo.avisosSdr++; }
    catch (err) { resumo.erros.push('Aviso SDR: ' + err.message); }
  }
  return resumo;
}
