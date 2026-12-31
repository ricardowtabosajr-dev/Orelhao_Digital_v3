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
  ['frase_tup', 'frase com a latitude e a longitude do ponto do projeto no município principal (vazia se não houver ponto)'],
];

// Modelo inicial (texto aprovado em 30/12/2026). A assinatura fica entre colchetes de propósito: é preenchida no Painel
// e o envio só libera depois (nada de nome ou telefone pessoal no código, que é público).
export const MODELO_PADRAO = {
  assunto: 'Projeto de Conectividade: convite de parceria para a {nome_provedor}',
  corpo: [
    'Olá, equipe da {nome_provedor},',
    'Estamos entrando em contato porque acompanhamos o trabalho de provedores regionais que conhecem profundamente a realidade de suas cidades e regiões de atuação. Nesse contexto, a {nome_provedor} chamou nossa atenção em **{municipio_principal}**.{frase_tup}',
    'Nós, da Método Telecomunicações, estamos à frente do Projeto Conectividade, uma iniciativa que mantém pontos de telefonia pública com conectividade e disponibilidade 24 horas por dia, 7 dias por semana, permitindo também a realização de ligações gratuitas para serviços públicos de emergência, como 190, 192 e 193.',
    'Para expandirmos essa operação com qualidade, eficiência e capilaridade, entendemos que a parceria com provedores regionais é fundamental. Afinal, ninguém conhece melhor a infraestrutura, a logística e as particularidades de cada região do que quem já atua localmente.',
    'Por isso, gostaríamos de apresentar três oportunidades de parceria comercial remunerada com a {nome_provedor}:',
    '1. Upgrade de conectividade – Fornecimento de link local de internet',
    'Atualmente, parte dos pontos de nossa operação utiliza conectividade via satélite. Estamos avaliando a substituição dessa tecnologia por links locais de internet, buscando estabilidade, desempenho, disponibilidade para os usuários e, principalmente, redução dos custos.',
    'Nossa primeira oportunidade de parceria seria contratar a {nome_provedor} para fornecer conectividade aos pontos de telefonia pública localizados em sua região de atuação.',
    '2. Instalação e manutenção de equipamentos de conectividade via satélite',
    'Nos locais em que não houver viabilidade técnica ou cobertura para fornecimento de link terrestre, queremos contar com a estrutura local do provedor.',
    'Nesse modelo, a Método disponibiliza os equipamentos de conectividade via satélite, enquanto a {nome_provedor} atua como parceira remunerada na instalação, ativação e manutenção dos equipamentos, aproveitando sua equipe técnica e sua estrutura logística já estabelecida na região.',
    '3. Parceria comercial em telefonia fixa – Expansão de portfólio',
    'A Método Telecomunicações possui uma operação de telefonia fixa (STFC) com abrangência nacional e soluções baseadas em conectividade IP.',
    'Além do Projeto Conectividade, temos interesse em desenvolver uma parceria comercial para disponibilizar telefonia fixa nas cidades e regiões em que a {nome_provedor} já possui infraestrutura e cobertura de internet.',
    'Essa iniciativa representa uma oportunidade de diversificação de receitas, permitindo agregar um novo serviço ao portfólio, ampliar a oferta de soluções aos clientes e gerar receita recorrente.',
    'Nossa proposta é construir uma relação comercial de longo prazo, com benefícios para ambas as empresas. O provedor aproveita sua infraestrutura, equipe e presença regional para gerar novas receitas, sem necessidade de investimentos relevantes em uma nova operação e sem direcionamento à concorrência com sua base de clientes de internet.',
    'Solicitamos a gentileza de avaliar as 03 (três) opções apresentadas e nos retornar quanto à viabilidade técnica e comercial de fornecimento de link de internet na localidade.',
    'Caso não haja viabilidade para o fornecimento do link, solicitamos que sinalizem o interesse e a disponibilidade para atuar em parceria com o Grupo Método na implantação, ativação e manutenção de um novo equipamento, a ser disponibilizado por nossa empresa.',
    'Adicionalmente, pedimos que avaliem a terceira opção, que contempla a possibilidade de parceria comercial para inclusão do serviço de telefonia fixa (STFC – Serviço Telefônico Fixo Comutado) em seu portfólio de produtos.',
    'As manifestações e eventuais dúvidas poderão ser encaminhadas para o e-mail: projeto.conectividade@metodotelecom.com.br.',
    'Agradecemos desde já pela atenção e parabenizamos a {nome_provedor} pelo trabalho realizado na expansão da conectividade regional.',
    'Atenciosamente,\n[Seu nome]\nGrupo Método\n[Telefone / WhatsApp]\n[E-mail]',
  ].join('\n\n'),
  rodape: 'Você recebeu este e-mail porque a {nome_provedor} aparece como provedora de internet em {municipio_principal}. Se não quiser receber mais mensagens nossas, responda com "REMOVER" e atenderemos imediatamente.',
};

const cheio = (v) => (v == null ? '' : String(v));
const lista = (l) => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);

// ---------- variáveis de cada provedor ----------
// isps: base de ISPs (provedores, municipios{ibge:{uf,nome,maior,isps}}); contagem: Map ibge -> nº de pontos do projeto no município
export function variaveisDe(cnpj, isps, contagem, pontoPorIbge) {
  const muns = Object.entries(isps?.municipios || {}).filter(([, m]) => (m.isps || []).includes(cnpj));
  if (!muns.length) return null;
  const peso = (ibge) => (contagem?.get ? contagem.get(String(ibge)) : 0) || 0;
  const maiores = muns.filter(([, m]) => m.maior === cnpj);
  const base = (maiores.length ? maiores : muns).slice().sort((a, b) => peso(b[0]) - peso(a[0]) || a[1].nome.localeCompare(b[1].nome, 'pt-BR'));
  const porUf = {};
  muns.forEach(([, m]) => { porUf[m.uf] = (porUf[m.uf] || 0) + 1; });
  const ufs = Object.entries(porUf).sort((a, b) => b[1] - a[1]).map(([u]) => UF_NOME[u] || u);
  const ponto = pontoPorIbge?.get ? pontoPorIbge.get(String(base[0][0])) : null;
  const coord = (n) => Number(n).toFixed(5);
  return {
    nome_provedor: cheio(isps?.provedores?.[cnpj]) || cnpj,
    municipio_principal: base[0][1].nome,
    estados: lista(ufs),
    n_municipios: String(muns.length),
    frase_tup: ponto && Number.isFinite(Number(ponto.lat)) && Number.isFinite(Number(ponto.lng)) ? ` Nosso ponto de telefonia pública na região está nas coordenadas (latitude, longitude) **${coord(ponto.lat)}, ${coord(ponto.lng)}**.` : '',
    _ufs: Object.keys(porUf), _maiorEm: maiores.length,
  };
}

// ---------- texto ----------
const troca = (t, v) => cheio(t).replace(/\{([a-z_]+)\}/g, (m, k) => (k in v ? cheio(v[k]) : m));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const negrito = (h) => h.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>'); // **texto** vira negrito no e-mail
const semMarca = (t) => t.replace(/\*\*([^*\n]+)\*\*/g, '$1');

export function pendencias(modelo) {
  const t = [modelo.assunto, modelo.corpo, modelo.rodape].join('\n');
  const col = [...t.matchAll(/\[([^\]\n]+)\]/g)].map((m) => m[0]);
  const chaves = [...t.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]).filter((k) => !CAMPOS.some(([c]) => c === k));
  return { colchetes: [...new Set(col)], desconhecidos: [...new Set(chaves)] };
}

// base: endereço do site onde fica o cabeçalho (no e-mail vai o endereço completo; na prévia do painel, vazio = o próprio site)
export const SITE_EMAIL = 'https://orelhao-digital-v3.vercel.app';
export function renderizar(modelo, vars, base = SITE_EMAIL) {
  const assunto = troca(modelo.assunto, vars).replace(/\s+/g, ' ').trim();
  // o município sempre sai em negrito no corpo, mesmo em texto salvo antes dessa regra (no assunto e no rodapé fica normal)
  const corpoBase = cheio(modelo.corpo).replace(/\*\*\{municipio_principal\}\*\*/g, '{municipio_principal}');
  const blocos = troca(corpoBase, { ...vars, municipio_principal: `**${cheio(vars.municipio_principal)}**` }).split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const rodape = troca(modelo.rodape, vars).trim();
  const texto = semMarca(blocos.join('\n\n')) + (rodape ? '\n\n--\n' + rodape : '');
  // HTML simples e legível em qualquer leitor de e-mail (sem imagem, sem script)
  let html = '', itens = [];
  const fecha = () => { if (itens.length) { html += '<ul style="margin:0 0 14px 0;padding-left:22px">' + itens.map((i) => `<li style="margin-bottom:6px">${i}</li>`).join('') + '</ul>'; itens = []; } };
  for (const b of blocos) {
    const linhas = b.split('\n');
    if (linhas.every((l) => /^[-•]\s+/.test(l))) { linhas.forEach((l) => itens.push(esc(l.replace(/^[-•]\s+/, '')).replace(/^([^:]{3,60}):/, '<b>$1:</b>'))); continue; }
    fecha();
    if (linhas.length === 1 && /^\d\.\s/.test(linhas[0])) { html += `<p style="margin:6px 0 10px 0;font-size:16px;font-weight:bold;color:#2a8a8e">${esc(linhas[0])}</p>`; continue; } // títulos 1, 2 e 3 das propostas
    html += `<p style="margin:0 0 14px 0">${linhas.map((l) => negrito(esc(l))).join('<br>')}</p>`;
  }
  fecha();
  // papel timbrado da Método (cabeçalho em imagem; endereço e contatos em texto, para aparecer mesmo com imagens bloqueadas)
  const fonte = 'font-family:Calibri,Arial,sans-serif';
  const cab = `<tr><td bgcolor="#2a8a8e" style="padding:0;background:#2a8a8e"><img src="${base}/email/cabecalho.png" width="640" height="90" alt="Método Telecomunicações" style="display:block;width:100%;max-width:640px;height:auto;border:0;color:#ffffff;font:bold 20px Arial,sans-serif;line-height:90px;text-align:center"></td></tr>`;
  const miolo = `<tr><td style="padding:26px 32px 8px 32px;${fonte};font-size:15px;line-height:1.5;color:#1a1a1a">${html}</td></tr>`;
  const rod = `<tr><td style="padding:16px 32px 20px 32px;background:#f1f6f6;border-top:3px solid #2a8a8e;${fonte};font-size:12px;line-height:1.5;color:#5b5f62">`
    + `<b style="color:#2a8a8e">Método Telecomunicações</b><br>Av. Barão Homem de Melo, nº 3.380 – Bairro Estoril<br>Belo Horizonte – MG – CEP 30.494-270<br>Tel.: (31) 2102-1100 – www.portalmetodo.com.br`
    + (rodape ? `<br><br><span style="font-size:11px;color:#7a7e81">${esc(rodape)}</span>` : '') + '</td></tr>';
  html = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="640" style="width:100%;max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e3e8e8">${cab}${miolo}${rod}</table>`;
  return { assunto, texto, html };
}

// ---------- público ----------
// Escolhe o melhor e-mail de cada provedor: comercial; se não houver, o pessoal só quando permitido. Privacidade nunca.
export function melhorEmail(isps, cnpj, { pessoal = false } = {}) {
  const c = contatoDe(isps, cnpj); if (!c) return null;
  return c.emails.find((e) => e.t === 'comercial') || (pessoal ? c.emails.find((e) => e.t === 'pessoal') : null) || null;
}

export function montarPublico(isps, contagem, { uf = '', soMaior = false, pessoal = false, busca = '', pontoPorIbge = null } = {}) {
  const q = busca.trim().toLowerCase();
  const out = [];
  for (const cnpj of Object.keys(isps?.provedores || {})) {
    const e = melhorEmail(isps, cnpj, { pessoal }); if (!e) continue;
    const v = variaveisDe(cnpj, isps, contagem, pontoPorIbge); if (!v) continue;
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
// incluirTeste: com o modo de teste ligado o aviso vai só para a caixa de teste, então os envios de teste também contam (para poder testar o aviso)
export const semRespostaVencido = (envio, dias = 3, agora = new Date(), incluirTeste = false) =>
  envio.status === 'enviado' && (incluirTeste || envio.detalhe !== 'Enviado em modo de teste') && !!envio.enviado_em && !envio.sdr_avisado_em && diasUteisEntre(envio.enviado_em, agora) >= dias;

// ---------- avisos internos (texto simples) ----------
export function avisoPositivo(envio) {
  return { assunto: `Projeto de Conectividade: retorno positivo de ${envio.nome}`,
    texto: `O provedor ${envio.nome} (CNPJ ${envio.cnpj}) respondeu com interesse no Projeto de Conectividade.\n\nContato: ${envio.email}\nEnviado em: ${envio.enviado_em ? new Date(envio.enviado_em).toLocaleString('pt-BR') : '-'}\n\nResposta:\n${envio.resposta_texto || '(sem texto)'}\n\nPróximo passo: retomar o contato para marcar a conversa de 20 minutos.` };
}
export function avisoResposta(envio) {
  return { assunto: `Projeto de Conectividade: ${envio.nome} respondeu`,
    texto: `O provedor ${envio.nome} (CNPJ ${envio.cnpj}) respondeu ao convite do Projeto de Conectividade.\n\nContato: ${envio.email}\nEnviado em: ${envio.enviado_em ? new Date(envio.enviado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '-'}\n\nResposta:\n${envio.resposta_texto || '(sem texto)'}\n\nPróximo passo: ler a resposta e marcar Positivo ou Negativo no Painel (aba Resultados).` };
}
export function avisoSdr(envio, dias) {
  return { assunto: `Projeto de Conectividade: ligar para ${envio.nome} (sem resposta em ${dias} dias úteis)`,
    texto: `Enviamos o convite do Projeto de Conectividade ao provedor ${envio.nome} (CNPJ ${envio.cnpj}) em ${envio.enviado_em ? new Date(envio.enviado_em).toLocaleDateString('pt-BR') : '-'} e não houve resposta em ${dias} dias úteis.\n\nE-mail usado: ${envio.email}\nAssunto enviado: ${envio.assunto || '-'}\n\nPróximo passo: entrar em contato manualmente (telefone ou WhatsApp) para tratar do projeto.` };
}

export const STATUS = {
  pendente: 'Na fila', enviado: 'Enviado', respondeu: 'Respondeu', positivo: 'Positivo', negativo: 'Negativo',
  sem_resposta: 'Sem resposta (SDR avisado)', removido: 'Pediu para sair', invalido: 'E-mail inválido', erro: 'Erro no envio', cancelado: 'Cancelado',
};
