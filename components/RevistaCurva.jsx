'use client';

// Revista 3D (menu Administração): abre por cima do mapa, com papel curvo.
// A virada é desenhada em WebGL (lib/folhear.js): a folha enverga seguindo o dedo/mouse.
// Sem WebGL no aparelho, abre a revista de antes (components/Revista.jsx).

import { useEffect, useRef, useState } from 'react';
import Revista, { TOTAL, PAG, MINI, Ico } from '@/components/Revista';
import { Folhear } from '@/lib/folhear';

export default function RevistaCurva({ extras = null }) {
  const raizRef = useRef(null), palcoRef = useRef(null), cvRef = useRef(null), motorRef = useRef(null);
  const [info, setInfo] = useState({ v: 0, duplo: true, max: TOTAL / 2 });
  const [semGL, setSemGL] = useState(false);
  const [miniaturas, setMiniaturas] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [cheia, setCheia] = useState(false);

  useEffect(() => {
    let m;
    try { m = new Folhear(cvRef.current, { urls: PAG, minis: MINI, aoMudar: setInfo }); }
    catch (e) { console.warn('Revista 3D indisponível, usando a revista simples:', e?.message); setSemGL(true); return; }
    motorRef.current = m;
    const el = palcoRef.current;
    const ro = new ResizeObserver(([e]) => m.redimensionar(e.contentRect.width, e.contentRect.height));
    ro.observe(el);
    return () => { ro.disconnect(); m.destruir(); motorRef.current = null; };
  }, []);

  useEffect(() => {
    const tecla = (e) => {
      const m = motorRef.current; if (!m || zoom != null) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); m.virar(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); m.virar(-1); }
      else if (e.key === 'Home') m.irPara(0);
      else if (e.key === 'End') m.irPara(m.maxV);
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [zoom]);

  useEffect(() => {
    const f = () => setCheia(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  const alternarTela = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else raizRef.current?.closest('section')?.requestFullscreen?.().catch(() => {});
  };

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

  if (semGL) return <Revista extras={extras} />;

  const { v, duplo, max } = info;
  const vistas = duplo ? [2 * v - 1, 2 * v].filter((i) => i >= 0 && i < TOTAL) : [v];
  const paraPagina = (i) => (duplo ? Math.ceil(i / 2) : i);
  const rotulo = duplo ? (v === 0 ? 'Capa' : v === max ? 'Contracapa' : `Páginas ${2 * v} e ${2 * v + 1}`) : `Página ${v + 1}`;
  const fecharZoom = () => { const z = zoom; setZoom(null); motorRef.current?.irPara(paraPagina(z)); };

  const ponto = (e) => { const r = cvRef.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  return (
    <div ref={raizRef} className={`rv ${cheia ? 'rv-cheia' : ''}`}>
      <div className="rv-topo">
        <div className="rv-titulo"><b>Cidades Conectadas e Inteligentes</b><small>Grupo Método · 2026</small></div>
        <div className="rv-acoes">
          <button type="button" className={`rv-bt ${miniaturas ? 'on' : ''}`} onClick={() => setMiniaturas((x) => !x)} title="Todas as páginas">{Ico.grade}<span>Páginas</span></button>
          <button type="button" className="rv-bt" onClick={() => setZoom(vistas[0] ?? 0)} title="Ampliar para ler">{Ico.lupa}<span>Ampliar</span></button>
          <button type="button" className="rv-bt" onClick={alternarTela} title={cheia ? 'Sair da tela cheia' : 'Tela cheia'}>{Ico.tela}</button>
          {extras}
        </div>
      </div>

      <div className="rv-palco rv-palco-gl" ref={palcoRef}>
        <canvas ref={cvRef} className="rv-canvas"
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); motorRef.current?.inicio(...ponto(e), e.pointerType); }}
          onPointerMove={(e) => motorRef.current?.mover(...ponto(e), e.pointerType)}
          onPointerUp={(e) => motorRef.current?.fim(...ponto(e))}
          onPointerCancel={() => motorRef.current?.cancelar()}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') motorRef.current?.sair(); }} />
        <button type="button" className="rv-seta ant" onClick={() => motorRef.current?.virar(-1)} disabled={v === 0} aria-label="Página anterior">{Ico.ant}</button>
        <button type="button" className="rv-seta prox" onClick={() => motorRef.current?.virar(1)} disabled={v >= max} aria-label="Próxima página">{Ico.prox}</button>
      </div>

      <div className="rv-rodape">
        <span className="rv-rotulo">{rotulo}</span>
        <div className="rv-trilho" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={v}><i style={{ width: `${(v / max) * 100}%` }} /></div>
        <span className="rv-dica">{duplo ? 'Pegue a ponta da página e arraste, ou clique nela' : 'Deslize a página com o dedo ou toque nela'}</span>
      </div>

      {miniaturas && (
        <div className="rv-miniaturas" onClick={(e) => { if (e.target === e.currentTarget) setMiniaturas(false); }}>
          <div className="rv-mini-caixa">
            <div className="rv-mini-topo"><b>Todas as páginas</b><button type="button" className="rv-bt" onClick={() => setMiniaturas(false)} aria-label="Fechar">{Ico.x}</button></div>
            <div className="rv-mini-grade">
              {MINI.map((src, i) => (
                <button key={i} type="button" className={`rv-mini ${vistas.includes(i) ? 'on' : ''}`}
                  onClick={() => { setMiniaturas(false); motorRef.current?.irPara(paraPagina(i)); }}>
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

// Tela por cima de tudo (mapa, estados, topo): Voltar leva ao menu Administração; Fechar (ou Esc) volta ao mapa
export function RevistaSobreposta({ onVoltar, onFechar }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) onFechar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar]);
  const extras = (
    <>
      <span className="rv-sep" />
      {onVoltar && <button type="button" className="rv-bt" onClick={onVoltar} title="Voltar ao menu Apoio">{Ico.ant}<span>Voltar</span></button>}
      <button type="button" className="rv-bt rv-fechar" onClick={onFechar} aria-label="Fechar a revista" title="Fechar (Esc)">{Ico.x}</button>
    </>
  );
  return (
    <>
      <div className="rv-sobre-fundo" onClick={onFechar} />
      <section className="rv-sobre" role="dialog" aria-modal="true" aria-label="Revista digital">
        <RevistaCurva extras={extras} />
      </section>
    </>
  );
}
