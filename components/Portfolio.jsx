'use client';

// Apoio › Portfólio de Soluções: a Mandala 3D do Grupo Método (apresentação de vendas).
// O código da Mandala agora é do sistema (components/mandala: motor.js, data.js, musica.js, diagrama.js, mandala.css);
// fotos, áudios e músicas ficam em public/portfolio/assets. Ela roda dentro desta tela (sem moldura/iframe):
// música, volume, tela cheia, Apoio e Fechar ficam na faixa do topo. Regras aprovadas da Mandala: docs/mandala.md.
// Cada abertura é uma sessão nova (a Mandala é montada do zero e desmontada ao fechar).

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import esqueleto from '@/components/mandala/esqueleto';
import '@/components/mandala/mandala.css';
import { fetchVideosMandala } from '@/lib/supabase';
import { useSenhaEsquecida } from '@/lib/senha';

const Ico = {
  musica: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M9 18V5l12-2v13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="6" cy="18" r="3" stroke="currentColor" strokeWidth="2" /><circle cx="18" cy="16" r="3" stroke="currentColor" strokeWidth="2" /></svg>,
  menos: <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>,
  mais: <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>,
  tela: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  voltar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  fechar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>,
};

// numeros: { orelhoes, municipios, estados } da base (COLR e QR Code); onVerMapa / onGerarProposta / onAbrirRevista: atalhos
// do sistema (Fase 4). revistaAberta: a Revista digital está por cima; a Mandala fica montada (mesma sessão) e não ouve teclas.
export default function Portfolio({ onVoltar, onFechar, numeros = null, onVerMapa, onGerarProposta, onAbrirRevista, revistaAberta = false }) {
  const tela = useRef(null), raiz = useRef(null), motor = useRef(null);
  const [slot, setSlot] = useState(null);
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState('');
  const [sessao, setSessao] = useState(0); // muda para recomeçar a apresentação do zero
  const [som, setSom] = useState({ tocando: false, vol: 70 });
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);
  // em construção: entra com a senha de gestão geral (GestaoEntrada so="geral"); se ela deixar de valer na aba, fecha
  useSenhaEsquecida('gestaoSenha', () => onFechar?.());
  useSenhaEsquecida('portfolioSenha', () => onFechar?.()); // 18/12: senha só do Portfólio (perfil 'portfolio')
  // vídeos oficiais dos painéis (migração 021; enviados em Gestão › Vídeos da Mandala). Sem eles, cada painel fica só com a foto.
  const videos = useRef({});
  const ext = useRef({});
  ext.current = { numeros, onVerMapa, onGerarProposta, onAbrirRevista, revistaAberta };
  useEffect(() => { fetchVideosMandala().then((v) => { videos.current = v; }).catch(() => {}); }, [sessao]);

  const telaCheia = useCallback(() => { if (document.fullscreenElement) document.exitFullscreen(); else tela.current?.requestFullscreen?.(); }, []);
  // 16/12: no computador o Portfólio já abre em tela cheia (logo depois da senha ou do clique em Apoio › Portfólio).
  // O navegador só deixa entrar em tela cheia logo após um clique/tecla; se não deixar, abre normal e o botão continua lá.
  // Celular e tablet ficam como antes (a Mandala já esconde o botão de tela cheia neles).
  useEffect(() => {
    const movel = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (movel || document.fullscreenElement || !tela.current?.requestFullscreen) return;
    tela.current.requestFullscreen().catch(() => {});
  }, []);

  // monta a Mandala; desmonta ao fechar (para o desenho, a música e a narração)
  useEffect(() => {
    const el = raiz.current;
    if (!el) return undefined;
    let vivo = true;
    el.innerHTML = esqueleto;
    setPronto(false);
    import('@/components/mandala/motor').then(({ iniciarMandala }) => {
      if (!vivo) return;
      motor.current = iniciarMandala(el, {
        telaCheia,
        reiniciar: () => setSessao((k) => k + 1),
        aoMudarSom: (x) => { if (vivo) setSom(x); },
        video: (painel) => videos.current[painel] || [],
        numeros: () => ext.current.numeros,
        verMapa: onVerMapa ? () => ext.current.onVerMapa?.() : null,
        gerarProposta: onGerarProposta ? () => ext.current.onGerarProposta?.() : null,
        abrirRevista: onAbrirRevista ? () => { if (document.fullscreenElement) document.exitFullscreen(); ext.current.onAbrirRevista?.(); } : null, // a revista abre fora da tela cheia da Mandala
        pausado: () => ext.current.revistaAberta,
      });
      setSom(motor.current.som());
      setPronto(true);
    }).catch((e) => { if (vivo) setErro('Não foi possível abrir o Portfólio: ' + (e?.message || e)); });
    return () => { vivo = false; motor.current?.destruir(); motor.current = null; el.innerHTML = ''; };
  }, [sessao, telaCheia]);

  // Esc: com painel ou foto aberta, quem fecha é a Mandala; sem nada aberto, fecha a tela
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !ext.current.revistaAberta && !document.fullscreenElement && !motor.current?.painelAberto()) onFechar(); };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [onFechar]);

  const c = () => motor.current?.controles;
  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section ref={tela} className="prop-tela pf-tela" role="dialog" aria-label="Portfólio de Soluções">
        {slot && createPortal(
          <>
            {pronto && <>
              <button type="button" className={`cta ${som.tocando ? 'pf-on' : ''}`} onClick={() => c()?.musica()} title="Música ambiente (M)" aria-pressed={som.tocando}>
                {Ico.musica}<span className="rotulo">{som.tocando ? 'Silenciar música' : 'Ligar música'}</span></button>
              <span className="pf-vol" aria-label="Volume da música">
                <button type="button" className="cta" onClick={() => c()?.menos()} title="Diminuir volume">{Ico.menos}</button>
                <b>{som.vol}</b>
                <button type="button" className="cta" onClick={() => c()?.mais()} title="Aumentar volume">{Ico.mais}</button>
              </span>
              <button type="button" className="cta" onClick={telaCheia} title="Tela cheia: para apresentar ao cliente (Esc sai)">{Ico.tela}<span className="rotulo">Tela cheia</span></button>
            </>}
            {onVoltar && <button type="button" className="cta" onClick={onVoltar} title="Voltar ao menu Apoio">{Ico.voltar}<span className="rotulo">Apoio</span></button>}
            <button type="button" className="cta fechar-acao" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)">{Ico.fechar}</button>
          </>,
          slot,
        )}
        <div className="pf-quadro">
          <div ref={raiz} key={sessao} className="mandala" />
          {!pronto && <p className="a2-note pf-carregando">{erro || 'Carregando o Portfólio de Soluções…'}</p>}
        </div>
      </section>
    </>
  );
}
