// Projeto de Conectividade (23/12/2026): lógica da campanha de e-mail para os provedores (ISP).
// Só funções puras (sem rede e sem banco): o mesmo código roda na tela (prévia, público) e no servidor (envio e leitura da caixa).
// O texto do e-mail NUNCA cita orelhão: fala só de um projeto de conectividade na região onde o provedor atua.

import { UF_NOME } from '@/lib/geo';
import { contatoDe } from '@/lib/satelital/swapColr';

export const CAMPOS = [
  ['nome_provedor', 'nome do provedor na base'],
  ['municipio_principal', 'município onde ele é o maior provedor (ou o primeiro da área do projeto)'],
  ['estados', 'estados onde ele atua na área do projeto'],
  ['n_municipios', 'quantidade de municípios da área do projeto em que ele atua'],
];

// Modelo inicial. O texto final (assinatura, frase do público e do modelo comercial) é preenchido no Painel e fica no banco.
export const MODELO_PADRAO = {
  assunto: 'Projeto de Conectividade: convite de parceria para a {nome_provedor}',
  corpo: [
    'Olá, equipe da {nome_provedor},',
    'Meu nome é [nome do remetente], da Método. Escrevo porque a {nome_provedor} é referência em acesso à internet em {municipio_principal} e região, e estamos estruturando um Projeto de Conectividade nas regiões onde provedores como o de vocês já atuam.',
    'O objetivo do projeto é levar conectividade de qualidade a localidades da região [descrever o público ou o uso do projeto], com um modelo que depende de quem conhece o território.',
    'Por isso buscamos um parceiro local em cada região. O papel do provedor, neste projeto, é:',
    '- Prover o link de acesso: a capacidade de conexão que sustenta a operação na sua área.',
    '- Fornecer a mão de obra de campo: a equipe que instala, opera e dá suporte no dia a dia, com o conhecimento que só quem atua na região tem.',
    'O modelo comercial está em construção e queremos desenhá-lo com os primeiros parceiros, em vez de apresentar algo pronto e fechado. É o momento em que a voz do provedor mais pesa.',
    'Posso apresentar o projeto em uma conversa de 20 minutos, por vídeo ou telefone? Se preferir, responda este e-mail com o melhor dia e horário.',
    'Um abraço,',
    '[assinatura]',
  ].join('\n\n'),
  rodape: 'Você recebeu este e-mail porque a {nome_provedor} aparece como provedora de internet em {municipio_principal}. Se não quiser receber mais mensagens nossas, responda com "REMOVER" e atenderemos imediatamente.',
};

const cheio = (v) => (v == null ? '' : String(v));
const lista = (l) => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);

// ---------- variáveis de cada provedor ----------
// isps: base de ISPs (provedores, municipios{ibge:{uf,nome,maior,isps}}); contagem: Map ibge -> nº de pontos do projeto no município
export function variaveisDe(cnpj, isps, contagem) {
  const muns = Object.entries(isps?.municipios || {}).filter(([, m]) => (m.isps || []).includes(cnpj));
  if (!muns.length) return null;
  const peso = (ibge) => (contagem?.get ? contagem.get(String(ibge)) : 0) || 0;
  const maiores = muns.filter(([, m]) => m.maior === cnpj);
  const base = (maiores.length ? maiores : muns).slice().sort((a, b) => peso(b[0]) - peso(a[0]) || a[1].nome.localeCompare(b[1].nome, 'pt-BR'));
  const porUf = {};
  muns.forEach(([, m]) => { porUf[m.uf] = (porUf[m.uf] || 0) + 1; });
  const ufs = Object.entries(porUf).sort((a, b) => b[1] - a[1]).map(([u]) => UF_NOME[u] || u);
  return {
    nome_provedor: cheio(isps?.provedores?.[cnpj]) || cnpj,
    municipio_principal: base[0][1].nome,
    estados: lista(ufs),
    n_municipios: String(muns.length),
    _ufs: Object.keys(porUf), _maiorEm: maiores.length,
  };
}

// ---------- texto ----------
const troca = (t, v) => cheio(t).replace(/\{([a-z_]+)\}/g, (m, k) => (k in v ? cheio(v[k]) : m));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function pendencias(modelo) {
  const t = [modelo.assunto, modelo.corpo, modelo.rodape].join('\n');
  const col = [...t.matchAll(/\[([^\]\n]+)\]/g)].map((m) => m[0]);
  const chaves = [...t.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]).filter((k) => !CAMPOS.some(([c]) => c === k));
  return { colchetes: [...new Set(col)], desconhecidos: [...new Set(chaves)] };
}

export function renderizar(modelo, vars) {
  const assunto = troca(modelo.assunto, vars).replace(/\s+/g, ' ').trim();
  const blocos = troca(modelo.corpo, vars).split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const rodape = troca(modelo.rodape, vars).trim();
  const texto = blocos.join('\n\n') + (rodape ? '\n\n--\n' + rodape : '');
  // HTML simples e legível em qualquer leitor de e-mail (sem imagem, sem script)
  let html = '', itens = [];
  const fecha = () => { if (itens.length) { html += '<ul style="margin:0 0 14px 0;padding-left:22px">' + itens.map((i) => `<li style="margin-bottom:6px">${i}</li>`).join('') + '</ul>'; itens = []; } };
  for (const b of blocos) {
    const linhas = b.split('\n');
    if (linhas.every((l) => /^[-•]\s+/.test(l))) { linhas.forEach((l) => itens.push(esc(l.replace(/^[-•]\s+/, '')).replace(/^([^:]{3,60}):/, '<b>$1:</b>'))); continue; }
    fecha(); html += `<p style="margin:0 0 14px 0">${linhas.map(esc).join('<br>')}</p>`;
  }
  fecha();
  if (rodape) html += `<p style="margin:22px 0 0 0;padding-top:10px;border-top:1px solid #d9e2e2;font-size:12px;color:#666">${esc(rodape)}</p>`;
  html = `<div style="font-family:Calibri,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a1a1a">${html}</div>`;
  return { assunto, texto, html };
}

// ---------- público ----------
// Escolhe o melhor e-mail de cada provedor: comercial; se não houver, o pessoal só quando permitido. Privacidade nunca.
export function melhorEmail(isps, cnpj, { pessoal = false } = {}) {
  const c = contatoDe(isps, cnpj); if (!c) return null;
  return c.emails.find((e) => e.t === 'comercial') || (pessoal ? c.emails.find((e) => e.t === 'pessoal') : null) || null;
}

export function montarPublico(isps, contagem, { uf = '', soMaior = false, pessoal = false, busca = '' } = {}) {
  const q = busca.trim().toLowerCase();
  const out = [];
  for (const cnpj of Object.keys(isps?.provedores || {})) {
    const e = melhorEmail(isps, cnpj, { pessoal }); if (!e) continue;
    const v = variaveisDe(cnpj, isps, contagem); if (!v) continue;
    if (uf && !v._ufs.includes(uf)) continue;
    if (soMaior && !v._maiorEm) continue;
    if (q && !(v.nome_provedor.toLowerCase().includes(q) || cnpj.includes(q))) continue;
    out.push({ cnpj, nome: v.nome_provedor, email: e.e, email_tipo: e.t, vars: v });
  }
  return out.sort((a, b) => b.vars._maiorEm - a.vars._maiorEm || Number(b.vars.n_municipios) - Number(a.vars.n_municipios) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

// ---------- respostas recebidas na caixa ----------
// msg: { de, assunto, texto, cabecalhos: { 'auto-submitted': ..., 'x-auto-response-suppress': ... } }
export function classificarResposta(msg) {
  const de = cheio(msg.de).toLowerCase(), ass = cheio(msg.assunto).toLowerCase(), txt = cheio(msg.texto).toLowerCase();
  const cab = Object.fromEntries(Object.entries(msg.cabecalhos || {}).map(([k, v]) => [k.toLowerCase(), cheio(v).toLowerCase()]));
  if (/mailer-daemon|postmaster|microsoft outlook <.*>|noreply|no-reply/.test(de) && /(undeliver|delivery status|não foi entregue|nao foi entregue|falha na entrega|returned mail|devolvida)/.test(ass + ' ' + txt)) return 'devolvida';
  if ((cab['auto-submitted'] && cab['auto-submitted'] !== 'no') || cab['x-auto-response-suppress'] || cab['precedence'] === 'auto_reply'
      || /^(resposta automática|resposta automatica|automatic reply|auto:|fora do escritório|fora do escritorio|out of office|ausente)/.test(ass)) return 'automatica';
  const inicio = txt.replace(/^\s+/, '').split(/\n(?:em |on |de:|from:|-----)/)[0].slice(0, 400); // só o que a pessoa escreveu, sem o texto citado
  if (/(^|\W)(remover|descadastrar|cancelar (o )?envio|n[aã]o (quero|desejo) (mais )?receber|pare de enviar|unsubscribe)(\W|$)/.test(inicio)) return 'remover';
  return 'resposta';
}

// ---------- prazo sem resposta ----------
export function diasUteisEntre(de, ate) {
  let d = new Date(de), n = 0; const fim = new Date(ate);
  d.setHours(12, 0, 0, 0); fim.setHours(12, 0, 0, 0);
  while (d < fim) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}
export const semRespostaVencido = (envio, dias = 3, agora = new Date()) =>
  envio.status === 'enviado' && !!envio.enviado_em && !envio.sdr_avisado_em && diasUteisEntre(envio.enviado_em, agora) >= dias;

// ---------- avisos internos (texto simples) ----------
export function avisoPositivo(envio) {
  return { assunto: `Projeto de Conectividade: retorno positivo de ${envio.nome}`,
    texto: `O provedor ${envio.nome} (CNPJ ${envio.cnpj}) respondeu com interesse no Projeto de Conectividade.\n\nContato: ${envio.email}\nEnviado em: ${envio.enviado_em ? new Date(envio.enviado_em).toLocaleString('pt-BR') : '-'}\n\nResposta:\n${envio.resposta_texto || '(sem texto)'}\n\nPróximo passo: retomar o contato para marcar a conversa de 20 minutos.` };
}
export function avisoSdr(envio, dias) {
  return { assunto: `Projeto de Conectividade: ligar para ${envio.nome} (sem resposta em ${dias} dias úteis)`,
    texto: `Enviamos o convite do Projeto de Conectividade ao provedor ${envio.nome} (CNPJ ${envio.cnpj}) em ${envio.enviado_em ? new Date(envio.enviado_em).toLocaleDateString('pt-BR') : '-'} e não houve resposta em ${dias} dias úteis.\n\nE-mail usado: ${envio.email}\nAssunto enviado: ${envio.assunto || '-'}\n\nPróximo passo: entrar em contato manualmente (telefone ou WhatsApp) para tratar do projeto.` };
}

export const STATUS = {
  pendente: 'Na fila', enviado: 'Enviado', respondeu: 'Respondeu', positivo: 'Positivo', negativo: 'Negativo',
  sem_resposta: 'Sem resposta (SDR avisado)', removido: 'Pediu para sair', invalido: 'E-mail inválido', erro: 'Erro no envio', cancelado: 'Cancelado',
};
