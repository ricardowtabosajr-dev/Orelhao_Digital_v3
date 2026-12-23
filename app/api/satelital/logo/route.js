// Método Satelital: acha o site oficial do cliente e traz a logomarca e as redes sociais (antes era o
// servidor.mjs do projeto Starlink-Vendas, que rodava no computador). Regra do projeto: só vale o que é
// comprovado. O site é aceito se mostrar o CNPJ do cliente em alguma página; para prefeitura, vale o
// domínio oficial cidade.uf.gov.br que cite o município. A logo só vem de fonte forte (JSON-LD "logo" ou
// <img> com "logo" no próprio domínio), nunca de favicon.
// GET /api/satelital/logo?cnpj=&nome=&cidade=&email=&uf=&nat=

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const UA = 'Mozilla/5.0 (compatible; MetodoVendas/1.0)';
const LIVRES = /^(gmail|hotmail|outlook|yahoo|bol|uol|terra|ig|live|icloud|globo|msn)\./i;
const IGNORAR = /(facebook|instagram|linkedin|twitter|x\.com|youtube|wikipedia|cnpj|casadosdados|econodata|cnpja|empresas|infoplex|serasa|solutudo|telelistas|apontador|guiamais|google|bing|duckduckgo|reclameaqui|jusbrasil|mapquest|tiktok|glassdoor|indeed|gov\.br\/receita|minhareceita|brasilapi|listacnpj|consultasocio|transparencia|portaldatransparencia|boavista|ramal|rankia|trabalhabrasil|vagas|catho|infojobs)/i;

// só domínios públicos comuns (nada de IP, localhost ou rede interna)
const dominioOk = (d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(d) && !/^\d+(\.\d+)+$/.test(d) && !/(^|\.)(localhost|local|internal|lan|home|arpa)$/i.test(d) && d.length < 120;

async function buscar(url, ms = 9000, bin = false) {
  const h = new URL(url).hostname;
  if (!dominioOk(h)) throw new Error('domínio recusado');
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(ms), cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (!dominioOk(new URL(r.url).hostname)) throw new Error('domínio recusado');
  if (bin) { const buf = Buffer.from(await r.arrayBuffer()); return { buf, tipo: r.headers.get('content-type') || '', url: r.url }; }
  const txt = (await r.text()).slice(0, 1500000);
  return { txt, url: r.url };
}
const abs = (base, u) => { try { return new URL(u, base).href; } catch { return null; } };
const dominio = (s) => { try { return new URL(/^https?:/.test(s) ? s : 'https://' + s).hostname.replace(/^www\./, ''); } catch { return ''; } };

async function acharSite(nome, cidade, email) {
  const lista = [];
  if (email && email.includes('@')) { const d = email.split('@')[1].toLowerCase(); if (!LIVRES.test(d) && dominioOk(d)) lista.push(d); }
  try {
    const q = encodeURIComponent((nome + ' ' + (cidade || '') + ' site oficial').trim());
    const { txt } = await buscar('https://html.duckduckgo.com/html/?q=' + q, 9000);
    for (const m of txt.matchAll(/uddg=([^&"]+)/g)) {
      const d = dominio(decodeURIComponent(m[1]));
      if (d && dominioOk(d) && !IGNORAR.test(d) && !lista.includes(d)) lista.push(d);
      if (lista.length >= 4) break;
    }
  } catch { /* busca indisponível: segue só com o e-mail */ }
  const norm = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const toks = norm(nome).split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !/^(ltda|eireli|comercio|servicos|empresa|industria|sociedade|companhia)$/.test(t));
  const pont = (d) => { const n = norm(d).replace(/[^a-z0-9]/g, ''); return toks.reduce((a, t) => a + (n.includes(t) ? 1 : 0), 0) + (n.includes(toks.join('')) ? 2 : 0); };
  return lista.map((d, i) => ({ d, p: pont(d) * 10 - i })).sort((a, b) => b.p - a.p).map((x) => x.d);
}

function candidatos(html, base) {
  const c = [];
  const raizDe = (h) => { const p = h.replace(/^www\./, '').split('.'); return p.slice(-(/\.(com|net|org|gov|edu)\.[a-z]{2}$/.test(h) ? 3 : 2)).join('.'); };
  const add = (u, peso) => {
    const a = u && abs(base, u.replace(/&amp;/g, '&')); if (!a || a.startsWith('data:')) return;
    let ph = peso; try { if (raizDe(new URL(a).hostname) !== raizDe(new URL(base).hostname)) ph = Math.min(peso, 30); } catch { /* ignora */ }
    c.push({ url: a, peso: ph });
  };
  for (const m of html.matchAll(/"logo"\s*:\s*(?:"([^"]+)"|\{[^}]*?"url"\s*:\s*"([^"]+)")/g)) add(m[1] || m[2], 100);
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const t = m[0], src = /\bdata-(?:lazy-)?src=["']([^"']+)["']/i.exec(t) || /\bsrc=["']([^"']+)["']/i.exec(t);
    if (src && /logo/i.test(t) && !/sprite|icon-|footer-?logo.*partner/i.test(src[1])) add(src[1], 90);
  }
  const vistos = new Set();
  return c.filter((x) => !vistos.has(x.url) && vistos.add(x.url)).sort((a, b) => b.peso - a.peso).slice(0, 8);
}

async function logoForte(html, base) {
  for (const cand of candidatos(html, base).filter((x) => x.peso >= 90)) {
    try {
      const im = await buscar(cand.url, 9000, true);
      const tipo = im.tipo.split(';')[0].trim();
      if (!/^image\//.test(tipo) || im.buf.length < 500 || im.buf.length > 3e6) continue;
      return { origem: cand.url, tipo, dataUrl: 'data:' + tipo + ';base64,' + im.buf.toString('base64') };
    } catch { /* próximo */ }
  }
  return null;
}

// redes sociais e WhatsApp que o PRÓPRIO site da empresa publica
function acharRedes(textos) {
  const html = textos.join('\n'), out = {};
  const pega = (nome, re, ruim) => {
    const cont = new Map();
    for (const m of html.matchAll(re)) { const u = m[0].replace(/&amp;/g, '&').replace(/[\\"'<>)]+$/, ''); if (ruim && ruim.test(u)) continue; cont.set(u, (cont.get(u) || 0) + 1); }
    const top = [...cont.entries()].sort((a, b) => b[1] - a[1])[0]; if (top) out[nome] = top[0];
  };
  pega('instagram', /https?:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{2,40}\/?/gi, /instagram\.com\/(p|reel|reels|explore|accounts|sharer|share|tv|stories)\b/i);
  pega('facebook', /https?:\/\/(?:www\.|pt-br\.|m\.)?facebook\.com\/(?!sharer|share|dialog|plugins|tr\b|login|policies)[A-Za-z0-9_.\-]{3,80}\/?/gi);
  pega('whatsapp', /https?:\/\/(?:wa\.me\/\d{10,15}|api\.whatsapp\.com\/send\/?\?phone=\d{10,15}|web\.whatsapp\.com\/send\?phone=\d{10,15}|chat\.whatsapp\.com\/[A-Za-z0-9]+)/gi);
  pega('linkedin', /https?:\/\/(?:www\.|br\.)?linkedin\.com\/(?:company|school)\/[A-Za-z0-9_.\-%]{2,80}\/?/gi);
  pega('youtube', /https?:\/\/(?:www\.)?youtube\.com\/(?:@[A-Za-z0-9_.\-]{2,60}|channel\/[A-Za-z0-9_\-]{10,40}|c\/[A-Za-z0-9_.\-]{2,60}|user\/[A-Za-z0-9_.\-]{2,60})/gi);
  pega('x', /https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(?!intent|share|home|i\/)[A-Za-z0-9_]{2,30}\/?/gi);
  pega('tiktok', /https?:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.]{2,40}/gi);
  return out;
}

// o site só é aceito se mostrar o CNPJ da empresa em alguma página (rodapé, contato, privacidade...)
async function verificarSite(dom, cnpj) {
  const fmt = cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  const tem = (t) => t.includes(fmt) || new RegExp('(?<!\\d)' + cnpj + '(?!\\d)').test(t);
  let home;
  try { home = await buscar('https://' + dom, 9000); } catch { try { home = await buscar('http://' + dom, 9000); } catch { return null; } }
  const paginas = [home];
  const links = new Set(['/contato', '/sobre', '/quem-somos', '/fale-conosco', '/politica-de-privacidade', '/privacidade', '/termos-de-uso']);
  for (const m of home.txt.matchAll(/href=["']([^"'#]+)["']/gi)) { if (/contato|sobre|quem-somos|privacidade|termos|institucional|fale/i.test(m[1])) { const u = abs(home.url, m[1]); if (u) links.add(u); } if (links.size > 14) break; }
  const raiz = (u) => new URL(u).hostname.replace(/^www\./, '').split('.').slice(-2).join('.');
  let achou = tem(home.txt);
  for (const l of links) {
    if (achou) break;
    try { const u = abs(home.url, l); if (!u || raiz(u) !== raiz(home.url)) continue; const p = await buscar(u, 7000); paginas.push(p); achou = tem(p.txt); } catch { /* próxima */ }
  }
  if (!achou) return null;
  const logo = await logoForte(home.txt, home.url);
  return { site: dom, siteUrl: home.url, logo, redes: acharRedes(paginas.map((p) => p.txt)), prova: 'CNPJ ' + fmt + ' encontrado no site ' + dom };
}

// prefeitura/órgão público: o domínio cidade.uf.gov.br só é concedido a governo
async function verificarGov(cidade, uf, nome) {
  const sem = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const slugs = new Set([sem(cidade).replace(/[^a-z0-9]+/g, '')]);
  const limpo = sem(nome).replace(/\b(prefeitura|municipal|municipio|de|do|da|gabinete|prefeito|secretaria|camara|fundo)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (limpo) { slugs.add(limpo.replace(/[^a-z0-9]+/g, '')); slugs.add(limpo.replace(/[^a-z0-9]+/g, '-')); }
  for (const sl of slugs) {
    if (!sl) continue;
    const dom = sl + '.' + uf.toLowerCase() + '.gov.br';
    let home; try { home = await buscar('https://' + dom, 9000); } catch { continue; }
    if (!sem(home.txt).includes(sem(cidade))) continue;
    const logo = await logoForte(home.txt, home.url);
    return { site: dom, siteUrl: home.url, logo, redes: acharRedes([home.txt]), prova: 'domínio oficial de governo ' + dom + ' (município de ' + cidade + '/' + uf.toUpperCase() + ')' };
  }
  return null;
}

const resposta = (r, motivoSemLogo) => ({ ok: !!r.logo, confirmado: true, site: r.site, siteUrl: r.siteUrl, redes: r.redes, prova: r.prova,
  origem: r.logo && r.logo.origem, dataUrl: r.logo && r.logo.dataUrl, motivo: r.logo ? undefined : motivoSemLogo });

// Só quem está dentro do Método Satelital (senha de gestão "geral") usa esta rota: sem isso, qualquer um na
// internet poderia mandar o servidor buscar sites em massa e gastar a cota da Vercel. A senha vai no cabeçalho
// (nunca na URL) e é conferida no banco pela mesma função das outras telas (gestao_perfil, com o freio de tentativas).
async function senhaOk(senha) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!senha || senha.length > 200 || !url || !chave) return false;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/gestao_perfil`, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
      headers: { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_senha: senha }),
    });
    return r.ok && (await r.json()) === 'geral';
  } catch { return false; }
}

export async function GET(req) {
  const envia = (o) => NextResponse.json(o, { headers: { 'Cache-Control': 'no-store' } });
  if (!(await senhaOk(req.headers.get('x-gestao-senha') || ''))) return NextResponse.json({ ok: false, motivo: 'Acesso negado.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  // só a própria tela do sistema chama esta rota
  const origem = req.headers.get('origin') || req.headers.get('referer') || '';
  const host = req.headers.get('host') || '';
  try { if (origem && new URL(origem).host !== host) return new NextResponse(null, { status: 403 }); } catch { return new NextResponse(null, { status: 403 }); }
  try {
    const p = new URL(req.url).searchParams;
    const cnpj = (p.get('cnpj') || '').replace(/\D/g, '');
    if (cnpj.length !== 14) return envia({ ok: false, motivo: 'CNPJ ausente.' });
    const uf = (p.get('uf') || '').replace(/[^a-z]/gi, '').slice(0, 2), nat = p.get('nat') || '';
    const nome = (p.get('nome') || '').slice(0, 200), cidade = (p.get('cidade') || '').slice(0, 100), email = (p.get('email') || '').slice(0, 200);
    if (/^1/.test(nat) && uf) {
      const g = await verificarGov(cidade, uf, nome);
      if (g) return envia(resposta(g, 'Site oficial confirmado, mas a logo não pôde ser identificada com certeza.'));
    }
    for (const d of await acharSite(nome, cidade, email)) {
      const r = await verificarSite(d, cnpj);
      if (r) return envia(resposta(r, 'Site confirmado (' + r.site + '), mas a logo não pôde ser identificada com certeza.'));
    }
    return envia({ ok: false, motivo: 'Não consegui confirmar a logo com certeza.' });
  } catch (e) { return envia({ ok: false, motivo: 'Falha na busca: ' + e.message }); }
}
