'use client';

// Apoio › Brasil Consolidado (17/12/2026): painel da diretoria com os números da base de orelhões do Brasil inteiro,
// trazido de orelhao-digital.pages.dev/estatisticas. Usa a MESMA base do mapa (tabela orelhoes, já carregada no sistema),
// para os números baterem com o mapa. Rotas recortadas por estado: lib/rotasMeta.js. Gráficos em SVG (sem biblioteca).
// Diferenças do original: os links das rotas/pesquisa por estado viraram "ver no mapa" e "Pesquisa Municípios" do sistema;
// a capital de Goiás passou a ser Goiânia (o original usava Brasília).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { REGIOES, COR_REGIAO, norm, haversine, fmt } from '@/lib/geo';
import { ROTAS_META } from '@/lib/rotasMeta';
import { acaoConsultores } from '@/lib/supabase';
import { indicePublico } from '@/components/MunicipioCartoes';
import { chaveMun } from '@/lib/acaoTups';
import './BrasilConsolidado.css';

const NOME_UF = {
  AC: 'Acre', AL: 'Alagoas', AM: 'Amazonas', AP: 'Amapá', BA: 'Bahia', CE: 'Ceará', ES: 'Espírito Santo', GO: 'Goiás',
  MA: 'Maranhão', MG: 'Minas Gerais', MS: 'Mato Grosso do Sul', MT: 'Mato Grosso', PA: 'Pará', PB: 'Paraíba', PE: 'Pernambuco',
  PI: 'Piauí', PR: 'Paraná', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RO: 'Rondônia', RR: 'Roraima', RS: 'Rio Grande do Sul',
  SC: 'Santa Catarina', SE: 'Sergipe', TO: 'Tocantins',
};
const REGIAO = {
  AC: 'Norte', AP: 'Norte', AM: 'Norte', PA: 'Norte', RO: 'Norte', RR: 'Norte', TO: 'Norte',
  AL: 'Nordeste', BA: 'Nordeste', CE: 'Nordeste', MA: 'Nordeste', PB: 'Nordeste', PE: 'Nordeste', PI: 'Nordeste', RN: 'Nordeste', SE: 'Nordeste',
  GO: 'Centro-Oeste', MS: 'Centro-Oeste', MT: 'Centro-Oeste', ES: 'Sudeste', MG: 'Sudeste', RJ: 'Sudeste', PR: 'Sul', RS: 'Sul', SC: 'Sul',
};
const CAPITAL = {
  AC: [-9.975, -67.824], AL: [-9.666, -35.735], AM: [-3.119, -60.022], AP: [-0.039, -51.066], BA: [-12.972, -38.501], CE: [-3.732, -38.527],
  ES: [-20.316, -40.313], GO: [-16.686, -49.264], MA: [-2.531, -44.307], MG: [-19.917, -43.935], MS: [-20.47, -54.62], MT: [-15.601, -56.098],
  PA: [-1.456, -48.502], PB: [-7.12, -34.845], PE: [-8.048, -34.877], PI: [-5.089, -42.802], PR: [-25.428, -49.273], RJ: [-22.907, -43.173],
  RN: [-5.795, -35.211], RO: [-8.762, -63.904], RR: [2.824, -60.676], RS: [-30.035, -51.218], SC: [-27.595, -48.548], SE: [-10.947, -37.073],
  TO: [-10.169, -48.332],
};
const UFS = Object.keys(NOME_UF);
const REG_LABELS = REGIOES.map((r) => r.id);
const MULTIMODAL = ['AC', 'AM', 'PA', 'AP', 'MA'];
const CORES_EXTRA = ['#2a8a8e', '#89ccd0', '#929497', '#e8e8e8', '#5cc3c5'];
const nk = (s) => norm(String(s || ''));
const temCoord = (p) => Number.isFinite(+p.lat) && Number.isFinite(+p.lng) && !(+p.lat === 0 && +p.lng === 0) && p.lat != null && p.lng != null;

// entende "Norte", "Pará", "PA", "Santarém - PA", "Nordeste Bahia"... (mesma regra do painel original)
function lerBusca(raw) {
  const bruto = String(raw || '').trim();
  const muf = bruto.match(/^(.+?)\s*[-–,/]\s*([A-Za-z]{2})\s*$/);
  if (muf && NOME_UF[muf[2].toUpperCase()]) { const uf = muf[2].toUpperCase(); return { regiao: REGIAO[uf], uf, texto: nk(muf[1]) }; }
  let s = nk(bruto).replace(/\bregiao(s)?\b/g, ' ').replace(/\bestado(s)?\b/g, ' ').replace(/[-–,/_]+/g, ' ').replace(/\s+/g, ' ').trim();
  let regiao = '', uf = '';
  for (const [k, v] of [['centro oeste', 'Centro-Oeste'], ['nordeste', 'Nordeste'], ['sudeste', 'Sudeste'], ['norte', 'Norte'], ['sul', 'Sul']]) {
    const pad = ` ${s} `, agulha = ` ${k} `;
    if (pad.includes(agulha)) { regiao = v; s = pad.split(agulha).join(' ').replace(/\s+/g, ' ').trim(); break; }
  }
  const toks = s.split(/\s+/).filter(Boolean), resto = [];
  toks.forEach((t) => { if (!uf && t.length === 2 && NOME_UF[t.toUpperCase()]) uf = t.toUpperCase(); else resto.push(t); });
  s = resto.join(' ');
  if (!uf && s) {
    for (const u of [...UFS].sort((a, b) => nk(NOME_UF[b]).length - nk(NOME_UF[a]).length)) {
      const nome = nk(NOME_UF[u]);
      if (s === nome) { uf = u; s = ''; break; }
      if (s.startsWith(nome + ' ')) { uf = u; s = s.slice(nome.length).trim(); break; }
      if (s.endsWith(' ' + nome)) { uf = u; s = s.slice(0, -nome.length).trim(); break; }
    }
  }
  return { regiao: uf ? REGIAO[uf] : regiao, uf, texto: s.length >= 2 ? s : '' };
}

// gráfico de rosca em SVG
function Rosca({ itens, ativo = null, onEscolher }) {
  const total = itens.reduce((s, x) => s + x.n, 0) || 1;
  let a0 = -Math.PI / 2;
  const R = 70, r = 42, C = 90;
  const arco = (a1, a2) => {
    const g = a2 - a1 > Math.PI ? 1 : 0, p = (a, rr) => [C + rr * Math.cos(a), C + rr * Math.sin(a)];
    const [x1, y1] = p(a1, R), [x2, y2] = p(a2, R), [x3, y3] = p(a2, r), [x4, y4] = p(a1, r);
    return `M${x1} ${y1}A${R} ${R} 0 ${g} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${g} 0 ${x4} ${y4}Z`;
  };
  return (
    <div className="bc-rosca">
      <svg viewBox="0 0 180 180" role="img" aria-label="Distribuição">
        {itens.length === 1 ? <circle cx={C} cy={C} r={(R + r) / 2} fill="none" stroke={itens[0].cor} strokeWidth={R - r} />
          : itens.map((x) => { const a1 = a0, a2 = a0 + (x.n / total) * Math.PI * 2; a0 = a2; return x.n ? (
            <path key={x.lab} d={arco(a1, a2 - 0.004)} fill={x.cor} className={`bc-fatia ${ativo && ativo !== x.lab ? 'apagada' : ''} ${ativo === x.lab ? 'ativa' : ''}`}
              onClick={onEscolher ? () => onEscolher(x.lab) : undefined} style={onEscolher ? { cursor: 'pointer' } : undefined}><title>{`${x.nome || x.lab}: ${fmt(x.n)}${onEscolher ? ' · clique para ver a atuação' : ''}`}</title></path>) : null; })}
        <text x={C} y={C - 2} textAnchor="middle" className="bc-rosca-num">{fmt(total === 1 && !itens[0]?.n ? 0 : total)}</text>
        <text x={C} y={C + 15} textAnchor="middle" className="bc-rosca-leg">orelhões</text>
      </svg>
      <ul>{itens.map((x) => (
        <li key={x.lab} className={`${onEscolher ? 'clica' : ''} ${ativo === x.lab ? 'ativa' : ''} ${ativo && ativo !== x.lab ? 'apagada' : ''}`}>
          {onEscolher ? <button type="button" onClick={() => onEscolher(x.lab)} aria-pressed={ativo === x.lab}><i style={{ background: x.cor }} />{x.nome || x.lab}<b>{fmt(x.n)}</b></button>
            : <><i style={{ background: x.cor }} />{x.nome || x.lab}<b>{fmt(x.n)}</b></>}
        </li>))}</ul>
    </div>
  );
}

// barras horizontais
function Barras({ itens }) {
  const max = Math.max(1, ...itens.map((x) => x.n));
  return (
    <ul className="bc-barras">
      {itens.map((x) => (
        <li key={x.lab} title={`${x.titulo || x.lab}: ${fmt(x.n)}`}>
          <span>{x.lab}</span>
          <div><i style={{ width: `${(x.n / max) * 100}%` }} /></div>
          <b>{fmt(x.n)}</b>
        </li>
      ))}
    </ul>
  );
}

// situação de atuação do município (dados públicos da Ação TUPs, migração 010 — os mesmos do cartão do orelhão no mapa)
const CAT = [
  { id: 'neg', nome: 'Em negociação', cor: '#89ccd0', desc: 'agendamento, apresentação ou proposta' },
  { id: 'cons', nome: 'Com consultor', cor: '#2a8a8e', desc: 'consultor definido, sem andamento ainda' },
  { id: 'sdr', nome: 'Só SDR ligando', cor: '#5b7f9e', desc: 'SDR em contato, consultor a definir' },
  { id: 'sem', nome: 'Sem atuação', cor: '#4a4d52', desc: 'consultor "a definir" e sem contato' },
];
const tit = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
// status de ligação do SDR na planilha vêm sem acento
const LIG = { incontatavel: 'Incontatável', andamento: 'Em andamento', agendada: 'Agendada', perdido: 'Perdido', retornar: 'Retornar', interessante: 'Interessante' };
const nomeLig = (s) => LIG[nk(s)] || tit(s);
function atuacaoDe(idx, uf, mun) {
  const a = idx?.[chaveMun(uf, mun)];
  const bruto = (a?.base?.consultor || a?.cons?.consultor || '').trim();
  const consultor = /^(a definir|-|—|n\/?a)?$/i.test(bruto) ? '' : bruto; // "A DEFINIR" na planilha = ainda sem consultor
  const ligacao = (a?.sdr?.status || '').trim();
  const sdrAtivo = ['andamento', 'agendada', 'interessante', 'retornar'].includes(nk(ligacao));
  const situacao = (a?.base?.situacao || '').trim();
  const temSit = situacao && situacao !== '—';
  return { consultor, situacao: temSit ? situacao : '', sdr: (a?.sdr?.sdr || a?.base?.sdr || '').trim(), ligacao,
    cat: temSit ? 'neg' : consultor ? 'cons' : sdrAtivo ? 'sdr' : 'sem', proposta: situacao === 'Proposta encaminhada',
    temperatura: (a?.base?.temperatura || '').trim(), sdrStatus: ligacao ? nomeLig(ligacao) : 'Nunca contatado' };
}
// tela de detalhe de um quadro da Atuação (abre por cima do painel, com "Voltar")
// quebra: neg → situação · cons/consultores → consultor · sdr/sem → contato do SDR
const QUEBRA = {
  neg: { tit: 'Por situação', de: (m) => tit(m.situacao) },
  cons: { tit: 'Por consultor', de: (m) => tit(m.consultor) },
  sdr: { tit: 'Por contato do SDR', de: (m) => m.sdrStatus },
  sem: { tit: 'Por contato do SDR', de: (m) => m.sdrStatus },
  consultores: { tit: 'Por consultor', de: (m) => tit(m.consultor) },
};
function Detalhe({ det, grupo, lista, onVoltar, onVerMunicipio }) {
  const [busca, setBusca] = useState('');
  const [fUf, setFUf] = useState('');
  const [fQ, setFQ] = useState('');
  const [ordem, setOrdem] = useState('tups');
  const topo = useRef(null);
  useEffect(() => {
    topo.current?.focus();
    const esc = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); onVoltar(); } };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [onVoltar]);
  const q = QUEBRA[det.id];
  const base = lista.filter((m) => (det.id === 'consultores' ? !!m.consultor : m.cat === det.id));
  const tot = base.reduce((s, m) => s + m.n, 0);
  const contar = (arr, f) => { const o = {}; arr.forEach((m) => { const k = f(m); (o[k] ??= { k, muns: 0, tups: 0 }); o[k].muns++; o[k].tups += m.n; }); return Object.values(o).sort((a, b) => b.tups - a.tups); };
  const porQ = contar(base.filter((m) => !fUf || m.uf === fUf), q.de);
  const porUf = contar(base.filter((m) => !fQ || q.de(m) === fQ), (m) => m.uf);
  const t = nk(busca);
  const vis = base.filter((m) => (!fUf || m.uf === fUf) && (!fQ || q.de(m) === fQ) && (!t || nk(m.mun).includes(t) || nk(m.consultor).includes(t) || nk(m.sdr).includes(t)))
    .sort(ordem === 'nome' ? (a, b) => a.mun.localeCompare(b.mun, 'pt-BR') : ordem === 'uf' ? (a, b) => a.uf.localeCompare(b.uf) || b.n - a.n : (a, b) => b.n - a.n || a.mun.localeCompare(b.mun, 'pt-BR'));
  const visT = vis.reduce((s, m) => s + m.n, 0);
  const cor = det.cor;
  const tela = (
    <div className="bc-det" role="dialog" aria-label={`${det.nome} · ${grupo.titulo}`} style={{ '--c': cor }}>
      <header className="bc-det-topo">
        <button type="button" className="prop-voltar" onClick={onVoltar} ref={topo}>‹ Voltar para a atuação</button>
        <div className="bc-det-tit">
          <span className="bc-det-selo"><i />{det.nome}</span>
          <h2>{grupo.titulo}</h2>
          <p><b>{fmt(tot)}</b> TUPs em <b>{fmt(base.length)}</b> {base.length === 1 ? 'município' : 'municípios'}{det.desc ? ` · ${det.desc}` : ''}</p>
        </div>
        <button type="button" className="admin-x" onClick={onVoltar} aria-label="Voltar para a atuação" title="Voltar (Esc)">×</button>
      </header>
      <div className="bc-det-corpo">
        <div className="bc-dois">
          <div className="bc-card">
            <h3>{q.tit}</h3>
            <div className="bc-chips">{porQ.map((x) => (
              <button type="button" key={x.k} className={fQ === x.k ? 'on' : ''} onClick={() => setFQ(fQ === x.k ? '' : x.k)} aria-pressed={fQ === x.k}>
                <span>{x.k || '—'}</span><b>{fmt(x.tups)}</b><small>{x.muns} mun.</small>
              </button>))}</div>
          </div>
          <div className="bc-card">
            <h3>Por estado</h3>
            <div className="bc-chips">{porUf.map((x) => (
              <button type="button" key={x.k} className={fUf === x.k ? 'on' : ''} onClick={() => setFUf(fUf === x.k ? '' : x.k)} aria-pressed={fUf === x.k} title={NOME_UF[x.k]}>
                <span>{x.k}</span><b>{fmt(x.tups)}</b><small>{x.muns} mun.</small>
              </button>))}</div>
          </div>
        </div>
        <div className="bc-card">
          <div className="bc-det-barra">
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar município, consultor ou SDR" aria-label="Buscar na lista" />
            <select value={ordem} onChange={(e) => setOrdem(e.target.value)} aria-label="Ordenar">
              <option value="tups">Mais TUPs primeiro</option><option value="nome">Município (A–Z)</option><option value="uf">Estado</option>
            </select>
            {(fUf || fQ || busca) && <button type="button" className="bc-limpar" onClick={() => { setFUf(''); setFQ(''); setBusca(''); }}>Limpar filtros</button>}
          </div>
          <p className="bc-det-conta">Mostrando <b>{fmt(vis.length)}</b> {vis.length === 1 ? 'município' : 'municípios'} · <b>{fmt(visT)}</b> TUPs{fUf ? ` · ${NOME_UF[fUf]}` : ''}{fQ ? ` · ${fQ}` : ''}</p>
          <div className="bc-tabela bc-det-tabela"><table>
            <thead><tr><th>Município</th><th>UF</th><th>TUPs</th><th>Consultor</th><th>Situação</th><th>SDR</th><th>Contato do SDR</th><th>Temperatura</th><th aria-label="Mapa" /></tr></thead>
            <tbody>{vis.length ? vis.map((m) => (
              <tr key={`${m.uf}|${m.mun}`}>
                <td>{m.mun}</td><td>{m.uf}</td><td>{m.n}</td>
                <td>{m.consultor ? tit(m.consultor) : <span className="bc-apagado">A definir</span>}</td>
                <td>{m.situacao ? <span className="bc-tag" style={{ '--c': '#89ccd0' }}>{tit(m.situacao)}</span> : <span className="bc-apagado">—</span>}</td>
                <td>{m.sdr ? tit(m.sdr) : <span className="bc-apagado">—</span>}</td>
                <td>{m.ligacao ? nomeLig(m.ligacao) : <span className="bc-apagado">Nunca contatado</span>}</td>
                <td>{m.temperatura ? tit(m.temperatura) : <span className="bc-apagado">—</span>}</td>
                <td><button type="button" className="bc-mapa" onClick={() => onVerMunicipio?.(m.uf, m.mun)} title="Ver no mapa" aria-label={`Ver ${m.mun} no mapa`}>{IcoMapa}</button></td>
              </tr>)) : <tr><td colSpan={9}>Nenhum município com esse filtro.</td></tr>}</tbody>
          </table></div>
        </div>
      </div>
    </div>
  );
  const alvo = typeof document !== 'undefined' ? document.querySelector('.bc-tela') : null;
  return alvo ? createPortal(tela, alvo) : tela;
}

function Atuacao({ grupo, pontos, idx, onFechar, onVerMunicipio }) {
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const [det, setDet] = useState(null);
  const voltarDet = useCallback(() => setDet(null), []);
  const muns = {};
  pontos.forEach((p) => {
    const k = `${p.uf}|${nk(p.municipio)}`;
    if (!muns[k]) muns[k] = { uf: p.uf.toUpperCase(), mun: p.municipio, n: 0, ...atuacaoDe(idx, p.uf, p.municipio) };
    muns[k].n++;
  });
  const lista = Object.values(muns);
  const tot = lista.reduce((s, m) => s + m.n, 0);
  const porCat = CAT.map((c) => ({ ...c, tups: lista.filter((m) => m.cat === c.id).reduce((s, m) => s + m.n, 0), muns: lista.filter((m) => m.cat === c.id).length }));
  const comAt = tot - porCat.find((c) => c.id === 'sem').tups;
  const cons = {};
  lista.filter((m) => m.consultor).forEach((m) => {
    const c = (cons[m.consultor] ??= { nome: m.consultor, muns: 0, tups: 0, neg: 0, prop: 0, ufs: new Set() });
    c.muns++; c.tups += m.n; if (m.cat === 'neg') c.neg++; if (m.proposta) c.prop++; c.ufs.add(m.uf);
  });
  const consL = Object.values(cons).sort((a, b) => b.tups - a.tups);
  const ufs = {};
  lista.forEach((m) => { const u = (ufs[m.uf] ??= { uf: m.uf, tups: 0, com: 0, muns: 0 }); u.tups += m.n; u.muns++; if (m.cat !== 'sem') u.com += m.n; });
  const ufL = Object.values(ufs).sort((a, b) => b.tups - a.tups);
  const topM = [...lista].sort((a, b) => b.n - a.n).slice(0, 15);
  return (
    <div className="bc-card bc-atu" id="bc-atuacao">
      <div className="bc-atu-topo">
        <div>
          <h3>Atuação · {grupo.titulo}</h3>
          <p><b>{fmt(tot)}</b> TUPs em <b>{fmt(lista.length)}</b> {lista.length === 1 ? 'município' : 'municípios'} · <b>{pct(comAt, tot)}%</b> dos TUPs com atuação</p>
        </div>
        <button type="button" className="admin-x" onClick={onFechar} aria-label="Fechar a atuação" title="Fechar">×</button>
      </div>
      {!idx ? <p className="bc-vazio">Carregando os dados de atuação…</p> : <>
        <div className="bc-pilha" role="img" aria-label={porCat.map((c) => `${c.nome}: ${c.tups} TUPs`).join(', ')}>
          {porCat.map((c) => c.tups ? <i key={c.id} style={{ width: `${(c.tups / (tot || 1)) * 100}%`, background: c.cor }} title={`${c.nome}: ${fmt(c.tups)} TUPs`} /> : null)}
        </div>
        <div className="bc-atu-kpis">
          {porCat.map((c) => (
            <button type="button" key={c.id} className="bc-atu-kpi" style={{ '--c': c.cor }} disabled={!c.muns} onClick={() => setDet(c)} title={`Ver os ${c.muns} municípios`}>
              <h4><i />{c.nome}</h4>
              <b>{fmt(c.tups)} <small>TUPs · {pct(c.tups, tot)}%</small></b>
              <span>{fmt(c.muns)} {c.muns === 1 ? 'município' : 'municípios'} · {c.desc}</span>
              <em>Ver municípios ›</em>
            </button>
          ))}
          <button type="button" className="bc-atu-kpi" style={{ '--c': '#fbbf24' }} disabled={!consL.length} title="Ver os municípios de cada consultor"
            onClick={() => setDet({ id: 'consultores', nome: 'Consultores atuando', cor: '#fbbf24', desc: `${consL.length} consultores` })}>
            <h4><i />Consultores atuando</h4>
            <b>{fmt(consL.length)}</b>
            <span>{fmt(lista.filter((m) => m.proposta).length)} {lista.filter((m) => m.proposta).length === 1 ? 'proposta encaminhada' : 'propostas encaminhadas'}</span>
            <em>Ver consultores ›</em>
          </button>
        </div>
        {det && <Detalhe det={det} grupo={grupo} lista={lista} onVoltar={voltarDet} onVerMunicipio={onVerMunicipio} />}
        <div className="bc-dois">
          <div>
            <h3 className="bc-sub">Consultores</h3>
            <div className="bc-tabela bc-rola"><table>
              <thead><tr><th>Consultor</th><th>Mun.</th><th>TUPs</th><th>Em neg.</th><th>Propostas</th></tr></thead>
              <tbody>{consL.length ? consL.map((c) => (
                <tr key={c.nome}><td title={[...c.ufs].join(', ')}>{tit(c.nome)} <small className="bc-ufs">{[...c.ufs].slice(0, 4).join(' ')}{c.ufs.size > 4 ? '…' : ''}</small></td><td>{c.muns}</td><td>{fmt(c.tups)}</td><td>{c.neg}</td><td>{c.prop}</td></tr>
              )) : <tr><td colSpan={5}>Nenhum consultor neste recorte.</td></tr>}</tbody>
            </table></div>
          </div>
          <div>
            <h3 className="bc-sub">{grupo.tipo === 'mun' ? 'Município' : 'Por estado'}</h3>
            <div className="bc-tabela bc-rola"><table>
              <thead><tr><th>UF</th><th>TUPs</th><th>Mun.</th><th>Com atuação</th><th>Sem atuação</th></tr></thead>
              <tbody>{ufL.map((u) => (
                <tr key={u.uf}><td>{u.uf} {NOME_UF[u.uf]}</td><td>{fmt(u.tups)}</td><td>{u.muns}</td>
                  <td><span className="bc-pct"><i style={{ width: `${pct(u.com, u.tups)}%` }} /></span>{pct(u.com, u.tups)}%</td><td>{fmt(u.tups - u.com)}</td></tr>
              ))}</tbody>
            </table></div>
          </div>
        </div>
        <h3 className="bc-sub">Principais municípios</h3>
        <div className="bc-tabela bc-rola"><table>
          <thead><tr><th>Município</th><th>UF</th><th>TUPs</th><th>Consultor</th><th>Situação</th><th>SDR · ligação</th><th aria-label="Mapa" /></tr></thead>
          <tbody>{topM.map((m) => {
            const c = CAT.find((x) => x.id === m.cat);
            return (
              <tr key={`${m.uf}|${m.mun}`}>
                <td>{m.mun}</td><td>{m.uf}</td><td>{m.n}</td><td>{m.consultor ? tit(m.consultor) : '—'}</td>
                <td><span className="bc-tag" style={{ '--c': c.cor }}>{m.situacao ? tit(m.situacao) : c.nome}</span></td>
                <td>{m.sdr ? tit(m.sdr) : '—'}{m.ligacao ? ` · ${nomeLig(m.ligacao)}` : ''}</td>
                <td><button type="button" className="bc-mapa" onClick={() => onVerMunicipio?.(m.uf, m.mun)} title="Ver no mapa" aria-label={`Ver ${m.mun} no mapa`}>{IcoMapa}</button></td>
              </tr>);
          })}</tbody>
        </table></div>
        <p className="bc-nota bc-mt">Fonte: planilha da Ação TUPs (só consultor, SDR e situação; valores e propostas continuam protegidos pela senha da Ação TUPs).</p>
      </>}
    </div>
  );
}

const IcoMapa = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="10" r="2.3" fill="currentColor" /></svg>;

export default function BrasilConsolidado({ orelhoes = [], onFechar, onVoltar, onVerEstado, onVerMunicipio, onPesquisar }) {
  const [q, setQ] = useState('');
  const [qAtiva, setQAtiva] = useState('');
  const [selR, setSelR] = useState('');
  const [selU, setSelU] = useState('');
  const [manual, setManual] = useState(false);   // o usuário mexeu nos seletores (eles mandam no recorte)
  const [hit, setHit] = useState(null);          // resultado da busca escolhido
  const [longe, setLonge] = useState(false);
  const [semCoord, setSemCoord] = useState(false);
  const [verHits, setVerHits] = useState(true);
  const campo = useRef(null);
  const [grupo, setGrupo] = useState(null);      // fatia escolhida no gráfico: { tipo, valor, titulo }
  const [idxAtu, setIdxAtu] = useState(null);
  useEffect(() => { let vivo = true; acaoConsultores().then((l) => vivo && setIdxAtu(indicePublico(l || []))).catch(() => vivo && setIdxAtu({})); return () => { vivo = false; }; }, []);

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onFechar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar]);
  useEffect(() => { const t = setTimeout(() => setQAtiva(q), 160); return () => clearTimeout(t); }, [q]);

  // base: por município (centro dos orelhões e distância em linha reta até a capital) e por localidade
  const base = useMemo(() => {
    const rows = orelhoes.filter((p) => NOME_UF[String(p.uf || '').toUpperCase()]);
    const byMun = {}, locIndex = [], locCount = {};
    rows.forEach((p) => {
      const uf = p.uf.toUpperCase(), mun = p.municipio || '', loc = p.localidade || mun;
      const mk = `${uf}|${nk(mun)}`;
      if (!byMun[mk]) byMun[mk] = { mun, uf, n: 0, lat: 0, lng: 0, ok: 0 };
      byMun[mk].n++;
      if (temCoord(p)) { byMun[mk].lat += +p.lat; byMun[mk].lng += +p.lng; byMun[mk].ok++; }
      const lk = `${mk}|${nk(loc)}`;
      if (!locCount[lk]) { locCount[lk] = { mun, loc, uf, n: 0 }; locIndex.push(locCount[lk]); }
      locCount[lk].n++;
    });
    Object.values(byMun).forEach((m) => {
      if (m.ok) { m.lat /= m.ok; m.lng /= m.ok; }
      const c = CAPITAL[m.uf];
      m.kmCap = m.ok && c ? haversine({ lat: c[0], lng: c[1] }, { lat: m.lat, lng: m.lng }) : null;
    });
    return { rows, byMun, locIndex };
  }, [orelhoes]);

  const lida = lerBusca(qAtiva);
  const digitando = qAtiva.trim().length > 0;
  let uf = '', regiao = '', texto = lida.texto;
  if (digitando && !manual) { uf = lida.uf; regiao = lida.regiao; }
  else { uf = selU || lida.uf || hit?.uf || ''; regiao = selR || lida.regiao || ''; if (!texto && hit) texto = nk(hit.q); }
  if (uf) regiao = REGIAO[uf] || regiao;
  const sc = { regiao, uf, texto, longe, semCoord };

  const naoNoRecorte = (p, s = sc) => {
    const u = String(p.uf || '').toUpperCase(), mun = p.municipio || '', loc = p.localidade || mun;
    if (!NOME_UF[u]) return true;
    if (s.regiao && REGIAO[u] !== s.regiao) return true;
    if (s.uf && u !== s.uf) return true;
    if (s.semCoord && temCoord(p)) return true;
    if (s.longe) { const m = base.byMun[`${u}|${nk(mun)}`]; if (!m || !(m.kmCap > 400)) return true; }
    if (s.texto && !nk(mun).includes(s.texto) && !nk(loc).includes(s.texto)) return true;
    return false;
  };

  const r = useMemo(() => {
    const filtrados = base.rows.filter((p) => !naoNoRecorte(p));
    const fUf = {}, fMun = {}, fLoc = {};
    let fSem = 0;
    filtrados.forEach((p) => {
      const u = p.uf.toUpperCase(), mun = p.municipio || '', loc = p.localidade || mun;
      if (!temCoord(p)) fSem++;
      if (!fUf[u]) fUf[u] = { pts: 0, muns: {}, locs: {}, longe: 0 };
      fUf[u].pts++; fUf[u].muns[nk(mun)] = 1; fUf[u].locs[`${nk(mun)}|${nk(loc)}`] = 1;
      fLoc[`${u}|${nk(mun)}|${nk(loc)}`] = 1;
      const mk = `${u}|${nk(mun)}`;
      if (!fMun[mk]) fMun[mk] = { mun, uf: u, n: 0, kmCap: base.byMun[mk]?.kmCap ?? null };
      fMun[mk].n++;
    });
    Object.values(fMun).forEach((m) => { if (m.kmCap > 400 && fUf[m.uf]) fUf[m.uf].longe++; });
    const ufsSc = UFS.filter((u) => (!sc.regiao || REGIAO[u] === sc.regiao) && (!sc.uf || u === sc.uf) && (!sc.texto || fUf[u]?.pts));
    const muns = Object.values(fMun);
    return {
      filtrados, fUf, fMun, muns, fSem, ufsSc,
      totLoc: Object.keys(fLoc).length,
      totRotas: ufsSc.reduce((s, u) => s + (ROTAS_META[u]?.rotas || 0), 0),
      ufsCom: ufsSc.filter((u) => fUf[u]?.pts).length,
      ufsVazio: sc.texto ? [] : ufsSc.filter((u) => !fUf[u]?.pts),
      umOrelhao: muns.filter((m) => m.n === 1).length,
      cincoMais: muns.filter((m) => m.n >= 5).length,
      longeN: muns.filter((m) => m.kmCap > 400).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, sc.regiao, sc.uf, sc.texto, sc.longe, sc.semCoord]);

  const rotulo = hit?.q || q.trim() || sc.texto;
  let titulo = 'Brasil';
  if (sc.uf && sc.texto) titulo = `${NOME_UF[sc.uf]} · “${rotulo}”`;
  else if (sc.uf) titulo = `${NOME_UF[sc.uf]} (${sc.uf})`;
  else if (sc.regiao && sc.texto) titulo = `${sc.regiao} · “${rotulo}”`;
  else if (sc.regiao) titulo = `Região ${sc.regiao}`;
  else if (sc.texto) titulo = `Busca “${rotulo}”`;
  if (sc.longe) titulo += ' · >400 km';
  if (sc.semCoord) titulo += ' · sem coordenada';
  useEffect(() => { setGrupo(null); }, [sc.regiao, sc.uf, sc.texto, sc.longe, sc.semCoord]);
  const kpiOrel = sc.uf ? `Orelhões (${sc.uf})` : sc.regiao ? `Orelhões (${sc.regiao})` : 'Orelhões (BR)';

  // gráficos: Brasil = por região + top 10 UFs; região = UFs da região; estado/busca = municípios + localidades
  let g1, g2, tit1, tit2;
  if (sc.uf || sc.texto) {
    const top = [...r.muns].sort((a, b) => b.n - a.n).slice(0, 10);
    g1 = top.map((m, i) => ({ lab: m.mun, id: `${m.uf}|${m.mun}`, n: m.n, cor: [...REGIOES.map((x) => x.cor), ...CORES_EXTRA][i % 10] }));
    tit1 = sc.uf ? `Municípios em ${sc.uf}` : 'Municípios no recorte';
    const sc2 = { ...sc, longe: false, semCoord: false };
    g2 = base.locIndex.filter((l) => !naoNoRecorte({ uf: l.uf, municipio: l.mun, localidade: l.loc, lat: 1, lng: 1 }, sc2))
      .sort((a, b) => b.n - a.n).slice(0, 10).map((l) => ({ lab: l.loc.length > 22 ? `${l.loc.slice(0, 20)}…` : l.loc, titulo: `${l.loc} — ${l.mun}/${l.uf}`, n: l.n }));
    tit2 = 'Top localidades';
  } else if (sc.regiao) {
    g1 = r.ufsSc.map((u, i) => ({ lab: u, n: r.fUf[u]?.pts || 0, cor: [...REGIOES.map((x) => x.cor), ...CORES_EXTRA][i % 10] })).sort((a, b) => b.n - a.n);
    tit1 = `Orelhões na região ${sc.regiao}`;
    g2 = g1.map((x) => ({ lab: x.lab, titulo: NOME_UF[x.lab], n: x.n }));
    tit2 = 'UFs da região';
  } else {
    g1 = REG_LABELS.map((rg) => ({ lab: rg, n: r.ufsSc.filter((u) => REGIAO[u] === rg).reduce((s, u) => s + (r.fUf[u]?.pts || 0), 0), cor: COR_REGIAO[rg] }));
    tit1 = 'Orelhões por região';
    g2 = r.ufsSc.map((u) => ({ lab: u, titulo: NOME_UF[u], n: r.fUf[u]?.pts || 0 })).sort((a, b) => b.n - a.n).slice(0, 10);
    tit2 = 'Top 10 UFs (orelhões)';
  }
  const tipoG = sc.uf || sc.texto ? 'mun' : sc.regiao ? 'uf' : 'reg';
  const escolherFatia = (id) => {
    const it = g1.find((x) => (x.id || x.lab) === id);
    if (!it || (grupo && grupo.valor === id)) { setGrupo(null); return; }
    const titulo = tipoG === 'reg' ? `Região ${id}` : tipoG === 'uf' ? `${NOME_UF[id]} (${id})` : `${it.lab}/${id.split('|')[0]}`;
    setGrupo({ tipo: tipoG, valor: id, titulo });
    setTimeout(() => document.getElementById('bc-atuacao')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const pontosG = !grupo ? [] : r.filtrados.filter((p) => {
    const u = String(p.uf).toUpperCase();
    if (grupo.tipo === 'reg') return REGIAO[u] === grupo.valor;
    if (grupo.tipo === 'uf') return u === grupo.valor;
    const [gu, gm] = grupo.valor.split('|'); return u === gu && nk(p.municipio) === nk(gm);
  });

  const rank = r.ufsSc.map((u) => {
    const b = r.fUf[u] || { pts: 0, muns: {}, locs: {}, longe: 0 };
    return { uf: u, n: b.pts, muns: Object.keys(b.muns).length, locs: Object.keys(b.locs).length, rotas: ROTAS_META[u]?.rotas || 0, km: ROTAS_META[u]?.km || 0, longe: b.longe };
  }).sort((a, b) => b.n - a.n);
  const topMun = [...r.muns].sort((a, b) => b.n - a.n).slice(0, 10);
  const logistica = rank.filter((x) => x.rotas);
  const modal = MULTIMODAL.filter((u) => r.ufsSc.includes(u));

  // resultados da busca (municípios e localidades)
  const hits = (() => {
    if (!verHits || !sc.texto) return null;
    const out = [];
    r.muns.forEach((m) => {
      if (!nk(m.mun).includes(sc.texto)) return;
      out.push({ tipo: 'mun', uf: m.uf, q: m.mun, mun: m.mun, n: m.n, score: nk(m.mun) === sc.texto ? 0 : nk(m.mun).startsWith(sc.texto) ? 1 : 2 });
    });
    base.locIndex.forEach((l) => {
      if ((sc.regiao && REGIAO[l.uf] !== sc.regiao) || (sc.uf && l.uf !== sc.uf) || !nk(l.loc).includes(sc.texto) || nk(l.loc) === nk(l.mun)) return;
      out.push({ tipo: 'loc', uf: l.uf, q: l.loc, mun: l.mun, n: l.n, score: nk(l.loc) === sc.texto ? 0 : nk(l.loc).startsWith(sc.texto) ? 1 : 3 });
    });
    return out.sort((a, b) => a.score - b.score || (a.tipo === b.tipo ? b.n - a.n : a.tipo === 'mun' ? -1 : 1)).slice(0, 40);
  })();

  const escolher = (h) => { setHit(h); setVerHits(false); setManual(false); setQ(''); setQAtiva(''); setSelR(REGIAO[h.uf] || ''); setSelU(h.uf); };
  const limpar = () => { setHit(null); setVerHits(true); setManual(false); setLonge(false); setSemCoord(false); setQ(''); setQAtiva(''); setSelR(''); setSelU(''); campo.current?.focus(); };
  const digitar = (v) => { setQ(v); setVerHits(true); if (hit || selR || selU) { setHit(null); setManual(false); setSelR(''); setSelU(''); } };
  const filtrarUf = (u) => { setHit(null); setManual(true); setQ(''); setQAtiva(''); setSelR(REGIAO[u]); setSelU(u); };
  const ufsDaRegiao = UFS.filter((u) => !selR || REGIAO[u] === selR);
  const s = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`;

  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section className="prop-tela bc-tela" role="dialog" aria-label="Brasil Consolidado">
        <header className="prop-topo">
          <button type="button" className="prop-voltar" onClick={onVoltar}>‹ Apoio</button>
          <div className="prop-titulo">
            <span className="admin-selo">Apoio</span>
            <h2>Brasil Consolidado</h2>
            <p>{titulo === 'Brasil' ? 'Painel da diretoria: números da base de orelhões do Brasil inteiro, por região, estado e município.' : `Recorte: ${titulo}`}</p>
          </div>
          <button type="button" className="admin-x" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">×</button>
        </header>

        <div className="bc-corpo">
          <p className="bc-nota">Números da mesma base do mapa. Distâncias até a capital em linha reta. Km de rota = soma dos eixos recortados (teto de ~900 km), quando o estado tem esse recorte. População e prefeitura ficam nas fichas de cada estado e não entram aqui, para não misturar dado incompleto.</p>

          <div className="bc-card">
            <h3>Filtrar região, estado, município ou localidade</h3>
            <div className="bc-busca">
              <input ref={campo} value={q} onChange={(e) => digitar(e.target.value)} onFocus={(e) => e.target.select()}
                onKeyDown={(e) => { if (e.key === 'Enter' && hits?.length) { e.preventDefault(); escolher(hits[0]); } }}
                placeholder="Ex.: Norte · Pará · Santarém (vazio = Brasil inteiro)" autoComplete="off" aria-label="Buscar região, estado, município ou localidade" />
              <button type="button" className="bc-limpar" onClick={limpar}>Limpar consulta</button>
            </div>
            <div className="bc-filtros">
              <select value={selR} onChange={(e) => { setHit(null); setManual(true); setSelR(e.target.value); if (selU && REGIAO[selU] !== e.target.value) setSelU(''); }} aria-label="Região">
                <option value="">Todas as regiões</option>
                {REG_LABELS.map((rg) => <option key={rg} value={rg}>{rg}</option>)}
              </select>
              <select value={selU} onChange={(e) => { setHit(null); setManual(true); const u = e.target.value; setSelU(u); if (u) setSelR(REGIAO[u]); }} aria-label="Estado">
                <option value="">Todas as UFs</option>
                {ufsDaRegiao.map((u) => <option key={u} value={u}>{u} — {NOME_UF[u]}</option>)}
              </select>
              <button type="button" className={longe ? 'on' : ''} aria-pressed={longe} onClick={() => setLonge((v) => !v)}>Só &gt; 400 km da capital</button>
              <button type="button" className={semCoord ? 'on' : ''} aria-pressed={semCoord} onClick={() => setSemCoord((v) => !v)}>Só sem coordenada</button>
            </div>
            <p className="bc-escopo">Exibindo: <b>{titulo}</b></p>
            {hits && (
              <div className="bc-hits">
                {!hits.length ? <div className="bc-hit vazio">Nenhum município ou localidade com esse nome neste recorte.</div>
                  : hits.map((h) => (
                    <div key={`${h.tipo}|${h.uf}|${h.q}|${h.mun}`} className="bc-hit" role="button" tabIndex={0} onClick={() => escolher(h)} onKeyDown={(e) => e.key === 'Enter' && escolher(h)}>
                      <span>{h.tipo === 'mun' ? 'Município' : 'Localidade'}: <b>{h.q}</b>{h.tipo === 'loc' ? ` — ${h.mun}` : ''}/{h.uf} · {s(h.n, 'orelhão', 'orelhões')}</span>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onVerMunicipio?.(h.uf, h.mun); }}>{IcoMapa} Ver no mapa</button>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="bc-kpis">
            <div className="bc-kpi"><h4>{kpiOrel}</h4><b>{fmt(r.filtrados.length)}</b><small>{s(r.totLoc, 'localidade', 'localidades')}</small></div>
            <div className="bc-kpi"><h4>Municípios</h4><b>{fmt(r.muns.length)}</b><small>{r.umOrelhao} com 1 orelhão · {r.cincoMais} com 5+</small></div>
            <div className="bc-kpi"><h4>Rotas recortadas</h4><b>{fmt(r.totRotas)}</b><small>{s(r.ufsCom, 'UF', 'UFs')} com registro neste recorte</small></div>
            <div className="bc-kpi"><h4>Longe da capital</h4><b>{fmt(r.longeN)}</b><small>municípios a mais de 400 km</small></div>
          </div>

          <div className="bc-dois">
            <div className="bc-card"><h3>{tit1}</h3>{g1.length ? <><Rosca itens={g1.map((x) => ({ ...x, lab: x.id || x.lab, nome: x.lab }))} ativo={grupo?.valor} onEscolher={escolherFatia} /><p className="bc-nota bc-dica">Clique numa fatia para ver a atuação dos consultores.</p></> : <p className="bc-vazio">Nada neste recorte.</p>}</div>
            <div className="bc-card"><h3>{tit2}</h3>{g2.length ? <Barras itens={g2} /> : <p className="bc-vazio">Nada neste recorte.</p>}</div>
          </div>

          {grupo && <Atuacao grupo={grupo} pontos={pontosG} idx={idxAtu} onFechar={() => setGrupo(null)} onVerMunicipio={onVerMunicipio} />}

          <div className="bc-dois">
            <div className="bc-card">
              <h3>Ranking de UFs</h3>
              <div className="bc-tabela"><table>
                <thead><tr><th>UF</th><th>Orelhões</th><th>Mun.</th><th>Loc.</th><th>Rotas</th><th aria-label="Mapa" /></tr></thead>
                <tbody>{rank.length ? rank.map((x) => (
                  <tr key={x.uf}>
                    <td><button type="button" className="bc-link" onClick={() => filtrarUf(x.uf)} title={`Ver os números de ${NOME_UF[x.uf]}`}>{x.uf} {NOME_UF[x.uf]}</button></td>
                    <td>{fmt(x.n)}</td><td>{x.muns}</td><td>{x.locs}</td><td>{x.rotas}</td>
                    <td><button type="button" className="bc-mapa" onClick={() => onVerEstado?.(x.uf)} title={`Ver ${NOME_UF[x.uf]} no mapa`} aria-label={`Ver ${NOME_UF[x.uf]} no mapa`}>{IcoMapa}</button></td>
                  </tr>)) : <tr><td colSpan={6}>Nada neste recorte.</td></tr>}</tbody>
              </table></div>
            </div>
            <div className="bc-card">
              <h3>Top 10 municípios</h3>
              <div className="bc-tabela"><table>
                <thead><tr><th>Município</th><th>UF</th><th>Orelhões</th><th aria-label="Ações" /></tr></thead>
                <tbody>{topMun.length ? topMun.map((m) => (
                  <tr key={`${m.uf}|${m.mun}`}>
                    <td><button type="button" className="bc-link" onClick={() => onVerMunicipio?.(m.uf, m.mun)} title="Ver no mapa">{m.mun}</button></td>
                    <td>{m.uf}</td><td>{m.n}</td>
                    <td>{onPesquisar && <button type="button" className="bc-pesq" onClick={() => onPesquisar({ uf: m.uf, mun: m.mun, qtd: m.n })} title="Abrir na Pesquisa Municípios (e-mail, telefone e nome)">Pesquisar</button>}</td>
                  </tr>)) : <tr><td colSpan={4}>Nada neste recorte.</td></tr>}</tbody>
              </table></div>
            </div>
          </div>

          <div className="bc-card">
            <h3>Logística do vendedor</h3>
            <div className="bc-tabela"><table>
              <thead><tr><th>UF</th><th>Rotas</th><th>Km eixos (estim.)</th><th>Km médio</th><th>Mun. &gt;400 km</th></tr></thead>
              <tbody>{logistica.length ? logistica.map((x) => (
                <tr key={x.uf}>
                  <td><button type="button" className="bc-link" onClick={() => filtrarUf(x.uf)}>{x.uf}</button></td>
                  <td>{x.rotas}</td><td>{x.km ? fmt(x.km) : '—'}</td><td>{x.rotas && x.km ? fmt(Math.round(x.km / x.rotas)) : '—'}</td><td>{x.longe}</td>
                </tr>)) : <tr><td colSpan={5}>Nenhuma rota neste recorte.</td></tr>}</tbody>
            </table></div>
          </div>

          <div className="bc-dois">
            <div className="bc-card">
              <h3>Norte multimodal (municípios nas rotas)</h3>
              <div className="bc-tabela"><table>
                <thead><tr><th>UF</th><th>Carro</th><th>Barco</th><th>Avião</th></tr></thead>
                <tbody>{modal.length ? modal.map((u) => { const m = ROTAS_META[u] || {}; return (
                  <tr key={u}><td><button type="button" className="bc-link" onClick={() => filtrarUf(u)}>{u}</button></td><td>{m.carro || 0}</td><td>{m.barco || 0}</td><td>{m.aviao || 0}</td></tr>); })
                  : <tr><td colSpan={4}>Nenhum estado multimodal neste recorte.</td></tr>}</tbody>
              </table></div>
            </div>
            <div className="bc-card">
              <h3>Buracos da base</h3>
              <p><span className="bc-aviso">UFs sem orelhão neste recorte:</span> {r.ufsVazio.length ? r.ufsVazio.map((u) => `${NOME_UF[u]} (${u})`).join(', ') : 'nenhuma'}</p>
              <p className="bc-mt">Registros sem coordenada: <b>{fmt(r.fSem)}</b></p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
