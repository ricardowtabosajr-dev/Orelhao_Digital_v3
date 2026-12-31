'use client';

// Projeto de Conectividade › aba "Resultados" (31/12/2026): visão gerencial da campanha de e-mail.
// Números no topo, funil, envios por dia, o que precisa de ação e a tabela de provedores (com filtro por clique).
// Usa os mesmos quadros e barras do Painel Swap (classes sat-dir-*), para não sair do padrão do sistema.

import { useMemo, useState } from 'react';
import { STATUS, diasUteisEntre, semRespostaVencido } from '@/lib/satelital/conectividade';
import PilotoAutomatico from './PilotoAutomatico';

const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '0%');
const data = (d) => (d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '');
const TESTE = 'Enviado em modo de teste';
const RESPONDEU = ['respondeu', 'positivo', 'negativo'];

// mesmo desenho das barras do Painel Swap (sat-dir-barras); "sobre" = parte do total (ex.: respostas dos enviados do dia)
function Barras({ itens, ativo, onClique, vazio = 'Nada por aqui ainda.' }) {
  if (!itens.length) return <p className="sat-dir-vazio">{vazio}</p>;
  const max = Math.max(1, ...itens.map((x) => x.total));
  return (
    <ul className="sat-dir-barras">
      {itens.map((x) => (
        <li key={x.chave ?? x.nome} title={x.dica || `${x.nome}: ${fmt(x.total)}`}
          className={`${onClique ? 'clica' : ''}${ativo && ativo === x.chave ? ' on' : ''}`}
          onClick={onClique ? () => onClique(x) : undefined} role={onClique ? 'button' : undefined} tabIndex={onClique ? 0 : undefined}
          onKeyDown={onClique ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClique(x); } } : undefined}>
          <span className="nm">{x.nome}</span>
          <span className="tr"><i style={{ width: `${Math.max(2, (x.total / max) * 100)}%`, opacity: x.sobre != null ? 0.35 : 1 }} />{x.sobre != null && <i className="sobre" style={{ width: `${(x.sobre / max) * 100}%` }} />}</span>
          <b>{x.sobre != null ? `${fmt(x.sobre)}/${fmt(x.total)}` : fmt(x.total)}</b>
        </li>
      ))}
    </ul>
  );
}

export default function ResultadosConectividade({ envios, cfg, execucoes, nPend, publicoAtual, nPublico, nSemConvite, ocupado, onVerificar, onClassificar, onSalvarCfg, onIrConfig }) {
  const [filtro, setFiltro] = useState('');
  const [busca, setBusca] = useState('');
  const dias = Math.max(1, Number(cfg?.dias_sem_resposta) || 3);
  const teste = cfg?.modo_teste !== false;

  // grupos usados nos números, no "precisa de ação" e no filtro da tabela
  const FILTROS = useMemo(() => ({
    saiu: { nome: 'Enviados', f: (e) => !!e.enviado_em },
    resp: { nome: 'Responderam', f: (e) => RESPONDEU.includes(e.status) },
    positivo: { nome: 'Positivos', f: (e) => e.status === 'positivo' },
    respondeu: { nome: 'Respostas para classificar', f: (e) => e.status === 'respondeu' },
    enviado: { nome: 'Aguardando resposta', f: (e) => e.status === 'enviado' },
    vencido: { nome: `Sem resposta há ${dias} dia(s) útil(eis) ou mais`, f: (e) => semRespostaVencido(e, dias, new Date(), teste) },
    sem_resposta: { nome: 'Ligar (SDR avisado)', f: (e) => e.status === 'sem_resposta' },
    negativo: { nome: 'Negativos', f: (e) => e.status === 'negativo' },
    removido: { nome: 'Pediram para sair', f: (e) => e.status === 'removido' },
    problema: { nome: 'Devolvidos ou com erro', f: (e) => ['invalido', 'erro'].includes(e.status) },
    pendente: { nome: 'Na fila', f: (e) => e.status === 'pendente' },
  }), [dias, teste]);

  const n = useMemo(() => Object.fromEntries(Object.entries(FILTROS).map(([k, v]) => [k, envios.filter(v.f).length])), [FILTROS, envios]);
  const nTeste = useMemo(() => envios.filter((e) => e.enviado_em && e.detalhe === TESTE).length, [envios]);

  // envios por dia (últimos 14 dias com envio), com quantos daquele dia já responderam
  const porDia = useMemo(() => {
    const m = new Map();
    envios.filter((e) => e.enviado_em).forEach((e) => {
      const d = new Date(e.enviado_em); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const x = m.get(k) || { chave: k, nome: data(e.enviado_em), total: 0, sobre: 0 };
      x.total++; if (RESPONDEU.includes(e.status) || e.status === 'removido') x.sobre++;
      m.set(k, x);
    });
    return [...m.values()].sort((a, b) => b.chave.localeCompare(a.chave)).slice(0, 14)
      .map((x) => ({ ...x, dica: `${x.nome}: ${fmt(x.total)} enviado(s), ${fmt(x.sobre)} com resposta` }));
  }, [envios]);

  const funil = [
    { chave: 'saiu', nome: 'Enviados', total: n.saiu },
    { chave: 'resp', nome: 'Responderam', total: n.resp, dica: `Responderam: ${fmt(n.resp)} (${pct(n.resp, n.saiu)} dos enviados)` },
    { chave: 'positivo', nome: 'Positivos', total: n.positivo, dica: `Positivos: ${fmt(n.positivo)} (${pct(n.positivo, n.saiu)} dos enviados)` },
  ];
  const situacao = Object.keys(STATUS).filter((s) => envios.some((e) => e.status === s))
    .map((s) => ({ chave: s, nome: STATUS[s], total: envios.filter((e) => e.status === s).length }));
  const acoes = [
    ['respondeu', 'responderam e precisam ser marcados como positivo ou negativo'],
    ['positivo', 'positivos: retomar o contato e marcar a conversa'],
    ['sem_resposta', 'sem resposta no prazo: o SDR foi avisado para ligar'],
    ['vencido', 'passaram do prazo: o aviso ao SDR sai no próximo "Verificar respostas"'],
    ['problema', 'devolvidos ou com erro: conferir o endereço'],
  ].filter(([k]) => n[k]);

  const alternar = (k) => setFiltro((f) => (f === k ? '' : k));
  const q = busca.trim().toLowerCase();
  const lista = envios.filter((e) => (!filtro || FILTROS[filtro].f(e)) && (!q || `${e.nome} ${e.email} ${e.cnpj}`.toLowerCase().includes(q)));
  const agora = new Date();
  const Kpi = ({ k, t, sub, alerta }) => (
    <button type="button" className={`sw-pn-k${alerta && n[k] ? ' alerta' : ''}${filtro === k ? ' on' : ''}`} onClick={() => alternar(k)} title="Clique para ver só estes na tabela (clique de novo para tirar)">
      <span>{t}</span><b>{fmt(n[k])}</b><small>{sub}</small>
    </button>
  );

  const piloto = <PilotoAutomatico cfg={cfg || {}} execucoes={execucoes} nFila={envios.filter((e) => e.status === 'pendente').length} nPend={nPend} publicoAtual={publicoAtual} nPublico={nPublico} nSemConvite={nSemConvite} ocupado={ocupado} onSalvarCfg={onSalvarCfg} />;
  if (!envios.length) {
    return (
      <>{piloto}<section className="sat-dir-card cn-sec">
        <h3>Resultados</h3>
        <p className="sat-dir-vazio">Ainda não há envios nesta campanha. Os números aparecem aqui assim que os primeiros e-mails saírem.</p>
        <div className="cn-linha"><button type="button" className="sat-dir-pdf" onClick={onIrConfig}>Ir para Configurar e enviar</button></div>
      </section></>
    );
  }

  return (
    <>
      <div className="cn-res-topo">
        <p>{teste ? <><span className="cn-selo">MODO DE TESTE</span> os e-mails foram só para a caixa de teste.</> : 'Envio valendo: os e-mails vão para os provedores.'}
          {nTeste > 0 && <> {fmt(nTeste)} dos enviados são de teste.</>}</p>
        <button type="button" className="sat-dir-pdf" disabled={ocupado} onClick={onVerificar}>Verificar respostas</button>
      </div>

      {piloto}

      <section className="sat-dir-kpis">
        <Kpi k="saiu" t="Enviados" sub={`${fmt(n.pendente)} ainda na fila`} />
        <Kpi k="resp" t="Responderam" sub={`${pct(n.resp, n.saiu)} dos enviados`} />
        <Kpi k="positivo" t="Positivos" sub={`${pct(n.positivo, n.saiu)} dos enviados`} />
        <Kpi k="enviado" t="Aguardando resposta" sub={`prazo de ${dias} dia(s) útil(eis)`} />
        <Kpi k="respondeu" t="Para classificar" sub="responderam, falta marcar" alerta />
        <Kpi k="sem_resposta" t="Ligar (SDR)" sub="sem resposta no prazo" alerta />
        <Kpi k="removido" t="Pediram para sair" sub={`${fmt(n.negativo)} negativo(s)`} />
        <Kpi k="problema" t="Devolvidos ou erro" sub="conferir o endereço" alerta />
      </section>

      <section className="sat-dir-graf">
        <div className="sat-dir-card"><h3>Funil</h3><Barras itens={funil} ativo={filtro} onClique={(x) => alternar(x.chave)} /></div>
        <div className="sat-dir-card"><h3>Envios por dia <small>(com resposta / enviados)</small></h3><Barras itens={porDia} vazio="Nenhum e-mail enviado ainda." /></div>
        <div className="sat-dir-card"><h3>Situação</h3><Barras itens={situacao} ativo={filtro} onClique={(x) => alternar(x.chave)} /></div>
      </section>

      <section className="sat-dir-card">
        <h3>Precisa de ação</h3>
        {!acoes.length && <p className="sat-dir-vazio">Nada pendente agora.</p>}
        {acoes.length > 0 && <ul className="cn-res-acoes">
          {acoes.map(([k, t]) => (
            <li key={k}><button type="button" className={filtro === k ? 'on' : ''} onClick={() => alternar(k)}><b>{fmt(n[k])}</b> {t}</button></li>
          ))}
        </ul>}
      </section>

      <section className="sat-dir-card">
        <div className="sw-pn-topo">
          <h3>Provedores <small>({filtro ? `${FILTROS[filtro].nome}: ` : ''}{fmt(lista.length)}{lista.length > 200 ? '; mostrando 200' : ''})</small></h3>
          <input className="sw-pn-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, e-mail ou CNPJ" aria-label="Buscar provedor" />
        </div>
        {filtro && <div className="sw-pn-recorte"><span>Mostrando só: <b>{FILTROS[filtro].nome}</b></span><button type="button" className="sat-dir-pdf" onClick={() => setFiltro('')}>Mostrar todos</button></div>}
        {!lista.length && <p className="sat-dir-vazio">Nenhum provedor neste filtro.</p>}
        {lista.length > 0 && (
          <div className="sat-dir-tab"><table>
            <thead><tr><th>Provedor</th><th>Situação</th><th>E-mail</th><th>Enviado</th><th>Respondeu</th><th>Dias úteis sem resposta</th><th>Ação</th></tr></thead>
            <tbody>
              {lista.slice(0, 200).map((e) => {
                const espera = e.status === 'enviado' && e.enviado_em ? diasUteisEntre(e.enviado_em, agora) : null;
                return (
                  <tr key={e.id}>
                    <td><b>{e.nome}</b></td>
                    <td><span className={`cn-st st-${e.status}`}>{STATUS[e.status] || e.status}</span>{e.detalhe === TESTE && <small className="cn-res-teste"> teste</small>}</td>
                    <td>{e.email}</td>
                    <td>{data(e.enviado_em)}</td>
                    <td>{data(e.resposta_em)}</td>
                    <td className={espera != null && espera >= dias ? 'cn-res-venc' : ''}>{espera != null ? fmt(espera) : ''}</td>
                    <td className="cn-res-ac">
                      {['enviado', 'respondeu', 'sem_resposta'].includes(e.status) && <>
                        <button type="button" disabled={ocupado} onClick={() => onClassificar(e, 'positivo')}>Positivo</button>
                        <button type="button" disabled={ocupado} onClick={() => onClassificar(e, 'negativo')}>Negativo</button></>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
