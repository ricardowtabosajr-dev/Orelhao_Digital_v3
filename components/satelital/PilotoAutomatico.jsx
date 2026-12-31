'use client';

// Projeto de Conectividade › aba Resultados › "Piloto automático" (31/12/2026).
// Liga/desliga o envio sem ação humana (o relógio do Supabase chama o robô a cada 15 min em dias úteis),
// mostra como ele está configurado, por que parou (se parou sozinho) e o histórico do que ele fez.

import { useState } from 'react';
import { PADRAO_AUTO } from '@/lib/satelital/conectRobo';
import { PUBLICO_PADRAO, descreverPublico } from '@/lib/satelital/conectLote';
import { UF_NOME } from '@/lib/geo';

const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const quando = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const ER = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const TIPO = { disparo: 'Disparo', caixa: 'Caixa conferida', parada: 'Parou sozinho', fila_vazia: 'Todos receberam', execucao: 'Execução' };

export default function PilotoAutomatico({ cfg, execucoes, nFila, nPend, publicoAtual, nPublico, nSemConvite, ocupado, onSalvarCfg }) {
  const [ajustes, setAjustes] = useState(false);
  const [rasc, setRasc] = useState({});
  const ligado = cfg.auto_ligado === true;
  const teste = cfg.modo_teste !== false;
  const janelas = cfg.auto_janelas || PADRAO_AUTO.janelas;
  const hora = (t) => { const [h, m] = t.trim().split(':'); return `${Number(h)}h${m && m !== '00' ? m : ''}`; };
  const faixas = janelas.split(',').map((f) => f.split('-').map(hora).join(' às ')).join(' e ');
  const fixo = [1, 2, 3].includes(Number(cfg.auto_por_execucao)) ? Number(cfg.auto_por_execucao) : 0; // 0 = automático
  const ritmo = fixo ? `${fixo} e-mail${fixo > 1 ? 's' : ''} por rodada (a cada 15 minutos)` : 'no ritmo automático (o limite do dia espalhado pelas rodadas de 15 minutos, de 1 a 3 por rodada)';
  const pubSalvo = { ...PUBLICO_PADRAO, ...(cfg.auto_publico || {}) };
  const pub = ligado ? pubSalvo : { ...PUBLICO_PADRAO, ...(publicoAtual || {}) };
  const mesmoPublico = JSON.stringify(pub) === JSON.stringify({ ...PUBLICO_PADRAO, ...(publicoAtual || {}) });
  const limite = Math.max(1, Math.min(200, Number(cfg.limite_diario) || 25));
  const notificar = [cfg.notificar_para, cfg.confirmacao_para, cfg.email_teste].map((x) => String(x || '').trim()).find((x) => ER.test(x)) || '';
  const parada = !ligado && cfg.auto_parada?.motivo ? cfg.auto_parada : null;
  const hist = (execucoes || []).slice(0, 20);
  const val = (k, padrao) => (rasc[k] ?? cfg[k] ?? padrao);

  const ligar = () => {
    const faltas = [];
    if (!notificar) faltas.push('um e-mail para receber os avisos (Ajustes)');
    if (nPend > 0) faltas.push('resolver os campos por preencher do texto (por exemplo, a assinatura)');
    if (faltas.length) { window.alert(`Antes de ligar, falta: ${faltas.join('; ')}.`); return; }
    const msg = `Ligar o piloto automático?\n\nEle monta a fila sozinho com os provedores do público (${descreverPublico(pub, UF_NOME)}: ${fmt(nSemConvite)} ainda sem convite) e envia ${ritmo}, em dias úteis, das ${faixas} (Brasília), até ${limite} por dia.\n${teste ? 'MODO DE TESTE LIGADO: tudo vai só para o e-mail de teste.' : 'ATENÇÃO: o modo de teste está DESLIGADO. Os e-mails vão para os provedores de verdade.'}\nOs avisos vão para ${notificar}.`;
    if (!window.confirm(msg)) return;
    onSalvarCfg('auto_publico', pub);
    onSalvarCfg('auto_ligado', true, 'Piloto automático LIGADO. Ele monta a fila e envia sozinho a partir da próxima rodada do relógio dentro do horário.');
  };
  const desligar = () => { if (window.confirm('Desligar o piloto automático? Nada mais sai sozinho até alguém ligar de novo.')) onSalvarCfg('auto_ligado', false, 'Piloto automático desligado.'); };
  const salvar = (k, v, ok) => { onSalvarCfg(k, v, ok); setRasc((r) => { const n = { ...r }; delete n[k]; return n; }); };

  return (
    <section className={`sat-dir-card cn-sec cn-piloto${ligado ? ' on' : ''}`}>
      <div className="cn-res-topo">
        <h3>Piloto automático <span className={`cn-st ${ligado ? 'st-positivo' : ''}`}>{ligado ? 'LIGADO' : 'DESLIGADO'}</span></h3>
        <div className="cn-linha">
          <button type="button" className="sat-dir-pdf" onClick={() => setAjustes((x) => !x)} aria-expanded={ajustes}>{ajustes ? 'Fechar ajustes' : 'Ajustes'}</button>
          {ligado
            ? <button type="button" className="sat-dir-pdf" disabled={ocupado} onClick={desligar}>Desligar</button>
            : <button type="button" className="sat-dir-pdf cn-piloto-ligar" disabled={ocupado} onClick={ligar}>Ligar piloto automático</button>}
        </div>
      </div>
      <p className="cn-piloto-txt">
        {ligado ? 'Trabalha sozinho, sem ninguém clicar: ' : 'Quando ligado, trabalha sozinho: '}
        monta a fila com os provedores do público <b>{descreverPublico(pub, UF_NOME)}</b>{(ligado ? mesmoPublico : true) && nPublico != null ? <> ({fmt(nPublico)} provedores, <b>{fmt(nSemConvite)} ainda sem convite</b>)</> : ''} e envia <b>{ritmo}</b>, em dias úteis, das <b>{faixas}</b> (Brasília), até <b>{fmt(limite)} por dia</b>,
        sem feriado nacional nem recesso de fim de ano. Também confere a caixa a cada rodada e avisa na hora cada resposta.
        {' '}Avisos de disparo, respostas e paradas vão para <b>{notificar || '(defina em Ajustes)'}</b>.
        {!ligado && <> O público é o escolhido em Configurar e enviar &gt; Público (fica gravado ao ligar).</>}
        {teste && <> <span className="cn-selo">MODO DE TESTE</span> tudo vai só para o e-mail de teste.</>}
      </p>
      {parada && <p className="cn-aviso" role="alert"><b>Parou sozinho em {quando(parada.em)}:</b> {parada.motivo}</p>}
      {ajustes && (
        <div className="cn-grade">
          <label>E-mail que recebe os avisos do piloto<input type="email" value={val('notificar_para', '')} placeholder={notificar || 'nome@empresa.com.br'}
            onChange={(e) => setRasc((r) => ({ ...r, notificar_para: e.target.value }))}
            onBlur={(e) => { const v = e.target.value.trim(); if (v && !ER.test(v)) { window.alert('Digite um e-mail válido.'); return; } if (v !== (cfg.notificar_para || '')) salvar('notificar_para', v, 'E-mail dos avisos salvo.'); }} /></label>
          <label>Faixas de horário (Brasília)<input value={val('auto_janelas', PADRAO_AUTO.janelas)} placeholder={PADRAO_AUTO.janelas}
            onChange={(e) => setRasc((r) => ({ ...r, auto_janelas: e.target.value }))}
            onBlur={(e) => { const v = e.target.value.trim(); if (!/^\s*\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}(\s*,\s*\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})*\s*$/.test(v)) { window.alert('Use o formato 09:00-11:30,14:00-17:00'); return; } if (v !== (cfg.auto_janelas || PADRAO_AUTO.janelas)) salvar('auto_janelas', v, 'Faixas de horário salvas.'); }} /></label>
          <label>E-mails por rodada<select value={fixo || 'auto'} onChange={(e) => salvar('auto_por_execucao', e.target.value === 'auto' ? 'auto' : Number(e.target.value), 'Ritmo salvo.')}>
            <option value="auto">Automático: espalha o limite do dia (recomendado)</option><option value={1}>Sempre 1</option><option value={2}>Sempre 2</option><option value={3}>Sempre 3</option></select></label>
          <p className="sw-pn-nota">O limite por dia fica em Configurar e enviar &gt; Configuração. Sugestão: 20 por dia na 1ª semana, 40 na 2ª, depois até 60 a 80.
            O piloto para sozinho e avisa se a Microsoft recusar o envio, se houver 3 erros seguidos, devolvidos acima de 3% (ou 5 no dia) ou resposta falando em spam.</p>
        </div>
      )}
      <h4 className="cn-piloto-h">Histórico do piloto <small>({hist.length ? `últimos ${hist.length}` : 'nada ainda'})</small></h4>
      {!hist.length && <p className="sw-pn-nota">{ligado ? 'Ainda sem registro. O relógio roda a cada 15 minutos em dias úteis; se nada aparecer dentro do horário de envio, confira se a migração 036 (relógio) foi rodada.' : 'Quando o piloto trabalhar, cada disparo, resposta ou parada aparece aqui.'}</p>}
      {hist.length > 0 && (
        <div className="sat-dir-tab"><table>
          <thead><tr><th>Quando</th><th>O quê</th><th>Enviados</th><th>Detalhe</th></tr></thead>
          <tbody>{hist.map((x) => (
            <tr key={x.id}><td>{quando(x.em)}</td><td><span className={`cn-st ${x.tipo === 'disparo' ? 'st-positivo' : ''}`}>{TIPO[x.tipo] || x.tipo}</span></td><td>{x.enviados ? fmt(x.enviados) : ''}</td><td className="cn-piloto-det">{x.resumo}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}
