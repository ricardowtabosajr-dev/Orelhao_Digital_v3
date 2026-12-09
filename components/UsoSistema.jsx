'use client';

// Administração › Uso do sistema: quem está usando o mapa, de onde e o que consulta.
// Não há login no mapa: o consultor é PROVÁVEL, inferido cruzando os municípios consultados e o
// estado de onde a pessoa acessa com a planilha da Ação TUPs (lib/uso.js). Abre pelo botão Gestão
// com a senha de gestão geral (migração 015).

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { gestaoPerfil, usoPlanilha, usoLer } from '@/lib/supabase';
import { useSenhaEsquecida } from '@/lib/senha';
import { analisarUso, porConsultor, faixaConf } from '@/lib/uso';
import { chaveMun, fmtN } from '@/lib/acaoTups';
import { UF_NOME } from '@/lib/geo';

export const SESSAO_GESTAO = 'gestaoSenha'; // senha de gestão geral (só nesta aba do navegador)
const SESSAO = SESSAO_GESTAO;
const lerSessao = () => { try { return sessionStorage.getItem(SESSAO) || ''; } catch { return ''; } };
const PERIODOS = [[1, 'Hoje'], [7, '7 dias'], [30, '30 dias'], [90, '90 dias']];
const ABAS = [['tempo', 'Linha do tempo'], ['consultores', 'Por consultor'], ['aparelhos', 'Aparelhos']];
const NOME_ADMIN = { propostas: 'Propostas', acao: 'Ação TUPs', sdr: 'Ferramenta SDR', uso: 'Uso do sistema', revista: 'Revista digital', guia: 'Guia de Uso', portfolio: 'Portfólio de Soluções' };

const dataHora = (iso) => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const haQuanto = (iso) => {
  if (!iso) return 'sem uso no período';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'agora'; if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24); return `há ${d} dia${d > 1 ? 's' : ''}`;
};

export default function UsoSistema({ onFechar, onVoltar }) {
  const [senha, setSenha] = useState(lerSessao);
  const [entrou, setEntrou] = useState(false);
  useSenhaEsquecida(SESSAO, () => { setSenha(''); setEntrou(false); });
  const [slot, setSlot] = useState(null);
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onFechar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar]);
  useEffect(() => {
    const s = lerSessao();
    if (s) gestaoPerfil(s).then((r) => { if (r === 'geral') setEntrou(true); }).catch(() => {});
  }, []);
  // Sair: esquece a senha e volta para o mapa (tela inicial)
  const sair = () => { try { sessionStorage.removeItem(SESSAO); } catch {} setSenha(''); setEntrou(false); onFechar(); };

  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section className="prop-tela acao-tela a2-tela uso-tela" role="dialog" aria-label="Uso do sistema">
        {slot && createPortal(
          <>
            <button type="button" className="cta" onClick={onVoltar} title="Voltar ao Painel de Gestão">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span className="rotulo">Painel de Gestão</span>
            </button>
            {entrou && (
              <button type="button" className="cta" onClick={sair} title="Sair e voltar ao mapa">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span className="rotulo">Sair</span>
              </button>
            )}
            <button type="button" className="cta fechar-acao" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
            </button>
          </>,
          slot,
        )}
        {entrou ? <Painel senha={senha} /> : <Entrada onEntrou={(s) => { try { sessionStorage.setItem(SESSAO, s); } catch {} setSenha(s); setEntrou(true); }} />}
      </section>
    </>
  );
}

function Entrada({ onEntrou }) {
  const [s, setS] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const entrar = async (e) => {
    e.preventDefault(); setErro(''); setIndo(true);
    try {
      const r = await gestaoPerfil(s);
      if (r === 'geral') onEntrou(s); else setErro(r === 'sem-banco' ? 'Banco não configurado (migração 015).' : 'Senha incorreta para este painel.');
    } catch (err) { setErro(err.bloqueado ? err.message : 'Não foi possível conferir a senha: ' + (err.message || err)); }
    setIndo(false);
  };
  return (
    <div className="a2-gate">
      <form className="a2-gate-box" onSubmit={entrar} autoComplete="off">
        <h2>Uso do sistema</h2>
        <p>Senha de gestão.</p>
        <input type="password" value={s} onChange={(e) => setS(e.target.value)} placeholder="Senha" autoFocus />
        <div className="a2-gate-err">{erro}</div>
        <button type="submit" disabled={!s || indo}>{indo ? 'Conferindo…' : 'Entrar'}</button>
      </form>
    </div>
  );
}

function Painel({ senha }) {
  const [dias, setDias] = useState(7);
  const [eventos, setEventos] = useState(undefined); // undefined = carregando
  const [planilha, setPlanilha] = useState(undefined);
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState('tempo');
  const [atualizado, setAtualizado] = useState(null);

  useEffect(() => {
    usoPlanilha(senha).then((r) => setPlanilha(r?.dados || null)).catch(() => setPlanilha(null));
  }, [senha]);
  useEffect(() => {
    let vivo = true;
    const puxar = () => usoLer(senha, dias).then((r) => {
      if (!vivo) return;
      if (r?.semBanco) { setErro('O banco ainda não tem o registro de uso: rode a migração 014_uso_sistema.sql no Supabase.'); setEventos([]); return; }
      setErro(''); setEventos(Array.isArray(r) ? r : []); setAtualizado(new Date());
    }).catch((e) => { if (vivo) { setErro('Não foi possível carregar: ' + (e.message || e)); setEventos([]); } });
    setEventos(undefined); puxar();
    const t = setInterval(() => { if (!document.hidden) puxar(); }, 60000);
    return () => { vivo = false; clearInterval(t); };
  }, [senha, dias]);

  const analise = useMemo(() => (eventos && planilha !== undefined ? analisarUso(eventos, planilha) : null), [eventos, planilha]);
  const consultores = useMemo(() => (analise ? porConsultor(analise) : []), [analise]);
  const apPorId = useMemo(() => new Map((analise?.aparelhos || []).map((a) => [a.id, a])), [analise]);

  const kpis = useMemo(() => {
    if (!analise) return null;
    const aps = analise.aparelhos;
    const muns = new Set(); (eventos || []).forEach((e) => { if (e.uf && e.mun) muns.add(chaveMun(e.uf, e.mun)); });
    return {
      aberturas: aps.reduce((s, a) => s + a.sessoes.size, 0), aparelhos: aps.length,
      identificados: new Set(aps.filter((a) => a.consultor).map((a) => a.consultor)).size,
      semId: aps.filter((a) => !a.consultor).length, municipios: muns.size,
    };
  }, [analise, eventos]);

  return (
    <main className="a2 uso">
      <div className="uso-topo">
        <div>
          <h2 className="uso-titulo">Uso do sistema</h2>
          <p className="a2-note uso-sub">
            Quem está usando o mapa, de onde e o que consulta. Ninguém faz login: o consultor é <b>provável</b>, deduzido
            cruzando os municípios consultados e o estado de onde a pessoa acessa com a planilha da Ação TUPs.
          </p>
        </div>
        <div className="uso-periodo" role="group" aria-label="Período">
          {PERIODOS.map(([d, t]) => <button key={d} type="button" className={d === dias ? 'on' : ''} onClick={() => setDias(d)}>{t}</button>)}
        </div>
      </div>
      {erro && <p className="a2-note a2-aviso">{erro}</p>}
      {planilha === null && <p className="a2-note a2-aviso">Sem planilha da Ação TUPs carregada: dá para ver o uso, mas não o consultor provável.</p>}
      {!analise ? <p className="a2-note">Carregando…</p> : (
        <>
          <div className="a2-kpis-linha uso-kpis">
            <Kpi t="Aberturas do mapa" v={kpis.aberturas} />
            <Kpi t="Aparelhos" v={kpis.aparelhos} />
            <Kpi t="Consultores identificados" v={kpis.identificados} />
            <Kpi t="Municípios consultados" v={kpis.municipios} />
            <Kpi t="Aparelhos não identificados" v={kpis.semId} cor="#94a3b8" />
          </div>
          <div className="uso-abas" role="tablist">
            {ABAS.map(([id, t]) => <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? 'on' : ''} onClick={() => setAba(id)}>{t}</button>)}
            {atualizado && <span className="uso-atual">atualizado {atualizado.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · atualiza sozinho a cada minuto</span>}
          </div>
          {!eventos.length ? <p className="a2-note">Nenhum uso registrado neste período.</p>
            : aba === 'tempo' ? <LinhaTempo eventos={eventos} apPorId={apPorId} porMun={analise.porMun} />
            : aba === 'consultores' ? <Consultores lista={consultores} />
            : <Aparelhos lista={analise.aparelhos} porMun={analise.porMun} />}
        </>
      )}
    </main>
  );
}

const Kpi = ({ t, v, cor }) => (
  <div className="a2-kpi"><h3>{t}</h3><div className="val" style={cor ? { color: cor } : undefined}>{fmtN(v)}</div></div>
);

function Quem({ a }) {
  if (!a) return <span className="uso-quem nao">Não identificado</span>;
  return a.consultor
    ? <span className="uso-quem"><b>{a.consultor}</b> <Conf c={a.conf} /><small>{a.rotulo}</small></span>
    : a.duvida?.length
      ? <span className="uso-quem nao" title="Empate: os municípios consultados são de mais de um consultor">Indefinido: {a.duvida.join(' ou ')}<small>{a.rotulo}</small></span>
      : <span className="uso-quem nao">Não identificado<small>{a.rotulo}</small></span>;
}
const Conf = ({ c }) => <em className={`uso-conf ${faixaConf(c)}`} title="Confiança do palpite">{c}%</em>;

function oQue(e) {
  if (e.tp === 'abertura') return 'Abriu o mapa';
  if (e.tp === 'estado') return `Estado: ${UF_NOME[e.uf] || e.uf}`;
  if (e.tp === 'regiao') return `Região: ${e.d?.regiao || ''} (${e.uf})`;
  if (e.tp === 'municipio') return `Município: ${e.mun}/${e.uf}`;
  if (e.tp === 'orelhao') return `Orelhão: ${e.d?.localidade || ''} · ${e.mun}/${e.uf}`;
  if (e.tp === 'busca') return `Buscou “${e.d?.texto || ''}” (não está na base)`;
  if (e.tp === 'admin') return `Apoio › ${NOME_ADMIN[e.d?.funcao] || e.d?.funcao || ''}`;
  return e.tp;
}

function NaPlanilha({ e, a, porMun }) {
  if (!e.uf || !e.mun) return <span className="uso-cinza">—</span>;
  const m = porMun[chaveMun(e.uf, e.mun)];
  if (!m) return <span className="uso-cinza">fora da planilha</span>;
  const bate = a?.consultor && m.consultor === a.consultor;
  return (
    <span className="uso-plan">
      {m.consultor ? <span className={bate ? 'uso-bate' : ''}>{m.consultor}{bate ? ' ✓' : ''}</span> : <span className="uso-cinza">sem consultor</span>}
      <small>{m.situacao}{m.reuniao ? ' · reunião/agenda' : ''}</small>
    </span>
  );
}

function LinhaTempo({ eventos, apPorId, porMun }) {
  const [filtro, setFiltro] = useState('consultas');
  const [limite, setLimite] = useState(150);
  const lista = useMemo(() => eventos.filter((e) => (filtro === 'tudo' ? true : ['municipio', 'orelhao', 'busca', 'abertura'].includes(e.tp))), [eventos, filtro]);
  return (
    <div className="a2-card uso-card">
      <div className="uso-filtro">
        <label><input type="radio" checked={filtro === 'consultas'} onChange={() => setFiltro('consultas')} /> Aberturas e municípios</label>
        <label><input type="radio" checked={filtro === 'tudo'} onChange={() => setFiltro('tudo')} /> Tudo (estados, regiões, Apoio)</label>
      </div>
      <div className="uso-tabela-rola">
        <table className="uso-tabela">
          <thead><tr><th>Quando</th><th>Quem (provável)</th><th>De onde</th><th>O que consultou</th><th>Na planilha</th></tr></thead>
          <tbody>
            {lista.slice(0, limite).map((e, i) => {
              const a = apPorId.get(e.a);
              return (
                <tr key={i} className={`tp-${e.tp}`}>
                  <td className="uso-quando">{dataHora(e.em)}</td>
                  <td><Quem a={a} /></td>
                  <td className="uso-rede">{[e.ic, e.iu].filter(Boolean).join('/') || '—'}</td>
                  <td>{oQue(e)}</td>
                  <td><NaPlanilha e={e} a={a} porMun={porMun} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {lista.length > limite && <button type="button" className="uso-mais" onClick={() => setLimite((l) => l + 300)}>Mostrar mais ({fmtN(lista.length - limite)} restantes)</button>}
    </div>
  );
}

function Consultores({ lista }) {
  const [aberto, setAberto] = useState(null);
  const ativos = lista.filter((c) => c.aparelhos.length), parados = lista.filter((c) => !c.aparelhos.length);
  return (
    <>
      <div className="a2-card uso-card">
        <h2>Consultores com uso no período ({ativos.length})</h2>
        {!ativos.length && <p className="a2-note">Nenhum acesso pôde ser ligado a um consultor ainda.</p>}
        <div className="uso-tabela-rola">
          <table className="uso-tabela">
            <thead><tr><th>Consultor</th><th>Último acesso</th><th>Aberturas</th><th>Aparelhos</th><th>Acessa de</th><th>Carteira consultada</th><th>Reuniões / agenda</th><th>Propostas encaminhadas</th></tr></thead>
            <tbody>
              {ativos.map((c) => (
                <FragmentoConsultor key={c.nome} c={c} aberto={aberto === c.nome} onAbrir={() => setAberto(aberto === c.nome ? null : c.nome)} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {!!parados.length && (
        <div className="a2-card uso-card">
          <h2>Consultores da planilha sem uso identificado no período ({parados.length})</h2>
          <div className="uso-chips">{parados.map((c) => <span key={c.nome} className="uso-chip cinza" title={`${c.carteira} municípios · ${c.ufs.join(', ')}`}>{c.nome} <small>{c.ufs.join(', ')}</small></span>)}</div>
        </div>
      )}
    </>
  );
}

function FragmentoConsultor({ c, aberto, onAbrir }) {
  return (
    <>
      <tr className="uso-linha-cons" onClick={onAbrir} title="Ver os municípios consultados">
        <td><b>{c.nome}</b> <Conf c={c.conf} /><small className="uso-ufs">{c.ufs.join(', ')}</small></td>
        <td>{dataHora(c.ultimo)}<small>{haQuanto(c.ultimo)}</small></td>
        <td>{fmtN(c.sessoes)}</td>
        <td>{c.aparelhos.length}</td>
        <td>{c.rede.join(', ') || '—'}</td>
        <td><b>{c.consultados.length}</b> de {c.carteira}<Barra v={c.consultados.length} max={c.carteira} /></td>
        <td>{c.reunioes}</td>
        <td>{c.propostas}</td>
      </tr>
      {aberto && (
        <tr className="uso-detalhe"><td colSpan={8}>
          {c.consultados.length ? (
            <div className="uso-chips">
              {c.consultados.map((m) => (
                <span key={m.uf + m.municipio} className={`uso-chip ${m.info?.reuniao ? 'reuniao' : ''}`} title={m.info?.situacao || ''}>
                  {m.municipio}/{m.uf} <small>{dataHora(m.ultimo)}{m.info?.reuniao ? ' · reunião' : ''}</small>
                </span>
              ))}
            </div>
          ) : <span className="uso-cinza">Nenhum município da carteira consultado no período.</span>}
        </td></tr>
      )}
    </>
  );
}

const Barra = ({ v, max }) => <i className="uso-barra"><i style={{ width: `${max ? Math.min(100, (100 * v) / max) : 0}%` }} /></i>;

function Aparelhos({ lista, porMun }) {
  return (
    <div className="uso-aps">
      {lista.map((a) => (
        <div key={a.id} className={`a2-card uso-ap ${a.consultor ? '' : 'nao'}`}>
          <div className="uso-ap-topo">
            <Quem a={a} />
            <span className="uso-cinza">{fmtN(a.sessoes.size)} abertura{a.sessoes.size > 1 ? 's' : ''} · último acesso {dataHora(a.ultimo)} ({haQuanto(a.ultimo)})</span>
          </div>
          <p className="uso-porque">{a.porque}</p>
          <p className="uso-linha"><b>Acessa de:</b> {Object.keys(a.redeCidade).join(' · ') || Object.keys(a.redeUf).join(', ') || 'não informado'}</p>
          {!!a.muns.size && (
            <div className="uso-chips">
              {[...a.muns.values()].sort((x, y) => (y.ultimo > x.ultimo ? 1 : -1)).slice(0, 14).map((m) => {
                const p = porMun[chaveMun(m.uf, m.municipio)];
                const dele = a.consultor && p?.consultor === a.consultor;
                return <span key={m.uf + m.municipio} className={`uso-chip ${dele ? 'dele' : ''}`} title={p ? `Planilha: ${p.consultor || 'sem consultor'} · ${p.situacao}` : 'Fora da planilha'}>{m.municipio}/{m.uf}{p?.consultor && !dele ? <small>{p.consultor}</small> : null}</span>;
              })}
              {a.muns.size > 14 && <span className="uso-chip cinza">+{a.muns.size - 14}</span>}
            </div>
          )}
          {a.candidatos.length > 1 && !a.duvida?.length && <p className="uso-linha uso-cinza">Outros possíveis: {a.candidatos.slice(1).map((c) => `${c.nome} (${c.pct}%)`).join(' · ')}</p>}
        </div>
      ))}
    </div>
  );
}
