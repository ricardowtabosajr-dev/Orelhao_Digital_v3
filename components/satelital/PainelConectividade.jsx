'use client';

// Método Satelital › Swap COLR › Painel › Projeto de Conectividade (23/12/2026).
// Campanha de e-mail para os provedores (ISP): público, texto, fila, envio pela caixa institucional, respostas e avisos.
// O envio e a leitura da caixa acontecem no servidor (/api/conectividade/*); aqui só se escolhe, confere e acompanha.
// Enquanto o modo de teste estiver ligado, nenhum e-mail sai para um provedor: tudo vai para o e-mail de teste.

import { useEffect, useMemo, useState } from 'react';
import { conectividadeLer, conectividadeLimparFila, conectividadeConfig, conectividadeSelecionar, conectividadeMarcar } from '@/lib/supabase';
import { UF_NOME } from '@/lib/geo';
import ResultadosConectividade from './ResultadosConectividade';
import { CAMPOS, MODELO_PADRAO, montarPublico, variaveisDe, renderizar, pendencias, STATUS } from '@/lib/satelital/conectividade';

const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const quando = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const ER = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const DEV = process.env.NODE_ENV !== 'production';

async function chamar(caminho, senha, corpo) {
  const r = await fetch(caminho, { method: 'POST', headers: { 'x-gestao-senha': senha, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'Não foi possível concluir agora.');
  return j;
}

export default function PainelConectividade({ senha, isps, pontos, onFechar }) {
  const [dados, setDados] = useState(undefined); // undefined = carregando, null = migração não rodou
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [cfg, setCfg] = useState({});
  const [modelo, setModelo] = useState(MODELO_PADRAO);
  const [uf, setUf] = useState('');
  const [soMaior, setSoMaior] = useState(false);
  const [pessoal, setPessoal] = useState(false);
  const [busca, setBusca] = useState('');
  const [prev, setPrev] = useState(0);
  const [filtroSt, setFiltroSt] = useState('');
  const [aba, setAba] = useState('resultados'); // 'resultados' (visão gerencial) ou 'config' (etapas 1 a 4)

  const contagem = useMemo(() => { const m = new Map(); (pontos || []).forEach((p) => { const k = String(p.ibge); m.set(k, (m.get(k) || 0) + 1); }); return m; }, [pontos]);
  // um ponto por município (prefere o que o time já localizou à mão), para dar a latitude e a longitude no texto
  const pontoPorIbge = useMemo(() => { const m = new Map(); (pontos || []).forEach((p) => { const k = String(p.ibge); if (!Number.isFinite(Number(p.lat)) || !Number.isFinite(Number(p.lng))) return; const a = m.get(k); if (!a || (!a.marcadoEm && p.marcadoEm)) m.set(k, p); }); return m; }, [pontos]);
  const publico = useMemo(() => montarPublico(isps, contagem, { uf, soMaior, pessoal, busca, pontoPorIbge }), [isps, contagem, pontoPorIbge, uf, soMaior, pessoal, busca]);
  const pend = useMemo(() => pendencias(modelo), [modelo]);
  const nPend = pend.colchetes.length + pend.desconhecidos.length;
  const ufs = useMemo(() => [...new Set(Object.values(isps?.municipios || {}).map((m) => m.uf))].sort(), [isps]);

  const recarregar = async () => {
    try {
      const d = await conectividadeLer(senha);
      setDados(d);
      if (d?.config) { setCfg(d.config); if (d.config.modelo) setModelo({ ...MODELO_PADRAO, ...d.config.modelo }); }
    } catch (e) { setDados(null); setAviso(e.bloqueado || e.senha ? e.message : 'Não foi possível ler a campanha agora.'); }
  };
  useEffect(() => { recarregar(); }, [senha]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') onFechar(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onFechar]);

  const guarda = async (fn, ok) => {
    setOcupado(true); setAviso('');
    try { const r = await fn(); if (ok) setAviso(typeof ok === 'function' ? ok(r) : ok); await recarregar(); }
    catch (e) { setAviso(e.message || 'Não foi possível concluir agora.'); }
    finally { setOcupado(false); }
  };

  const salvarCfg = (chave, valor) => guarda(() => conectividadeConfig(senha, chave, valor));
  const salvarTexto = () => guarda(() => conectividadeConfig(senha, 'modelo', modelo), 'Texto salvo.');

  const preview = useMemo(() => {
    const item = publico[Math.min(prev, Math.max(0, publico.length - 1))];
    return item ? { item, r: renderizar(modelo, item.vars, '') } : null;
  }, [publico, prev, modelo]);

  const colocarNaFila = () => guarda(async () => {
    const lote = publico.slice(0, 600).map((x) => { const r = renderizar(modelo, variaveisDe(x.cnpj, isps, contagem, pontoPorIbge)); return { cnpj: x.cnpj, nome: x.nome, email: x.email, email_tipo: x.email_tipo, assunto: r.assunto, corpo: r.html }; });
    return conectividadeSelecionar(senha, lote);
  }, (r) => `Na fila: ${fmt(r.novos)} novos${r.ja_existiam ? `, ${fmt(r.ja_existiam)} já estavam` : ''}${r.na_lista_de_saida ? `, ${fmt(r.na_lista_de_saida)} na lista de saída (não entram)` : ''}.`);

  const enviar = () => guarda(() => chamar('/api/conectividade/enviar', senha), (r) => r.aviso || `${fmt(r.enviados)} enviado(s)${r.falhas ? `, ${fmt(r.falhas)} com problema` : ''}${r.modo === 'simulador' ? ' (simulador: nada saiu de verdade)' : r.teste ? ' (modo de teste: tudo foi para o e-mail de teste)' : ''}.`);
  const limparFila = () => { if (!window.confirm(`Apagar os ${limpaveis} e-mails que não saíram (na fila, com erro ou tirados da fila)? Quem já foi enviado não é afetado.`)) return; return guarda(() => conectividadeLimparFila(senha), (r) => `Fila limpa: ${fmt(r.removidos)} removido(s).`); };
  const verificar = () => guarda(() => chamar('/api/conectividade/monitorar', senha), (r) => `Caixa conferida (${fmt(r.lidas)} mensagem(ns) lida(s), ${fmt(r.casadas)} ligada(s) a um envio): ${fmt(r.respostas)} resposta(s), ${fmt(r.removidos)} pedido(s) para sair, ${fmt(r.devolvidos)} devolvido(s), ${fmt(r.avisosPositivo)} aviso(s) de positivo, ${fmt(r.avisosSdr)} aviso(s) ao SDR${r.erros?.length ? '. Atenção: ' + r.erros.join(' / ') : ''}.`);
  const classificar = (e, st) => guarda(() => conectividadeMarcar(senha, e.id, st, st === 'removido' ? { detalhe: 'Marcado no Painel.' } : {}, 'Painel'));
  const simular = (e, texto) => guarda(() => chamar('/api/conectividade/simular', senha, { conversaId: e.conversa_id, de: e.email, assunto: 'Re: ' + (e.assunto || ''), texto }), 'Resposta simulada colocada na caixa de teste. Clique em "Verificar respostas".');

  const envios = dados?.envios || [];
  const cont = useMemo(() => { const c = {}; envios.forEach((e) => { c[e.status] = (c[e.status] || 0) + 1; }); return c; }, [envios]);
  const limpaveis = envios.filter((e) => (['pendente', 'erro', 'cancelado'].includes(e.status) && !e.enviado_em) || e.detalhe === 'Enviado em modo de teste').length; // nunca saíram de verdade: na fila, com erro, tirados da fila ou só enviados como teste
  const lista = filtroSt ? envios.filter((e) => e.status === filtroSt) : envios;
  const campo = (rot, chave, ph, tipo = 'text') => (
    <label>{rot}<input type={tipo} value={cfg[chave] ?? ''} placeholder={ph} onChange={(e) => setCfg((c) => ({ ...c, [chave]: tipo === 'number' ? Number(e.target.value) : e.target.value }))}
      onBlur={(e) => { const v = tipo === 'number' ? Number(e.target.value) : e.target.value.trim(); if (tipo !== 'number' && v && !ER.test(v)) { setAviso('Digite um e-mail válido.'); return; } if (v !== '' && v !== dados?.config?.[chave]) salvarCfg(chave, v); }} /></label>
  );

  return (
    <div className="sat-dir sat-orl sw-painel cn-painel" role="dialog" aria-label="Projeto de Conectividade">
      <div className="sat-dir-box">
        <header className="sat-dir-cab">
          <div><em>Swap COLR</em><h2>Projeto de Conectividade</h2>
            <p>E-mail para os provedores, pela caixa institucional: escolher o público, conferir o texto, enviar e acompanhar as respostas.</p></div>
          <button type="button" className="sat-dir-x" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </header>
        {dados === undefined && <p className="sat-dir-vazio">Carregando a campanha…</p>}
        {dados === null && <p className="sat-dir-vazio">{aviso || 'O banco da campanha ainda não foi configurado (migração 028).'}</p>}
        {!isps && <p className="sat-dir-vazio">A base de ISPs ainda não foi carregada. Use "Atualizar base" no cartão do Swap COLR.</p>}
        {dados && isps && (
          <div className="sat-dir-corpo">
            <div className="svp-tabs cn-abas" role="tablist">
              {[['resultados', 'Resultados'], ['config', 'Configurar e enviar']].map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{t}</button>)}
            </div>
            {aviso && <p className="cn-aviso" role="status">{aviso}</p>}

            {aba === 'resultados' && <ResultadosConectividade envios={envios} cfg={cfg} execucoes={dados.execucoes || []} nPend={nPend} publicoAtual={{ uf, soMaior, pessoal }} nPublico={publico.length} nSemConvite={publico.filter((x) => !envios.some((e) => e.cnpj === x.cnpj && e.email === String(x.email).toLowerCase())).length} ocupado={ocupado} onVerificar={verificar} onClassificar={classificar} onSalvarCfg={(chave, valor, ok) => guarda(() => conectividadeConfig(senha, chave, valor), ok)} onIrConfig={() => setAba('config')} />}

            {aba === 'config' && <>
            <section className="sat-dir-card cn-sec">
              <h3>1. Configuração {cfg.modo_teste !== false && <span className="cn-selo">MODO DE TESTE</span>}</h3>
              <label className="cn-chk"><input type="checkbox" checked={cfg.modo_teste !== false} disabled={ocupado} onChange={(e) => {
                if (!e.target.checked && !window.confirm('Desligar o modo de teste faz os e-mails irem para os provedores de verdade. Confirma?')) return;
                salvarCfg('modo_teste', e.target.checked);
              }} /> Modo de teste (todo e-mail vai só para o endereço de teste)</label>
              <div className="cn-grade">
                {campo('E-mail de teste', 'email_teste', 'nome@empresa.com.br', 'email')}
                {campo('Quem recebe o aviso de retorno positivo', 'confirmacao_para', 'responsáveis pelo projeto', 'email')}
                {campo('SDR que liga quando não há resposta', 'sdr_email', 'ainda não definido', 'email')}
                {campo('Limite de envios por dia', 'limite_diario', '25', 'number')}
                {campo('Dias úteis sem resposta até avisar o SDR', 'dias_sem_resposta', '3', 'number')}
              </div>
              <p className="sw-pn-nota">Remetente: a caixa institucional do projeto. {DEV && 'Neste computador o envio usa o simulador, sem e-mail de verdade, até as credenciais do Microsoft 365 existirem.'}</p>
            </section>

            <section className="sat-dir-card cn-sec">
              <h3>2. Texto do e-mail</h3>
              <label>Assunto<input value={modelo.assunto} onChange={(e) => setModelo((m) => ({ ...m, assunto: e.target.value }))} /></label>
              <label>Mensagem<textarea rows={12} value={modelo.corpo} onChange={(e) => setModelo((m) => ({ ...m, corpo: e.target.value }))} /></label>
              <label>Rodapé (opção de sair da lista)<textarea rows={3} value={modelo.rodape} onChange={(e) => setModelo((m) => ({ ...m, rodape: e.target.value }))} /></label>
              <p className="sw-pn-nota">Campos que o sistema preenche por provedor: {CAMPOS.map(([c]) => `{${c}}`).join('  ')}</p>
              {nPend > 0 && <p className="cn-aviso">Ainda há {fmt(nPend)} item(ns) a decidir antes de enviar: {[...pend.colchetes, ...pend.desconhecidos.map((x) => `{${x}}`)].join('  ')}. O envio fica bloqueado até você trocar por texto de verdade.</p>}
              <div className="cn-linha"><button type="button" className="sat-dir-pdf" disabled={ocupado} onClick={salvarTexto}>Salvar texto</button>
                <button type="button" className="sat-dir-pdf" disabled={ocupado} onClick={() => setModelo(MODELO_PADRAO)}>Voltar ao texto inicial</button></div>
            </section>

            <section className="sat-dir-card cn-sec">
              <h3>3. Público <small>({fmt(publico.length)} provedores com e-mail)</small></h3>
              <div className="sat-orl-filtros">
                <label>UF onde atua<select value={uf} onChange={(e) => { setUf(e.target.value); setPrev(0); }}><option value="">Todas</option>{ufs.map((x) => <option key={x} value={x}>{x} · {UF_NOME[x] || x}</option>)}</select></label>
                <label>Provedor<input value={busca} placeholder="nome ou CNPJ" onChange={(e) => { setBusca(e.target.value); setPrev(0); }} /></label>
                <label className="cn-chk"><input type="checkbox" checked={soMaior} onChange={(e) => { setSoMaior(e.target.checked); setPrev(0); }} /> Só o maior provedor de algum município</label>
                <label className="cn-chk"><input type="checkbox" checked={pessoal} onChange={(e) => { setPessoal(e.target.checked); setPrev(0); }} /> Aceitar e-mail pessoal quando não houver comercial</label>
              </div>
              {preview && (
                <div className="cn-prev">
                  <div className="cn-linha"><b>Prévia</b>
                    <select value={Math.min(prev, publico.length - 1)} onChange={(e) => setPrev(Number(e.target.value))}>{publico.slice(0, 300).map((x, i) => <option key={x.cnpj} value={i}>{x.nome} · {x.email}</option>)}</select></div>
                  <p><small>Assunto:</small> <b>{preview.r.assunto}</b></p>
                  <div className="cn-corpo" dangerouslySetInnerHTML={{ __html: preview.r.html }} />
                </div>
              )}
              <div className="cn-linha">
                <button type="button" className="sat-dir-pdf" disabled={ocupado || !publico.length} onClick={colocarNaFila}>Colocar na fila ({fmt(Math.min(publico.length, 600))})</button>
                <button type="button" className="sat-dir-pdf" disabled={ocupado || !cont.pendente || nPend > 0} title={nPend ? 'Resolva os itens pendentes do texto' : ''} onClick={enviar}>Enviar a fila ({fmt(cont.pendente || 0)})</button>
                <button type="button" className="sat-dir-pdf" disabled={ocupado || !limpaveis} title="Apaga os e-mails que ainda não saíram (na fila, com erro ou tirados da fila), sem enviar nada" onClick={limparFila}>Limpar fila ({fmt(limpaveis)})</button>
                <button type="button" className="sat-dir-pdf" disabled={ocupado} onClick={verificar}>Verificar respostas</button>
              </div>
              {aviso && <p className="cn-aviso cn-aviso-botoes" role="status">{aviso}</p>}
              {(nPend > 0 || !cont.pendente) && (
                <p className="sw-pn-nota cn-motivo" role="status">
                  {nPend > 0
                    ? <>"Enviar a fila" está travado: o texto ainda tem item por preencher ({[...pend.colchetes, ...pend.desconhecidos.map((k) => `{${k}}`)].slice(0, 4).join(', ')}). Corrija na seção 2 e clique em "Salvar texto".</>
                    : <>"Enviar a fila" está travado: a fila está vazia. Clique em "Colocar na fila" (depois de salvar o texto) para preparar os envios.</>}
                </p>
              )}
            </section>

            <section className="sat-dir-card cn-sec">
              <h3>4. Acompanhamento <small>({fmt(envios.length)} na campanha)</small></h3>
              <div className="cn-chips">
                <button type="button" className={!filtroSt ? 'on' : ''} onClick={() => setFiltroSt('')}>Todos</button>
                {Object.keys(STATUS).filter((s) => cont[s]).map((s) => <button key={s} type="button" className={filtroSt === s ? 'on' : ''} onClick={() => setFiltroSt(filtroSt === s ? '' : s)}>{STATUS[s]} · {fmt(cont[s])}</button>)}
              </div>
              {!lista.length && <p className="sw-pn-nota">Nada por aqui ainda.</p>}
              <ul className="cn-lista">
                {lista.slice(0, 200).map((e) => (
                  <li key={e.id}>
                    <div><b>{e.nome}</b> <span className={`cn-st st-${e.status}`}>{STATUS[e.status] || e.status}</span><br />
                      <small>{e.email}{e.enviado_em ? ` · ${e.detalhe === 'Enviado em modo de teste' ? 'teste enviado' : 'enviado'} ${quando(e.enviado_em)}` : ''}{e.resposta_em ? ` · respondeu ${quando(e.resposta_em)}` : ''}{e.classificado_por ? ` · marcado por ${e.classificado_por}` : ''}{e.detalhe ? ` · ${e.detalhe}` : ''}</small>
                      {e.resposta_texto && <blockquote>{e.resposta_texto.slice(0, 500)}</blockquote>}</div>
                    <div className="cn-acoes">
                      {['enviado', 'respondeu'].includes(e.status) && <>
                        <button type="button" disabled={ocupado} onClick={() => classificar(e, 'positivo')}>Positivo</button>
                        <button type="button" disabled={ocupado} onClick={() => classificar(e, 'negativo')}>Negativo</button>
                        <button type="button" disabled={ocupado} onClick={() => classificar(e, 'removido')} title="Pediu para sair: nunca mais recebe">Pediu para sair</button></>}
                      {e.status === 'pendente' && <button type="button" disabled={ocupado} onClick={() => classificar(e, 'cancelado')}>Tirar da fila</button>}
                      {DEV && e.status === 'enviado' && e.conversa_id && <>
                        <button type="button" className="cn-sim" disabled={ocupado} onClick={() => simular(e, 'Olá! Temos interesse, podemos conversar na quinta às 15h.')}>Simular resposta</button>
                        <button type="button" className="cn-sim" disabled={ocupado} onClick={() => simular(e, 'REMOVER')}>Simular "REMOVER"</button></>}
                    </div>
                  </li>
                ))}
              </ul>
              {lista.length > 200 && <p className="sw-pn-nota">Mostrando 200 de {fmt(lista.length)}. Use os filtros acima.</p>}
            </section>
            </>}
          </div>
        )}
      </div>
    </div>
  );
}
