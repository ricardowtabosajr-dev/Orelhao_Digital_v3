// Método Satelital: preenche o modelo Word da proposta (public/satelital/modelo-starlink.docx) no navegador.
// Tradução do gerar_proposta.py do projeto Starlink-Vendas (python-docx), com as mesmas regras:
//  - tudo o que o sistema preenche sai em VERMELHO para o consultor conferir (número e data em preto);
//  - a linha {item} da tabela de investimento vira uma linha por item;
//  - parágrafo que só tinha marcador e ficou vazio sai do documento;
//  - logo/brasão do cliente vai grande no alto da capa (no lugar de image1.jpg), solto para mover ou trocar.
// O modelo pode ser trocado por outro com os mesmos marcadores entre chaves.

import PizZip from 'pizzip';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const INI = '', FIM = '';

// ---------- números ----------
const UNID = 'zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split(' ');
const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CEN = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function ate999(n) {
  if (n === 100) return 'cem';
  const p = [];
  if (n >= 100) { p.push(CEN[Math.floor(n / 100)]); n %= 100; }
  if (n >= 20) { p.push(DEZ[Math.floor(n / 10)]); n %= 10; }
  if (n) p.push(UNID[n]);
  return p.join(' e ');
}
export function extenso(valor) {
  const t = Math.round(valor * 100), reais = Math.floor(t / 100), cent = t % 100, mil = Math.floor(reais / 1000), resto = reais % 1000;
  let x = '';
  if (mil) x = mil === 1 ? 'mil' : ate999(mil) + ' mil';
  if (resto) x += (x ? (resto < 100 || resto % 100 === 0 ? ' e ' : ', ') : '') + ate999(resto);
  x = (x || 'zero') + (reais === 1 ? ' real' : ' reais');
  if (cent) x += ' e ' + ate999(cent) + (cent === 1 ? ' centavo' : ' centavos');
  return x;
}
export const brl = (v) => 'R$ ' + (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const D = (v) => (String(v ?? '') ? INI + v + FIM : '');

// ---------- XML ----------
const filhos = (el, nome, ns = W) => Array.from(el.childNodes).filter((n) => n.nodeType === 1 && n.localName === nome && n.namespaceURI === ns);
const todos = (el, nome, ns = W) => Array.from(el.getElementsByTagNameNS(ns, nome));
function paragrafoDe(n) { let a = n.parentNode; while (a && !(a.localName === 'p' && a.namespaceURI === W)) a = a.parentNode; return a; }
// textos (w:t) deste parágrafo, sem os de parágrafos internos (caixas de texto)
const textos = (p) => todos(p, 't').filter((t) => paragrafoDe(t) === p);
const textoDe = (p) => textos(p).map((t) => t.textContent).join('');
const preserva = (t) => t.setAttributeNS(XML_NS, 'xml:space', 'preserve');

const ORDEM_RPR_DEPOIS_COR = ['spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
function vermelho(run) {
  const doc = run.ownerDocument;
  let rpr = filhos(run, 'rPr')[0];
  if (!rpr) { rpr = doc.createElementNS(W, 'w:rPr'); run.insertBefore(rpr, run.firstChild); }
  filhos(rpr, 'color').forEach((c) => rpr.removeChild(c));
  const cor = doc.createElementNS(W, 'w:color'); cor.setAttributeNS(W, 'w:val', 'FF0000');
  const depois = Array.from(rpr.childNodes).find((n) => n.nodeType === 1 && ORDEM_RPR_DEPOIS_COR.includes(n.localName));
  rpr.insertBefore(cor, depois || null);
}

// divide o trecho nos marcadores e deixa em vermelho só o que veio do sistema
function pinta(t) {
  const partes = []; let dado = false;
  for (const pedaco of (t.textContent || '').split(new RegExp(`([${INI}${FIM}])`))) {
    if (pedaco === INI || pedaco === FIM) dado = pedaco === INI;
    else if (pedaco) partes.push([pedaco, dado]);
  }
  if (!partes.length) partes.push(['', false]);
  const r = t.parentNode, doc = t.ownerDocument;
  const lista = Array.from(r.childNodes), depois = lista.slice(lista.indexOf(t) + 1);
  const formato = filhos(r, 'rPr')[0];
  let ult = r;
  partes.forEach(([texto, verm], i) => {
    let nt;
    if (i) {
      const novo = doc.createElementNS(W, 'w:r');
      if (formato) novo.appendChild(formato.cloneNode(true));
      nt = doc.createElementNS(W, 'w:t'); novo.appendChild(nt);
      ult.parentNode.insertBefore(novo, ult.nextSibling); ult = novo;
    } else nt = t;
    nt.textContent = texto; preserva(nt);
    if (verm) vermelho(nt.parentNode);
  });
  if (ult !== r) depois.forEach((f) => ult.appendChild(f)); // quebras/tabulações continuam no fim
}

function preenche(p, campos) {
  const ts = textos(p);
  const cheio = ts.map((t) => t.textContent).join('');
  if (!cheio.includes('{')) return cheio;
  const chaves = Object.keys(campos);
  ts.forEach((t) => { let s = t.textContent; chaves.forEach((k) => { if (s.includes(k)) s = s.split(k).join(campos[k]); }); t.textContent = s; });
  let novo = ts.map((t) => t.textContent).join('');
  if (chaves.some((k) => novo.includes(k))) { // o Word dividiu o marcador em pedaços
    chaves.forEach((k) => { novo = novo.split(k).join(campos[k]); });
    ts[0].textContent = novo; ts.slice(1).forEach((t) => { t.textContent = ''; });
  }
  ts.forEach(preserva);
  const final = ts.map((t) => t.textContent).join('');
  ts.forEach((t) => { const s = t.textContent; if (s && (s.includes(INI) || s.includes(FIM))) pinta(t); });
  return final.split(INI).join('').split(FIM).join('');
}

function remove(p) {
  if (!todos(p, 'drawing').length && !todos(p, 'sectPr').length && p.parentNode) p.parentNode.removeChild(p);
}

function ac(d, prefeitura) {
  const nome = d.nome || '', cargo = d.cargo || '', trat = d.trat || '';
  if (!nome) return prefeitura ? 'DO GABINETE DO PREFEITO' : 'DO RESPONSÁVEL';
  const prep = ['EXMA. SRA.', 'ILMA. SRA.', 'SRA.', 'DRA.'].includes(trat) ? 'DA' : trat === 'SR(A).' ? 'DO(A)' : 'DO';
  return `${prep} ${trat} ${nome.toUpperCase()}` + (cargo ? ` (${cargo.toUpperCase()})` : '');
}

// parágrafo com a descrição do serviço, logo antes da tabela de investimento
function descricao(doc, tabela, texto) {
  const body = todos(doc, 'body')[0];
  const modelo = todos(body, 'p').find((p) => textoDe(p).includes('{intro}'));
  const p = doc.createElementNS(W, 'w:p');
  const ppr = doc.createElementNS(W, 'w:pPr');
  const sp = doc.createElementNS(W, 'w:spacing'); sp.setAttributeNS(W, 'w:after', '189');
  const jc = doc.createElementNS(W, 'w:jc'); jc.setAttributeNS(W, 'w:val', 'both');
  ppr.appendChild(sp); ppr.appendChild(jc); p.appendChild(ppr);
  const r = doc.createElementNS(W, 'w:r');
  const fmt = modelo && textos(modelo).find((t) => t.textContent);
  const rpr = fmt && filhos(fmt.parentNode, 'rPr')[0];
  if (rpr) r.appendChild(rpr.cloneNode(true));
  const t = doc.createElementNS(W, 'w:t'); t.textContent = texto; preserva(t); r.appendChild(t); p.appendChild(r);
  tabela.parentNode.insertBefore(p, tabela);
}

// ---------- logo da capa ----------
function carregaImagem(src) {
  return new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => erro(new Error('imagem não suportada')); im.src = src; });
}
// só o brasão/logo: tira a margem branca ou transparente; logo clara ganha fundo azul-escuro; vira JPEG
async function prepararLogo(dataUrl) {
  const im = await carregaImagem(dataUrl);
  const w0 = im.naturalWidth, h0 = im.naturalHeight;
  if (!w0 || !h0) throw new Error('imagem vazia');
  const c0 = document.createElement('canvas'); c0.width = w0; c0.height = h0;
  const x0 = c0.getContext('2d', { willReadFrequently: true }); x0.drawImage(im, 0, 0);
  const px = x0.getImageData(0, 0, w0, h0).data;
  let soma = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { soma += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; n++; }
  const clara = n > 0 && soma / n > 170;
  let x1 = w0, y1 = h0, x2 = -1, y2 = -1;
  for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) {
    const i = (y * w0 + x) * 4, a = px[i + 3];
    let marca;
    if (clara) marca = a > 0;
    else { // diferença em relação ao branco, depois de pôr a imagem sobre fundo branco
      const k = a / 255, dr = 255 - (px[i] * k + 255 * (1 - k)), dg = 255 - (px[i + 1] * k + 255 * (1 - k)), db = 255 - (px[i + 2] * k + 255 * (1 - k));
      marca = (0.299 * dr + 0.587 * dg + 0.114 * db) > 12;
    }
    if (marca) { if (x < x1) x1 = x; if (y < y1) y1 = y; if (x > x2) x2 = x; if (y > y2) y2 = y; }
  }
  let sx = 0, sy = 0, sw = w0, sh = h0;
  if (x2 >= x1 && y2 >= y1) { sx = x1; sy = y1; sw = x2 - x1 + 1; sh = y2 - y1 + 1; }
  const k = Math.min(900 / sw, 900 / sh), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const c = document.createElement('canvas'); c.width = w + 16; c.height = h + 16;
  const x = c.getContext('2d');
  x.fillStyle = clara ? 'rgb(10,26,58)' : '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high'; x.drawImage(im, sx, sy, sw, sh, 8, 8, w, h);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), prop: c.width / c.height };
}
function enquadra(doc, rid, prop) {
  for (const anc of todos(doc, 'anchor', WP)) {
    if (!todos(anc, 'blip', A).some((b) => b.getAttributeNS(R, 'embed') === rid)) continue;
    let cx = 2736000, cy = Math.round(2736000 / prop); // até 7,6 cm de largura
    if (cy > 2448000) { cx = Math.round(2448000 * prop); cy = 2448000; } // e 6,8 cm de altura
    const ext = filhos(anc, 'extent', WP)[0];
    const posH = filhos(filhos(anc, 'positionH', WP)[0], 'posOffset', WP)[0];
    const posV = filhos(filhos(anc, 'positionV', WP)[0], 'posOffset', WP)[0];
    const centro = parseInt(posH.textContent, 10) + Math.floor(parseInt(ext.getAttribute('cx'), 10) / 2);
    [ext, ...todos(anc, 'ext', A).filter((e) => e.getAttribute('cx'))].forEach((e) => { e.setAttribute('cx', String(cx)); e.setAttribute('cy', String(cy)); });
    posH.textContent = String(centro - Math.floor(cx / 2) - 180000);
    posV.textContent = '420000';
  }
}

let modeloCache = null;
async function lerModelo() {
  if (!modeloCache) {
    const r = await fetch('/satelital/modelo-starlink.docx', { cache: 'no-cache' });
    if (!r.ok) throw new Error('modelo da proposta não encontrado');
    modeloCache = await r.arrayBuffer();
  }
  return new PizZip(modeloCache);
}

/** Gera o .docx da proposta. dados: o mesmo objeto que o projeto Starlink mandava ao gerar_proposta.py. Devolve um Blob. */
export async function gerarWord(dados, { aviso } = {}) {
  const zip = await lerModelo();
  const doc = new DOMParser().parseFromString(zip.file('word/document.xml').asText(), 'application/xml');
  const c = dados.cliente, prazo = dados.prazo;
  const mini = dados.qtd.mini || 0, std = dados.qtd.standard || 0, tel = dados.linhas_tel || 0, web = dados.linhas_webex || 0;
  const totalKits = mini + std;
  const kits = [mini ? `${mini} Mini X` : '', std ? `${std} Standard` : ''].filter(Boolean).join(' e ');
  const prefeitura = c.natCod === '1244';
  const cidade = c.cidadeNome;
  const quem = prefeitura ? `à Prefeitura de ${D(cidade + ' - ' + c.uf)}` : `à ${D(c.razao)} (${D(cidade + ' - ' + c.uf)})`;
  const nk = `${totalKits} ` + (totalKits === 1 ? 'kit' : 'kits');
  const servicos = ['internet via satélite'].concat(tel ? ['número de telefone no celular'] : [], web ? ['reuniões por vídeo com Webex'] : []);
  const lista = servicos.length === 1 ? servicos[0] : servicos.slice(0, -1).join(', ') + ' e ' + servicos[servicos.length - 1];
  const oferta = totalKits ? `o fornecimento de ${D(nk)} de antena satelital (${D(kits)}), com ${D(lista)}`
    : 'os serviços de ' + D([tel ? `telefone no celular (${tel})` : '', web ? `Webex (${web})` : ''].filter(Boolean).join(' e '));
  const linhas = [tel ? D(`${tel} ` + (tel === 1 ? 'linha' : 'linhas')) + ' de telefone no celular' : '', web ? D(`${web} ` + (web === 1 ? 'acesso' : 'acessos')) + ' Webex' : ''].filter(Boolean).join(' e ');
  const final = dados.total, promo = dados.promo;
  let valor;
  if (promo) {
    const partes = promo.fases.map((f) => {
      const quando = !f.ate ? `a partir do mês ${f.de}` : (f.de === f.ate ? `no mês ${f.de}` : `nos meses ${f.de} a ${f.ate}`);
      return `${D(brl(f.total) + ' (' + extenso(f.total) + ')')} por mês ${quando}`;
    });
    const junta = partes.length === 1 ? partes[0] : partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1];
    valor = `${junta}, em contrato de ${D(prazo + ' meses')}.` + (dados.exemplo ? ' VALORES DE EXEMPLO.' : '') + ' ' + D((promo.notas || []).join(' '));
  } else {
    valor = `${D(brl(final) + ' (' + extenso(final) + ')')}, em contrato de ${D(prazo + ' meses')}.` + (dados.exemplo ? ' VALORES DE EXEMPLO.' : '');
  }
  const cons = dados.consultor || {}, email = cons.email || '';
  const campos = {
    '{numero}': dados.numero, '{data}': dados.data, '{prazo}': D(prazo),
    '{consultor_nome}': D(cons.nome || 'NOME DO CONSULTOR'),
    '{consultor_fone}': D(cons.fone || 'Telefone do consultor'),
    '{consultor_email}': D(email || 'E-mail do consultor'),
    '{destinatario}': '  ' + D(String(c.razao || '').toUpperCase()) + '  ',
    '{ac}': 'A/C  ' + D(ac(dados.destinatario || {}, prefeitura)),
    '{email_usuario}': D(email.split('@')[0] || 'xxxxxxxxxxxx.xxxx'),
    '{email_dominio}': '@' + (email.split('@')[1] || 'metodotelecom.com.br'),
    '{intro}': `A Método Telecomunicações apresenta ${quem} esta proposta comercial para ${oferta}, em um único pacote, com envio dos equipamentos e suporte da Método.`,
    '{aplicacoes}': prefeitura ? 'Aplicações no dia a dia da prefeitura:' : 'Aplicações no dia a dia:',
    '{escopo_fornecimento}': totalKits ? 'Fornecimento de ' + [mini ? D(`${mini} ` + (mini === 1 ? 'kit' : 'kits') + ' de antena satelital Mini X') : '', std ? D(`${std} ` + (std === 1 ? 'kit' : 'kits') + ' de antena satelital Standard') : ''].filter(Boolean).join(' e ') + ';' : '',
    '{escopo_instalacao}': totalKits ? 'Envio dos equipamentos pelos Correios ou empresa de entrega; a instalação é feita pela contratante;' : '',
    '{escopo_linhas}': linhas ? `Ativação de ${linhas};` : '',
    '{valor_total}': valor,
  };
  const body = todos(doc, 'body')[0];
  const tabela = todos(body, 'tbl').find((t) => todos(t, 't').some((x) => x.textContent.includes('{item}')));
  if (!tabela) throw new Error('o modelo não tem a tabela de investimento ({item})');
  const modelo = filhos(tabela, 'tr').find((r) => todos(r, 't').some((x) => x.textContent.includes('{item}')));
  if (dados.descricao) descricao(doc, tabela, dados.descricao);
  let ult = modelo;
  dados.itens.forEach((it, i) => {
    const n = modelo.cloneNode(true);
    const fixo = /^(TOTAL MENSAL|A PARTIR DO)/.test(it.desc);
    todos(n, 'p').forEach((p) => preenche(p, { '{item}': D(it.n ?? i + 1), '{descricao}': fixo ? it.desc : D(it.desc), '{qtd}': D(it.qtd ?? ''), '{total}': D(it.total) }));
    tabela.insertBefore(n, ult.nextSibling); ult = n;
  });
  tabela.removeChild(modelo);
  for (const p of todos(body, 'p')) {
    if (!p.parentNode) continue;
    const antes = textoDe(p);
    if ((antes.startsWith('Starlink Mini X:') && !mini) || (antes.startsWith('Starlink Standard:') && !std)) { remove(p); continue; }
    const depois = preenche(p, campos);
    if (antes.trim() && !depois.trim()) remove(p);
  }
  if (c.logo) {
    try {
      const { bytes, prop } = await prepararLogo(c.logo);
      const rels = new DOMParser().parseFromString(zip.file('word/_rels/document.xml.rels').asText(), 'application/xml');
      const rel = Array.from(rels.getElementsByTagName('Relationship')).find((x) => /\/image$/.test(x.getAttribute('Type')) && /image1\.jpg$/.test(x.getAttribute('Target')));
      if (rel) { zip.file('word/media/image1.jpg', bytes); enquadra(doc, rel.getAttribute('Id'), prop); }
    } catch (e) { aviso?.('Logo não inserida (' + e.message + '): fica em branco para o consultor colocar no Word.'); }
  }
  zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));
  return zip.generate({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
}
