'use client';

// Revista digital e Guia de Uso (menu Apoio), sem WebGL: folhear como revista de papel.
// Cada "folha" tem frente e verso e gira em 3D em torno da lombada. Arrastar com o dedo/mouse leva a folha junto;
// clique na página da direita/esquerda vira; setas do teclado também. Tela larga: duas páginas (revista aberta);
// tela estreita (celular em pé): uma página por vez. As páginas são imagens em public/revista (p01.webp…, m01.webp = miniatura).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const RAZAO = 1400 / 1964; // largura / altura de uma página
const nn = (i) => String(i).padStart(2, '0');
// Livros que abrem neste leitor: imagens em public/<pasta> (p01.webp… e miniaturas m01.webp…), sempre em número par
const livro = (pasta, total, titulo, sub, nome) => ({
  total, titulo, sub, nome,
  pag: Array.from({ length: total }, (_, i) => `/${pasta}/p${nn(i + 1)}.webp`),
  mini: Array.from({ length: total }, (_, i) => `/${pasta}/m${nn(i + 1)}.webp`),
});
export const LIVROS = {
  revista: livro('revista', 16, 'Cidades Conectadas e Inteligentes', 'Grupo Método · 2026', 'Revista digital'),
  guia: livro('guia', 20, 'Guia de Uso', 'Do mapa ao Ploomes · passo a passo', 'Guia de Uso'),
};
const DURACAO = 750;

export const Ico = {
  ant: <svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  prox: <svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  grade: <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><rect x="3" y="4" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" /><rect x="14" y="4" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" /><rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" /><rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" /></svg>,
  lupa: <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="2" /><path d="M15.5 15.5 21 21M8 10.5h5M10.5 8v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  tela: <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  x: <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>,
};

export default function Revista({ extras = null, livro: lv = LIVROS.revista }) {
  const { total: TOTAL, pag: PAG, mini: MINI } = lv;
  const palcoRef = useRef(null);
  const raizRef = useRef(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const duplo = tam.w > 0 && tam.w >= 640 && tam.w / tam.h > 0.95;
  const N = duplo ? TOTAL / 2 : TOTAL; // número de folhas
  // folha k: frente/verso (índices de página, 0 = página 1). No modo simples o verso é papel em branco.
  const folhas = useMemo(() => Array.from({ length: N }, (_, k) => (duplo ? { f: 2 * k, v: 2 * k + 1 } : { f: k, v: null })), [N, duplo]);

  const [v, setV] = useState(0); // folhas já viradas
  const [anim, setAnim] = useState({}); // folha -> atraso (ms) enquanto gira
  const [arraste, setArraste] = useState(null); // { k, ang }
  const [espiar, setEspiar] = useState(null); // 'frente' | 'tras'
  const [miniaturas, setMiniaturas] = useState(false);
  const [zoom, setZoom] = useState(null); // índice da página ampliada
  const vRef = useRef(v); vRef.current = v;
  const modoRef = useRef(duplo);

  // tamanho disponível
  useEffect(() => {
    const el = palcoRef.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setTam({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  // ao trocar de modo (girar o celular, redimensionar), continua na mesma página
  useEffect(() => {
    if (modoRef.current === duplo) return;
    const pag = modoRef.current ? Math.max(0, 2 * vRef.current - 1) : vRef.current; // índice da página que estava à vista
    modoRef.current = duplo;
    setAnim({}); setArraste(null);
    setV(duplo ? Math.ceil(pag / 2) : pag);
  }, [duplo]);

  const pagW = tam.w ? Math.floor(duplo ? Math.min(tam.w / 2, tam.h * RAZAO) : Math.min(tam.w, tam.h * RAZAO)) : 0;
  const pagH = Math.floor(pagW / RAZAO);

  const irPara = useCallback((alvo, { animar = true } = {}) => {
    alvo = Math.max(0, Math.min(N, alvo));
    const atual = vRef.current;
    if (alvo === atual) return;
    const mexe = {};
    const [de, ate] = alvo > atual ? [atual, alvo] : [alvo, atual];
    const ordem = [];
    for (let k = de; k < ate; k++) ordem.push(k);
    if (alvo < atual) ordem.reverse();
    ordem.forEach((k, i) => { mexe[k] = animar ? Math.min(i * 70, 600) : 0; });
    setAnim((a) => ({ ...a, ...mexe }));
    setV(alvo);
  }, [N]);

  const fimGiro = (k) => setAnim((a) => { if (!(k in a)) return a; const b = { ...a }; delete b[k]; return b; });
  // segurança: limpa animações que não avisaram o fim
  useEffect(() => {
    if (!Object.keys(anim).length) return;
    const t = setTimeout(() => setAnim({}), DURACAO + 900);
    return () => clearTimeout(t);
  }, [anim]);

  // teclado
  useEffect(() => {
    const tecla = (e) => {
      if (zoom != null) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); irPara(vRef.current + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); irPara(vRef.current - 1); }
      else if (e.key === 'Home') irPara(0);
      else if (e.key === 'End') irPara(N);
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [irPara, N, zoom]);

  // arrastar: segura a folha e ela acompanha o dedo; solta e ela termina de virar (ou volta)
  const toque = useRef(null);
  const arrRef = useRef(null);
  const livroRef = useRef(null);
  const onDown = (e) => {
    if (e.button && e.button !== 0) return;
    const r = livroRef.current.getBoundingClientRect();
    toque.current = { x0: e.clientX, t0: performance.now(), dir: 0, r, id: e.pointerId, ultX: e.clientX, ultT: performance.now(), vel: 0 };
  };
  const onMove = (e) => {
    const t = toque.current;
    if (!t) { // sem segurar: a ponta da página "levanta" quando o mouse chega perto da borda
      if (e.pointerType !== 'mouse' || !livroRef.current) return;
      const r = livroRef.current.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      setEspiar(x > 0.9 && vRef.current < N ? 'frente' : duplo && x < 0.1 && vRef.current > 0 ? 'tras' : null);
      return;
    }
    const dx = e.clientX - t.x0;
    const agora = performance.now();
    t.vel = (e.clientX - t.ultX) / Math.max(1, agora - t.ultT); t.ultX = e.clientX; t.ultT = agora;
    if (!t.dir) {
      if (Math.abs(dx) < 8) return;
      t.dir = dx < 0 ? 1 : -1; // 1 = avançar
      if ((t.dir === 1 && vRef.current >= N) || (t.dir === -1 && vRef.current <= 0)) { t.dir = 2; return; }
      try { livroRef.current.setPointerCapture(t.id); } catch {}
      setEspiar(null);
    }
    if (t.dir === 2) return;
    const curso = duplo ? pagW * 1.4 : pagW * 0.9;
    const p = Math.max(0, Math.min(1, (t.dir === 1 ? -dx : dx) / curso));
    const k = t.dir === 1 ? vRef.current : vRef.current - 1;
    arrRef.current = { k, ang: t.dir === 1 ? -180 * p : -180 + 180 * p, p };
    setArraste(arrRef.current);
  };
  const onUp = (e) => {
    const t = toque.current; toque.current = null;
    if (!t) return;
    if (!t.dir) { // foi um clique: lado direito avança, esquerdo volta
      const x = (e.clientX - t.r.left) / t.r.width;
      if (duplo) {
        // com a capa (v=0) ou contracapa (v=N) o livro está deslocado; a lombada fica no meio de qualquer jeito
        if (x >= 0.5) irPara(vRef.current + 1); else irPara(vRef.current - 1);
      } else if (x >= 0.35) irPara(vRef.current + 1); else irPara(vRef.current - 1);
      return;
    }
    if (t.dir === 2) return;
    const a = arrRef.current; arrRef.current = null;
    setArraste(null);
    if (!a) return;
    const rapido = t.dir === 1 ? t.vel < -0.45 : t.vel > 0.45;
    setAnim((m) => ({ ...m, [a.k]: 0 }));
    if (a.p > 0.35 || rapido) { setV(t.dir === 1 ? a.k + 1 : a.k); }
  };

  // tela cheia
  const [cheia, setCheia] = useState(false);
  useEffect(() => {
    const f = () => setCheia(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  const alternarTela = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else raizRef.current?.requestFullscreen?.().catch(() => {});
  };

  // ampliar: Esc fecha a lupa antes de fechar o painel
  useEffect(() => {
    if (zoom == null) return;
    const tecla = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); setZoom(null); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setZoom((z) => Math.min(TOTAL - 1, z + 1)); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setZoom((z) => Math.max(0, z - 1)); }
    };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [zoom]);
  const fecharZoom = () => {
    // volta a revista para onde está a página que estava ampliada
    const z = zoom; setZoom(null);
    irPara(duplo ? Math.ceil(z / 2) : z, { animar: true });
  };

  // páginas à vista agora (índices)
  const vistas = duplo ? [2 * v - 1, 2 * v].filter((i) => i >= 0 && i < TOTAL) : [v].filter((i) => i < TOTAL);
  const rotulo = duplo
    ? (v === 0 ? 'Capa' : v === N ? 'Contracapa' : `Páginas ${2 * v} e ${2 * v + 1}`)
    : `Página ${Math.min(v + 1, TOTAL)}`;
  const desloc = duplo ? (v === 0 ? -pagW / 2 : v === N ? pagW / 2 : 0) : 0;

  const angulo = (k) => {
    if (arraste && arraste.k === k) return arraste.ang;
    const virada = k < v;
    if (!virada && k === v && espiar === 'frente') return -14;
    if (virada && k === v - 1 && espiar === 'tras') return -166;
    return virada ? -180 : 0;
  };

  return (
    <div ref={raizRef} className={`rv ${cheia ? 'rv-cheia' : ''}`}>
      <div className="rv-topo">
        <div className="rv-titulo"><b>{lv.titulo}</b><small>{lv.sub}</small></div>
        <div className="rv-acoes">
          <button type="button" className={`rv-bt ${miniaturas ? 'on' : ''}`} onClick={() => setMiniaturas((x) => !x)} title="Todas as páginas">{Ico.grade}<span>Páginas</span></button>
          <button type="button" className="rv-bt" onClick={() => setZoom(vistas[0] ?? 0)} title="Ampliar para ler">{Ico.lupa}<span>Ampliar</span></button>
          <button type="button" className="rv-bt" onClick={alternarTela} title={cheia ? 'Sair da tela cheia' : 'Tela cheia'}>{Ico.tela}</button>
          {extras}
        </div>
      </div>

      <div className="rv-palco" ref={palcoRef}>
        {pagW > 0 && (
          <div ref={livroRef} className={`rv-livro ${duplo ? 'duplo' : 'simples'}`}
            style={{ width: duplo ? pagW * 2 : pagW, height: pagH, transform: `translateX(${desloc}px)` }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { toque.current = null; arrRef.current = null; setArraste(null); }}
            onPointerLeave={() => { if (!toque.current) setEspiar(null); }}>
            <div className="rv-sombra-livro" style={{ left: duplo ? (v === 0 ? '50%' : 0) : 0, right: duplo && v === N ? '50%' : 0 }} />
            {folhas.map((fo, k) => {
              const virada = k < v;
              const girando = k in anim || (arraste && arraste.k === k);
              const ang = angulo(k);
              const escondida = !duplo && virada && !girando; // no celular a folha virada sai de cena
              const z = girando ? 200 + k : virada ? 1 + k : 100 - k;
              const ladoAng = Math.abs(Math.sin((ang * Math.PI) / 180)); // 0 deitada, 1 em pé
              return (
                <div key={`${duplo}-${k}`} className={`rv-folha ${girando && !arraste ? 'gira' : ''} ${arraste && arraste.k === k ? 'arrasta' : ''}`}
                  style={{ left: duplo ? pagW : 0, width: pagW, height: pagH, zIndex: z, transform: `perspective(${pagW * 7}px) rotateY(${ang}deg)`,
                    transitionDelay: `${anim[k] || 0}ms`, visibility: escondida ? 'hidden' : 'visible' }}
                  onTransitionEnd={(e) => { if (e.propertyName === 'transform') fimGiro(k); }}>
                  <div className="rv-face rv-frente">
                    <img src={PAG[fo.f]} alt={`Página ${fo.f + 1}`} draggable={false} loading={k < 3 ? 'eager' : 'lazy'} decoding="async" />
                    <i className="rv-dobra" />
                    <i className="rv-luz" style={{ opacity: girando ? ladoAng * 0.55 : 0 }} />
                  </div>
                  <div className="rv-face rv-verso">
                    {fo.v != null ? <img src={PAG[fo.v]} alt={`Página ${fo.v + 1}`} draggable={false} loading="lazy" decoding="async" /> : <div className="rv-papel" />}
                    <i className="rv-dobra" />
                    <i className="rv-luz" style={{ opacity: girando ? ladoAng * 0.35 : 0 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <button type="button" className="rv-seta ant" onClick={() => irPara(v - 1)} disabled={v === 0} aria-label="Página anterior">{Ico.ant}</button>
        <button type="button" className="rv-seta prox" onClick={() => irPara(v + 1)} disabled={v >= N} aria-label="Próxima página">{Ico.prox}</button>
      </div>

      <div className="rv-rodape">
        <span className="rv-rotulo">{rotulo}</span>
        <span className="rv-dica">{duplo ? 'Arraste a ponta da página, clique nela ou use as setas do teclado' : 'Deslize para o lado ou toque na página'}</span>
      </div>

      {miniaturas && (
        <div className="rv-miniaturas" onClick={(e) => { if (e.target === e.currentTarget) setMiniaturas(false); }}>
          <div className="rv-mini-caixa">
            <div className="rv-mini-topo"><b>Todas as páginas</b><button type="button" className="rv-bt" onClick={() => setMiniaturas(false)} aria-label="Fechar">{Ico.x}</button></div>
            <div className="rv-mini-grade">
              {MINI.map((src, i) => (
                <button key={i} type="button" className={`rv-mini ${vistas.includes(i) ? 'on' : ''}`}
                  onClick={() => { setMiniaturas(false); irPara(duplo ? Math.ceil(i / 2) : i); }}>
                  <img src={src} alt="" draggable={false} /><span>{i === 0 ? 'Capa' : i === TOTAL - 1 ? 'Contracapa' : i + 1}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {zoom != null && (
        <div className="rv-zoom" onClick={(e) => { if (e.target === e.currentTarget) fecharZoom(); }}>
          <div className="rv-zoom-barra">
            <button type="button" className="rv-bt" onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0}>{Ico.ant}</button>
            <span>Página {zoom + 1} de {TOTAL}</span>
            <button type="button" className="rv-bt" onClick={() => setZoom((z) => Math.min(TOTAL - 1, z + 1))} disabled={zoom === TOTAL - 1}>{Ico.prox}</button>
            <button type="button" className="rv-bt" onClick={fecharZoom} aria-label="Fechar ampliação">{Ico.x}<span>Fechar</span></button>
          </div>
          <div className="rv-zoom-rolagem" onClick={(e) => { if (e.target === e.currentTarget) fecharZoom(); }}>
            <img key={zoom} src={PAG[zoom]} alt={`Página ${zoom + 1}`} draggable={false} />
          </div>
        </div>
      )}
    </div>
  );
}
