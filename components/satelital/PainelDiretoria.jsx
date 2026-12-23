'use client';

// Método Satelital › Painel da diretoria (20/12/2026): números das propostas gravadas no banco (migração 023/024).
// Cada proposta conta uma vez (a última versão de cada número + cidade + UF + data); as versões aparecem à parte.

import { useEffect, useMemo, useState } from 'react';

const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function propostasUnicas(lista) {
  const vistas = new Map();
  (lista || []).forEach((p) => { // a lista vem da mais nova para a mais antiga
    const k = [String(p.numero).trim(), p.municipio || '', p.uf || '', p.data || ''].join('|');
    if (!vistas.has(k)) vistas.set(k, p);
  });
  return [...vistas.values()];
}

function agrupa(itens, chave, valor) {
  const m = new Map();
  itens.forEach((p) => { const k = chave(p) || '—'; const a = m.get(k) || { nome: k, n: 0, v: 0 }; a.n += 1; a.v += valor(p); m.set(k, a); });
  return [...m.values()];
}

function Barras({ itens, medida, rotulo, vazio }) {
  const max = Math.max(1, ...itens.map((x) => x[medida]));
  if (!itens.length) return <p className="sat-dir-vazio">{vazio}</p>;
  return (
    <ul className="sat-dir-barras">
      {itens.map((x) => (
        <li key={x.nome} title={`${x.nome}: ${x.n} proposta${x.n === 1 ? '' : 's'} · ${brl(x.v)}/mês`}>
          <span className="nm">{x.nome}</span>
          <span className="tr"><i style={{ width: `${Math.max(2, (x[medida] / max) * 100)}%` }} /></span>
          <b>{rotulo(x)}</b>
        </li>
      ))}
    </ul>
  );
}

// Valor digitado pela diretoria: aceita "1.234,56", "1234,56" ou "1234"
const lerValor = (t) => { const x = String(t).replace(/[^\d.,]/g, ''); return +(x.includes(',') ? x.replace(/\./g, '').replace(',', '.') : x) || 0; };

// Pedido de desconto acima da alçada do consultor: a diretoria aprova (com o valor final) ou recusa
function Pedido({ p, aprovar, recusar, aoFim }) {
  const tabela = Number(p.tabela) || 0, pedido = Number(p.pedido) || Number(p.total) || 0;
  const [valor, setValor] = useState(brl(pedido));
  const [indo, setIndo] = useState(''); const [msg, setMsg] = useState('');
  const faz = (tipo) => {
    setIndo(tipo); setMsg('');
    (tipo === 'ok' ? aprovar(p.id, lerValor(valor)) : recusar(p.id)).then(aoFim, (e) => { setIndo(''); setMsg(e?.message || String(e)); });
  };
  const pct = tabela > 0 ? (1 - pedido / tabela) * 100 : 0;
  return (
    <li className="sat-dir-ped">
      <div className="q">
        <b>{p.cliente}</b>
        <span>{p.municipio}{p.uf ? `/${p.uf}` : ''} · Nº {p.numero} · {p.consultor || 'sem consultor'} · pedido em {new Date(p.criado_em).toLocaleDateString('pt-BR')}</span>
        <span>Tabela {brl(tabela)}/mês → pedido <b>{brl(pedido)}/mês</b> ({pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% de desconto)</span>
      </div>
      <label>Valor aprovado (mês)<input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" disabled={!!indo} /></label>
      <div className="b">
        <button type="button" className="prin" disabled={!!indo || !(lerValor(valor) > 0)} onClick={() => faz('ok')}>{indo === 'ok' ? 'Aprovando…' : 'Aprovar'}</button>
        <button type="button" disabled={!!indo} onClick={() => faz('nao')}>{indo === 'nao' ? 'Recusando…' : 'Recusar'}</button>
      </div>
      {msg && <small className="erro">{msg}</small>}
    </li>
  );
}

// G3: resumo de 1 página para mandar ao CEO (o navegador salva em PDF pela janela de impressão)
function imprimirResumo(d) {
  const hoje = new Date(), dt = hoje.toLocaleDateString('pt-BR');
  const e = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const barras = (l, f) => l.map((x) => `<tr><td>${e(x.nome)}</td><td class="b"><i style="width:${Math.max(3, (f(x) / Math.max(1, ...l.map(f))) * 100)}%"></i></td><td class="n">${x.n}</td><td class="n">${brl(x.v)}</td></tr>`).join('');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Resumo Método Satelital - ${dt.replace(/\//g, '-')}</title><style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:"DIN Alternate","DIN",Segoe UI,Arial,sans-serif;color:#1d2b36;margin:0;font-size:11px}
header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #2a8a8e;padding-bottom:8px;margin-bottom:12px}
header img{height:34px}header h1{margin:0;font-size:19px;color:#2a8a8e}header p{margin:2px 0 0;color:#929497}
.k{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}.k div{border:1px solid #89ccd0;border-radius:8px;padding:8px;background:#f2fafa}
.k span{display:block;font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#2a8a8e;font-weight:700}.k b{font-size:17px}
.g{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}h2{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#2a8a8e;margin:0 0 6px}
table{width:100%;border-collapse:collapse}td,th{padding:3px 4px;border-bottom:1px solid #e8e8e8;text-align:left}th{font-size:9px;color:#929497;text-transform:uppercase}
.n{text-align:right;white-space:nowrap}.b{width:38%}.b i{display:block;height:8px;border-radius:4px;background:#89ccd0}
footer{margin-top:10px;color:#929497;font-size:9px;border-top:1px solid #e8e8e8;padding-top:6px}
</style></head><body>
<header><div><h1>Método Satelital · Resumo das propostas</h1><p>Gerado em ${dt} pelo sistema · ${d.un.length} propostas (${d.versoes} arquivos com versões)</p></div><img src="${location.origin}/satelital/marca/cor.svg" alt="Método"></header>
<div class="k"><div><span>Propostas emitidas</span><b>${d.un.length}</b></div><div><span>Valor mensal em proposta</span><b>${brl(d.total)}</b></div><div><span>Ticket médio mensal</span><b>${brl(d.ticket)}</b></div><div><span>Descontos aguardando</span><b>${d.pendentes}</b></div></div>
<div class="g"><div><h2>Propostas por mês</h2><table><tr><th>Mês</th><th></th><th class="n">Qtd</th><th class="n">Valor/mês</th></tr>${barras(d.meses, (x) => x.n)}</table></div>
<div><h2>Valor mensal por consultor</h2><table><tr><th>Consultor</th><th></th><th class="n">Qtd</th><th class="n">Valor/mês</th></tr>${barras(d.consultores, (x) => x.v) || '<tr><td>Nenhuma proposta.</td></tr>'}</table></div></div>
<div class="g"><div><h2>Propostas por estado</h2><table><tr><th>UF</th><th></th><th class="n">Qtd</th><th class="n">Valor/mês</th></tr>${barras(d.estados, (x) => x.n)}</table></div>
<div><h2>Últimas propostas</h2><table><tr><th>Data</th><th>Cliente</th><th>Cidade</th><th class="n">Mensal</th></tr>${d.ultimas.map((p) => `<tr><td>${new Date(p.criado_em).toLocaleDateString('pt-BR')}</td><td>${e(p.cliente)}</td><td>${e(p.municipio)}${p.uf ? '/' + e(p.uf) : ''}</td><td class="n">${brl(p.total)}</td></tr>`).join('')}</table></div></div>
<footer>Cada proposta conta uma vez (a última versão de cada número, cidade, UF e data). Valores mensais da última versão. Fonte: propostas gravadas no Método Satelital.</footer>
</body></html>`;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
  const doc = f.contentWindow.document; doc.open(); doc.write(html); doc.close();
  const vai = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { /* ignora */ } setTimeout(() => f.remove(), 60000); };
  const img = doc.querySelector('img'); if (img && !img.complete) { img.onload = vai; img.onerror = vai; } else setTimeout(vai, 50);
}

export default function PainelDiretoria({ carregar, onFechar, aprovar, recusar }) {
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    let vivo = true;
    carregar().then((l) => { if (vivo) setLista(l || []); }, (e) => { if (vivo) setErro(e?.message || String(e)); });
    return () => { vivo = false; };
  }, [carregar, versao]);

  const d = useMemo(() => {
    if (!lista) return null;
    const un = propostasUnicas(lista);
    const total = un.reduce((a, p) => a + (Number(p.total) || 0), 0);
    const hoje = new Date();
    const meses = Array.from({ length: 6 }, (_, i) => {
      const dt = new Date(hoje.getFullYear(), hoje.getMonth() - 5 + i, 1);
      return { chave: `${dt.getFullYear()}-${dt.getMonth()}`, nome: `${MESES[dt.getMonth()]}/${String(dt.getFullYear()).slice(2)}`, n: 0, v: 0 };
    });
    un.forEach((p) => {
      const dt = new Date(p.criado_em); const m = meses.find((x) => x.chave === `${dt.getFullYear()}-${dt.getMonth()}`);
      if (m) { m.n += 1; m.v += Number(p.total) || 0; }
    });
    return {
      un, total, versoes: lista.length,
      ticket: un.length ? total / un.length : 0,
      pendentes: un.filter((p) => p.pendente).length,
      pedidos: un.filter((p) => p.pendente),
      meses,
      consultores: agrupa(un, (p) => p.consultor, (p) => Number(p.total) || 0).sort((a, b) => b.v - a.v).slice(0, 8),
      estados: agrupa(un, (p) => p.uf, (p) => Number(p.total) || 0).sort((a, b) => b.n - a.n).slice(0, 8),
      ultimas: un.slice(0, 10),
    };
  }, [lista]);

  const maxMes = d ? Math.max(1, ...d.meses.map((m) => m.n)) : 1;
  return (
    <div className="sat-dir" role="dialog" aria-label="Painel da diretoria">
      <div className="sat-dir-box">
        <header className="sat-dir-cab">
          <div><em>Diretoria</em><h2>Painel do Método Satelital</h2><p>Propostas emitidas pelo sistema, em tempo real.</p></div>
          {d && <button type="button" className="sat-dir-pdf" onClick={() => imprimirResumo(d)} title="Resumo de 1 página com os números do painel: na janela que abre, escolha Salvar como PDF">Resumo em PDF</button>}
          <button type="button" className="sat-dir-x" onClick={onFechar} aria-label="Fechar">
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </header>
        {erro && <p className="sat-dir-vazio">Não foi possível ler as propostas: {erro}</p>}
        {!erro && !d && <p className="sat-dir-vazio">Carregando as propostas…</p>}
        {d && (
          <div className="sat-dir-corpo">
            <section className="sat-dir-kpis">
              <div><span>Propostas emitidas</span><b>{d.un.length}</b><small>{d.versoes} {d.versoes === 1 ? 'arquivo gerado' : 'arquivos gerados'} (com versões)</small></div>
              <div><span>Valor mensal em proposta</span><b>{brl(d.total)}</b><small>soma da última versão de cada proposta</small></div>
              <div><span>Ticket médio mensal</span><b>{brl(d.ticket)}</b><small>por proposta</small></div>
              <div className={d.pendentes ? 'alerta' : ''}><span>Descontos aguardando</span><b>{d.pendentes}</b><small>{d.pendentes ? 'aprovar ou recusar logo abaixo' : 'nenhum pedido pendente'}</small></div>
            </section>
            {aprovar && d.pedidos.length > 0 && (
              <section className="sat-dir-card sat-dir-peds">
                <h3>Descontos aguardando a diretoria</h3>
                <ul>{d.pedidos.map((p) => <Pedido key={p.id} p={p} aprovar={aprovar} recusar={recusar} aoFim={() => setVersao((v) => v + 1)} />)}</ul>
              </section>
            )}
            <section className="sat-dir-graf">
              <div className="sat-dir-card">
                <h3>Propostas por mês</h3>
                <div className="sat-dir-colunas">
                  {d.meses.map((m) => (
                    <div key={m.chave} title={`${m.nome}: ${m.n} proposta${m.n === 1 ? '' : 's'} · ${brl(m.v)}/mês`}>
                      <b>{m.n || ''}</b>
                      <span className="tr"><i style={{ height: `${m.n ? Math.max(4, (m.n / maxMes) * 100) : 0}%` }} /></span>
                      <small>{m.nome}</small>
                    </div>
                  ))}
                </div>
              </div>
              <div className="sat-dir-card">
                <h3>Valor mensal por consultor</h3>
                <Barras itens={d.consultores} medida="v" rotulo={(x) => brl(x.v)} vazio="Nenhuma proposta ainda." />
              </div>
              <div className="sat-dir-card">
                <h3>Propostas por estado</h3>
                <Barras itens={d.estados} medida="n" rotulo={(x) => x.n} vazio="Nenhuma proposta ainda." />
              </div>
            </section>
            <section className="sat-dir-card">
              <h3>Últimas propostas</h3>
              {d.ultimas.length ? (
                <div className="sat-dir-tab">
                  <table>
                    <thead><tr><th>Data</th><th>Número</th><th>Cliente</th><th>Cidade</th><th>Consultor</th><th className="n">Total mensal</th><th>Situação</th></tr></thead>
                    <tbody>
                      {d.ultimas.map((p) => (
                        <tr key={p.id}>
                          <td>{new Date(p.criado_em).toLocaleDateString('pt-BR')}</td>
                          <td>{p.numero}{p.versao > 1 ? <small> v{p.versao}</small> : null}</td>
                          <td>{p.cliente}</td>
                          <td>{p.municipio}{p.uf ? `/${p.uf}` : ''}</td>
                          <td>{p.consultor || '—'}</td>
                          <td className="n">{brl(p.total)}</td>
                          <td>{p.pendente ? 'Desconto aguardando' : /recusado/i.test(p.status || '') ? 'Desconto recusado' : p.aprovado != null ? 'Desconto aprovado' : (p.status || '').replace('Proposta emitida · ', '')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="sat-dir-vazio">Nenhuma proposta emitida ainda. Elas aparecem aqui assim que o primeiro Word for gerado.</p>}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
