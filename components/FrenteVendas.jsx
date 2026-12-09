'use client';

// Gestão › Frente de Vendas: municípios, orelhões e clientes de carteira por regional — feita para ser
// projetada nas reuniões semanais de cada regional (gerente + consultores).
// Trazida da página orelhao-digital.pages.dev/frente-vendas (planilha "municipios-orelhoes-carteira").
// Os dados ficam no Supabase, protegidos pela senha de gestão geral (migração 018); a carga é feita
// aqui mesmo, em "Atualizar dados", com o dados.js da página original (ou um .json no mesmo formato).
// Duas telas: escolha da regional → painel da regional (números, gráficos clicáveis, tabela + ficha).
// O nome do município abre o município no mapa (onVerMunicipio = verMunicipioAcao, em Home).

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { vendasLer, vendasGravar, usoPlanilha, consultorRegionalLer, consultorRegionalGravar, gerenteRegionalLer, gerenteRegionalGravar } from '@/lib/supabase';
import { useSenhaEsquecida } from '@/lib/senha';
import { snapshotUtil, montarModelo, indices, calcMetricas, consultoresPainel, propostaEncaminhada, valorNumerico, fmtMoeda, nk, estagioAtivo, situacaoComercial } from '@/lib/acaoTups';

const SESSAO = 'gestaoSenha'; // senha de gestão geral (a mesma de GestaoGeral)
const lerSenha = () => { try { return sessionStorage.getItem(SESSAO) || ''; } catch { return ''; } };
const esquecer = () => { try { sessionStorage.removeItem(SESSAO); } catch {} };
const lerS = (k) => { try { return sessionStorage.getItem(k) || ''; } catch { return ''; } };
const gravarS = (k, v) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch {} };

const UF_NOME = {
  AC: 'Acre', AL: 'Alagoas', AM: 'Amazonas', AP: 'Amapá', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MG: 'Minas Gerais', MS: 'Mato Grosso do Sul', MT: 'Mato Grosso',
  PA: 'Pará', PB: 'Paraíba', PE: 'Pernambuco', PI: 'Piauí', PR: 'Paraná', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RO: 'Rondônia', RR: 'Roraima', RS: 'Rio Grande do Sul', SC: 'Santa Catarina', SE: 'Sergipe', SP: 'São Paulo', TO: 'Tocantins',
};
// cores e ordem das regionais: as mesmas da Ação TUPs
const COR = { NNE: '#f59e0b', CO: '#a78bfa', SUL_SP: '#f472b6', MG_ES_RJ: '#38bdf8' };
const ORDEM = ['NNE', 'CO', 'SUL_SP', 'MG_ES_RJ'];
const corDe = (reg) => COR[reg] || '#2d8a8a';
const CARTEIRA = '#2dd4bf';
// divisão atual: o RJ saiu da NNERJ e foi para MG_ES_RJ (com MG e ES)
const regionalAtual = (uf, reg) => (uf === 'RJ' || uf === 'MG' || uf === 'ES' ? 'MG_ES_RJ' : reg === 'NNERJ' ? 'NNE' : reg);
const n = (v) => Number(v || 0).toLocaleString('pt-BR');
const pct = (a, b) => (b ? `${((a / b) * 100).toLocaleString('pt-BR', { maximumFractionDigits: a / b < 0.1 ? 1 : 0 })}%` : '0%');
const chave = (m) => `${m.uf}|${m.nome}`;
const cmpNome = (a, b) => a.nome.localeCompare(b.nome, 'pt');
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dataBr = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
const resumo = (lista) => {
  const cart = lista.filter((m) => m.carteira);
  return {
    mun: lista.length, orel: lista.reduce((s, m) => s + m.orelhoes, 0), ufs: new Set(lista.map((m) => m.uf)).size,
    cart: cart.length, orelCart: cart.reduce((s, m) => s + m.orelhoes, 0),
  };
};

let cache = null; // { em, itens, origem } — evita baixar de novo ao voltar para a tela

// ---- leitura do arquivo da página original (dados.js com window.VENDAS = {...}) ou .json ----
function lerArquivo(texto) {
  const i = texto.indexOf('{'), f = texto.lastIndexOf('}');
  if (i < 0 || f < i) return null;
  const v = JSON.parse(texto.slice(i, f + 1));
  if (!v || !Array.isArray(v.itens) || !v.itens.length) return null;
  const itens = v.itens.map((r) => {
    if (!Array.isArray(r) || r.length < 6 || typeof r[0] !== 'string' || typeof r[2] !== 'string') throw new Error('formato de linha inesperado');
    const locs = (Array.isArray(r[6]) ? r[6] : []).map((l) => (Array.isArray(l) ? String(l[0]) : String(l)));
    return [r[0], String(r[1] || ''), r[2], String(r[3] || ''), Number(r[4]) || 0, r[5] ? 1 : 0, locs];
  });
  return { origem: v.origem || '', planilha: v.planilha || '', itens };
}

const Ico = {
  subir: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  tela: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  voltar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  sair: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  fechar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>,
  mapa: <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="10" r="2.3" fill="currentColor" /></svg>,
  busca: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  olho: <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" /></svg>,
  olhoFechado: <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  grade: <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="2" /></svg>,
};

export default function FrenteVendas({ onVoltar, onFechar, onVerMunicipio }) {
  const [senha] = useState(lerSenha);
  const [estado, setEstado] = useState('carregando'); // carregando | pronto | vazio | erro
  const [erro, setErro] = useState('');
  const [info, setInfo] = useState(null); // { arquivo, em }
  const [base, setBase] = useState(null); // { itens, origem }
  const [carga, setCarga] = useState(false);
  const [versao, setVersao] = useState(0);
  const [regional, setRegional] = useState(() => lerS('vendas-regional'));
  const tela = useRef(null);
  const [ger, recarregarGer] = useGerentes(senha);
  useSenhaEsquecida(SESSAO, onFechar);

  const [slot, setSlot] = useState(null);
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !carga && !document.fullscreenElement) onFechar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar, carga]);

  useEffect(() => {
    if (!senha) { onFechar(); return undefined; }
    let vivo = true;
    (async () => {
      try {
        const r = await vendasLer(senha);
        if (!vivo) return;
        if (r?.semBanco) { setErro('O banco ainda não tem a Frente de Vendas: rode a migração 018_frente_vendas.sql no Supabase.'); setEstado('erro'); return; }
        if (r == null) { esquecer(); onFechar(); return; } // a senha não abre mais
        setInfo(r.atualizado_em ? { arquivo: r.arquivo, em: r.atualizado_em } : null);
        if (!r.dados?.itens?.length) { setEstado('vazio'); return; }
        if (!cache || cache.em !== r.atualizado_em) {
          cache = {
            em: r.atualizado_em, origem: r.dados.origem || '',
            itens: r.dados.itens.map((x) => ({ uf: x[0], reg: regionalAtual(x[0], x[1]), nome: x[2], cnpj: x[3], orelhoes: x[4], carteira: !!x[5], locs: x[6] || [] })),
          };
        }
        setBase(cache); setEstado('pronto');
      } catch (e) {
        if (!vivo) return;
        if (e?.bloqueado) { setErro(e.message); setEstado('erro'); return; }
        setErro('Não foi possível carregar: ' + (e.message || e)); setEstado('erro');
      }
    })();
    return () => { vivo = false; };
  }, [senha, versao]); // eslint-disable-line react-hooks/exhaustive-deps

  const regionais = useMemo(() => {
    if (!base) return [];
    const u = [...new Set(base.itens.map((m) => m.reg))];
    const pos = (r) => { const i = ORDEM.indexOf(r); return i < 0 ? 99 : i; };
    return u.sort((a, b) => pos(a) - pos(b) || a.localeCompare(b, 'pt'));
  }, [base]);
  const regAberta = estado === 'pronto' && regionais.includes(regional) ? regional : '';
  const abrir = (r) => { setRegional(r); gravarS('vendas-regional', r); gravarS('vendas-mun', ''); tela.current?.querySelector('.fv')?.scrollTo(0, 0); };
  const trocar = () => { setRegional(''); gravarS('vendas-regional', ''); gravarS('vendas-mun', ''); };
  const telaCheia = () => { if (document.fullscreenElement) document.exitFullscreen(); else tela.current?.requestFullscreen?.(); };

  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section ref={tela} className="prop-tela acao-tela a2-tela gestao-tela fv-tela" role="dialog" aria-label="Frente de Vendas">
        {slot && createPortal(
          <>
            {estado === 'pronto' && <button type="button" className="cta" onClick={telaCheia} title="Tela cheia: para projetar na reunião (Esc sai)">{Ico.tela}<span className="rotulo">Tela cheia</span></button>}
            {(estado === 'pronto' || estado === 'vazio') && <button type="button" className="cta" onClick={() => setCarga(true)} title="Atualizar dados: carregar uma versão nova da planilha">{Ico.subir}<span className="rotulo">Atualizar dados</span></button>}
            {onVoltar && <button type="button" className="cta" onClick={onVoltar} title="Voltar ao Painel de Gestão">{Ico.voltar}<span className="rotulo">Painel de Gestão</span></button>}
            <button type="button" className="cta" onClick={() => { esquecer(); onFechar(); }} title="Sair e voltar ao mapa">{Ico.sair}<span className="rotulo">Sair</span></button>
            <button type="button" className="cta fechar-acao" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">{Ico.fechar}</button>
          </>,
          slot,
        )}
        <main className="a2 fv">
          {estado === 'carregando' && <p className="a2-note">Carregando a Frente de Vendas…</p>}
          {estado === 'erro' && <p className="a2-note">{erro}</p>}
          {estado === 'vazio' && (
            <div className="fv-vazio">
              <h2 className="fv-h1">Frente de Vendas</h2>
              <p className="a2-note">Ainda não há dados carregados. Clique em <b>Atualizar dados</b> e escolha o arquivo <i>dados.js</i> da página
                da Frente de Vendas (orelhao-digital.pages.dev/frente-vendas/dados.js).</p>
              <button type="button" className="obrig-btn" onClick={() => setCarga(true)}>Atualizar dados</button>
            </div>
          )}
          {estado === 'pronto' && !regAberta && <Escolha base={base} info={info} regionais={regionais} gerentes={ger.lista} onAbrir={abrir} />}
          {estado === 'pronto' && regAberta && (
            <Painel key={regAberta} base={base} info={info} regional={regAberta} regionais={regionais} senha={senha} ger={ger} recarregarGer={recarregarGer}
              onAbrir={abrir} onTrocar={trocar} onVerMunicipio={onVerMunicipio} />
          )}
        </main>
        {carga && <Carga senha={senha} info={info} onFechar={() => setCarga(false)}
          onGravou={() => { setCarga(false); cache = null; setEstado('carregando'); setVersao((v) => v + 1); }} />}
      </section>
    </>
  );
}

// selo com a data dos dados (para a reunião saber de quando é o número)
const SeloData = ({ info }) => (info?.em ? <span className="fv-data" title={info.arquivo || ''}>Dados de {dataBr(info.em)}</span> : null);

// ---- tela 1: escolha da regional (blocos ligados ao logo) ----
function Escolha({ base, info, regionais, gerentes, onAbrir }) {
  const hub = useRef(null), nucleo = useRef(null);
  const [linhas, setLinhas] = useState({ w: 0, h: 0, l: [] });
  const br = useMemo(() => resumo(base.itens), [base]);
  const ligar = useCallback(() => {
    const h = hub.current, c = nucleo.current;
    if (!h || !c || matchMedia('(max-width: 900px)').matches) { setLinhas({ w: 0, h: 0, l: [] }); return; }
    const hb = h.getBoundingClientRect(), nb = c.getBoundingClientRect();
    const cx = nb.left + nb.width / 2 - hb.left, cy = nb.top + nb.height / 2 - hb.top;
    const l = [...h.querySelectorAll('.fv-reg')].map((b) => {
      const r = b.getBoundingClientRect();
      return { x1: cx, y1: cy, x2: r.left + r.width / 2 - hb.left, y2: r.top + r.height / 2 - hb.top, cor: b.dataset.cor };
    });
    setLinhas({ w: hb.width, h: hb.height, l });
  }, []);
  useLayoutEffect(() => {
    ligar();
    const ro = new ResizeObserver(ligar);
    if (hub.current) ro.observe(hub.current);
    return () => ro.disconnect();
  }, [ligar]);

  return (
    <section className="fv-escolha">
      <header className="fv-cab">
        <div>
          <span className="fv-kicker">{base.origem || 'Ação TUPs'}</span>
          <h2 className="fv-h1">Frente de Vendas</h2>
          <p className="fv-sub">Escolha a regional para ver os municípios, os orelhões e a carteira dela. <SeloData info={info} /></p>
        </div>
        <div className="fv-brasil" aria-label="Total Brasil">
          <span className="fv-brasil-rot">Brasil</span>
          <span><b>{n(br.mun)}</b>municípios</span>
          <span><b>{n(br.orel)}</b>orelhões</span>
          <span className="cart"><b>{n(br.cart)}</b>na carteira</span>
        </div>
      </header>
      <div className="fv-hub" ref={hub}>
        <svg className="fv-linhas" viewBox={`0 0 ${linhas.w || 1} ${linhas.h || 1}`} aria-hidden="true">
          {linhas.l.map((x, i) => <line key={i} x1={x.x1} y1={x.y1} x2={x.x2} y2={x.y2} stroke={x.cor} strokeWidth="3" strokeLinecap="round" opacity="0.9" />)}
        </svg>
        <div className="fv-nucleo" ref={nucleo}><img src="/logo-metodo.png" alt="Método" /></div>
        {regionais.map((reg, i) => {
          const g = base.itens.filter((m) => m.reg === reg);
          const r = resumo(g);
          const ufs = [...new Set(g.map((m) => m.uf))].sort();
          const gs = gerentesDe(gerentes, reg);
          return (
            <button key={reg} type="button" className={`fv-reg p${i}`} data-cor={corDe(reg)} style={{ '--cor': corDe(reg) }} onClick={() => onAbrir(reg)}>
              <span className="fv-reg-topo"><span className="fv-kicker">Regional</span><span className="fv-reg-part">{pct(r.orel, br.orel)} dos orelhões</span></span>
              <b>{reg}</b>
              <span className="fv-ufs">{ufs.map((u) => <i key={u} title={UF_NOME[u] || u}>{u}</i>)}</span>
              {gs.length > 0 && <span className="fv-reg-ger">{gs.length > 1 ? 'Gerentes' : 'Gerente'}: <b>{gs.join(', ')}</b></span>}
              <span className="fv-nums">
                <span><strong>{n(r.mun)}</strong>municípios</span>
                <span><strong>{n(r.orel)}</strong>orelhões</span>
                <span className="cart"><strong>{n(r.cart)}</strong>na carteira</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---- barras horizontais (sem biblioteca de gráficos); clicáveis quando há onClick ----
function Barras({ linhas, onClick, ativo }) {
  const max = Math.max(1, ...linhas.map((l) => l.val));
  if (ativo && !linhas.some((l) => (l.id || l.rot) === ativo)) ativo = ''; // só destaca quando o escolhido está no gráfico
  return (
    <div className={`fv-barras ${onClick ? 'clic' : ''} ${ativo ? 'filtrado' : ''}`}>
      {linhas.map((l) => (
        <button key={l.id || l.rot} type="button" className={`fv-barra ${ativo === (l.id || l.rot) ? 'on' : ''}`} disabled={!onClick}
          title={`${l.titulo || l.rot}: ${n(l.val)} orelhões${onClick ? ' · clique para ' + (l.acao || 'filtrar') : ''}`} onClick={() => onClick?.(l.id || l.rot)}>
          <span className="rot">{l.rot}</span>
          <span className="trilho"><i style={{ width: `${(l.val / max) * 100}%`, background: l.cor }} /></span>
          <span className="val">{n(l.val)}</span>
        </button>
      ))}
    </div>
  );
}

// ---- tela 2: painel da regional ----
function Painel({ base, info, regional, regionais, senha, ger, recarregarGer, onAbrir, onTrocar, onVerMunicipio }) {
  const cor = corDe(regional);
  const gs = gerentesDe(ger.lista, regional);
  const [vista, setVista] = useState(() => (lerS('vendas-vista') === 'acao' ? 'acao' : 'base'));
  const mudarVista = (v) => { setVista(v); gravarS('vendas-vista', v === 'acao' ? 'acao' : ''); };
  const grupo = useMemo(() => base.itens.filter((m) => m.reg === regional), [base, regional]);
  const ufs = useMemo(() => [...new Set(grupo.map((m) => m.uf))].sort(), [grupo]);
  const [uf, setUf] = useState('');
  const [busca, setBusca] = useState('');
  const [soCarteira, setSoCarteira] = useState(false);
  const [escolhido, setEscolhido] = useState(() => {
    const k = lerS('vendas-mun');
    return grupo.some((m) => chave(m) === k) ? k : '';
  });
  const [ordem, setOrdem] = useState({ k: 'orelhoes', s: -1 });
  const sel = escolhido ? grupo.find((m) => chave(m) === escolhido) : null;
  const escolher = (k) => { setEscolhido(k); gravarS('vendas-mun', k); };

  const lista = useMemo(() => {
    const q = norm(busca.trim());
    const v = (m) => (ordem.k === 'carteira' ? (m.carteira ? 1 : 0) : m[ordem.k]);
    return grupo
      .filter((m) => (!uf || m.uf === uf) && (!soCarteira || m.carteira) && (!q || norm(m.nome).includes(q) || m.cnpj.includes(busca.trim())))
      .sort((a, b) => {
        const va = v(a), vb = v(b);
        const c = typeof va === 'string' ? va.localeCompare(vb, 'pt') : va === vb ? 0 : va < vb ? -1 : 1;
        return c * ordem.s || cmpNome(a, b);
      });
  }, [grupo, uf, soCarteira, busca, ordem]);

  const tot = useMemo(() => resumo(grupo), [grupo]);
  const porUf = useMemo(() => {
    const t = {};
    grupo.forEach((m) => { t[m.uf] = (t[m.uf] || 0) + m.orelhoes; });
    return Object.keys(t).sort((a, b) => t[b] - t[a]).map((u) => ({ id: u, rot: u, titulo: UF_NOME[u] || u, val: t[u], cor }));
  }, [grupo, cor]);
  const top10 = useMemo(() => grupo.slice().sort((a, b) => b.orelhoes - a.orelhoes || cmpNome(a, b)).slice(0, 10)
    .map((m) => ({ id: chave(m), rot: `${m.nome} / ${m.uf}`, val: m.orelhoes, cor: m.carteira ? CARTEIRA : '#fdba74', acao: 'abrir a ficha' })), [grupo]);

  const ordenar = (k) => setOrdem((o) => (o.k === k ? { k, s: -o.s } : { k, s: ['nome', 'uf', 'cnpj'].includes(k) ? 1 : -1 }));
  const seta = (k) => (ordem.k === k ? (ordem.s > 0 ? ' ▲' : ' ▼') : '');
  const COLS = [['nome', 'Município'], ['uf', 'UF'], ['cnpj', 'CNPJ'], ['orelhoes', 'Orelhões'], ['carteira', 'Carteira']];
  const verNoMapa = (m) => onVerMunicipio?.(m.uf, m.nome);
  const filtrando = uf || soCarteira || busca.trim();

  return (
    <section className="fv-painel" style={{ '--cor-reg': cor }}>
      <nav className="fv-abas" aria-label="Regionais">
        <button type="button" className="fv-aba todas" onClick={onTrocar} title="Voltar à escolha da regional">{Ico.grade}Regionais</button>
        {regionais.map((r) => (
          <button key={r} type="button" className={`fv-aba ${r === regional ? 'on' : ''}`} style={{ '--cor': corDe(r) }} onClick={() => r !== regional && onAbrir(r)}>
            <i />{r}
          </button>
        ))}
        <SeloData info={info} />
      </nav>

      <div className="fv-topo">
        <div className="fv-topo-reg">
          <span className="fv-kicker">Regional</span>
          <h2 className="fv-titulo">{regional}</h2>
        </div>
        <div className="fv-topo-ger">
          <span className="fv-kicker">{gs.length > 1 ? 'Gerentes' : 'Gerente'}</span>
          <span className={`fv-gerente ${gs.length ? '' : 'vazio'}`}>{gs.length ? gs.join(', ') : 'A definir'}</span>
          <span className="fv-ufs grande">{ufs.map((u) => <i key={u} title={UF_NOME[u] || u}>{u}</i>)}</span>
        </div>
        <div className="fv-vistas" role="tablist" aria-label="O que mostrar">
          <button type="button" role="tab" aria-selected={vista === 'base'} className={vista === 'base' ? 'on' : ''} onClick={() => mudarVista('base')}>Base de municípios</button>
          <button type="button" role="tab" aria-selected={vista === 'acao'} className={vista === 'acao' ? 'on' : ''} onClick={() => mudarVista('acao')}>Ação TUPs por consultor</button>
        </div>
      </div>

      {vista === 'acao' ? <AcaoConsultores senha={senha} base={base} regional={regional} ger={ger} recarregarGer={recarregarGer} /> : <>
      <div className="fv-cartoes">
        <div><b>{n(tot.mun)}</b><span>Municípios</span></div>
        <div><b>{n(tot.orel)}</b><span>Orelhões</span></div>
        <div><b>{n(tot.ufs)}</b><span>Estados</span></div>
        <div className="cart">
          <b>{n(tot.cart)}</b><span>Na carteira · {n(tot.orelCart)} orelhões ({pct(tot.orelCart, tot.orel)})</span>
          <span className="fv-medidor"><i style={{ width: pct(tot.orelCart, tot.orel) }} /></span>
        </div>
      </div>

      <div className="fv-graficos">
        <div className="fv-caixa">
          <p className="fv-caixa-tit">Orelhões por estado <small>clique para filtrar</small></p>
          <Barras linhas={porUf} ativo={uf} onClick={(u) => setUf((x) => (x === u ? '' : u))} />
        </div>
        <div className="fv-caixa">
          <p className="fv-caixa-tit">Os 10 municípios com mais orelhões <span className="fv-leg"><i style={{ background: CARTEIRA }} />carteira</span></p>
          <Barras linhas={top10} ativo={escolhido} onClick={escolher} />
        </div>
      </div>

      <div className="fv-filtros">
        <label className="fv-busca">{Ico.busca}<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar município ou CNPJ" aria-label="Buscar município" /></label>
        <select value={uf} onChange={(e) => setUf(e.target.value)} aria-label="Estado">
          <option value="">Todos os estados</option>
          {ufs.map((u) => <option key={u} value={u}>{UF_NOME[u] || u} ({u})</option>)}
        </select>
        <label className="fv-marca"><input type="checkbox" checked={soCarteira} onChange={(e) => setSoCarteira(e.target.checked)} /> Só carteira</label>
        <span className="fv-conta">{lista.length === 1 ? '1 município' : `${n(lista.length)} municípios`}
          {filtrando && <button type="button" className="fv-limpar" onClick={() => { setUf(''); setBusca(''); setSoCarteira(false); }}>limpar</button>}</span>
      </div>

      <div className="fv-miolo">
        <div className="fv-tabela">
          <table>
            <thead><tr>{COLS.map(([k, r]) => <th key={k} onClick={() => ordenar(k)} title="Ordenar">{r}{seta(k)}</th>)}</tr></thead>
            <tbody>
              {lista.map((m) => (
                <tr key={chave(m)} className={`${m.carteira ? 'cart' : ''} ${escolhido === chave(m) ? 'sel' : ''}`} onClick={() => escolher(chave(m))}>
                  <td><button type="button" className="fv-mun" title="Abrir este município no mapa" onClick={(e) => { e.stopPropagation(); verNoMapa(m); }}>{m.nome}</button></td>
                  <td>{m.uf}</td><td className="cnpj">{m.cnpj}</td><td className="num">{n(m.orelhoes)}</td>
                  <td>{m.carteira ? <span className="fv-selo">Carteira</span> : <span className="fv-nao">—</span>}</td>
                </tr>
              ))}
              {!lista.length && <tr className="vazio"><td colSpan={5}>Nenhum município com esses filtros.</td></tr>}
            </tbody>
          </table>
        </div>

        <aside className={`fv-caixa fv-ficha ${sel ? '' : 'vazia'}`}>
          {!sel ? (
            <p className="fv-ficha-dica">Clique num município da tabela ou do gráfico para ver a ficha.<br />O <u>nome</u> do município abre ele no mapa.</p>
          ) : <>
            <div className="fv-ficha-topo">
              <div>
                {sel.carteira && <span className="fv-selo">Carteira</span>}
                <h3>{sel.nome}</h3>
                <span className="fv-ficha-uf">{UF_NOME[sel.uf] || sel.uf} · {sel.uf}</span>
              </div>
              <button type="button" className="fv-mapa" onClick={() => verNoMapa(sel)}>{Ico.mapa}Ver no mapa</button>
            </div>
            <div className="fv-fatos">
              <div><b>{n(sel.orelhoes)}</b><span>{sel.orelhoes === 1 ? 'orelhão' : 'orelhões'}</span></div>
              <div><b>{sel.cnpj || '—'}</b><span>CNPJ da prefeitura</span></div>
            </div>
            {sel.locs.length > 0 && <>
              <p className="fv-rotulo">Localidades <small>{n(sel.locs.length)}</small></p>
              <ol className="fv-locs">{sel.locs.map((l, i) => <li key={i}>{l}</li>)}</ol>
            </>}
            {!sel.locs.length
              ? <p className="fv-nota">Município sem localidades na base de rotas; o total de orelhões é o da planilha.</p>
              : sel.locs.length !== sel.orelhoes && <p className="fv-nota">A base de rotas lista {n(sel.locs.length)} localidades; a planilha conta {n(sel.orelhoes)} orelhões.</p>}
          </>}
        </aside>
      </div>
      </>}
    </section>
  );
}

// ---- Ação TUPs por consultor: evolução comercial da regional (planilha da Ação TUPs, mesmas regras do painel Ação TUPs) ----
let cachePlan = null; // { p: promessa, valor: { modelo, idx, geradoEm } }
function usePlanilhaAcao(senha) {
  const [st, setSt] = useState(() => (cachePlan?.valor ? { ok: true, ...cachePlan.valor } : { carregando: true }));
  useEffect(() => {
    if (cachePlan?.valor) return undefined;
    let vivo = true;
    (cachePlan ??= { p: usoPlanilha(senha) }).p.then((r) => {
      const d = r?.dados;
      if (!snapshotUtil(d)) { cachePlan = null; if (vivo) setSt({ vazio: true }); return; }
      const v = { modelo: montarModelo(d).modelo, idx: indices(d), geradoEm: d.geradoEm || '' };
      cachePlan.valor = v;
      if (vivo) setSt({ ok: true, ...v });
    }).catch((e) => { cachePlan = null; if (vivo) setSt({ erro: e?.bloqueado ? e.message : 'Não foi possível ler a planilha da Ação TUPs: ' + (e?.message || e) }); });
    return () => { vivo = false; };
  }, [senha]);
  return st;
}
// regional da linha da planilha, na divisão atual (RJ em MG_ES_RJ); sem regional, a do estado na base da Frente de Vendas
const regDaLinha = (r, regDeUf) => {
  const t = String(r.regional || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  return regionalAtual(r.uf, t) || regDeUf[r.uf] || '';
};

// regionalização dos consultores (migração 019): { chave: { nome, regional } }; semBanco quando a 019 não foi rodada
function useRegionalizacao(senha) {
  const [st, setSt] = useState({ carregando: true, mapa: {} });
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    let vivo = true;
    consultorRegionalLer(senha).then((r) => {
      if (!vivo) return;
      if (r?.semBanco) { setSt({ semBanco: true, mapa: {} }); return; }
      const mapa = {};
      (Array.isArray(r) ? r : []).forEach((x) => { mapa[x.chave] = { nome: x.nome, regional: x.regional }; });
      setSt({ ok: true, mapa });
    }).catch((e) => { if (vivo) setSt({ erro: e?.bloqueado ? e.message : String(e?.message || e), mapa: {} }); });
    return () => { vivo = false; };
  }, [senha, versao]);
  return [st, () => setVersao((v) => v + 1)];
}
// gerentes das regionais (migração 020): lista própria, separada dos consultores; semBanco quando a 020 não foi rodada
function useGerentes(senha) {
  const [st, setSt] = useState({ carregando: true, lista: [] });
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    if (!senha) return undefined;
    let vivo = true;
    gerenteRegionalLer(senha).then((r) => {
      if (!vivo) return;
      if (r?.semBanco) { setSt({ semBanco: true, lista: [] }); return; }
      const lista = (Array.isArray(r) ? r : []).map((x) => ({ chave: x.chave, nome: x.nome, regional: x.regional || '' }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
      setSt({ ok: true, lista });
    }).catch((e) => { if (vivo) setSt({ erro: e?.bloqueado ? e.message : String(e?.message || e), lista: [] }); });
    return () => { vivo = false; };
  }, [senha, versao]);
  return [st, useCallback(() => setVersao((v) => v + 1), [])];
}
const gerentesDe = (lista, reg) => (lista || []).filter((g) => g.regional === reg).map((g) => g.nome);
const chaveCons = (nome) => nk(nome);
// "A DEFINIR" na coluna de consultor = ainda sem consultor
const semNomeCons = (nome) => !nome || nk(nome) === 'a definir';
const ORDEM_REG = (r) => { const i = ORDEM.indexOf(r); return i < 0 ? 99 : i; };

// todos os consultores da planilha: municípios por regional, regional sugerida (onde tem mais) e a cadastrada
function consultoresDaPlanilha(modelo, regDeUf, mapa) {
  const bag = {};
  modelo.forEach((r) => {
    const nome = String(r.consultor || '').trim();
    if (semNomeCons(nome)) return;
    const k = chaveCons(nome);
    const reg = regDaLinha(r, regDeUf) || 'Sem regional';
    bag[k] ??= { chave: k, nome, linhas: [], porReg: {} };
    bag[k].linhas.push(r);
    bag[k].porReg[reg] = (bag[k].porReg[reg] || 0) + 1;
  });
  Object.entries(mapa).forEach(([k, v]) => { if (!semNomeCons(v.nome)) bag[k] ??= { chave: k, nome: v.nome, linhas: [], porReg: {} }; });
  return Object.values(bag).map((c) => {
    const sugerida = Object.keys(c.porReg).filter((r) => ORDEM.includes(r)).sort((a, b) => c.porReg[b] - c.porReg[a] || ORDEM_REG(a) - ORDEM_REG(b))[0] || '';
    const cad = mapa[c.chave]?.regional || '';
    return { ...c, sugerida, cadastrada: cad, regional: cad || sugerida };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
}

// valores (R$) de cada consultor ficam ocultos (a tela é projetada para a equipe toda); só o total da regional aparece.
// "Mostrar valores" existe só com um consultor aberto e mostra só os valores dele; trocar de consultor oculta de novo.

function AcaoConsultores({ senha, base, regional, ger, recarregarGer }) {
  const st = usePlanilhaAcao(senha);
  const [rg, recarregarRg] = useRegionalizacao(senha);
  const [editar, setEditar] = useState(false);
  const [verValor, setVerValor] = useState(false);
  const [consSel, setConsSel] = useState('');
  const caixaOport = useRef(null);
  const escolherCons = (k) => {
    setVerValor(false); // outro consultor (ou volta à equipe): os valores ficam ocultos de novo, sem precisar clicar
    setConsSel((x) => (x === k ? '' : k));
    requestAnimationFrame(() => caixaOport.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  const regDeUf = useMemo(() => { const m = {}; base.itens.forEach((x) => { m[x.uf] ??= x.reg; }); return m; }, [base]);
  const todos = useMemo(() => (st.ok ? consultoresDaPlanilha(st.modelo, regDeUf, rg.mapa) : []), [st, regDeUf, rg.mapa]);
  const dados = useMemo(() => {
    if (!st.ok) return null;
    // equipe = consultores desta regional (cadastro; sem cadastro, a regional onde têm mais municípios)
    const equipe = todos.filter((c) => c.regional === regional && c.linhas.length);
    const linhasEquipe = equipe.flatMap((c) => c.linhas);
    const m = calcMetricas(st.idx, linhasEquipe);
    const cp = {};
    consultoresPainel(st.idx, linhasEquipe, linhasEquipe, '').consultores.forEach((c) => { cp[nk(c.nome)] = c; });
    const cons = equipe.map((c) => {
      const mc = calcMetricas(st.idx, c.linhas), p = cp[c.chave] || { contactados: 0 };
      const fora = c.linhas.filter((r) => regDaLinha(r, regDeUf) !== regional).length;
      return { ...c, mun: c.linhas.length, contactados: p.contactados, fora, oport: mc.oportMun, tupsNeg: mc.tupsNeg, aEnviar: mc.propAEnviarMun, enc: mc.propEncMun, valor: mc.propEncValor };
    });
    const cartao = (r) => ({ uf: r.uf, municipio: r.municipio, consultor: r.consultor, tups: Number(r.qtdPretendida) || 0, valor: valorNumerico(r), enc: propostaEncaminhada(r),
      situacao: situacaoComercial(r), previsao: r.previsaoFechamento, temperatura: r.temperatura, fora: regDaLinha(r, regDeUf) !== regional });
    const propostas = linhasEquipe.filter(propostaEncaminhada).map(cartao);
    // oportunidades de cada consultor: estágio ativo ou proposta encaminhada (mesmas regras do painel Ação TUPs)
    const oportDe = {};
    equipe.forEach((c) => { oportDe[c.chave] = c.linhas.filter((r) => estagioAtivo(r) || propostaEncaminhada(r)).map(cartao); });
    const semConsultor = st.modelo.filter((r) => semNomeCons(String(r.consultor || '').trim()) && regDaLinha(r, regDeUf) === regional).length;
    const contactados = cons.reduce((s, c) => s + c.contactados, 0);
    const semCadastro = cons.filter((c) => !c.cadastrada).length;
    return { m, cons, propostas, oportDe, contactados, semConsultor, semCadastro };
  }, [st, todos, regional, regDeUf]);
  // com os valores ocultos, a ordem não pode entregar quem vendeu mais em R$
  const consOrd = useMemo(() => (dados ? dados.cons.slice().sort((a, b) => b.enc - a.enc || b.oport - a.oport || b.mun - a.mun || a.nome.localeCompare(b.nome, 'pt')) : []), [dados]);

  if (st.carregando) return <p className="a2-note fv-acao-msg">Lendo a planilha da Ação TUPs…</p>;
  if (st.erro) return <p className="a2-note fv-acao-msg">{st.erro}</p>;
  if (st.vazio) return <p className="a2-note fv-acao-msg">A planilha da Ação TUPs ainda não foi carregada (painel Ação TUPs › Atualizar planilha).</p>;
  const { m, cons, propostas, oportDe, contactados, semConsultor, semCadastro } = dados;
  const sel = consSel ? cons.find((c) => c.chave === consSel) : null;
  const mostra = !!sel && verValor; // só os valores do consultor aberto
  const R = (v, chaveCons) => (mostra && chaveCons === sel.chave ? fmtMoeda(v) : 'R$ ••••');
  const ordCartoes = (l) => l.slice().sort((a, b) => (b.enc - a.enc) || (mostra ? b.valor - a.valor : 0) || b.tups - a.tups || a.municipio.localeCompare(b.municipio, 'pt'));
  const cartoes = ordCartoes(sel ? oportDe[sel.chave] || [] : propostas);
  const etapas = [
    { tit: 'Carteira da equipe', n: m.baseMun, det: `${n(m.baseTups)} TUPs`, cor: '#64748b' },
    { tit: 'Contactados', n: contactados, det: `${pct(contactados, m.baseMun)} da carteira`, cor: '#2dd4bf' },
    { tit: 'Oportunidade comercial', n: m.oportMun, det: `${n(m.tupsNeg)} TUPs em negociação`, cor: '#f59e0b' },
    { tit: 'Proposta a enviar', n: m.propAEnviarMun, det: `${n(m.propAEnviarTups || 0)} TUPs`, cor: '#a78bfa' },
    { tit: 'Proposta encaminhada', n: m.propEncMun, det: m.propEncValor ? fmtMoeda(m.propEncValor) : '—', cor: '#2d8a8a', destaque: true },
  ];
  const maxMun = Math.max(1, ...cons.map((c) => c.mun));
  return (
    <div className="fv-acao">
      <div className="fv-acao-cab">
        <p className="fv-fonte">Planilha da Ação TUPs{st.geradoEm ? ` de ${st.geradoEm.split(' ')[0]}` : ''} · consultores da regional {regional} com todas as vendas deles · mesmas regras do painel Ação TUPs</p>
        <span className="fv-acao-botoes">
        <button type="button" className={`fv-regionalizar fv-olho ${mostra ? 'on' : ''}`} onClick={() => setVerValor((v) => !v)} aria-pressed={mostra} disabled={!sel}
          title={!sel ? 'Clique no nome de um consultor para mostrar só os valores dele' : mostra ? `Ocultar os valores de ${sel.nome}` : `Mostrar só os valores de ${sel.nome}`}>{mostra ? Ico.olhoFechado : Ico.olho}{mostra ? 'Ocultar valores' : 'Mostrar valores'}</button>
        <button type="button" className="fv-regionalizar" onClick={() => setEditar(true)} disabled={!!rg.semBanco || !!rg.carregando}
          title={rg.semBanco ? 'Rode a migração 019_consultor_regional.sql no Supabase' : 'Definir a regional de cada consultor'}>Regionalizar consultores</button>
        </span>
      </div>
      {rg.semBanco && <p className="fv-alerta">A tabela de regionalização ainda não existe no banco (migração 019). Por enquanto, cada consultor aparece na regional onde tem mais municípios.</p>}
      {rg.erro && <p className="fv-alerta">Não foi possível ler a regionalização: {rg.erro}</p>}
      {!rg.semBanco && semCadastro > 0 && <p className="fv-alerta">{semCadastro === 1 ? '1 consultor desta lista ainda não tem' : `${n(semCadastro)} consultores desta lista ainda não têm`} regional cadastrada (marcado “sem cadastro”): aparece aqui porque tem mais municípios nesta regional. Confirme em <b>Regionalizar consultores</b>.</p>}

      {!cons.length ? <p className="a2-note fv-acao-msg">Nenhum consultor na regional {regional}. Use <b>Regionalizar consultores</b> para definir a equipe.</p> : <>
        <div className="fv-funil">
          {etapas.map((e) => (
            <div key={e.tit} className={`fv-etapa ${e.destaque ? 'destaque' : ''}`} style={{ '--cor': e.cor }}>
              <span className="tit">{e.tit}</span>
              <b>{n(e.n)}</b>
              <span className="det">{e.det}</span>
            </div>
          ))}
        </div>

        <div className="fv-caixa fv-cons">
          <p className="fv-caixa-tit">Evolução por consultor <small>clique no nome para ver as oportunidades · carteira inteira de cada consultor, em qualquer regional</small></p>
          <div className="fv-cons-tab">
            <table>
              <thead><tr>
                <th>Consultor</th><th className="num">Municípios</th><th>Contactados</th>
                <th className="num" title="Municípios com estágio ativo ou quantidade pretendida">Oportunidades</th>
                <th className="num" title="Soma da quantidade pretendida">TUPs em negociação</th>
                <th className="num">Propostas a enviar</th><th className="num">Propostas encaminhadas</th><th className="num">Valor contratual</th>
              </tr></thead>
              <tbody>
                {consOrd.map((c) => (
                  <tr key={c.chave} className={consSel === c.chave ? 'sel' : ''}>
                    <td className="nome"><button type="button" className="fv-cons-nome" onClick={() => escolherCons(c.chave)} aria-pressed={consSel === c.chave}
                      title={consSel === c.chave ? 'Voltar às propostas da equipe' : `Ver as oportunidades de ${c.nome}`}>{c.nome}</button>
                      {!c.cadastrada && !rg.semBanco && <span className="fv-tag aviso" title="Regional sugerida pela planilha; confirme em Regionalizar consultores">sem cadastro</span>}
                      {c.fora > 0 && <span className="fv-tag" title="Municípios deste consultor que ficam em outras regionais">+{n(c.fora)} fora da {regional}</span>}
                    </td>
                    <td className="num"><span className="fv-mini"><i style={{ width: `${(c.mun / maxMun) * 100}%` }} /></span>{n(c.mun)}</td>
                    <td><span className="fv-prog"><i style={{ width: `${c.mun ? Math.round((c.contactados / c.mun) * 100) : 0}%` }} /></span><span className="fv-prog-n">{n(c.contactados)} · {pct(c.contactados, c.mun)}</span></td>
                    <td className="num">{c.oport ? n(c.oport) : <span className="fv-nao">—</span>}</td>
                    <td className="num">{c.tupsNeg ? n(c.tupsNeg) : <span className="fv-nao">—</span>}</td>
                    <td className="num">{c.aEnviar ? n(c.aEnviar) : <span className="fv-nao">—</span>}</td>
                    <td className="num forte">{c.enc ? n(c.enc) : <span className="fv-nao">—</span>}</td>
                    <td className="num forte">{c.valor ? R(c.valor, c.chave) : <span className="fv-nao">—</span>}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr>
                <td>Total da equipe {regional}</td><td className="num">{n(m.baseMun)}</td><td>{n(contactados)} · {pct(contactados, m.baseMun)}</td>
                <td className="num">{n(m.oportMun)}</td><td className="num">{n(m.tupsNeg)}</td><td className="num">{n(m.propAEnviarMun)}</td>
                <td className="num">{n(m.propEncMun)}</td><td className="num">{m.propEncValor ? fmtMoeda(m.propEncValor) : '—'}</td>
              </tr></tfoot>
            </table>
          </div>
          {semConsultor > 0 && <p className="fv-nota">{n(semConsultor)} {semConsultor === 1 ? 'município' : 'municípios'} da regional {regional} ainda sem consultor na planilha (fora desta conta).</p>}
        </div>

        {(sel || propostas.length > 0) && (
          <div className="fv-caixa fv-props" ref={caixaOport}>
            <p className="fv-caixa-tit">{sel ? <>Oportunidades de {sel.nome} <small>{n(cartoes.length)} {cartoes.length === 1 ? 'município' : 'municípios'} · propostas encaminhadas primeiro</small></>
              : <>Propostas encaminhadas da equipe <small>{n(propostas.length)} · clique num consultor para ver as oportunidades dele</small></>}
              {sel && <button type="button" className="fv-regionalizar fv-props-volta" onClick={() => { setConsSel(''); setVerValor(false); }}>Ver a equipe toda</button>}</p>
            {!cartoes.length ? <p className="a2-note">{sel.nome} ainda não tem oportunidade aberta na planilha.</p> : (
            <div className="fv-props-lista">
              {cartoes.map((p) => (
                <div key={`${p.uf}|${p.municipio}`} className={`fv-prop ${p.enc ? '' : 'aberta'}`}>
                  <span className="mun"><b>{p.municipio}</b> / {p.uf}{p.fora && <span className="fv-tag">outra regional</span>}<small>{sel ? p.situacao || 'Em negociação' : p.consultor}</small></span>
                  <span className="tups"><b>{n(p.tups)}</b> TUPs</span>
                  <span className="valor">{p.enc ? (p.valor ? R(p.valor, sel?.chave) : '—') : ''}</span>
                  <span className="prev">{p.previsao ? `Previsão ${p.previsao}` : 'Sem previsão'}{p.temperatura ? ` · ${p.temperatura}` : ''}</span>
                </div>
              ))}
            </div>)}
          </div>
        )}
      </>}
      {editar && <Regionalizar senha={senha} todos={todos} ger={ger} onFechar={() => setEditar(false)} onGravou={() => { setEditar(false); recarregarRg(); recarregarGer(); }} />}
    </div>
  );
}

// ---- Regionalizar consultores: a regional de cada consultor (grava a lista inteira) ----
function Regionalizar({ senha, todos, ger, onFechar, onGravou }) {
  const [escolha, setEscolha] = useState(() => Object.fromEntries(todos.map((c) => [c.chave, c.regional])));
  // gerentes: lista própria (não entram como consultores); a regional fica ao lado do nome da regional no painel
  const [gers, setGers] = useState(() => ger.lista.map((g) => ({ ...g })));
  const [novoGer, setNovoGer] = useState('');
  const [filtro, setFiltro] = useState('');
  const [msg, setMsg] = useState('');
  const [indo, setIndo] = useState(false);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !indo) { e.stopPropagation(); onFechar(); } };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [onFechar, indo]);
  const q = norm(filtro.trim());
  const lista = todos.filter((c) => !q || norm(c.nome).includes(q));
  const mudados = todos.filter((c) => (escolha[c.chave] || '') !== (c.cadastrada || '')).length;
  const assin = (l) => JSON.stringify(l.map((g) => [g.chave, g.nome, g.regional || '']).sort());
  const mudG = !ger.semBanco && assin(gers) !== assin(ger.lista);
  const listaG = gers.filter((g) => !q || norm(g.nome).includes(q));
  const addGer = () => {
    const nome = novoGer.trim().replace(/\s+/g, ' ');
    const k = chaveCons(nome);
    if (!k) return;
    if (gers.some((g) => g.chave === k)) { setMsg(`${nome} já está na lista de gerentes.`); return; }
    setGers((l) => [...l, { chave: k, nome, regional: '' }].sort((a, b) => a.nome.localeCompare(b.nome, 'pt')));
    setNovoGer(''); setMsg('');
  };
  const porReg = ORDEM.map((r) => [r, todos.filter((c) => escolha[c.chave] === r).length]);
  const salvar = async () => {
    setIndo(true); setMsg('Gravando…');
    try {
      const partes = [];
      if (mudG) {
        await gerenteRegionalGravar(senha, gers.map((g) => ({ chave: g.chave, nome: g.nome, regional: g.regional || null })));
        partes.push(`${n(gers.length)} ${gers.length === 1 ? 'gerente' : 'gerentes'}`);
      }
      if (mudados) {
        const payload = todos.filter((c) => escolha[c.chave]).map((c) => ({ chave: c.chave, nome: c.nome, regional: escolha[c.chave] }));
        await consultorRegionalGravar(senha, payload);
        partes.push(`${n(payload.length)} consultores regionalizados`);
      }
      setMsg(`Gravado: ${partes.join(' e ')}.`);
      setTimeout(onGravou, 700);
    } catch (e) { setMsg(e?.bloqueado ? e.message : 'Não foi possível gravar: ' + (e?.message || e)); setIndo(false); }
  };
  return (
    <div className="obrig-carga-fundo" onClick={(e) => { if (e.target === e.currentTarget && !indo) onFechar(); }}>
      <div className="a2-gate-box obrig-carga fv-rg" role="dialog" aria-label="Regionalizar consultores">
        <div className="gestao-cab"><h2>Regionalizar gerentes e consultores</h2><button type="button" className="admin-x" onClick={onFechar} disabled={indo} aria-label="Fechar">×</button></div>
        <p>Defina a regional de cada consultor. Na Frente de Vendas, cada regional mostra só os seus consultores, com todas as vendas deles (mesmo em municípios de outras regionais).
          Quem ainda não foi gravado já vem com a <b>sugestão</b>: a regional onde tem mais municípios.</p>
        <div className="fv-rg-topo">
          <label className="fv-busca">{Ico.busca}<input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar consultor" /></label>
          <span className="fv-rg-cont">{porReg.map(([r, k]) => <i key={r} style={{ '--cor': corDe(r) }}>{r} {k}</i>)}</span>
        </div>
        <div className="fv-rg-lista">
          <p className="fv-rg-secao">Gerentes regionais <small>aparecem ao lado do nome da regional, não na lista de consultores</small></p>
          {ger.semBanco ? <p className="a2-note">A lista de gerentes ainda não existe no banco: rode a migração 020_gerente_regional.sql no Supabase.</p> : <>
            {listaG.map((g) => {
              const antes = ger.lista.find((x) => x.chave === g.chave);
              const novo = !antes || (antes.regional || '') !== (g.regional || '');
              return (
                <div key={g.chave} className={`fv-rg-linha ger ${novo ? 'novo' : ''}`}>
                  <span className="nome"><b>{g.nome}<span className="fv-tag ger">Gerente</span></b>
                    <small>{g.regional ? `Gerente da regional ${g.regional}` : 'Ainda sem regional'}</small>
                  </span>
                  <select value={g.regional || ''} onChange={(e) => setGers((l) => l.map((x) => (x.chave === g.chave ? { ...x, regional: e.target.value } : x)))}
                    style={{ '--cor': corDe(g.regional) }} disabled={indo} aria-label={`Regional do gerente ${g.nome}`}>
                    <option value="">— sem regional —</option>
                    {ORDEM.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <span className="estado">{!antes ? 'novo' : novo ? 'alterado' : 'gravado'}
                    <button type="button" className="fv-rg-tirar" onClick={() => setGers((l) => l.filter((x) => x.chave !== g.chave))} disabled={indo}
                      title={`Tirar ${g.nome} da lista de gerentes`} aria-label={`Tirar ${g.nome} da lista de gerentes`}>×</button>
                  </span>
                </div>
              );
            })}
            {ger.lista.filter((x) => !gers.some((g) => g.chave === x.chave)).map((x) => (
              <p key={x.chave} className="fv-rg-tirado">{x.nome} sai da lista de gerentes ao gravar
                <button type="button" onClick={() => setGers((l) => [...l, { ...x }].sort((a, b) => a.nome.localeCompare(b.nome, 'pt')))} disabled={indo}>desfazer</button></p>
            ))}
            <form className="fv-rg-novo" onSubmit={(e) => { e.preventDefault(); addGer(); }}>
              <input type="text" value={novoGer} onChange={(e) => setNovoGer(e.target.value)} placeholder="Nome do gerente" maxLength={80} disabled={indo} aria-label="Nome do novo gerente" />
              <button type="submit" disabled={indo || !novoGer.trim()}>Adicionar gerente</button>
            </form>
          </>}
          <p className="fv-rg-secao">Consultores</p>
          {lista.map((c) => {
            const v = escolha[c.chave] || '';
            const novo = v !== (c.cadastrada || '');
            return (
              <div key={c.chave} className={`fv-rg-linha ${novo ? 'novo' : ''}`}>
                <span className="nome"><b>{c.nome}</b>
                  <small>{Object.keys(c.porReg).length ? Object.entries(c.porReg).sort((a, b) => b[1] - a[1]).map(([r, k]) => `${r} ${k}`).join(' · ') : 'sem municípios na planilha atual'}</small>
                </span>
                <select value={v} onChange={(e) => setEscolha((x) => ({ ...x, [c.chave]: e.target.value }))} style={{ '--cor': corDe(v) }} disabled={indo} aria-label={`Regional de ${c.nome}`}>
                  <option value="">— sem regional —</option>
                  {ORDEM.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <span className="estado">{novo ? (c.cadastrada ? 'alterado' : 'sugestão') : 'gravado'}</span>
              </div>
            );
          })}
          {!lista.length && <p className="a2-note">Nenhum consultor com esse nome.</p>}
        </div>
        <div className="fv-rg-rodape">
          <span className="a2-gate-err" style={{ color: /Gravado/.test(msg) ? '#86efac' : undefined }}>{msg || (mudados || mudG ? [mudG && 'gerentes alterados', mudados && `${n(mudados)} ${mudados === 1 ? 'mudança' : 'mudanças'} de consultor`].filter(Boolean).join(' · ') + ' para gravar' : 'Tudo gravado')}</span>
          <button type="button" className="obrig-btn" onClick={salvar} disabled={indo || !(mudados || mudG)}>Gravar</button>
        </div>
      </div>
    </div>
  );
}

// ---- Atualizar dados: lê o dados.js da página original e grava no banco ----
function Carga({ senha, info, onFechar, onGravou }) {
  const [msg, setMsg] = useState('');
  const [indo, setIndo] = useState(false);
  const enviar = async (arq) => {
    if (!arq) return;
    setIndo(true); setMsg('Lendo o arquivo…');
    try {
      let d = null;
      try { d = lerArquivo(await arq.text()); } catch (e) { setMsg('Não consegui ler este arquivo: ' + (e.message || e)); setIndo(false); return; }
      if (!d) { setMsg('Este arquivo não tem os dados da Frente de Vendas (window.VENDAS com a lista de municípios).'); setIndo(false); return; }
      setMsg('Enviando…');
      const r = await vendasGravar(senha, d, [arq.name, d.planilha].filter(Boolean).join(' · '));
      if (!r) { setMsg('Esta senha não pode atualizar os dados.'); setIndo(false); return; }
      const orel = d.itens.reduce((s, x) => s + x[4], 0);
      setMsg(`Gravado: ${n(d.itens.length)} municípios e ${n(orel)} orelhões.`);
      setTimeout(onGravou, 900);
    } catch (e) { setMsg(e?.bloqueado ? e.message : 'Não foi possível gravar: ' + (e.message || e)); setIndo(false); }
  };
  return (
    <div className="obrig-carga-fundo" onClick={(e) => { if (e.target === e.currentTarget && !indo) onFechar(); }}>
      <div className="a2-gate-box obrig-carga" role="dialog" aria-label="Atualizar dados">
        <div className="gestao-cab"><h2>Atualizar dados</h2><button type="button" className="admin-x" onClick={onFechar} disabled={indo} aria-label="Fechar">×</button></div>
        <p>Escolha o arquivo <b>dados.js</b> da página da Frente de Vendas (ou um <b>.json</b> no mesmo formato). Ele substitui os dados atuais.</p>
        {info && <p className="obrig-info">Dados atuais: {info.arquivo || '—'} · carregados em {new Date(info.em).toLocaleString('pt-BR')}</p>}
        <label className={`obrig-arquivo ${indo ? 'off' : ''}`}>
          <input type="file" accept=".js,.json,text/javascript,application/json" disabled={indo} onChange={(e) => enviar(e.target.files?.[0])} />
          Escolher arquivo…
        </label>
        <div className="a2-gate-err" style={{ color: /Gravado/.test(msg) ? '#86efac' : undefined }}>{msg}</div>
      </div>
    </div>
  );
}
