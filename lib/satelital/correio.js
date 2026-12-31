// Projeto de Conectividade: o "correio" do servidor. Duas peças com a mesma interface:
//   - graph: a caixa projeto.conectividade@... do Microsoft 365, pela API Microsoft Graph (envia e lê as respostas);
//   - simulador: arquivos locais (.conectividade-simulador/), para testar tudo sem enviar e-mail de verdade.
// A escolha é automática: com GRAPH_TENANT_ID, GRAPH_CLIENT_ID e GRAPH_CLIENT_SECRET no ambiente usa o Graph;
// sem eles usa o simulador. CONECTIVIDADE_MODO=simulador força o simulador mesmo com as credenciais.
// Os segredos ficam só no ambiente do servidor (.env.local / Vercel), nunca no banco nem no repositório.

import fs from 'node:fs';
import path from 'node:path';

export const remetente = () => process.env.CONECTIVIDADE_REMETENTE || '';
export const modoCorreio = () => (process.env.CONECTIVIDADE_MODO === 'simulador' || !process.env.GRAPH_TENANT_ID || !process.env.GRAPH_CLIENT_ID || !process.env.GRAPH_CLIENT_SECRET ? 'simulador' : 'graph');

// ---------------- simulador ----------------
const PASTA = path.join(process.cwd(), '.conectividade-simulador');
const lerJson = (n) => { try { return JSON.parse(fs.readFileSync(path.join(PASTA, n), 'utf8')); } catch { return []; } };
const gravaJson = (n, v) => { fs.mkdirSync(PASTA, { recursive: true }); fs.writeFileSync(path.join(PASTA, n), JSON.stringify(v, null, 1)); };

const simulador = {
  modo: 'simulador',
  async enviar({ para, assunto, texto, html }) {
    const saida = lerJson('saida.json'), n = saida.length + 1;
    const m = { mensagemId: `sim-msg-${Date.now()}-${n}`, conversaId: `sim-conv-${Date.now()}-${n}`, para, assunto, texto, html, em: new Date().toISOString() };
    saida.push(m); gravaJson('saida.json', saida);
    return { mensagemId: m.mensagemId, conversaId: m.conversaId };
  },
  async lerRecebidas({ desde } = {}) {
    const t = desde ? new Date(desde).getTime() : 0;
    return lerJson('entrada.json').filter((m) => new Date(m.recebidoEm).getTime() > t);
  },
  // só do simulador: injeta uma resposta como se o provedor tivesse respondido
  injetar(m) {
    const ent = lerJson('entrada.json');
    const r = { id: `sim-in-${Date.now()}-${ent.length + 1}`, conversaId: m.conversaId || '', de: m.de || '', assunto: m.assunto || 'Re: Projeto de Conectividade', texto: m.texto || '', cabecalhos: m.cabecalhos || {}, recebidoEm: m.recebidoEm || new Date().toISOString() };
    ent.push(r); gravaJson('entrada.json', ent); return r;
  },
  enviadas: () => lerJson('saida.json'),
};

// ---------------- Microsoft Graph ----------------
let tokenCache = { v: '', ate: 0 };
async function token() {
  if (tokenCache.v && Date.now() < tokenCache.ate - 60000) return tokenCache.v;
  const r = await fetch(`https://login.microsoftonline.com/${process.env.GRAPH_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({ client_id: process.env.GRAPH_CLIENT_ID, client_secret: process.env.GRAPH_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('Não foi possível autenticar no Microsoft 365 (' + (j.error || r.status) + ').');
  tokenCache = { v: j.access_token, ate: Date.now() + (j.expires_in || 3000) * 1000 };
  return tokenCache.v;
}
async function graph(caminho, { method = 'GET', body, extra = {} } = {}) {
  const r = await fetch('https://graph.microsoft.com/v1.0' + caminho, {
    method, signal: AbortSignal.timeout(25000), headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json', ...extra }, body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 202 || r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j?.error?.message || 'Erro ' + r.status); e.codigo = j?.error?.code || String(r.status); throw e; }
  return j;
}
const caixa = () => encodeURIComponent(remetente());

const msgraph = {
  modo: 'graph',
  // cria o rascunho (para saber o id da conversa) e envia; a mensagem fica na pasta Enviados da caixa
  // anexos: imagens embutidas no corpo (cid:), que o Outlook mostra sem pedir para "baixar imagens"
  async enviar({ para, assunto, html, anexos = [] }) {
    const attachments = anexos.map((a) => ({ '@odata.type': '#microsoft.graph.fileAttachment', name: a.nome, contentType: a.tipo, contentBytes: a.base64, isInline: true, contentId: a.cid }));
    const rasc = await graph(`/users/${caixa()}/messages`, { method: 'POST', body: { subject: assunto, body: { contentType: 'HTML', content: html }, toRecipients: [{ emailAddress: { address: para } }], ...(attachments.length ? { attachments } : {}) } });
    await graph(`/users/${caixa()}/messages/${rasc.id}/send`, { method: 'POST' });
    return { mensagemId: rasc.internetMessageId || rasc.id, conversaId: rasc.conversationId };
  },
  async lerRecebidas({ desde } = {}) {
    const d = (desde ? new Date(desde) : new Date(Date.now() - 7 * 864e5)).toISOString();
    const j = await graph(`/users/${caixa()}/mailFolders/inbox/messages?$filter=${encodeURIComponent('receivedDateTime ge ' + d)}&$orderby=receivedDateTime asc&$top=50&$select=id,conversationId,from,subject,body,receivedDateTime,internetMessageHeaders`,
      { extra: { Prefer: 'outlook.body-content-type="text"' } });
    return (j.value || []).map((m) => ({
      id: m.id, conversaId: m.conversationId, de: m.from?.emailAddress?.address || '', assunto: m.subject || '', texto: m.body?.content || '', recebidoEm: m.receivedDateTime,
      cabecalhos: Object.fromEntries((m.internetMessageHeaders || []).map((h) => [h.name, h.value])),
    }));
  },
};

export const criarCorreio = () => (modoCorreio() === 'graph' ? msgraph : simulador);
export const correioSimulador = simulador;
