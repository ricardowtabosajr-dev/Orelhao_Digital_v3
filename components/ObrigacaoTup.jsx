'use client';

// Gestão › Obrigação TUP: a Apresentação e a Central de obrigação TUP, cópia fiel da página do link
// (orelhao-digital.pages.dev/apresentacao-obrigacao-tup). Cada página roda como era, num quadro
// isolado (public/obrigacao/*.html, sem dados); os dados vêm do Supabase pela senha (migração 017)
// e entram como window.__D. Os links internos (Central ↔ Apresentação, Menu) viram avisos para cá.
// Botões no topo do sistema: Central/Apresentação, Tela cheia, Atualizar dados, Painel, Sair, Fechar.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { obrigacaoLer, obrigacaoGravar } from '@/lib/supabase';

const SESSOES = ['obrigSenha', 'gestaoSenha']; // senha do perfil 'obrigacao' ou de gestão geral
const lerSenha = (chave) => { try { return sessionStorage.getItem(chave) || ''; } catch { return ''; } };
const esquecer = () => { try { SESSOES.forEach((k) => sessionStorage.removeItem(k)); } catch {} };

// ---- compactação (gzip + base64) feita no navegador ----
async function compactar(texto) {
  const fluxo = new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(fluxo).arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function descompactar(b64) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const fluxo = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(fluxo).text();
}
// window.__D de um arquivo .html da página original
function extrairDados(html) {
  const i = html.indexOf('window.__D=');
  if (i < 0) return null;
  let js = html.slice(i + 11, html.indexOf('</script>', i)).trim();
  if (js.endsWith(';')) js = js.slice(0, -1);
  return JSON.parse(js);
}
const ehCentral = (d) => !!(d && Array.isArray(d.T) && Array.isArray(d.cols));
const ehApresentacao = (d) => !!(d && d.totalTerm != null && d.mat);

let cacheDados = null; // { em, apres, central } — evita baixar de novo ao trocar de tela
const cacheModelo = {};
const modelo = (nome) => (cacheModelo[nome] ??= fetch(`/obrigacao/${nome}.html`, { cache: 'no-cache' }).then((r) => r.text()));

const Ico = {
  central: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3.5" y="4" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="2" /><path d="M3.5 9h17M9 9v11" stroke="currentColor" strokeWidth="2" /></svg>,
  apres: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="2" /><path d="M12 16v4M8 20h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  tela: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  subir: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  voltar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  sair: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  fechar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>,
};

export default function ObrigacaoTup({ sessao = 'obrigSenha', onVoltar, onFechar }) {
  const [senha] = useState(() => lerSenha(sessao));
  const [estado, setEstado] = useState('carregando'); // carregando | pronto | vazio | erro
  const [erro, setErro] = useState('');
  const [info, setInfo] = useState(null); // { arquivo, atualizado_em }
  const [modo, setModo] = useState('apres'); // apres | central
  const [q, setQ] = useState('');
  const [h, setH] = useState('#1');
  const de = useRef(1); // último slide visto (botão "Apresentação" volta para ele)
  const [modelos, setModelos] = useState(null);
  const [carga, setCarga] = useState(false);
  const [versao, setVersao] = useState(0);
  const tela = useRef(null), quadro = useRef(null);

  const [slot, setSlot] = useState(null);
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !carga && !document.fullscreenElement) onFechar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar, carga]);

  // dados (Supabase) e modelos das duas páginas
  useEffect(() => {
    if (!senha) { onFechar(); return undefined; }
    let vivo = true;
    (async () => {
      try {
        const [r, mA, mC] = await Promise.all([obrigacaoLer(senha), modelo('apresentacao'), modelo('central')]);
        if (!vivo) return;
        if (r?.semBanco) { setErro('O banco ainda não tem a Obrigação TUP: rode a migração 017_obrigacao_tup.sql no Supabase.'); setEstado('erro'); return; }
        if (r == null) { esquecer(); onFechar(); return; } // senha não abre mais
        setModelos({ apres: mA, central: mC });
        setInfo(r.atualizado_em ? { arquivo: r.arquivo, em: r.atualizado_em } : null);
        if (!r.central || !r.apresentacao) { setEstado('vazio'); return; }
        if (!cacheDados || cacheDados.em !== r.atualizado_em) {
          cacheDados = { em: r.atualizado_em, apres: r.apresentacao, central: JSON.parse(await descompactar(r.central)) };
        }
        if (!vivo) return;
        window.__OBRIG = { apres: cacheDados.apres, central: cacheDados.central };
        setEstado('pronto');
      } catch (e) { if (vivo) { setErro('Não foi possível carregar: ' + (e.message || e)); setEstado('erro'); } }
    })();
    return () => { vivo = false; };
  }, [senha, versao]); // eslint-disable-line react-hooks/exhaustive-deps

  // avisos vindos de dentro das páginas (links e troca de slide)
  const tratarLink = useCallback((href) => {
    if (/^dashboard-obrigacao-tup\.html/.test(href)) { setQ('?' + (href.split('?')[1] || '')); setModo('central'); }
    else if (/^apresentacao-obrigacao-tup\.html/.test(href)) { const n = (href.split('#')[1] || '').trim(); setH('#' + (n || de.current)); setModo('apres'); }
    else if (/^index\.html/.test(href)) { if (onVoltar) onVoltar(); else onFechar(); }
  }, [onVoltar, onFechar]);
  useEffect(() => {
    const msg = (e) => {
      if (!quadro.current || e.source !== quadro.current.contentWindow || !e.data?.obrig) return;
      if (e.data.obrig === 'slide') de.current = +e.data.n || 1;
      else if (e.data.obrig === 'nav') tratarLink(String(e.data.href || ''));
    };
    addEventListener('message', msg);
    return () => removeEventListener('message', msg);
  }, [tratarLink]);

  const srcDoc = useMemo(() => {
    if (estado !== 'pronto' || !modelos) return '';
    const ponte = '<script>window.__D=parent.__OBRIG&&parent.__OBRIG.' + (modo === 'central' ? 'central' : 'apres') + ';'
      + 'window.__Q=' + JSON.stringify(modo === 'central' ? q : '') + ';window.__H=' + JSON.stringify(modo === 'apres' ? h : '') + ';'
      + 'window.__nav=function(x){parent.postMessage({obrig:"nav",href:String(x)},"*")};'
      + 'window.__slide=function(n){parent.postMessage({obrig:"slide",n:n},"*")};'
      + 'document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");'
      + 'if(!a||a.hasAttribute("download")||/^blob:/.test(a.href))return;e.preventDefault();e.stopImmediatePropagation();__nav(a.getAttribute("href"));},true);'
      + '</script>';
    return (modo === 'central' ? modelos.central : modelos.apres).replace('<!--DADOS-->', ponte);
  }, [estado, modelos, modo, q, h]);

  const irCentral = () => {
    let href = 'dashboard-obrigacao-tup.html?b=overview&de=' + de.current;
    try { href = quadro.current?.contentDocument?.getElementById('goC')?.getAttribute('href') || href; } catch {}
    tratarLink(href);
  };
  const telaCheia = () => { if (document.fullscreenElement) document.exitFullscreen(); else tela.current?.requestFullscreen?.(); };

  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section ref={tela} className="prop-tela acao-tela a2-tela obrig-tela" role="dialog" aria-label="Obrigação TUP">
        {slot && createPortal(
          <>
            {estado === 'pronto' && (modo === 'apres'
              ? <button type="button" className="cta" onClick={irCentral} title="Central: abre a Central neste assunto (tecla C)">{Ico.central}<span className="rotulo">Central</span></button>
              : <button type="button" className="cta" onClick={() => tratarLink('apresentacao-obrigacao-tup.html#' + de.current)} title="Apresentação: volta para o slide de onde você veio">{Ico.apres}<span className="rotulo">Apresentação</span></button>)}
            {estado === 'pronto' && <button type="button" className="cta" onClick={telaCheia} title="Tela cheia (F)">{Ico.tela}<span className="rotulo">Tela cheia</span></button>}
            {(estado === 'pronto' || estado === 'vazio') && <button type="button" className="cta" onClick={() => setCarga(true)} title="Atualizar dados: carregar uma versão nova">{Ico.subir}<span className="rotulo">Atualizar dados</span></button>}
            {onVoltar && <button type="button" className="cta" onClick={onVoltar} title="Voltar ao Painel de Gestão">{Ico.voltar}<span className="rotulo">Painel de Gestão</span></button>}
            <button type="button" className="cta" onClick={() => { esquecer(); onFechar(); }} title="Sair e voltar ao mapa">{Ico.sair}<span className="rotulo">Sair</span></button>
            <button type="button" className="cta fechar-acao" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">{Ico.fechar}</button>
          </>,
          slot,
        )}
        {estado === 'pronto' && <iframe key={modo + q + h} ref={quadro} className="obrig-quadro" title={modo === 'central' ? 'Central de obrigação TUP' : 'Apresentação da obrigação TUP'} srcDoc={srcDoc} allow="fullscreen" allowFullScreen />}
        {estado === 'carregando' && <main className="a2"><p className="a2-note">Carregando a Obrigação TUP…</p></main>}
        {estado === 'erro' && <main className="a2"><p className="a2-note a2-aviso">{erro}</p></main>}
        {estado === 'vazio' && (
          <main className="a2">
            <h2 className="obrig-titulo">Obrigação TUP</h2>
            <p className="a2-note">Ainda não há dados carregados. Clique em <b>Atualizar dados</b> e escolha os dois arquivos da página:
              a apresentação (<i>apresentacao-obrigacao-tup.html</i>) e a Central (<i>dashboard-obrigacao-tup.html</i>).</p>
            <button type="button" className="obrig-btn" onClick={() => setCarga(true)}>Atualizar dados</button>
          </main>
        )}
        {carga && <Carga senha={senha} info={info} onFechar={() => setCarga(false)} onGravou={() => { setCarga(false); cacheDados = null; setEstado('carregando'); setVersao((v) => v + 1); }} />}
      </section>
    </>
  );
}

// Carga dos dados: lê os arquivos .html gerados (ATUALIZAR-CONSOLIDADO) e grava no banco
function Carga({ senha, info, onFechar, onGravou }) {
  const [msg, setMsg] = useState('');
  const [indo, setIndo] = useState(false);
  const enviar = async (arquivos) => {
    if (!arquivos?.length) return;
    setIndo(true); setMsg('Lendo os arquivos…');
    try {
      let apres = null, central = null; const nomes = [];
      for (const f of arquivos) {
        const d = extrairDados(await f.text());
        if (ehCentral(d)) { central = d; nomes.push(f.name); } else if (ehApresentacao(d)) { apres = d; nomes.push(f.name); }
      }
      if (!apres && !central) { setMsg('Nenhum dos arquivos tem os dados da Apresentação ou da Central.'); setIndo(false); return; }
      setMsg('Compactando e enviando…');
      const gz = central ? await compactar(JSON.stringify(central)) : null;
      const r = await obrigacaoGravar(senha, apres, gz, nomes.join(' + '));
      if (!r) { setMsg('Esta senha não pode atualizar os dados.'); setIndo(false); return; }
      setMsg(`Gravado: ${[apres && 'Apresentação', central && `Central (${central.T.length.toLocaleString('pt-BR')} terminais)`].filter(Boolean).join(' e ')}.`);
      setTimeout(onGravou, 900);
    } catch (e) { setMsg('Não foi possível gravar: ' + (e.message || e)); setIndo(false); }
  };
  return (
    <div className="obrig-carga-fundo" onClick={(e) => { if (e.target === e.currentTarget && !indo) onFechar(); }}>
      <div className="a2-gate-box obrig-carga" role="dialog" aria-label="Atualizar dados">
        <div className="gestao-cab"><h2>Atualizar dados</h2><button type="button" className="admin-x" onClick={onFechar} disabled={indo} aria-label="Fechar">×</button></div>
        <p>Escolha os arquivos gerados pela consolidação: <b>apresentacao-obrigacao-tup.html</b> e <b>dashboard-obrigacao-tup.html</b> (pode escolher os dois juntos ou só um).</p>
        {info && <p className="obrig-info">Dados atuais: {info.arquivo || '—'} · carregados em {new Date(info.em).toLocaleString('pt-BR')}</p>}
        <label className={`obrig-arquivo ${indo ? 'off' : ''}`}>
          <input type="file" accept=".html,.htm,text/html" multiple disabled={indo} onChange={(e) => enviar([...e.target.files])} />
          Escolher arquivos…
        </label>
        <div className="a2-gate-err" style={{ color: /Gravado/.test(msg) ? '#86efac' : undefined }}>{msg}</div>
      </div>
    </div>
  );
}
