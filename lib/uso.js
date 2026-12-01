// Uso do sistema: cruza o registro de uso do mapa (migração 014) com a planilha da Ação TUPs
// para chegar ao consultor provável de cada aparelho — sem login, só por evidência:
//   1. municípios consultados que estão na carteira do consultor (o sinal mais forte);
//   2. estados consultados onde o consultor atua;
//   3. estado de onde a pessoa acessa (pela rede, aproximado).
// É inferência, não certeza: cada palpite vem com o nível de confiança e o porquê.

import { chaveMun, nk } from '@/lib/acaoTups';
import { indicePlanilha, resumoAcao } from '@/components/MunicipioCartoes';

const PESO_MUN = 4;    // município consultado da carteira do consultor
const PESO_UF = 1;     // estado consultado onde o consultor atua
const PESO_REDE = 2;   // acessa de um estado onde o consultor atua (proporção das aberturas)
export const CONF_MIN = 25; // abaixo disso: "Não identificado"

export const rotuloAparelho = (id) => 'Aparelho ' + String(id || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase();
export const faixaConf = (c) => (c >= 70 ? 'alta' : c >= 45 ? 'media' : 'baixa');
const reuniao = (r) => /reuni|agend/.test(nk(r.estagio) + ' ' + nk(r.statusOrig) + ' ' + nk(r.sdrStatus));

// carteira de cada consultor a partir da planilha: { nome: { ufs:Set, muns:Map(chave → resumo) } }
export function carteiras(planilha) {
  const idx = indicePlanilha(planilha);
  const porMun = {};
  const cart = {};
  for (const k of Object.keys(idx)) {
    const h = idx[k], ref = h.base || h.cons || h.sdr;
    if (!ref?.uf || !ref?.municipio) continue;
    const r = resumoAcao(h);
    if (!r.naPlanilha) continue;
    const info = { ...r, uf: String(ref.uf).toUpperCase(), municipio: ref.municipio, reuniao: reuniao(r) };
    porMun[k] = info;
    if (!r.consultor) continue;
    const c = (cart[r.consultor] ??= { nome: r.consultor, ufs: new Set(), muns: new Map() });
    c.ufs.add(info.uf); c.muns.set(k, info);
  }
  return { porMun, cart };
}

// Agrupa os eventos por aparelho e calcula o consultor provável de cada um.
export function analisarUso(eventos, planilha) {
  const { porMun, cart } = carteiras(planilha);
  const lista = Object.values(cart);
  const aps = new Map();
  for (const e of eventos || []) {
    const a = aps.get(e.a) || {
      id: e.a, rotulo: rotuloAparelho(e.a), sessoes: new Map(), muns: new Map(), ufs: new Set(), redeUf: {}, redeCidade: {},
      primeiro: e.em, ultimo: e.em, n: 0, admin: new Set(),
    };
    aps.set(e.a, a);
    a.n++;
    if (e.em < a.primeiro) a.primeiro = e.em;
    if (e.em > a.ultimo) a.ultimo = e.em;
    if (!a.sessoes.has(e.s)) a.sessoes.set(e.s, { iu: e.iu, ic: e.ic, em: e.em });
    if (e.uf) a.ufs.add(e.uf);
    if (e.uf && e.mun) {
      const k = chaveMun(e.uf, e.mun), m = a.muns.get(k) || { uf: e.uf, municipio: e.mun, n: 0, ultimo: e.em };
      m.n++; if (e.em > m.ultimo) m.ultimo = e.em; a.muns.set(k, m);
    }
    if (e.tp === 'admin' && e.d?.funcao) a.admin.add(e.d.funcao);
  }
  for (const a of aps.values()) {
    for (const s of a.sessoes.values()) {
      if (s.iu) a.redeUf[s.iu] = (a.redeUf[s.iu] || 0) + 1;
      if (s.ic) a.redeCidade[s.ic + (s.iu ? '/' + s.iu : '')] = (a.redeCidade[s.ic + (s.iu ? '/' + s.iu : '')] || 0) + 1;
    }
    const comRede = Object.values(a.redeUf).reduce((x, y) => x + y, 0);
    const pontos = lista.map((c) => {
      let mun = 0; for (const k of a.muns.keys()) if (c.muns.has(k)) mun++;
      let uf = 0; for (const u of a.ufs) if (c.ufs.has(u)) uf++;
      let rede = 0; for (const [u, n] of Object.entries(a.redeUf)) if (c.ufs.has(u)) rede += n;
      const redeProp = comRede ? rede / comRede : 0;
      return { c, mun, uf, redeProp, score: PESO_MUN * mun + PESO_UF * uf + PESO_REDE * redeProp };
    }).filter((p) => p.score > 0).sort((x, y) => y.score - x.score || y.mun - x.mun);
    const soma = pontos.reduce((s, p) => s + p.score, 0);
    const melhor = pontos[0];
    let conf = 0;
    if (melhor) {
      const parte = melhor.score / soma;                                   // quanto se destaca dos outros
      const volume = Math.min(1, (melhor.mun + 0.3 * melhor.uf + melhor.redeProp) / 5); // quanta evidência há (5 = bem fundamentado)
      conf = Math.round(100 * parte * (0.35 + 0.65 * volume));
    }
    a.candidatos = pontos.slice(0, 3).map((p) => ({ nome: p.c.nome, mun: p.mun, uf: p.uf, rede: Math.round(p.redeProp * 100), pct: Math.round((100 * p.score) / soma) }));
    // empate (ou quase) entre os dois primeiros: não escolhe — mostra a dúvida
    const empate = pontos.length > 1 && pontos[1].score >= melhor.score * 0.9;
    a.duvida = empate ? pontos.filter((p) => p.score >= melhor.score * 0.9).slice(0, 3).map((p) => p.c.nome) : [];
    a.consultor = melhor && !empate && conf >= CONF_MIN ? melhor.c.nome : '';
    a.conf = a.consultor ? conf : 0;
    // o porquê, em português
    const totMun = a.muns.size;
    const redeTxt = Object.entries(a.redeCidade).sort((x, y) => y[1] - x[1]).map(([c]) => c)[0] || Object.keys(a.redeUf)[0] || '';
    const partes = [];
    if (melhor) {
      if (melhor.mun) partes.push(`${melhor.mun} de ${totMun} município${totMun > 1 ? 's' : ''} consultado${totMun > 1 ? 's' : ''} ${melhor.mun > 1 ? 'são' : 'é'} da carteira de ${melhor.c.nome}`);
      else if (totMun) partes.push(`nenhum dos ${totMun} município${totMun > 1 ? 's' : ''} consultado${totMun > 1 ? 's' : ''} é da carteira de ${melhor.c.nome}`);
      if (melhor.redeProp) partes.push(`acessa de ${redeTxt || 'um estado onde ele atua'}`);
      if (a.duvida.length) partes.push(`empate: os municípios consultados são de ${a.duvida.join(' e ')}`);
      else if (pontos.length > 1 && pontos[1].score >= melhor.score * 0.6) partes.push(`também pode ser ${pontos[1].c.nome}`);
    } else partes.push(totMun ? 'os municípios consultados não têm consultor na planilha' : 'ainda não consultou nenhum município');
    a.porque = partes.join(' · ');
    a.redeTxt = redeTxt;
  }
  return { aparelhos: [...aps.values()].sort((x, y) => (y.ultimo > x.ultimo ? 1 : -1)), porMun, cart };
}

// Visão por consultor: aparelhos atribuídos, uso, carteira consultada, reuniões e propostas.
export function porConsultor(analise) {
  const out = Object.values(analise.cart).map((c) => {
    const aps = analise.aparelhos.filter((a) => a.consultor === c.nome);
    const consultados = new Map();
    let sessoes = 0, ultimo = '';
    const rede = {};
    for (const a of aps) {
      sessoes += a.sessoes.size;
      if (a.ultimo > ultimo) ultimo = a.ultimo;
      for (const [k, m] of a.muns) if (c.muns.has(k)) { const cur = consultados.get(k); if (!cur || m.ultimo > cur.ultimo) consultados.set(k, { ...m, info: c.muns.get(k) }); }
      for (const [u, n] of Object.entries(a.redeUf)) rede[u] = (rede[u] || 0) + n;
    }
    const muns = [...c.muns.values()];
    return {
      nome: c.nome, ufs: [...c.ufs].sort(), aparelhos: aps, sessoes, ultimo,
      carteira: muns.length, consultados: [...consultados.values()].sort((x, y) => (y.ultimo > x.ultimo ? 1 : -1)),
      reunioes: muns.filter((m) => m.reuniao).length, propostas: muns.filter((m) => m.situacao === 'Proposta encaminhada').length,
      rede: Object.entries(rede).sort((x, y) => y[1] - x[1]).map(([u]) => u),
      conf: aps.length ? Math.max(...aps.map((a) => a.conf)) : 0,
    };
  });
  return out.sort((x, y) => (y.ultimo || '').localeCompare(x.ultimo || '') || y.carteira - x.carteira);
}
