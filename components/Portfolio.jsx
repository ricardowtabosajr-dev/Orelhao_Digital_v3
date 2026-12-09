'use client';

// Apoio › Portfólio de Soluções: a Mandala 3D do Grupo Método (apresentação de vendas), do jeito que foi aprovada.
// Os arquivos da Mandala ficam em public/portfolio/ SEM alteração (index.html + dist/app.js + assets usados ao rodar);
// para atualizar, copie de novo da pasta do projeto Mandala (dist/app.js, index.html e assets) — não editar aqui.
// Aqui ela só ganha o padrão do sistema: a barra própria dela some e os controles que fazem sentido
// (música, volume, tela cheia) vão para a faixa do topo, junto com Apoio e Fechar. O botão de baixar o
// papel de parede do Windows fica de fora. Cada abertura recarrega a Mandala (regra dela: cada apresentação é uma sessão nova).

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const ESCONDER = '#bar, #dlwp, #dlmodal, body > #fs { display: none !important; }';

const Ico = {
  musica: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M9 18V5l12-2v13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="6" cy="18" r="3" stroke="currentColor" strokeWidth="2" /><circle cx="18" cy="16" r="3" stroke="currentColor" strokeWidth="2" /></svg>,
  menos: <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>,
  mais: <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>,
  tela: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  voltar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  fechar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>,
};

export default function Portfolio({ onVoltar, onFechar }) {
  const tela = useRef(null), quadro = useRef(null);
  const [slot, setSlot] = useState(null);
  const [pronto, setPronto] = useState(false);
  const [som, setSom] = useState({ tocando: false, vol: '' });
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);

  // Esc fecha (quando o foco está fora da Mandala; dentro dela, o Esc fecha o painel aberto, como sempre foi)
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) onFechar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar]);

  const doc = () => { try { return quadro.current?.contentDocument || null; } catch { return null; } };
  const clicar = (sel) => doc()?.querySelector(sel)?.click();

  const aoCarregar = useCallback(() => {
    const d = doc();
    if (!d) return;
    const st = d.createElement('style'); st.textContent = ESCONDER; d.head.appendChild(st);
    const ler = () => {
            setSom({ tocando: !!d.getElementById('music')?.classList.contains('on'), vol: d.getElementById('vnum')?.textContent || '' });
    };
    ler();
    const mo = new MutationObserver(ler);
    ['music', 'vnum'].forEach((id) => { const el = d.getElementById(id); if (el) mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true }); });
    quadro.current._mo?.disconnect(); quadro.current._mo = mo;
    setPronto(true);
    quadro.current.focus();
  }, []);
  useEffect(() => () => quadro.current?._mo?.disconnect(), []);

  const telaCheia = () => { if (document.fullscreenElement) document.exitFullscreen(); else tela.current?.requestFullscreen?.(); };

  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section ref={tela} className="prop-tela pf-tela" role="dialog" aria-label="Portfólio de Soluções">
        {slot && createPortal(
          <>
            {pronto && <>
              <button type="button" className={`cta ${som.tocando ? 'pf-on' : ''}`} onClick={() => clicar('#music')} title="Música ambiente (M)" aria-pressed={som.tocando}>
                {Ico.musica}<span className="rotulo">{som.tocando ? 'Silenciar música' : 'Ligar música'}</span></button>
              <span className="pf-vol" aria-label="Volume da música">
                <button type="button" className="cta" onClick={() => clicar('#vdn')} title="Diminuir volume">{Ico.menos}</button>
                <b>{som.vol}</b>
                <button type="button" className="cta" onClick={() => clicar('#vup')} title="Aumentar volume">{Ico.mais}</button>
              </span>
              <button type="button" className="cta" onClick={telaCheia} title="Tela cheia: para apresentar ao cliente (Esc sai)">{Ico.tela}<span className="rotulo">Tela cheia</span></button>
            </>}
            {onVoltar && <button type="button" className="cta" onClick={onVoltar} title="Voltar ao menu Apoio">{Ico.voltar}<span className="rotulo">Apoio</span></button>}
            <button type="button" className="cta fechar-acao" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">{Ico.fechar}</button>
          </>,
          slot,
        )}
        {!pronto && <p className="a2-note pf-carregando">Carregando o Portfólio de Soluções…</p>}
        <iframe ref={quadro} className="pf-quadro" src="/portfolio/index.html" title="Portfólio de Soluções · Mandala do Grupo Método"
          allow="fullscreen; autoplay" onLoad={aoCarregar} />
      </section>
    </>
  );
}
