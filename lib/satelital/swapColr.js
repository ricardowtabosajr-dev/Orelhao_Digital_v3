// Swap COLR (22/12/2026): troca de orelhões ativos pela antena satelital da Método.
// Usa SÓ as bases deste projeto, que vêm de planilhas próprias (nunca os dados de orelhões do resto do sistema):
//   isps: provedores de internet (ISPs) por CNPJ e município;
//   tups: números de orelhões ativos, com uso validado pela Anatel.
// As planilhas ainda vão chegar: as colunas são reconhecidas pelo nome do cabeçalho (ACHA), sem depender da ordem.
// Cada base chega como { cols: [...], linhas: [[...], ...] } ou como lista de objetos.

export const tiraAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
export const soDigitos = (s) => String(s ?? '').replace(/\D/g, '');
export const cnpjFmt = (d) => soDigitos(d).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
export function cnpjOk(c) {
  const d = soDigitos(c); if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n) => { let s = 0, p = n - 7; for (let i = 0; i < n; i++) { s += +d[i] * p--; if (p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +d[12] && dv(13) === +d[13];
}

// Receita Federal: BrasilAPI e, se falhar, Minha Receita (o mesmo caminho da tela de vendas)
export async function consultaCnpj(cnpj) {
  const d = soDigitos(cnpj);
  const um = async (url) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
    try { const r = await fetch(url, { signal: ctl.signal }); if (r.status === 404) throw new Error('nf'); if (!r.ok) throw new Error('http' + r.status); return await r.json(); } finally { clearTimeout(t); }
  };
  let j;
  try { j = await um('https://brasilapi.com.br/api/cnpj/v1/' + d); } catch (e) { if (e.message === 'nf') throw e; j = await um('https://minhareceita.org/' + d); }
  return {
    cnpj: cnpjFmt(d), razao: j.razao_social || '', fantasia: j.nome_fantasia || '', cidade: j.municipio || '', uf: j.uf || '',
    ibge: String(j.codigo_municipio_ibge || ''), situacao: j.descricao_situacao_cadastral || '', natCod: String(j.codigo_natureza_juridica || ''),
    natureza: j.natureza_juridica || '', fone: j.ddd_telefone_1 ? '(' + String(j.ddd_telefone_1).slice(0, 2) + ') ' + String(j.ddd_telefone_1).slice(2) : '', email: (j.email || '').toLowerCase(),
    endereco: [[j.descricao_tipo_de_logradouro, j.logradouro].filter(Boolean).join(' '), j.numero, j.bairro].filter(Boolean).join(', '),
  };
}

// base -> lista de objetos { coluna: valor }
export function normalizaBase(b) {
  if (!b) return null;
  if (Array.isArray(b)) return b.filter((x) => x && typeof x === 'object');
  if (Array.isArray(b.cols) && Array.isArray(b.linhas)) return b.linhas.map((l) => Object.fromEntries(b.cols.map((c, i) => [c, l[i] ?? ''])));
  return null;
}

// papel de cada coluna pelo nome do cabeçalho
const ACHA = {
  cnpj: /CNPJ/, ibge: /IBGE/, uf: /^(UF|ESTADO|SG_?UF)$/, mun: /MUNIC|CIDADE|LOCALIDADE/,
  nome: /RAZAO|PROVEDOR|NOME|ISP|EMPRESA|PRESTADORA|OPERADORA/,
  numero: /TERMINAL|TELEFONE|^N(UMERO|RO|º)?\b|ACESSO|LINHA|^TUP$/,
  status: /STATUS|SITUA/, lat: /^LAT/, lng: /^(LNG|LON)/,
};
export function colunas(linhas) {
  const cab = Object.keys(linhas?.[0] || {}), papel = {};
  for (const [k, re] of Object.entries(ACHA)) papel[k] = cab.find((c) => re.test(tiraAcento(c)) && !Object.values(papel).includes(c)) || null;
  return papel;
}

const mesmoMunicipio = (l, p, cli) => {
  if (p.ibge && cli.ibge && soDigitos(l[p.ibge])) return soDigitos(l[p.ibge]).slice(0, 6) === soDigitos(cli.ibge).slice(0, 6); // IBGE com ou sem o dígito final
  if (!p.mun) return false;
  return tiraAcento(l[p.mun]) === tiraAcento(cli.cidade) && (!p.uf || tiraAcento(l[p.uf]) === tiraAcento(cli.uf));
};
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

// cruza o CNPJ consultado com as duas bases do projeto
export function cruzar(cli, bases) {
  const res = {};
  const isps = normalizaBase(bases?.isps);
  if (!isps) res.isps = { semBase: true };
  else {
    const p = colunas(isps), cnpj = soDigitos(cli.cnpj);
    const porCnpj = p.cnpj ? isps.filter((l) => soDigitos(l[p.cnpj]) === cnpj) : [];
    const noMunicipio = isps.filter((l) => mesmoMunicipio(l, p, cli) && !porCnpj.includes(l));
    res.isps = { total: isps.length, papel: p, porCnpj, noMunicipio };
  }
  const tups = normalizaBase(bases?.tups);
  if (!tups) res.tups = { semBase: true };
  else {
    const p = colunas(tups);
    const lista = tups.filter((l) => mesmoMunicipio(l, p, cli)).map((l) => ({
      numero: soDigitos(p.numero ? l[p.numero] : ''), status: p.status ? String(l[p.status] ?? '') : '',
      lat: p.lat ? num(l[p.lat]) : null, lng: p.lng ? num(l[p.lng]) : null, linha: l,
    }));
    res.tups = { total: tups.length, papel: p, lista };
  }
  return res;
}

// número do orelhão para leitura: (DD) NNNN-NNNN
export const foneFmt = (d) => { const s = soDigitos(d); return s.length >= 10 ? '(' + s.slice(0, 2) + ') ' + s.slice(2, -4) + '-' + s.slice(-4) : s; };

// ---------- base dos orelhões COLR (migração 027) ----------
// Arquivo preparado a partir da planilha COLR (só os COM tráfego; município pelo limite do IBGE;
// localizados herdados do Orelhão Digital quando há par seguro): { arquivo, total, municipios, localizados, tups: [...] }
export function validaBaseTups(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.tups) || !j.tups.length) return 'O arquivo não tem a lista de orelhões (tups).';
  const ruim = j.tups.find((t) => !/^\d{10,11}$/.test(String(t.term || '')) || !Number.isFinite(t.lat) || !Number.isFinite(t.lng) || !t.uf || !t.municipio);
  if (ruim) return 'Orelhão com dado faltando no arquivo: ' + (ruim.term || '(sem número)') + '.';
  return '';
}
const LOCALIZADO_SWAP = 'Posição corrigida manualmente (Swap COLR)';
// pontos do mapa: a base + as posições marcadas no Swap (que ficam à parte e sobrevivem à troca da base)
export function montarPontos(base, marcas) {
  const m = new Map((marcas || []).map((x) => [String(x.term), x]));
  return (base?.tups || []).map((t) => {
    const k = m.get(String(t.term)); if (!k) return t;
    return { ...t, lat: k.lat, lng: k.lng, origem_desc: LOCALIZADO_SWAP, marcadoEm: k.em,
      sv: k.sv_lat != null ? { lat: k.sv_lat, lng: k.sv_lng, heading: k.sv_heading, pitch: k.sv_pitch } : t.sv };
  });
}
// orelhões da base que ficam no município do CNPJ consultado (código IBGE; sem ele, nome + UF)
export const doMunicipio = (pontos, cli) => pontos.filter((p) => (cli.ibge && p.ibge
  ? String(p.ibge).slice(0, 6) === String(cli.ibge).slice(0, 6)
  : tiraAcento(p.municipio) === tiraAcento(cli.cidade) && p.uf === cli.uf));
// base de ISPs (planilha "TUPs e provedores", só os municípios dos orelhões COLR): { tipo: 'isps', provedores, municipios, tups }
export function validaBaseIsps(j) {
  if (!j || j.tipo !== 'isps' || !j.provedores || !j.municipios || !j.tups) return 'O arquivo não é a base de ISPs preparada do Swap COLR.';
  return '';
}

// Contatos dos provedores (23/12/2026): vêm no mesmo arquivo da base de ISPs (campo "contatos", por CNPJ):
// { site, si (situação na Receita), e: [[e-mail, tipo, página]], f: [[número, origem, whatsapp]] }.
// Tipos de e-mail: comercial, pessoal, privacidade (LGPD, ouvidoria: não serve para venda).
export const TIPO_EMAIL = { comercial: 'Comercial', pessoal: 'Pessoal', privacidade: 'Privacidade' };
export const contatoDe = (isps, cnpj) => {
  const c = isps?.contatos?.[cnpj]; if (!c) return null;
  return { site: c.site || '', situacao: c.si || '', emails: (c.e || []).map(([e, t, o]) => ({ e, t, o })), fones: (c.f || []).map(([n, o, w]) => ({ n, o, w: !!w })) };
};
// E-mails digitados à mão (30/12/2026): ficam numa tabela própria e são juntados aos contatos na hora de carregar.
// O digitado vai na frente, como comercial, e marcado com origem "manual"; todas as telas (mapa, Painel, campanha) usam contatoDe, então enxergam sem mudar.
export function juntarEmailsManuais(isps, manuais) {
  if (!isps) return isps;
  const bruto = manuais && typeof manuais === 'object' && !manuais.erro ? manuais : {};
  // o banco guarda o CNPJ só com dígitos; a base usa o CNPJ formatado (00.000.000/0000-00) como chave
  const chave = new Map(Object.keys(isps.provedores || {}).map((k) => [k.replace(/\D/g, ''), k]));
  const m = {};
  for (const [d, x] of Object.entries(bruto)) if (x?.e) m[chave.get(d) || d] = x;
  if (!Object.keys(m).length && !isps.contatos) return { ...isps, manuais: m };
  const contatos = { ...(isps.contatos || {}) };
  for (const [cnpj, x] of Object.entries(m)) {
    const c = contatos[cnpj] || {};
    contatos[cnpj] = { ...c, e: [[x.e, 'comercial', 'manual'], ...(c.e || []).filter(([e]) => e !== x.e)] };
  }
  return { ...isps, contatos, manuais: m };
}
export const emailUtil = (c) => (c?.emails || []).find((x) => x.t === 'comercial') || (c?.emails || []).find((x) => x.t === 'pessoal') || null;
