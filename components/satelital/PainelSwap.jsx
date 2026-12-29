'use client';

// Método Satelital › Swap COLR › Painel (22/12/2026): visão analítica de tudo o que o Swap COLR cruza.
// Orelhões COLR com tráfego (base própria) × situação na Anatel e na Hughes × provedores (ISPs) dos municípios onde
// os orelhões estão (planilha "TUPs e provedores"). Mesmo desenho do Painel da diretoria (classes sat-dir), sem discador.
// Nada aqui grava: é leitura. "Ver no mapa" fecha o painel e abre o provedor, o município ou o orelhão no mapa do Swap.

import { useMemo, useRef, useState } from 'react';
import { foneFmt, contatoDe, emailUtil, TIPO_EMAIL } from '@/lib/satelital/swapColr';
import CampoEmail from '@/components/satelital/CampoEmail';
import { confirmado, UF_NOME, norm } from '@/lib/geo';
import PainelConectividade from '@/components/satelital/PainelConectividade';

const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const ABAS = [['isps', 'Provedores'], ['muns', 'Municípios'], ['tups', 'Orelhões']];
// recortes: clicar num indicador ou numa barra mostra só aqueles orelhões (e abre a lista que detalha)
const RECORTES = {
  semIsp: { nome: 'Sem provedor', aba: 'muns' },
  divergente: { nome: 'Anatel × Hughes diferentes', aba: 'tups' },
  muitos: { nome: 'Municípios com 11 ou mais provedores', aba: 'muns' },
};
const FAIXAS = [['Nenhum', 0, 0], ['1 a 3', 1, 3], ['4 a 7', 4, 7], ['8 a 10', 8, 10], ['11 ou mais', 11, 1e9]];

function Barras({ itens, rotulo, onClique, ativo }) {
  if (!itens.length) return <p className="sat-dir-vazio">Nenhum orelhão no filtro.</p>;
  const max = Math.max(1, ...itens.map((x) => x.total));
  return (
    <ul className="sat-dir-barras">
      {itens.map((x) => (
        <li key={x.nome} title={(rotulo ? rotulo(x) : `${x.nome}: ${x.total}`) + (onClique ? ' · clique para ver a lista' : '')}
          className={`${onClique ? 'clica' : ''}${ativo === (x.chave ?? x.nome) ? ' on' : ''}`} onClick={onClique ? () => onClique(x) : undefined}
          role={onClique ? 'button' : undefined} tabIndex={onClique ? 0 : undefined} onKeyDown={onClique ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClique(x); } } : undefined}>
          <span className="nm">{x.nome}</span>
          <span className="tr"><i style={{ width: `${Math.max(2, (x.total / max) * 100)}%`, opacity: x.sobre != null ? 0.35 : 1 }} />{x.sobre != null && <i className="sobre" style={{ width: `${(x.sobre / max) * 100}%` }} />}</span>
          <b>{x.sobre != null ? `${fmt(x.sobre)}/${fmt(x.total)}` : fmt(x.total)}</b>
        </li>
      ))}
    </ul>
  );
}

function baixarCsv(linhas, nome) {
  const csv = '﻿' + linhas.map((l) => l.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const u = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
  a.href = u; a.download = `${nome} - ${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}

export default function PainelSwap({ senha, pontos, isps, info, onFechar, onIsp, onMunicipio, onOrelhao, onSalvarEmail }) {
  const [uf, setUf] = useState('');
  const [anatel, setAnatel] = useState('');
  const [hughes, setHughes] = useState('');
  const [loc, setLoc] = useState('');
  const [aba, setAba] = useState('isps');
  const [busca, setBusca] = useState('');
  const [soEmail, setSoEmail] = useState(false); // aba Provedores: só os que têm e-mail comercial
  const [soSem, setSoSem] = useState(false); // aba Provedores: só os que NÃO têm e-mail comercial (para digitar à mão)
  const [aberto, setAberto] = useState(null); // município com a lista de provedores aberta
  const [conect, setConect] = useState(false); // tela do Projeto de Conectividade (campanha de e-mail)
  const [recorte, setRecorte] = useState(null); // chave de RECORTES ou 'faixa:<i>'
  const lista = useRef(null);

  const tupInfo = (p) => isps?.tups?.[p.term] || {};
  const munInfo = (p) => isps?.municipios?.[String(p.ibge)] || null;
  const nomeIsp = (cj) => isps?.provedores?.[cj] || cj;

  const ufs = useMemo(() => [...new Set(pontos.map((p) => p.uf))].sort(), [pontos]);
  const situacoes = (campo) => [...new Set(pontos.map((p) => isps?.tups?.[p.term]?.[campo]).filter(Boolean))].sort();
  const sitAnatel = useMemo(() => situacoes('anatel'), [pontos, isps]); // eslint-disable-line react-hooks/exhaustive-deps
  const sitHughes = useMemo(() => situacoes('hughes'), [pontos, isps]); // eslint-disable-line react-hooks/exhaustive-deps

  const nProvDe = (p) => { const m = munInfo(p); return Number(m?.n || m?.isps?.length || 0); };
  const noRecorte = (p) => {
    if (!recorte) return true;
    const t = tupInfo(p);
    if (recorte === 'semIsp') return !(munInfo(p)?.isps?.length);
    if (recorte === 'divergente') return (t.anatel === 'Ativo' && t.hughes && t.hughes !== 'Ativo') || (t.anatel && t.anatel !== 'Ativo' && t.hughes === 'Ativo');
    if (recorte === 'muitos') return nProvDe(p) >= 11;
    if (recorte.startsWith('faixa:')) { const [, a, b] = FAIXAS[+recorte.slice(6)]; const n = nProvDe(p); return n >= a && n <= b; }
    return true;
  };
  const filtro = useMemo(() => pontos.filter((p) => (!uf || p.uf === uf)
    && (!anatel || tupInfo(p).anatel === anatel) && (!hughes || tupInfo(p).hughes === hughes)
    && (!loc || (loc === 'sim') === confirmado(p)) && noRecorte(p)), [pontos, isps, uf, anatel, hughes, loc, recorte]); // eslint-disable-line react-hooks/exhaustive-deps
  // clicar: aplica o filtro/recorte, abre a aba que detalha e desce até a lista
  const ir = (novaAba) => { if (novaAba) setAba(novaAba); setBusca(''); setTimeout(() => lista.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); };
  const usarRecorte = (k, abaK) => { setRecorte((x) => (x === k ? null : k)); ir(abaK || RECORTES[k]?.aba || 'muns'); };
  const nomeRecorte = recorte ? (RECORTES[recorte]?.nome || (recorte.startsWith('faixa:') ? `${FAIXAS[+recorte.slice(6)][0]} provedor(es) no município` : recorte)) : '';

  const d = useMemo(() => {
    const muns = new Map(), ispsMap = new Map(), porUf = new Map(), porHughes = new Map(), faixas = FAIXAS.map(([nome], i) => ({ nome, chave: 'faixa:' + i, total: 0 }));
    let ativosAnatel = 0, foraAnatel = 0, hAtivo = 0, hFalha = 0, hObra = 0, nLoc = 0, semIsp = 0, divergente = 0;
    for (const p of filtro) {
      const t = tupInfo(p), m = munInfo(p), lista = m?.isps || [];
      if (t.anatel === 'Ativo') ativosAnatel++; else if (t.anatel) foraAnatel++;
      if (t.hughes === 'Ativo') hAtivo++; else if (t.hughes === 'Falha') hFalha++; else if (t.hughes === 'Obra') hObra++;
      if ((t.anatel === 'Ativo' && t.hughes && t.hughes !== 'Ativo') || (t.anatel && t.anatel !== 'Ativo' && t.hughes === 'Ativo')) divergente++;
      if (confirmado(p)) nLoc++;
      if (!lista.length) semIsp++;
      const nProv = Number(m?.n || lista.length || 0);
      faixas[FAIXAS.findIndex(([, a, b]) => nProv >= a && nProv <= b)].total++;
      const u = porUf.get(p.uf) || { nome: p.uf, total: 0, sobre: 0 }; u.total++; if (t.anatel === 'Ativo') u.sobre++; porUf.set(p.uf, u);
      const hk = t.hughes || 'Sem informação'; porHughes.set(hk, (porHughes.get(hk) || 0) + 1);
      const mk = String(p.ibge);
      const mm = muns.get(mk) || { ibge: mk, nome: p.municipio, uf: p.uf, total: 0, ativos: 0, loc: 0, provs: nProv, maior: m?.maior || '', exemplo: p };
      mm.total++; if (t.anatel === 'Ativo') mm.ativos++; if (confirmado(p)) mm.loc++; muns.set(mk, mm);
      for (const cj of lista) {
        const x = ispsMap.get(cj) || { cnpj: cj, nome: nomeIsp(cj), ufs: new Set(), muns: new Set(), tups: 0, maior: new Set() };
        x.ufs.add(p.uf); x.muns.add(mk); x.tups++; if (m?.maior === cj) x.maior.add(mk); ispsMap.set(cj, x);
      }
    }
    return {
      total: filtro.length, ativosAnatel, foraAnatel, hAtivo, hFalha, hObra, nLoc, semIsp, divergente,
      nMuns: muns.size, nUfs: porUf.size,
      muns: [...muns.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR')),
      isps: [...ispsMap.values()].sort((a, b) => b.tups - a.tups || b.muns.size - a.muns.size),
      porUf: [...porUf.values()].sort((a, b) => b.total - a.total),
      porHughes: [...porHughes.entries()].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total),
      faixas,
    };
  }, [filtro, isps]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = norm(busca.trim());
  const qd = busca.replace(/\D/g, '');
  const temEmail = (cnpj) => contatoDe(isps, cnpj)?.emails.some((e) => e.t === 'comercial');
  const nComEmail = useMemo(() => d.isps.filter((x) => temEmail(x.cnpj)).length, [d, isps]); // eslint-disable-line react-hooks/exhaustive-deps
  const listaIsps = useMemo(() => d.isps.filter((x) => (!q || norm(x.nome).includes(q) || (qd.length >= 3 && x.cnpj.replace(/\D/g, '').includes(qd)))
    && (!soEmail || temEmail(x.cnpj)) && (!soSem || !temEmail(x.cnpj))), [d, q, qd, soEmail, soSem, isps]); // eslint-disable-line react-hooks/exhaustive-deps
  const listaMuns = useMemo(() => (q ? d.muns.filter((x) => norm(x.nome).includes(q) || norm(UF_NOME[x.uf] || '').includes(q)) : d.muns), [d, q]);
  const listaTups = useMemo(() => (q ? filtro.filter((p) => norm(`${p.localidade} ${p.municipio}`).includes(q) || (qd.length >= 3 && String(p.term).includes(qd))) : filtro), [filtro, q, qd]);

  const baixar = () => {
    if (aba === 'isps') baixarCsv([['Provedor', 'CNPJ', 'Estados', 'Municípios', 'Orelhões COLR na área', 'Maior provedor em (municípios)', 'E-mail comercial', 'Outros e-mails comerciais', 'E-mail pessoal', 'E-mail de privacidade (não usar para venda)', 'Telefone 1', 'Telefone 2', 'Site', 'Origem do contato'],
      ...listaIsps.map((x) => { const c = contatoDe(isps, x.cnpj), em = (t) => (c?.emails || []).filter((e) => e.t === t).map((e) => e.e);
        return [x.nome, x.cnpj, [...x.ufs].sort().join(' '), x.muns.size, x.tups, x.maior.size, em('comercial')[0] || '', em('comercial').slice(1).join(' | '), em('pessoal').join(' | '), em('privacidade').join(' | '),
          c?.fones[0] ? foneFmt(c.fones[0].n) : '', c?.fones[1] ? foneFmt(c.fones[1].n) : '', c?.site || '', c ? [c.fones[0]?.o, c.site && 'site ' + c.site].filter(Boolean).join(' / ') : '']; })], 'Swap COLR - provedores');
    else if (aba === 'muns') baixarCsv([['Município', 'UF', 'Código IBGE', 'Orelhões COLR', 'Ativos na Anatel', 'Localizados', 'Provedores no município', 'Maior provedor'],
      ...listaMuns.map((x) => [x.nome, x.uf, x.ibge, x.total, x.ativos, x.loc, x.provs, x.maior ? nomeIsp(x.maior) : ''])], 'Swap COLR - municípios');
    else baixarCsv([['Número', 'Localidade', 'Município', 'UF', 'Situação na Anatel', 'Situação na Hughes', 'Designação Hughes', 'População', 'CNL', 'Provedores no município', 'Maior provedor', 'Localizado', 'Latitude', 'Longitude'],
      ...listaTups.map((p) => { const t = tupInfo(p), m = munInfo(p); return [p.term, p.localidade, p.municipio, p.uf, t.anatel || '', t.hughes || '', p.hughes || '', t.pop || '', t.cnl || '', m ? Number(m.n || m.isps?.length || 0) : 0, m?.maior ? nomeIsp(m.maior) : '', confirmado(p) ? 'Sim' : 'Não', p.lat, p.lng]; })], 'Swap COLR - orelhões');
  };

  const limpo = !uf && !anatel && !hughes && !loc && !recorte;
  return (
    <div className="sat-dir sat-orl sw-painel" role="dialog" aria-label="Painel do Swap COLR">
      <div className="sat-dir-box">
        <header className="sat-dir-cab">
          <div><em>Swap COLR</em><h2>Painel do Swap COLR</h2>
            <p>{fmt(pontos.length)} orelhões COLR com tráfego{info?.arquivo ? ` (${info.arquivo})` : ''}, cruzados com a situação na Anatel e na Hughes e com os provedores dos municípios onde estão.</p></div>
          {senha && <button type="button" className="sat-dir-pdf" onClick={() => setConect(true)} title="Campanha de e-mail para os provedores">Projeto de Conectividade</button>}
          <button type="button" className="sat-dir-pdf" onClick={baixar} title="Planilha com a lista da aba aberta, respeitando os filtros">Baixar lista</button>
          <button type="button" className="sat-dir-x" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </header>
        {!isps && <p className="sat-dir-vazio">A base de ISPs ainda não foi carregada: o painel mostra só os orelhões. Use "Atualizar base" no cartão do Swap COLR.</p>}
        <div className="sat-dir-corpo">
          <section className="sat-orl-filtros">
            <label>UF<select value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Todas</option>{ufs.map((x) => <option key={x} value={x}>{x} · {UF_NOME[x] || x}</option>)}</select></label>
            <label>Situação na Anatel<select value={anatel} onChange={(e) => setAnatel(e.target.value)}><option value="">Todas</option>{sitAnatel.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label>Situação na Hughes<select value={hughes} onChange={(e) => setHughes(e.target.value)}><option value="">Todas</option>{sitHughes.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label>Localização<select value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">Todos</option><option value="sim">Localizados</option><option value="nao">Não localizados</option></select></label>
            {!limpo && <button type="button" className="sat-dir-pdf" onClick={() => { setUf(''); setAnatel(''); setHughes(''); setLoc(''); setRecorte(null); }}>Limpar filtros</button>}
          </section>
          {recorte && <section className="sw-pn-recorte"><span>Mostrando só: <b>{nomeRecorte}</b> ({fmt(filtro.length)} {filtro.length === 1 ? 'orelhão' : 'orelhões'})</span><button type="button" className="sat-dir-pdf" onClick={() => setRecorte(null)}>Mostrar todos</button>
          </section>}
          <section className="sat-dir-kpis">
            <button type="button" className="sw-pn-k" onClick={() => ir('tups')} title="Ver a lista de orelhões"><span>Orelhões no filtro</span><b>{fmt(d.total)}</b><small>{fmt(d.nMuns)} municípios · {fmt(d.nUfs)} estados</small></button>
            <button type="button" className={`sw-pn-k ${anatel === "Ativo" ? ' on' : ''}`} onClick={() => { setAnatel((x) => (x === 'Ativo' ? '' : 'Ativo')); ir('tups'); }} title="Mostrar só os ativos na Anatel (clique de novo para tirar)"><span>Ativos na Anatel</span><b>{fmt(d.ativosAnatel)}</b><small>{pct(d.ativosAnatel, d.total)}% · {fmt(d.foraAnatel)} fora de operação</small></button>
            <button type="button" className={`sw-pn-k ${hughes === "Ativo" ? ' on' : ''}`} onClick={() => { setHughes((x) => (x === 'Ativo' ? '' : 'Ativo')); ir('tups'); }} title="Mostrar só os ativos na Hughes (clique de novo para tirar)"><span>Ativos na Hughes</span><b>{fmt(d.hAtivo)}</b><small>{fmt(d.hFalha)} em falha · {fmt(d.hObra)} em obra</small></button>
            <button type="button" className={`sw-pn-k ${d.divergente ? 'alerta' : ''}${recorte === "divergente" ? ' on' : ''}`} onClick={() => usarRecorte('divergente')} title="Mostrar os orelhões com situação diferente na Anatel e na Hughes"><span>Anatel × Hughes</span><b>{fmt(d.divergente)}</b><small>{d.divergente ? 'situação diferente nas duas: conferir' : 'nenhuma diferença'}</small></button>
            <button type="button" className="sw-pn-k" onClick={() => ir('isps')} title="Ver a lista de provedores"><span>Provedores atuando</span><b>{fmt(d.isps.length)}</b><small>nos municípios dos orelhões do filtro</small></button>
            <button type="button" className={`sw-pn-k ${d.semIsp ? 'alerta' : ''}${recorte === "semIsp" ? ' on' : ''}`} onClick={() => usarRecorte('semIsp')} title="Mostrar os municípios e orelhões sem nenhum provedor na planilha"><span>Sem provedor</span><b>{fmt(d.semIsp)}</b><small>{d.semIsp ? 'orelhões em município sem ISP na planilha' : 'todos têm ao menos um ISP'}</small></button>
            <button type="button" className={`sw-pn-k ${loc === "sim" ? ' on' : ''}`} onClick={() => { setLoc((x) => (x === 'sim' ? '' : 'sim')); ir('tups'); }} title="Mostrar só os localizados (clique de novo para tirar)"><span>Localizados</span><b>{fmt(d.nLoc)}</b><small>{pct(d.nLoc, d.total)}% com a posição conferida</small></button>
            <button type="button" className={`sw-pn-k ${recorte === "muitos" ? ' on' : ''}`} onClick={() => usarRecorte('muitos')} title="Mostrar os municípios com 11 ou mais provedores"><span>Municípios</span><b>{fmt(d.nMuns)}</b><small>{fmt(d.muns.filter((m) => m.provs >= 11).length)} com 11 ou mais provedores</small></button>
          </section>
          <section className="sat-dir-graf">
            <div className="sat-dir-card"><h3>Por estado <small>(ativos na Anatel / total)</small></h3>
              <Barras itens={d.porUf.slice(0, 12)} ativo={uf} onClique={(x) => { setUf((u) => (u === x.nome ? '' : x.nome)); ir('muns'); }} rotulo={(x) => `${UF_NOME[x.nome] || x.nome}: ${x.sobre} ativos na Anatel de ${x.total}`} />
              {d.porUf.length > 12 && <p className="sw-pn-nota">e mais {d.porUf.length - 12} estados (filtre pela UF)</p>}</div>
            <div className="sat-dir-card"><h3>Situação na Hughes</h3><Barras itens={d.porHughes} ativo={hughes} onClique={(x) => { if (x.nome === 'Sem informação') return; setHughes((h) => (h === x.nome ? '' : x.nome)); ir('tups'); }} /></div>
            <div className="sat-dir-card"><h3>Provedores por orelhão <small>(no município)</small></h3><Barras itens={d.faixas} ativo={recorte} onClique={(x) => usarRecorte(x.chave, 'muns')} rotulo={(x) => `${x.total} orelhões em municípios com ${x.nome.toLowerCase()} provedor(es)`} />
              <p className="sw-pn-nota">A planilha lista até 11 provedores por município.</p></div>
          </section>
          <section className="sat-dir-card" ref={lista}>
            <div className="sw-pn-topo">
              <div className="svp-tabs" role="tablist">{ABAS.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{t}</button>)}</div>
              <input className="sw-pn-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={aba === 'isps' ? 'Nome ou CNPJ do provedor' : aba === 'muns' ? 'Município ou estado' : 'Localidade, município ou número'} aria-label="Buscar na lista" />
            </div>
            {aba === 'isps' && (
              <>
                <h3>Provedores <small>({fmt(listaIsps.length)}; mostrando até 100, os que cobrem mais orelhões primeiro)</small></h3>
                {isps && <div className="sw-pn-recorte"><span>{fmt(nComEmail)} provedores com <b>e-mail comercial</b> · {fmt(d.isps.length - nComEmail)} sem e-mail (você pode digitar à mão)</span>
                  <span className="cm-filtros">
                    <button type="button" className="sat-dir-pdf" onClick={() => { setSoEmail((x) => !x); setSoSem(false); }} aria-pressed={soEmail}>{soEmail ? 'Mostrar todos' : 'Só com e-mail comercial'}</button>
                    <button type="button" className="sat-dir-pdf" onClick={() => { setSoSem((x) => !x); setSoEmail(false); }} aria-pressed={soSem}>{soSem ? 'Mostrar todos' : 'Só sem e-mail'}</button>
                  </span></div>}
                {isps?.manuaisErro && <p className="cm-erro" role="alert">Não consegui ler os e-mails digitados à mão agora: o que você digitou está guardado, mas não aparece aqui. Atualize a página; se continuar, me avise.</p>}
                <div className="sat-dir-tab"><table>
                  <thead><tr><th>Provedor</th><th>CNPJ</th><th>Estados</th><th className="n">Municípios</th><th className="n">Orelhões na área</th><th className="n">Maior em</th>{isps && <><th>Telefone</th><th>E-mail</th></>}<th /></tr></thead>
                  <tbody>{listaIsps.slice(0, 100).map((x) => { const c = contatoDe(isps, x.cnpj), em = emailUtil(c); return (
                    <tr key={x.cnpj}><td>{x.nome}</td><td><small>{x.cnpj}</small></td><td>{[...x.ufs].sort().join(' ')}</td><td className="n">{fmt(x.muns.size)}</td><td className="n">{fmt(x.tups)}</td><td className="n">{x.maior.size ? fmt(x.maior.size) : <small>—</small>}</td>
                      {isps && <><td>{c?.fones[0] ? <small>{foneFmt(c.fones[0].n)}</small> : <small>—</small>}</td>
                        <td>{onSalvarEmail ? <CampoEmail compacto valor={em ? em.e + (em.t !== 'comercial' ? ' *' : '') : ''} manual={!!isps.manuais?.[x.cnpj]?.e} onSalvar={(v) => onSalvarEmail(x.cnpj, v)} />
                          : em ? <small title={TIPO_EMAIL[em.t]}>{em.e}{em.t !== 'comercial' ? ' *' : ''}</small> : <small>—</small>}</td></>}
                      <td><button type="button" className="sat-orl-um" onClick={() => onIsp(x.cnpj)} title="Fechar o painel e pintar a área deste provedor no mapa">Ver no mapa</button></td></tr>); })}</tbody>
                </table></div>
              </>
            )}
            {aba === 'muns' && (
              <>
                <h3>Municípios <small>({fmt(listaMuns.length)}; mostrando até 100, os com mais orelhões primeiro)</small></h3>
                <div className="sat-dir-tab"><table>
                  <thead><tr><th>Município</th><th>UF</th><th className="n">Orelhões</th><th className="n">Ativos Anatel</th><th className="n">Localizados</th><th className="n">Provedores</th><th>Maior provedor</th><th /></tr></thead>
                  <tbody>{listaMuns.slice(0, 100).map((x) => { const lp = isps?.municipios?.[x.ibge]?.isps || []; const ab = aberto === x.ibge; return [
                    <tr key={x.ibge} className={ab ? 'sw-pn-ab' : ''}><td>{x.nome}</td><td>{x.uf}</td><td className="n">{fmt(x.total)}</td><td className="n">{fmt(x.ativos)}</td><td className="n">{x.loc ? fmt(x.loc) : <small>—</small>}</td>
                      <td className="n">{lp.length ? <button type="button" className="sw-pn-prov" onClick={() => setAberto(ab ? null : x.ibge)} aria-expanded={ab} title="Ver os provedores deste município">{x.provs >= 11 ? '11+' : fmt(x.provs)} {ab ? '▴' : '▾'}</button> : <small>0</small>}</td>
                      <td>{x.maior ? nomeIsp(x.maior) : <small>sem provedor</small>}</td>
                      <td><button type="button" className="sat-orl-um" onClick={() => onMunicipio(x.uf, x.nome)} title="Fechar o painel e abrir este município no mapa">Ver no mapa</button></td></tr>,
                    ab && <tr key={x.ibge + '-p'} className="sw-pn-det"><td colSpan={8}>
                      <div className="sw-pn-chips">{lp.map((cj) => <button key={cj} type="button" onClick={() => onIsp(cj)} title={`${cj} · ver a área deste provedor no mapa`}>{nomeIsp(cj)}{cj === x.maior ? <i>Maior</i> : null}</button>)}</div>
                      {x.provs > lp.length && <p className="sw-pn-nota">A planilha lista {lp.length} de {fmt(x.provs)} provedores deste município.</p>}
                    </td></tr>,
                  ]; })}</tbody>
                </table></div>
              </>
            )}
            {aba === 'tups' && (
              <>
                <h3>Orelhões <small>({fmt(listaTups.length)}; mostrando até 100)</small></h3>
                <div className="sat-dir-tab"><table>
                  <thead><tr><th>Número</th><th>Localidade</th><th>Município</th><th>Anatel</th><th>Hughes</th><th className="n">Provedores</th><th>Posição</th><th /></tr></thead>
                  <tbody>{listaTups.slice(0, 100).map((p) => { const t = tupInfo(p), m = munInfo(p), n = Number(m?.n || m?.isps?.length || 0); return (
                    <tr key={p.id}><td>{foneFmt(p.term)}</td><td>{p.localidade}</td><td>{p.municipio}/{p.uf}</td><td className={t.anatel === 'Ativo' ? 'sw-pn-ok' : ''}>{t.anatel || <small>—</small>}</td><td className={t.hughes === 'Ativo' ? 'sw-pn-ok' : ''}>{t.hughes || <small>—</small>}</td><td className="n">{n >= 11 ? '11+' : fmt(n)}</td><td>{confirmado(p) ? 'Localizado' : <small>planilha</small>}</td>
                      <td><button type="button" className="sat-orl-um" onClick={() => onOrelhao(p)} title="Fechar o painel e abrir este orelhão no mapa">Ver no mapa</button></td></tr>); })}</tbody>
                </table></div>
              </>
            )}
          </section>
        </div>
      </div>
      {conect && <PainelConectividade senha={senha} isps={isps} pontos={pontos} onFechar={() => setConect(false)} />}
    </div>
  );
}
