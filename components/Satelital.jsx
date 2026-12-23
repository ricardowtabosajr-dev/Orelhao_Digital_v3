'use client';

// Painel de Gestão › Método Satelital (20/12/2026): sistema de vendas da antena satelital (Mini X e Standard,
// com telefone e Webex), trazido do projeto Starlink-Vendas. A lógica de venda é a mesma do projeto original
// (components/satelital/venda.js e oferta.js); aqui ela roda dentro da tela do sistema:
//   - mapa de satélite do sistema (MapLibre + Esri), com Ruas e Escuro;
//   - preços, regras e propostas emitidas no banco, em tabelas próprias (migração 023), com a senha de gestão;
//   - logo, site e redes do cliente pela rota /api/satelital/logo; proposta Word gerada no navegador.
// Sem a migração 023 a tela funciona com os preços de exemplo, mas nada fica gravado (aviso no alto).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { tileEsri } from '@/lib/esri';
import { useSenhaGestao, SESSAO_GESTAO } from '@/components/GestaoGeral';
import { satelitalLer, satelitalGravar, satelitalRegistrar, satelitalPropostas, satelitalAprovar, satelitalRecusar, satelitalHistorico, consultorRegionalLer } from '@/lib/supabase';
import '@/components/satelital/satelital.css';
import SwapColr from '@/components/satelital/SwapColr';
import PainelDiretoria, { propostasUnicas } from '@/components/satelital/PainelDiretoria';

if (typeof window !== 'undefined' && !globalThis.__protocoloEsri) { maplibregl.addProtocol('esri', tileEsri); globalThis.__protocoloEsri = true; }

const BRASIL = { center: [-51.9, -14.2], zoom: 3.4 };
const ESTILO = {
  version: 8,
  sources: {
    sat: { type: 'raster', tileSize: 256, maxzoom: 18, attribution: 'Imagens © Esri, Maxar, Earthstar Geographics',
      tiles: ['esri://server.arcgisonline.com/{z}/{y}/{x}', 'esri://services.arcgisonline.com/{z}/{y}/{x}'] },
    rua: { type: 'raster', tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'] },
    esc: { type: 'raster', tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap, © CARTO', tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', 'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'] },
  },
  layers: [
    { id: 'sat', type: 'raster', source: 'sat' },
    { id: 'rua', type: 'raster', source: 'rua', layout: { visibility: 'none' } },
    { id: 'esc', type: 'raster', source: 'esc', layout: { visibility: 'none' } },
  ],
};
const MODOS = [['sat', 'Satélite'], ['rua', 'Ruas'], ['esc', 'Escuro']];

const APOIO = [
  { id: 'comp', nome: 'Composição', desc: 'Valor de cada item e composição do preço dos planos',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="10" y="9" width="36" height="46" rx="4" fill="#fff" />
        <rect x="16" y="16" width="24" height="8" rx="2" fill="#e8e8e8" /><rect x="29" y="18.5" width="9" height="3" rx="1.5" fill="#2a8a8e" />
        <rect x="16" y="30" width="6" height="5" rx="1.2" fill="#89ccd0" /><rect x="25" y="30" width="6" height="5" rx="1.2" fill="#89ccd0" /><rect x="34" y="30" width="6" height="5" rx="1.2" fill="#89ccd0" />
        <rect x="16" y="39" width="6" height="5" rx="1.2" fill="#929497" /><rect x="25" y="39" width="6" height="5" rx="1.2" fill="#929497" /><rect x="34" y="39" width="6" height="12" rx="1.2" fill="#2a8a8e" />
        <circle cx="48" cy="46" r="9" fill="#2a8a8e" /><path d="M48 40.5v11M45 43.2h4.2a1.8 1.8 0 0 1 0 3.6h-2.4a1.8 1.8 0 0 0 0 3.6H51" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ) },
  { id: 'dir', nome: 'Diretoria', desc: 'Painel da diretoria: propostas, valores, consultores e estados', banco: true,
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="8" y="12" width="48" height="36" rx="4" fill="#fff" />
        <path d="M17 38a15 15 0 0 1 30 0" stroke="#e8e8e8" strokeWidth="5" strokeLinecap="round" />
        <path d="M17 38a15 15 0 0 1 19-14.4" stroke="#89ccd0" strokeWidth="5" strokeLinecap="round" />
        <path d="M32 38l7-9" stroke="#2a8a8e" strokeWidth="3" strokeLinecap="round" /><circle cx="32" cy="38" r="3" fill="#2a8a8e" />
        <rect x="22" y="50" width="20" height="4" rx="2" fill="#929497" />
      </svg>
    ) },
  { id: 'swap', nome: 'Swap COLR', desc: 'Swap COLR: orelhões COLR com tráfego no mapa, Street View, marcação e ISPs',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M14 28a18 18 0 0 1 36 0v4H14Z" fill="#fff" />
        <rect x="29" y="32" width="6" height="22" rx="1.5" fill="#929497" />
        <rect x="23" y="34" width="18" height="12" rx="2.5" fill="#e8e8e8" /><rect x="27" y="37" width="10" height="3" rx="1.5" fill="#2a8a8e" />
        <rect x="22" y="54" width="20" height="3.5" rx="1.75" fill="#929497" />
        <path d="M46 10a8 8 0 0 1 6 6M45 4a14 14 0 0 1 12 11" stroke="#89ccd0" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ) },
];

const Ico = {
  tabela: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="2" /><path d="M3.5 9.5h17M9.5 9.5v10" stroke="currentColor" strokeWidth="2" /></svg>,
  comp: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 3v18M7 7h7.5a3 3 0 0 1 0 6h-5a3 3 0 0 0 0 6H17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  valores: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  proposta: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M7 3h7l5 5v13H7z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M10 13h6M10 17h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  tela: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  voltar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  sair: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  painel: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 15a8 8 0 0 1 16 0M12 15l4-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><circle cx="12" cy="15" r="1.6" fill="currentColor" /><path d="M4 19h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  apoio: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.6" stroke="currentColor" strokeWidth="2" /></svg>,
  orelhao: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 10a6 6 0 0 1 12 0v10H6z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M10 12.5h4v3h-4zM12 4V2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>,
  fechar: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>,
};

const brlMapa = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const escHtml = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Propostas com localização viram pontos no mapa da tela inicial
function pontosPropostas(lista) {
  return {
    type: 'FeatureCollection',
    features: propostasUnicas(lista).filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)) && p.lat !== null && p.lon !== null)
      .map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [Number(p.lon), Number(p.lat)] },
        properties: { cliente: p.cliente || '', cidade: (p.municipio || '') + (p.uf ? '/' + p.uf : ''), total: Number(p.total) || 0, consultor: p.consultor || '', numero: String(p.numero || '') } })),
  };
}

const limpoArq = (x) => String(x || '').replace(/[\\/:*?"<>|]+/g, ' ').trim();
function baixar(blob, nome) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

export default function Satelital({ onVoltar, onFechar, onTitulo }) {
  const [senha, erroAcesso] = useSenhaGestao(onFechar);
  const tela = useRef(null), palco = useRef(null), painel = useRef(null), mapaEl = useRef(null);
  const mapa = useRef(null), marca = useRef(null), venda = useRef(null), oferta = useRef(null);
  const [slot, setSlot] = useState(null);
  const [config, setConfig] = useState(null); // { valores, semBanco }
  const [aviso, setAviso] = useState('');
  const [modo, setModo] = useState('sat');
  const [info, setInfo] = useState('');
  const [estado, setEstado] = useState({ svp: false, svf: false, ofe: false });
  const [lista, setLista] = useState([]); // propostas gravadas (painel da diretoria e pontos do mapa)
  const [dirAberto, setDirAberto] = useState(false);
  const dirRef = useRef(false); dirRef.current = dirAberto;
  // Orelhões (22/12/2026): teste de ligação dos orelhões ativos; os testados aparecem no mapa
  const [orlAberto, setOrlAberto] = useState(false);
  const orlRef = useRef(false); orlRef.current = orlAberto;
  // Apoio (22/12/2026): Composição, Diretoria e Orelhões saem da barra e ficam neste painel, igual ao Apoio do Orelhão Digital
  const [apoio, setApoio] = useState(false);
  const apoioRef = useRef(false); apoioRef.current = apoio;
  // Swap COLR (22/12/2026): troca de orelhões ativos pela antena; mesma visão da venda (mapa + cartão do CNPJ), bases próprias
  const [swap, setSwap] = useState(false);
  const swapRef = useRef(false); swapRef.current = swap;
  useEffect(() => { onTitulo?.(swap ? 'Swap COLR' : null); }, [swap, onTitulo]);
  useEffect(() => () => onTitulo?.(null), [onTitulo]);
  const [tups, setTups] = useState([]);
  const carregarLista = useCallback(() => (config?.semBanco ? Promise.reject(new Error('banco ainda não configurado (migração 023)'))
    : satelitalPropostas(senha).then((r) => { const l = r?.lista || []; setLista(l); return l; })), [senha, config]);
  useEffect(() => { if (senha && config && !config.semBanco) carregarLista().catch(() => {}); }, [senha, config, carregarLista]);
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);

  // preços e regras gravados (migração 023)
  useEffect(() => {
    if (!senha) return;
    let vivo = true;
    satelitalLer(senha).then((r) => { if (vivo) setConfig({ valores: r?.config || {}, semBanco: false }); })
      .catch((e) => {
        if (!vivo) return;
        if (e?.senha || e?.bloqueado) { onFechar(); return; }
        setConfig({ valores: {}, semBanco: true });
        setAviso(e?.semBanco ? 'Banco do Método Satelital ainda não configurado (migração 023): a tela usa os preços de exemplo e nada fica gravado.' : 'Não foi possível ler os preços gravados (' + (e?.message || e) + '): usando os preços de exemplo.');
      });
    return () => { vivo = false; };
  }, [senha]); // eslint-disable-line react-hooks/exhaustive-deps

  // mapa de satélite
  useEffect(() => {
    if (!mapaEl.current || mapa.current) return undefined;
    const m = new maplibregl.Map({ container: mapaEl.current, style: ESTILO, ...BRASIL, attributionControl: { compact: true }, dragRotate: false });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-left');
    mapa.current = m;
    return () => { marca.current?.remove(); m.remove(); mapa.current = null; };
  }, []);
  useEffect(() => {
    const m = mapa.current; if (!m) return;
    const aplica = () => MODOS.forEach(([id]) => m.setLayoutProperty(id, 'visibility', id === modo ? 'visible' : 'none'));
    if (m.isStyleLoaded()) aplica(); else m.once('load', aplica);
  }, [modo]);

  useEffect(() => {
    const m = mapa.current; if (!m) return undefined;
    const dados = pontosPropostas(lista);
    let pop = null;
    const aplica = () => {
      const fonte = m.getSource('propostas');
      if (fonte) { fonte.setData(dados); return; }
      m.addSource('propostas', { type: 'geojson', data: dados });
      m.addLayer({ id: 'propostas-halo', type: 'circle', source: 'propostas', paint: { 'circle-radius': 15, 'circle-color': '#2a8a8e', 'circle-opacity': 0.28, 'circle-blur': 0.4 } });
      m.addLayer({ id: 'propostas', type: 'circle', source: 'propostas', paint: { 'circle-radius': 6.5, 'circle-color': '#89ccd0', 'circle-stroke-width': 2, 'circle-stroke-color': '#060d18' } });
      m.on('mouseenter', 'propostas', () => { m.getCanvas().style.cursor = 'pointer'; });
      m.on('mouseleave', 'propostas', () => { m.getCanvas().style.cursor = ''; });
      m.on('click', 'propostas', (e) => {
        const f = e.features?.[0]; if (!f) return; const q = f.properties;
        pop?.remove();
        pop = new maplibregl.Popup({ closeButton: false, className: 'sat-pop', offset: 12 }).setLngLat(f.geometry.coordinates)
          .setHTML(`<b>${escHtml(q.cliente)}</b><span>${escHtml(q.cidade)} · Nº ${escHtml(q.numero)}</span><em>${brlMapa(q.total)}/mês</em>${q.consultor ? `<small>${escHtml(q.consultor)}</small>` : ''}`).addTo(m);
      });
    };
    if (m.isStyleLoaded()) aplica(); else m.once('load', aplica);
    return () => { pop?.remove(); };
  }, [lista]);
  const noMapa = useMemo(() => pontosPropostas(lista).features.length, [lista]);
  useEffect(() => {
    const m = mapa.current; if (!m) return;
    const dados = { type: 'FeatureCollection', features: tups.map((t) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [t.lng, t.lat] }, properties: { grupo: t.grupo, nome: t.nome } })) };
    const aplica = () => {
      const fonte = m.getSource('tups');
      if (fonte) { fonte.setData(dados); return; }
      m.addSource('tups', { type: 'geojson', data: dados });
      m.addLayer({ id: 'tups', type: 'circle', source: 'tups', paint: {
        'circle-radius': 4.5, 'circle-stroke-width': 1.2, 'circle-stroke-color': '#060d18',
        'circle-color': ['match', ['get', 'grupo'], 'ativo', '#89ccd0', 'inexistente', '#929497', '#e8e8e8'] } }, m.getLayer('propostas-halo') ? 'propostas-halo' : undefined);
    };
    if (m.isStyleLoaded()) aplica(); else m.once('load', aplica);
  }, [tups]);
  const tupsResumo = useMemo(() => ({ ativo: tups.filter((t) => t.grupo === 'ativo').length, total: tups.length }), [tups]);

  const ultimo = useRef('');
  const aoMapa = useCallback((p) => {
    const m = mapa.current; if (!m) return;
    marca.current?.remove(); marca.current = null;
    if (!p) { setInfo(''); if (ultimo.current) { m.flyTo({ ...BRASIL, duration: 1600 }); ultimo.current = ''; } return; }
    const chave = p.lat + ',' + p.lon;
    if (chave !== ultimo.current) { m.flyTo({ center: [p.lon, p.lat], zoom: p.prec === 'município' ? 11.5 : 16.5, duration: 1600 }); ultimo.current = chave; }
    const el = document.createElement('div'); el.className = 'sat-marca';
    marca.current = new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(m);
    setInfo(p.nome + (p.prec === 'município' ? ' (localização aproximada)' : ''));
  }, []);

  // módulos de venda e de preços (os mesmos do projeto Starlink-Vendas)
  useEffect(() => {
    if (!senha || !config || !palco.current || !painel.current) return undefined;
    const valores = { ...config.valores }, esperas = {};
    const armazem = {
      get: (k) => valores[k] ?? null,
      set: (k, v) => {
        valores[k] = JSON.parse(JSON.stringify(v));
        if (config.semBanco) return;
        clearTimeout(esperas[k]);
        esperas[k] = setTimeout(() => {
          satelitalGravar(senha, k, valores[k]).catch((e) => setAviso(e?.bloqueado ? e.message : 'Não foi possível gravar (' + (e?.message || e) + '). Confira a conexão e tente de novo.'));
        }, 700);
      },
    };
    const emitirWord = async (dados, proposta) => {
      const { gerarWord } = await import('@/lib/satelital/word');
      let aviso = '';
      const blob = await gerarWord(dados, { aviso: (m) => { aviso += ' ' + m; } });
      const base = [limpoArq(dados.numero), limpoArq(dados.cliente.cidadeNome), limpoArq(dados.cliente.uf), limpoArq(dados.data).replace(/\//g, '-').replace(/ /g, '-')].join(' - ');
      let versao = 1;
      if (config.semBanco) aviso += ' (não registrada: banco ainda não configurado)';
      else {
        const { logo, ...semLogo } = proposta || {}; // a logo fica só no Word
        try {
          const r = await satelitalRegistrar(senha, {
            numero: dados.numero, municipio: dados.cliente.cidadeNome, uf: dados.cliente.uf, data: dados.data, cliente: dados.cliente.razao,
            cnpj: proposta?.cnpj || '', prazo: dados.prazo, total: dados.total, status: proposta?.status || '', pendente: !!proposta?.pendente,
            arquivo: base + ' - {v} - Método Satelital.docx', proposta: semLogo,
          });
          versao = r?.versao || 1;
          carregarLista().catch(() => {});
        } catch (e) { if (e?.senha || e?.bloqueado) throw e; aviso += ' (não ficou registrada no banco: ' + (e?.message || e) + ')'; }
      }
      const nome = base + ' - v' + versao + ' - Método Satelital.docx';
      baixar(blob, nome);
      return { nome, aviso: aviso.trim() };
    };
    // pedido de desconto acima da alçada: fica gravado como pendente para a diretoria aprovar ou recusar
    const pedirAprovacao = async (d) => {
      if (config.semBanco) throw new Error('banco ainda não configurado (migração 023)');
      const { logo, ...semLogo } = d.proposta || {};
      const base = [limpoArq(d.numero), limpoArq(d.municipio), limpoArq(d.uf), limpoArq(d.data).replace(/\//g, '-')].join(' - ');
      const r = await satelitalRegistrar(senha, { ...d, proposta: semLogo, arquivo: base + ' - {v} - pedido de desconto' });
      carregarLista().catch(() => {});
      return r;
    };
    // logo e site do cliente: a rota só responde com a senha de gestão (F1)
    const buscarLogo = (q) => fetch('/api/satelital/logo?' + q, { headers: { 'x-gestao-senha': senha } }).then((r) => r.json());
    const atualiza = () => { const c = palco.current?.classList; if (c) setEstado({ svp: c.contains('svp-on'), svf: c.contains('svf-on'), ofe: c.contains('ofe-on') }); };
    let vivo = true;
    Promise.all([import('@/components/satelital/oferta'), import('@/components/satelital/venda')]).then(([{ criarOferta }, { criarVenda }]) => {
      if (!vivo) return;
      oferta.current = criarOferta({ palco: palco.current, armazem, venda: () => venda.current, aoMudar: atualiza,
        historico: () => (config.semBanco ? Promise.reject(Object.assign(new Error('sem banco'), { semBanco: true })) : satelitalHistorico(senha).then((r) => r?.lista || [])) });
      venda.current = criarVenda(painel.current, {
        palco: palco.current, armazem, oferta: () => oferta.current, aoMapa, aoMudar: atualiza, emitirWord,
        propostas: () => (config.semBanco ? Promise.reject(new Error('banco ainda não configurado (migração 023)')) : satelitalPropostas(senha).then((r) => r?.lista || [])),
        aprovar: (id, valor) => satelitalAprovar(senha, id, valor),
        pedirAprovacao, buscarLogo,
        // consultores cadastrados na Frente de Vendas (regionalização, migração 019)
        consultores: () => consultorRegionalLer(senha).then((r) => (Array.isArray(r) ? r : [])),
      });
      atualiza();
    }).catch((e) => setAviso('Não foi possível abrir o Método Satelital: ' + (e?.message || e)));
    return () => {
      vivo = false;
      Object.values(esperas).forEach(clearTimeout);
      Object.keys(esperas).forEach((k) => { if (!config.semBanco) satelitalGravar(senha, k, valores[k]).catch(() => {}); }); // grava o que estava esperando
      venda.current?.destruir(); oferta.current?.destruir(); venda.current = null; oferta.current = null;
    };
  }, [senha, config, aoMapa]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc fecha a tela só quando nenhuma janela do Satelital está aberta (elas tratam o próprio Esc)
  useEffect(() => {
    const esc = (e) => {
      if (e.key !== 'Escape' || document.fullscreenElement) return;
      if (apoioRef.current) { setApoio(false); return; }
      if (dirRef.current) { setDirAberto(false); return; }
      if (swapRef.current) { setSwap(false); return; }
      if (orlRef.current) { setOrlAberto(false); return; }
      const c = palco.current?.classList, aberta = c && (c.contains('svp-on') || c.contains('svf-on') || c.contains('ofe-on') || palco.current.querySelector('.sv-modal'));
      if (aberta) { if (c.contains('svf-on')) palco.current.querySelector('[data-fa="fechar"]')?.click(); return; }
      onFechar();
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar]);

  const abrirOferta = (aba) => oferta.current?.abrir(aba);
  const elaborar = () => { oferta.current?.fechar(); venda.current?.elaborarProposta(); };
  const sair = () => { try { sessionStorage.removeItem(SESSAO_GESTAO); } catch {} onFechar(); };
  const pronto = !!(senha && config);

  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section ref={tela} className="prop-tela sat-tela" role="dialog" aria-label="Método Satelital">
        {slot && !swap && createPortal(
          <>
            {pronto && <>
              <button type="button" className={`cta ${estado.ofe && oferta.current?.aba() === 'tab' ? 'pf-on' : ''}`} onClick={() => abrirOferta('tab')} title="Tabela de preços e a promoção O Chefe Pirou">{Ico.tabela}<span className="rotulo">Tabela</span></button>
              {!estado.svp && <button type="button" className={`cta ${estado.ofe && oferta.current?.aba() === 'val' ? 'pf-on' : ''}`} onClick={() => abrirOferta('val')} title="Valores por plano e prazo">{Ico.valores}<span className="rotulo">Valores</span></button>}
              {estado.svp && <button type="button" className="cta pf-on" onClick={elaborar} title="Sair da apresentação e montar a proposta">{Ico.proposta}<span className="rotulo">Proposta</span></button>}
              <button type="button" className={`cta ${apoio || dirAberto || orlAberto || swap || (estado.ofe && oferta.current?.aba() === 'comp') ? 'pf-on' : ''}`} onClick={() => setApoio((x) => !x)} aria-expanded={apoio} aria-controls="sat-apoio" title="Composição, Diretoria e Swap COLR">{Ico.apoio}<span className="rotulo">Apoio</span></button>
            </>}
            {/* enquanto o Satelital fica dentro da Gestão: sem Tela cheia, Painel de Gestão e X; Sair é a única saída */}
            <button type="button" className="cta" onClick={sair} title="Sair e voltar ao mapa">{Ico.sair}<span className="rotulo">Sair</span></button>
          </>,
          slot,
        )}
        <div ref={palco} className={`sat-palco${swap ? ' swap-on' : ''}`}>
          <div ref={mapaEl} className="sat-mapa" />
          {!swap && <div className="sat-modo" role="group" aria-label="Tipo de mapa">
            {MODOS.map(([id, nome]) => <button key={id} type="button" className={modo === id ? 'on' : ''} onClick={() => setModo(id)}>{nome}</button>)}
          </div>}
          {info && !swap && <div className="sat-info">{info}</div>}
          {!info && !swap && noMapa > 0 && !tupsResumo.total && <div className="sat-info sat-legenda"><i />{noMapa} {noMapa === 1 ? 'proposta emitida' : 'propostas emitidas'} pelo Brasil</div>}
          {!info && !swap && tupsResumo.total > 0 && <div className="sat-info sat-legenda sat-legenda-tup"><i className="at" />{tupsResumo.ativo} com linha ativa<i className="in" />{tupsResumo.total - tupsResumo.ativo} inexistentes ou a confirmar</div>}
          {dirAberto && <PainelDiretoria carregar={carregarLista} onFechar={() => setDirAberto(false)}
            aprovar={(id, valor) => satelitalAprovar(senha, id, valor).then(() => carregarLista())}
            recusar={(id) => satelitalRecusar(senha, id).then(() => carregarLista())} />}
          {swap && pronto && <SwapColr senha={senha} onFechar={() => setSwap(false)} />}
          {aviso && <div className="sat-aviso" role="status">{aviso}</div>}
          <div ref={painel} className="sat-painel" data-fase="busca" />
          {!pronto && <p className="sat-carregando">{erroAcesso || 'Conferindo o acesso…'}</p>}
        </div>
      </section>
      {apoio && <div className="admin-fundo sat-apoio-fundo" onClick={() => setApoio(false)} />}
      {apoio && (
        <section id="sat-apoio" className="admin-painel sat-apoio" role="dialog" aria-label="Apoio">
          <header>
            <div>
              <span className="admin-selo">Área de apoio</span>
              <h2>Apoio</h2>
            </div>
            <button type="button" className="admin-x" onClick={() => setApoio(false)} aria-label="Fechar" title="Fechar (Esc)">×</button>
          </header>
          <div className="admin-grade admin-grade-icones">
            {APOIO.filter((f) => !(f.banco && config?.semBanco)).map((f) => (
              <button key={f.id} id={`sat-apoio-${f.id}`} type="button" className="admin-item" title={f.desc} style={{ '--cor': '#89ccd0', '--cor2': '#2a8a8e' }}
                onClick={() => {
                  setApoio(false);
                  if (f.id === 'comp') { setDirAberto(false); setOrlAberto(false); abrirOferta('comp'); }
                  if (f.id === 'dir') { setOrlAberto(false); setDirAberto(true); }
                  if (f.id === 'swap') { setDirAberto(false); setOrlAberto(false); oferta.current?.fechar(); setSwap(true); }
                }}>
                <i className="admin-icone">{f.icone}</i>
                <span className="admin-txt"><b>{f.nome}</b></span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
