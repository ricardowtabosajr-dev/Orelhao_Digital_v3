'use client';

// Método Satelital › Apoio › Swap COLR (22/12/2026): troca dos orelhões COLR com tráfego pela antena satelital.
// Mapa: o mesmo do Orelhão Digital (MapView: Agrupado, Pontos, Localizados), com os orelhões da base própria do projeto
// (migração 027; arquivo preparado da planilha COLR, só os COM tráfego). Cartão à direita: o mesmo do CNPJ da venda.
// Clicar num orelhão: dados, Street View (/rua?canal=swap) e marcar a posição. As posições marcadas aqui ficam na
// base do Swap (swap_colr_marca) e nunca gravam na base principal de orelhões.
// Próxima etapa: planilha de ISPs (o CNPJ do ISP mostra os orelhões que ele cobre).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import MapView from '@/components/MapView';
import PainelSwap from '@/components/satelital/PainelSwap';
import CampoEmail from '@/components/satelital/CampoEmail';
import { swapColrLer, swapColrGravar, swapColrMarcar, swapColrEmailManualLer, swapColrEmailManualGravar } from '@/lib/supabase';
import { confirmado, bounds, UF_NOME, norm } from '@/lib/geo';
import { linkRua, TEM_STREET_VIEW_PROPRIO } from '@/lib/marcar';
import { cnpjOk, cnpjFmt, soDigitos, consultaCnpj, foneFmt, validaBaseTups, validaBaseIsps, montarPontos, contatoDe, juntarEmailsManuais, emailUtil, TIPO_EMAIL } from '@/lib/satelital/swapColr';

const K_RECENTES = 'swapIspsRecentes';
const CANAL = 'swap-colr-marcar', PENDENTE = 'swap-colr-marca-pendente';
const lerRecentes = () => { try { const l = JSON.parse(localStorage.getItem(K_RECENTES) || 'null'); return Array.isArray(l) ? l : []; } catch { return []; } };
const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const dataBr = (s) => (s ? new Date(s).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');
const distM = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)); };
const ENQ = { livre: { top: 60, bottom: 60, left: 60, right: 470 }, painel: { top: 60, bottom: 60, left: 60, right: 470 }, voo: { left: 60, right: 470 } };
const ENQ_CEL = () => { const b = Math.round(innerHeight * 0.46) + 24; return { livre: { top: 80, bottom: b, left: 24, right: 24 }, painel: { top: 80, bottom: b, left: 24, right: 24 }, voo: { top: 80, bottom: b, left: 24, right: 24 } }; };

const Tile = ({ t, v, w2 }) => (v ? <div className={`sv-tile${w2 ? ' w2' : ''}`}><span>{t}</span><b>{v}</b></div> : null);
const Atalho = ({ t, usar }) => (
  <button type="button" onClick={() => usar(t.cnpj)}>
    <span className="tx"><b>{t.nome}</b><small>{t.cnpj}</small></span>
  </button>
);
const chaveMun = (s = '') => norm(s).replace(/\s+/g, ''); // mesma chave de município do Orelhão Digital
const BRASIL_B = [[-74, -34], [-34.8, 5.3]];
const ICO_PAINEL = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 19V10M10 19V5M16 19v-6M22 19H2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
const ICO_SAIR = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
// teia do provedor: o estado com mais municípios é o centro; arcos ligam os estados e raios ligam cada estado aos seus municípios
const arco = (a, b, n = 40) => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], k = 0.22;
  const c = [mx - dy * k, my + dx * k];
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
};
function montarTeia(muns) {
  const porUf = {};
  for (const m of muns) if (m?.centro) (porUf[m.uf] ??= []).push(m.centro);
  const hubs = Object.entries(porUf).map(([uf, l]) => {
    const cx = l.reduce((a, c) => a + c[0], 0) / l.length, cy = l.reduce((a, c) => a + c[1], 0) / l.length;
    return { uf, n: l.length, l, c: [cx, cy] };
  }).sort((a, b) => b.n - a.n);
  if (!hubs.length) return [];
  const centro = hubs[0], f = [];
  hubs.forEach((h) => h.l.forEach((c) => f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [h.c, c] }, properties: { tipo: 'raio' } })));
  hubs.slice(1).forEach((h) => f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: arco(centro.c, h.c) }, properties: { tipo: 'arco' } }));
  hubs.forEach((h, i) => f.push({ type: 'Feature', geometry: { type: 'Point', coordinates: h.c }, properties: { tipo: 'hub', centro: i === 0, rotulo: `${h.uf} · ${h.n}` } }));
  return f;
}
const PIN = <svg className="sat-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>;

export default function SwapColr({ senha, onFechar }) {
  const [dados, setDados] = useState(undefined); // undefined: carregando; null: sem banco (migração 027 por rodar)
  const [erroBase, setErroBase] = useState('');
  const [mode, setMode] = useState('cluster');
  const [basemap, setBasemap] = useState('sat');
  const [selId, setSelId] = useState(null);
  const [fly, setFly] = useState(null);
  const [editando, setEditando] = useState(false);
  const [draft, setDraft] = useState(null);
  const [vista, setVista] = useState(null);
  const [fonte, setFonte] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [msg, setMsg] = useState('');
  const [isp, setIsp] = useState(null);         // CNPJ do provedor escolhido
  const [receita, setReceita] = useState(null); // dados da Receita do provedor (só para o cartão)
  const [mapa, setMapa] = useState(null);       // instância do mapa (para pintar a área do ISP)
  const [recentes, setRecentes] = useState([]);
  const [cel, setCel] = useState(false);
  const [painel, setPainel] = useState(false); // Painel do Swap COLR (visão analítica)
  const [slot, setSlot] = useState(null);      // barra do topo: com o Swap aberto, os botões são os do Swap
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);
  const consultando = useRef(false);
  const campo = useRef(null);
  const arquivo = useRef(null);

  const carregar = () => swapColrLer(senha).then(async (d) => {
    if (d?.isps) { let erroMan = false; const man = await swapColrEmailManualLer(senha).catch((e) => { erroMan = true; console.warn('e-mails digitados à mão: leitura falhou', e?.message); return null; }); d = { ...d, isps: { ...juntarEmailsManuais(d.isps, man), manuaisErro: erroMan } }; } // e-mails digitados à mão
    setDados(d); setErroBase('');
  })
    .catch((e) => { setDados(null); setErroBase(e.bloqueado || e.senha ? e.message : 'Não foi possível ler a base do Swap COLR agora.'); });
  useEffect(() => { carregar(); setRecentes(lerRecentes()); }, [senha]); // eslint-disable-line react-hooks/exhaustive-deps
  // grava o e-mail digitado à mão e recarrega: aparece no mapa, no Painel e na campanha. Devolve a mensagem de erro, ou '' quando deu certo.
  const salvarEmail = async (cnpj, email) => {
    const r = await swapColrEmailManualGravar(senha, cnpj, email, 'Painel');
    if (r?.erro === 'email') return 'E-mail inválido. Confira o endereço.';
    if (r?.erro) return 'Não foi possível salvar.';
    await carregar(); return '';
  };
  useEffect(() => { const q = matchMedia('(max-width: 760px)'), f = () => setCel(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);

  const pontos = useMemo(() => montarPontos(dados?.tups, dados?.marcas), [dados]);
  const porId = useMemo(() => new Map(pontos.map((p) => [p.id, p])), [pontos]);
  const sel = selId != null ? porId.get(selId) || null : null;
  const visiveis = useMemo(() => (mode === 'localizados' ? pontos.filter(confirmado) : pontos), [pontos, mode]);
  const nLoc = useMemo(() => pontos.filter(confirmado).length, [pontos]);
  // ---- ISPs (planilha "TUPs e provedores"): provedores por município onde o orelhão está ----
  const ispsBase = dados?.isps || null;
  const nomeIsp = (cj) => ispsBase?.provedores?.[cj] || cj;
  const munsPorIsp = useMemo(() => {
    const m = new Map();
    for (const [ibge, x] of Object.entries(ispsBase?.municipios || {})) for (const cj of x.isps || []) { if (!m.has(cj)) m.set(cj, []); m.get(cj).push(ibge); }
    return m;
  }, [ispsBase]);
  const ranking = useMemo(() => [...munsPorIsp.entries()].map(([cj, l]) => ({ cnpj: cj, nome: nomeIsp(cj), n: l.length })).sort((a, b) => b.n - a.n), [munsPorIsp]); // eslint-disable-line react-hooks/exhaustive-deps
  const ispInfo = useMemo(() => {
    if (!isp || !munsPorIsp.has(isp)) return null;
    const muns = new Set(munsPorIsp.get(isp));
    const maiorEm = [...muns].filter((c) => ispsBase.municipios[c]?.maior === isp).length;
    return { cnpj: isp, nome: nomeIsp(isp), muns, maiorEm };
  }, [isp, munsPorIsp, ispsBase]); // eslint-disable-line react-hooks/exhaustive-deps
  const universo = useMemo(() => (ispInfo ? visiveis.filter((p) => ispInfo.muns.has(String(p.ibge))) : visiveis), [visiveis, ispInfo]);
  const pontosIsp = useMemo(() => (ispInfo ? pontos.filter((p) => ispInfo.muns.has(String(p.ibge))) : pontos), [pontos, ispInfo]);

  // ---- estado › região › município: o mesmo mecanismo do mapa principal (Home.jsx) ----
  const [uf, setUf] = useState(null);           // estado escolhido (cartão ou card de região)
  const [ufMapa, setUfMapa] = useState(null);   // estado em foco no mapa (bandeira clicada)
  const [macro, setMacro] = useState(null);     // { uf, nome } macrorregião
  const [municipio, setMunicipio] = useState(null);
  const [regioesGeo, setRegioesGeo] = useState({});
  const pedidos = useRef(new Set());
  const carregarRegioes = useCallback((u) => {
    if (!u || pedidos.current.has(u)) return;
    pedidos.current.add(u);
    fetch(`/dados/regioes/${u}.json`).then((r) => (r.ok ? r.json() : null)).then((g) => g && setRegioesGeo((x) => ({ ...x, [u]: g }))).catch(() => {});
  }, []);
  useEffect(() => { carregarRegioes(uf); }, [uf, carregarRegioes]);
  const onFoco = useCallback((u) => { carregarRegioes(u); setUfMapa(u || null); }, [carregarRegioes]);
  const macroDe = useMemo(() => {
    const m = {};
    for (const [u, g] of Object.entries(regioesGeo)) {
      const x = new Map();
      g.features.forEach((f) => f.properties.tipo === 'regiao' && f.properties.municipios.forEach((mu) => x.set(chaveMun(mu), f.properties.nome)));
      g.features.forEach((f) => Object.entries(f.properties.apelidos || {}).forEach(([nb, ib]) => x.has(chaveMun(ib)) && x.set(chaveMun(nb), x.get(chaveMun(ib)))));
      m[u] = x;
    }
    return m;
  }, [regioesGeo]);
  const montarRegioes = useCallback((lista) => {
    const out = {};
    for (const [u, g] of Object.entries(regioesGeo)) {
      const pts = lista.filter((p) => p.uf === u), porMun = {}, nomeNaBase = {};
      pts.forEach((p) => { const k = chaveMun(p.municipio); porMun[k] = (porMun[k] || 0) + 1; nomeNaBase[k] = p.municipio; });
      const area = Object.fromEntries(g.features.filter((f) => f.properties.tipo === 'regiao').map((f) => [f.properties.nome, f.properties.municipios]));
      const cards = g.features.filter((f) => f.properties.tipo === 'rotulo').map((f) => {
        const ps = pts.filter((p) => macroDe[u]?.get(chaveMun(p.municipio)) === f.properties.nome);
        const municipios = (area[f.properties.nome] || []).map((m) => ({ nome: m, n: porMun[chaveMun(m)] || 0, filtro: nomeNaBase[chaveMun(m)] || null }))
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
        return { nome: f.properties.nome, cor: f.properties.cor, centro: f.geometry.coordinates, n: ps.length, nMun: new Set(ps.map((p) => p.municipio)).size, municipios };
      });
      out[u] = { geo: g, cards };
    }
    return out;
  }, [regioesGeo, macroDe]);
  const regioesInfo = useMemo(() => montarRegioes(pontosIsp), [montarRegioes, pontosIsp]);
  const regioesInfoLoc = useMemo(() => montarRegioes(pontosIsp.filter(confirmado)), [montarRegioes, pontosIsp]);
  const caixasUf = useMemo(() => {
    const c = {};
    pontos.forEach((p) => { const x = (c[p.uf] ??= { w: p.lng, e: p.lng, s: p.lat, n: p.lat }); x.w = Math.min(x.w, p.lng); x.e = Math.max(x.e, p.lng); x.s = Math.min(x.s, p.lat); x.n = Math.max(x.n, p.lat); });
    return c;
  }, [pontos]);
  const porUf = useMemo(() => (uf ? universo.filter((p) => p.uf === uf) : universo), [universo, uf]);
  const porMacro = useMemo(() => (macro ? porUf.filter((p) => macroDe[p.uf]?.get(chaveMun(p.municipio)) === macro.nome) : porUf), [porUf, macro, macroDe]);
  const filtrados = useMemo(() => (municipio ? porMacro.filter((p) => p.municipio === municipio) : porMacro), [porMacro, municipio]);
  // município escolhido (lista ou CNPJ) num estado com regiões: escolhe também a região dele (senão fica dentro dos cards)
  useEffect(() => {
    if (!municipio || !uf || macro) return;
    const nome = macroDe[uf]?.get(chaveMun(municipio));
    if (nome) setMacro({ uf, nome });
  }, [municipio, uf, macro, macroDe]);
  // enquadrar ao mudar estado, região ou município (igual ao principal)
  const pronto = useRef(false);
  useEffect(() => {
    if (!pronto.current) { pronto.current = true; return; }
    if (selId != null) return; // orelhão aberto pela lista: o voo vai até ele, não ao município
    const area = macro && !municipio && regioesGeo[macro.uf]?.features.find((f) => f.properties.tipo === 'regiao' && f.properties.nome === macro.nome);
    if (area) { const pts = []; const j = (c) => (typeof c[0] === 'number' ? pts.push({ lng: c[0], lat: c[1] }) : c.forEach(j)); j(area.geometry.coordinates); setFly({ bounds: bounds(pts), t: Date.now() }); return; }
    const pts = municipio || macro ? filtrados : porUf;
    if (pts.length && (uf || municipio)) setFly({ bounds: bounds(pts), estado: !!uf && !municipio && !macro, maxZoom: municipio ? 13 : undefined, t: Date.now() });
    else if (!uf) setFly({ bounds: BRASIL_B, livre: true, t: Date.now() });
  }, [uf, municipio, macro]); // eslint-disable-line react-hooks/exhaustive-deps
  const escolherUf = (u) => { setSelId(null); setMacro(null); setMunicipio(null); setUf(u); };
  const onMacro = useCallback((u, nome) => { setUf(u); setMunicipio(null); setMacro(nome ? { uf: u, nome } : null); }, []);
  const onMunicipio = useCallback((u, nome, mun) => { setUf(u); setMacro({ uf: u, nome }); setMunicipio(mun); setSelId(null); }, []);
  const irBrasil = () => { setSelId(null); setMacro(null); setMunicipio(null); setUf(null); setUfMapa(null); };
  const ufVista = uf || ufMapa;
  // contagens do cartão (no modo Localizados, só os localizados)
  const munsDoUf = useMemo(() => {
    if (!ufVista) return [];
    const c = {};
    universo.filter((p) => p.uf === ufVista && (!macro || macroDe[p.uf]?.get(chaveMun(p.municipio)) === macro.nome))
      .forEach((p) => { (c[p.municipio] ??= { nome: p.municipio, n: 0, loc: 0 }); c[p.municipio].n++; if (confirmado(p)) c[p.municipio].loc++; });
    return Object.values(c).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [universo, ufVista, macro, macroDe]);
  // área do ISP agrupada por estado (cartão do ISP)
  const ispPorUf = useMemo(() => {
    if (!ispInfo) return [];
    const u = {};
    for (const c of ispInfo.muns) {
      const m = ispsBase.municipios[c]; if (!m) continue;
      const tups = universo.filter((p) => String(p.ibge) === c);
      (u[m.uf] ??= { uf: m.uf, muns: [], n: 0 }).muns.push({ ibge: c, nome: m.nome, n: tups.length, loc: tups.filter(confirmado).length, maior: m.maior === isp });
      u[m.uf].n += tups.length;
    }
    Object.values(u).forEach((x) => x.muns.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
    return Object.values(u).sort((a, b) => b.n - a.n);
  }, [ispInfo, ispsBase, universo, isp]);

  const teiaRef = useRef(null);
  const areaRef = useRef(null); // sempre o dado mais recente (uma espera antiga do mapa não pode gravar uma área velha)
  useEffect(() => {
    const m = mapa; if (!m || !m.style) return;
    const munSel = municipio && uf ? Object.entries(ispsBase?.municipios || {}).find(([, x]) => x.uf === uf && x.nome === municipio)?.[0] : null;
    const dadosArea = { type: 'FeatureCollection', features: ispInfo ? [...ispInfo.muns].map((c) => ispsBase.municipios[c]).filter((x) => x?.geo)
      .map((x) => ({ type: 'Feature', geometry: x.geo, properties: { on: munSel ? x.nome === municipio && x.uf === uf : false, maior: x.maior === isp } })) : [] };
    const teia = { type: 'FeatureCollection', features: ispInfo && !municipio ? montarTeia([...ispInfo.muns].map((c) => ispsBase.municipios[c])) : [] };
    areaRef.current = dadosArea; teiaRef.current = teia;
    const aplica = () => {
      if (!m.style) return;
      const fonte = m.getSource('swap-area');
      if (fonte) { fonte.setData(areaRef.current); m.getSource('swap-teia')?.setData(teiaRef.current); return; }
      m.addSource('swap-area', { type: 'geojson', data: areaRef.current });
      const antes = m.getLayer('heat') ? 'heat' : undefined;
      m.addLayer({ id: 'swap-area-fill', type: 'fill', source: 'swap-area', paint: { 'fill-color': '#89ccd0', 'fill-opacity': ['case', ['get', 'on'], 0.42, 0.22] } }, antes);
      m.addSource('swap-teia', { type: 'geojson', data: teiaRef.current });
      m.addLayer({ id: 'swap-teia-raio', type: 'line', source: 'swap-teia', filter: ['==', ['get', 'tipo'], 'raio'], paint: { 'line-color': '#89ccd0', 'line-width': 1, 'line-opacity': 0.55 } }, antes);
      m.addLayer({ id: 'swap-teia-arco-luz', type: 'line', source: 'swap-teia', filter: ['==', ['get', 'tipo'], 'arco'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#89ccd0', 'line-width': 7, 'line-opacity': 0.25, 'line-blur': 4 } }, antes);
      m.addLayer({ id: 'swap-teia-arco', type: 'line', source: 'swap-teia', filter: ['==', ['get', 'tipo'], 'arco'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-dasharray': [2, 1.6] } }, antes);
      m.addLayer({ id: 'swap-teia-hub', type: 'circle', source: 'swap-teia', filter: ['==', ['get', 'tipo'], 'hub'], paint: { 'circle-radius': ['case', ['get', 'centro'], 9, 6], 'circle-color': '#2a8a8e', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });
      m.addLayer({ id: 'swap-teia-rotulo', type: 'symbol', source: 'swap-teia', filter: ['==', ['get', 'tipo'], 'hub'], layout: { 'text-field': ['get', 'rotulo'], 'text-font': ['Montserrat Medium'], 'text-size': 12, 'text-offset': [0, 1.35], 'text-anchor': 'top', 'text-allow-overlap': true }, paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b1626', 'text-halo-width': 1.6 } });
      m.addLayer({ id: 'swap-area-linha', type: 'line', source: 'swap-area', paint: { 'line-color': ['case', ['get', 'on'], '#ffffff', '#89ccd0'], 'line-width': ['case', ['get', 'on'], 2.4, 1.2], 'line-opacity': 0.9 } }, antes);
    };
    // o mapa nunca fica "parado" (os pulsos animam sem parar): aplica já; se o estilo ainda não carregou, tenta quando carregar
    try { aplica(); } catch { m.once('styledata', () => { try { aplica(); } catch { /* ignora */ } }); }
  }, [mapa, ispInfo, municipio, uf, ispsBase, isp]);
  const abrirIsp = (cj) => {
    if (!munsPorIsp.has(cj)) { setMsg(ispsBase ? 'Este CNPJ não aparece como provedor nos municípios dos 1.319 orelhões COLR.' : 'A base de ISPs ainda não foi carregada.'); return; }
    setMsg(''); setSelId(null); setMacro(null); setMunicipio(null); setUf(null); setUfMapa(null); setIsp(cj); setCnpj(''); setReceita(null);
    const pts = []; munsPorIsp.get(cj).forEach((c) => { const x = ispsBase.municipios[c]; if (x?.centro) pts.push({ lng: x.centro[0], lat: x.centro[1] }); });
    if (pts.length) setFly({ bounds: bounds(pts), maxZoom: 9, t: Date.now() });
    const nova = [{ nome: nomeIsp(cj), cnpj: cj }, ...lerRecentes().filter((t) => t.cnpj !== cj)].slice(0, 8);
    try { localStorage.setItem(K_RECENTES, JSON.stringify(nova)); } catch { /* ignora */ } setRecentes(nova);
    consultaCnpj(cj).then((r) => setReceita((x) => (x === null ? r : x))).catch(() => setReceita(false));
  };
  const voltarIsp = () => { setIsp(null); setReceita(null); irBrasil(); setFly({ bounds: BRASIL_B, livre: true, t: Date.now() }); };
  // provedores de um município (pelo código IBGE)
  const provedoresDe = (ibge) => { const x = ispsBase?.municipios?.[String(ibge)]; return x ? { ...x, lista: (x.isps || []).map((cj) => ({ cnpj: cj, nome: nomeIsp(cj), maior: cj === x.maior })) } : null; };
  const BlocoProvedores = ({ ibge }) => {
    const pv = provedoresDe(ibge);
    if (!ispsBase) return <div className="sv-dados"><div className="sv-dt">Provedores no município</div><div className="mut">A base de ISPs ainda não foi carregada.</div></div>;
    if (!pv) return null;
    return (
      <div className="sv-dados">
        <div className="sv-dt">Provedores no município ({fmt(pv.n)})</div>
        {pv.lista.length ? <div className="sv-atl">{pv.lista.map((x) => (
          <button key={x.cnpj} type="button" onClick={() => abrirIsp(x.cnpj)} title="Ver a área de atuação deste provedor">
            <span className="tx"><b>{x.nome}</b><small>{x.cnpj}{x.maior && pv.acessos ? ` · ${fmt(pv.acessos)} acessos` : ''}</small></span>{x.maior && <i className="tg pub">Maior</i>}
          </button>
        ))}</div> : <div className="mut">Nenhum provedor listado na planilha para este município.</div>}
        {pv.n > pv.lista.length && pv.lista.length > 0 && <div className="mut" style={{ fontSize: 12 }}>A planilha lista {pv.lista.length} dos {fmt(pv.n)} provedores do município (o maior e até 10 outros).</div>}
      </div>
    );
  };
  // busca pelo nome do provedor (a partir de 3 letras)
  const achados = useMemo(() => {
    const q = norm(cnpj.trim()); if (q.length < 3 || /^[\d./-]+$/.test(q)) return [];
    return ranking.filter((x) => norm(x.nome).includes(q)).slice(0, 8);
  }, [cnpj, ranking]);

  const abrir = (p, voar = true) => {
    setSelId(p.id); setEditando(false); setDraft(null); setVista(null); setFonte(''); setAviso('');
    if (voar) setFly({ lat: p.lat, lng: p.lng, zoom: 17, comFoto: true, pitch: 0, bearing: 0, t: Date.now() });
  };
  const fecharOrelhao = () => { setSelId(null); setEditando(false); setDraft(null); setVista(null); setAviso(''); };

  // marcação vinda da aba do Street View (canal próprio do Swap; a base principal não escuta este canal)
  const receber = useRef(null);
  receber.current = (m) => {
    if (!m || m.tipo === 'sem-sv' || !m.n || Date.now() - m.n > 30 * 60 * 1000) return;
    const p = porId.get(m.id); if (!p) return;
    try { localStorage.removeItem(PENDENTE); } catch { /* ignora */ }
    setSelId(p.id); setEditando(true); setDraft({ lat: m.lat, lng: m.lng }); setFonte('streetview');
    setVista({ lat: m.lat, lng: m.lng, heading: m.h, pitch: (m.t ?? 90) - 90 });
    setAviso('Posição recebida do Street View. Confira no mapa e salve.');
  };
  useEffect(() => {
    const pend = () => { try { const s = localStorage.getItem(PENDENTE); if (s) receber.current?.(JSON.parse(s)); } catch { /* ignora */ } };
    const vis = () => { if (document.visibilityState === 'visible') pend(); };
    let bc = null;
    if (typeof BroadcastChannel !== 'undefined') { bc = new BroadcastChannel(CANAL); bc.onmessage = (e) => receber.current?.(e.data); }
    addEventListener('focus', pend); document.addEventListener('visibilitychange', vis);
    return () => { bc?.close(); removeEventListener('focus', pend); document.removeEventListener('visibilitychange', vis); };
  }, []);

  // Esc: primeiro sai da marcação, depois do orelhão aberto; só então fecha o Swap (quem fecha é a tela do Satelital)
  const escRef = useRef(null);
  escRef.current = (e) => {
    if (e.key !== 'Escape') return;
    if (painel) { setPainel(false); e.stopImmediatePropagation(); return; }
    if (editando) { setEditando(false); setDraft(null); setVista(null); setAviso(''); e.stopImmediatePropagation(); return; }
    if (sel) { fecharOrelhao(); e.stopImmediatePropagation(); return; }
    if (municipio) { setMunicipio(null); setMacro(null); e.stopImmediatePropagation(); return; }
    if (isp) { voltarIsp(); e.stopImmediatePropagation(); return; }
    if (uf || ufMapa) { irBrasil(); e.stopImmediatePropagation(); }
  };
  useEffect(() => { const f = (e) => escRef.current(e); addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);

  const salvar = async () => {
    if (!sel || !draft) return;
    setSalvando(true); setAviso('');
    try {
      await swapColrMarcar(senha, { term: sel.term, lat: draft.lat, lng: draft.lng, vista, fonte: fonte || 'mapa' });
      const marca = { term: sel.term, lat: draft.lat, lng: draft.lng, sv_lat: vista?.lat ?? null, sv_lng: vista?.lng ?? null, sv_heading: vista?.heading ?? null, sv_pitch: vista?.pitch ?? null, em: new Date().toISOString() };
      setDados((d) => ({ ...d, marcas: [...(d?.marcas || []).filter((x) => String(x.term) !== String(sel.term)), marca] }));
      setEditando(false); setDraft(null); setVista(null); setAviso('Posição salva. O orelhão agora conta como localizado no Swap COLR.');
    } catch (e) { setAviso(e.bloqueado || e.senha || e.semBanco ? e.message : 'Não foi possível salvar agora. Tente de novo.'); }
    finally { setSalvando(false); }
  };

  const atualizarBase = async (f) => {
    if (!f) return;
    setAviso('Lendo o arquivo…');
    try {
      const j = JSON.parse(await f.text());
      if (j?.tipo === 'isps') {
        const ruimI = validaBaseIsps(j); if (ruimI) { setAviso(ruimI); return; }
        if (!confirm(`Trocar a base de ISPs por ${fmt(j.total_isps)} provedores em ${fmt(j.total_municipios)} municípios (${j.arquivo || f.name})?`)) { setAviso(''); return; }
        setAviso('Gravando a base de ISPs…');
        await swapColrGravar(senha, 'isps', j, j.arquivo || f.name);
        await carregar(); setAviso(`Base de ISPs atualizada: ${fmt(j.total_isps)} provedores.`); return;
      }
      const ruim = validaBaseTups(j); if (ruim) { setAviso(ruim); return; }
      if (!confirm(`Trocar a base do Swap COLR por ${fmt(j.tups.length)} orelhões (${j.arquivo || f.name})? As posições marcadas continuam.`)) { setAviso(''); return; }
      setAviso('Gravando a base…');
      await swapColrGravar(senha, 'tups', j, j.arquivo || f.name);
      await carregar(); setAviso(`Base atualizada: ${fmt(j.tups.length)} orelhões.`);
    } catch (e) { setAviso(e instanceof SyntaxError ? 'O arquivo não é a base preparada do Swap COLR (JSON).' : e.bloqueado || e.senha || e.semBanco ? e.message : 'Não foi possível gravar a base agora.'); }
    finally { if (arquivo.current) arquivo.current.value = ''; }
  };

  const buscar = (valor) => {
    const d = soDigitos(valor);
    if (d.length !== 14 || !cnpjOk(d)) { setMsg('CNPJ inválido. Confira os números (ou digite o nome do provedor).'); return; }
    abrirIsp(cnpjFmt(d));
  };
  const usar = (c) => abrirIsp(c);

  const ruaHref = sel ? (TEM_STREET_VIEW_PROPRIO ? linkRua(sel, sel.sv) + '&canal=swap'
    : `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${sel.lat},${sel.lng}`) : '#';
  const base = dados?.tups, info = dados?.tups_info;
  // marcando: cartão curto (só o bloco da marcação), para o mapa ficar à vista também no celular
  const fase = editando ? 'busca' : sel || isp || municipio || ufVista ? 'cliente' : 'busca';

  return (
    <>
      <div className="sw-mapa">
        <MapView points={filtrados} mode={mode} basemap={basemap} selected={sel} flyTarget={fly} editing={editando} draft={draft}
          onDraft={(d) => { setDraft(d); setFonte('mapa'); setVista(null); }} onSelect={(id) => { if (!editando) { const p = porId.get(id); if (p) abrir(p, false); } }}
          enquadramento={cel ? ENQ_CEL() : ENQ} livre={mode === 'cluster' && !municipio && !sel && !isp} onReady={setMapa}
          regioes={mode === 'localizados' ? regioesInfoLoc : regioesInfo} caixasUf={caixasUf} ufFoco={uf} macro={macro?.nome ?? null}
          onMacro={onMacro} onMunicipio={onMunicipio} onFoco={onFoco} />
      </div>
      {/* barra do topo do Swap COLR: o mesmo desenho da barra do Orelhão Digital (visão, tipo de mapa, botão e Sair) */}
      {slot && createPortal(
        <>
          <div className="seg glass" role="group" aria-label="Visão do mapa">
            {[['cluster', 'Agrupado'], ['points', 'Pontos'], ['localizados', 'Localizados']].map(([id, l]) => <button key={id} type="button" id={`sw-modo-${id}`} className={mode === id ? 'on' : ''} onClick={() => { if (id !== mode) { setMode(id); setUfMapa(null); } }}>{l}</button>)}
          </div>
          <div className="seg glass" role="group" aria-label="Tipo de mapa">
            {[['sat', 'Satélite'], ['dark', 'Escuro']].map(([id, l]) => <button key={id} type="button" id={`sw-base-${id}`} className={basemap === id ? 'on' : ''} onClick={() => setBasemap(id)}>{l}</button>)}
          </div>
          <button type="button" id="sw-painel" className={`cta ${painel ? 'pf-on' : ''}`} onClick={() => setPainel((x) => !x)} aria-expanded={painel} title="Painel do Swap COLR: orelhões, Anatel, Hughes, provedores e municípios">{ICO_PAINEL}<span className="rotulo">Painel</span></button>
          <button type="button" id="sw-sair" className="cta" onClick={onFechar} title="Sair do Swap COLR e voltar ao Método Satelital (Esc)">{ICO_SAIR}<span className="rotulo">Sair</span></button>
        </>,
        slot,
      )}
      {painel && base && (
        <PainelSwap senha={senha} pontos={pontos} isps={ispsBase} info={dados?.tups_info} onSalvarEmail={salvarEmail} onFechar={() => setPainel(false)}
          onIsp={(cj) => { setPainel(false); abrirIsp(cj); }}
          onMunicipio={(u, nome) => { setPainel(false); setIsp(null); setReceita(null); setSelId(null); carregarRegioes(u); setUf(u); setMacro(null); setMunicipio(nome); }}
          onOrelhao={(p) => { setPainel(false); setIsp(null); setReceita(null); if (mode === 'localizados' && !confirmado(p)) setMode('cluster'); carregarRegioes(p.uf); setUf(p.uf); setMacro(null); setMunicipio(p.municipio); abrir(p); }} />
      )}
      {editando && <div className="sat-info sw-dica">Clique no mapa ou arraste o pino amarelo até o orelhão</div>}
      {!editando && base && <div className="sat-info sat-legenda"><i />{fmt(universo.length)} {mode === 'localizados' ? 'localizados' : 'orelhões COLR com tráfego'}{ispInfo ? ` na área de ${ispInfo.nome}` : ''}</div>}

      <div className="sat-painel sat-swap" data-fase={fase}>
        <div className="sv sv-cli">
          {sel && editando ? (
            <div className="sv-cscroll sw-curto">
              <div className="sv-crumb">
                <div className="sv-bc">Swap COLR › {sel.municipio} › <b>{sel.localidade}</b> · {foneFmt(sel.term)}</div>
              </div>
              {aviso && <div className="sv-msg">{aviso}</div>}
              <div className="sv-dados">
                <div className="sv-dt">Marcar a posição</div>
                <div className="mut">{draft ? `${draft.lat.toFixed(6)}, ${draft.lng.toFixed(6)} · ${Math.round(distM(sel, draft)).toLocaleString('pt-BR')} m da posição atual` : 'Clique no mapa onde está o orelhão.'}</div>
                <div className="sv-2b">
                  <button type="button" className="sv-lk" disabled={!draft || salvando} onClick={salvar}>{salvando ? 'Salvando…' : '✔ Salvar posição'}</button>
                  <button type="button" className="sv-lk" onClick={() => { setEditando(false); setDraft(null); setVista(null); setAviso(''); }}>Cancelar</button>
                </div>
              </div>
            </div>
          ) : sel ? (
            <div className="sv-cscroll">
              <div className="sv-crumb">
                <button type="button" className="sv-chipb" onClick={fecharOrelhao}>‹ Voltar</button>
                <div className="sv-bc">Swap COLR › {sel.uf} › {sel.municipio} › <b>{sel.localidade}</b></div>
                <button type="button" className="sv-x" onClick={fecharOrelhao} aria-label="Fechar">✕</button>
              </div>
              <div className="sv-hero">
                <span className="sv-pill">{confirmado(sel) ? 'Localizado' : 'Orelhão COLR'}</span>
                <div className="sv-hn">{sel.localidade}</div>
                <div className="sv-hs">{sel.municipio} · {sel.uf} · {foneFmt(sel.term)}</div>
              </div>
              {aviso && <div className="sv-msg">{aviso}</div>}
                <div className="sv-2b">
                  <a className="sv-lk" href={ruaHref} target="_blank" rel="noopener">{PIN}Ver na rua (Street View)</a>
                  <button type="button" className="sv-lk" onClick={() => { setEditando(true); setDraft({ lat: sel.lat, lng: sel.lng }); setFonte('mapa'); setAviso(''); setFly({ lat: sel.lat, lng: sel.lng, zoom: 18, comFoto: true, pitch: 0, bearing: 0, t: Date.now() }); }}>Marcar posição no mapa</button>
                </div>
              <div className="sv-dados">
                <div className="sv-dt">Dados do orelhão</div>
                <div className="sv-tiles">
                  <Tile t="Número" v={foneFmt(sel.term)} /><Tile t="Tráfego" v="Com tráfego" />
                  <Tile t="Localidade" v={sel.localidade} /><Tile t="Sigla" v={sel.sigla} />
                  <Tile t="Município" v={`${sel.municipio} · ${sel.uf}`} w2 />
                  <Tile t="Designação Hughes" v={sel.hughes} /><Tile t="Instalação" v={sel.instalacao ? sel.instalacao.split('-').reverse().join('/') : ''} />
                  <Tile t="Posição" v={confirmado(sel) ? 'Localizado' : 'Coordenada da planilha'} /><Tile t="Coordenadas" v={`${sel.lat.toFixed(6)}, ${sel.lng.toFixed(6)}`} />
                  {sel.uf_planilha && sel.uf_planilha !== sel.uf && <Tile t="UF na planilha" v={`${sel.uf_planilha} (o ponto fica em ${sel.uf})`} w2 />}
                  {(() => { const x = ispsBase?.tups?.[sel.term]; return x ? <>
                    <Tile t="Situação na Anatel" v={x.anatel} /><Tile t="Situação na Hughes" v={x.hughes} />
                    <Tile t="População" v={x.pop != null ? fmt(x.pop) : ''} /><Tile t="CNL" v={x.cnl} />
                    {x.mun_anatel && <Tile t="Município na Anatel" v={`${x.mun_anatel}${x.uf_anatel ? ' · ' + x.uf_anatel : ''} (o ponto fica em ${sel.municipio})`} w2 />}
                  </> : null; })()}
                </div>
                <div className="mut" style={{ fontSize: 12 }}>
                  {sel.par ? `Mesmo orelhão no Orelhão Digital (nº ${sel.par.id}, ${sel.par.km < 1 ? Math.round(sel.par.km * 1000) + ' m' : sel.par.km.toLocaleString('pt-BR') + ' km'} da coordenada da planilha)${sel.par.localizado ? ', já localizado lá' : ''}.` : 'Sem par no Orelhão Digital.'}
                  {sel.marcadoEm ? ` Marcado no Swap em ${dataBr(sel.marcadoEm)}.` : ''}
                </div>
              </div>
              <BlocoProvedores ibge={sel.ibge} />
            </div>
          ) : municipio ? (
            <div className="sv-cscroll">
              <div className="sv-crumb">
                <button type="button" className="sv-chipb" onClick={() => { setMunicipio(null); setMacro(null); if (ispInfo) setUf(null); }}>‹ {ispInfo ? 'Provedor' : uf}</button>
                <div className="sv-bc">Swap COLR › {ispInfo ? <>{ispInfo.nome} › </> : null}{UF_NOME[uf] || uf} › <b>{municipio}</b></div>
                <button type="button" className="sv-x" onClick={irBrasil} aria-label="Fechar">✕</button>
              </div>
              <div className="sv-hero">
                <span className="sv-pill">Município</span>
                <div className="sv-hn">{municipio}</div>
                <div className="sv-hs">{UF_NOME[uf] || uf} · {fmt(filtrados.length)} {mode === 'localizados' ? (filtrados.length === 1 ? 'localizado' : 'localizados') : (filtrados.length === 1 ? 'orelhão com tráfego' : 'orelhões com tráfego')}</div>
              </div>
              <div className="sv-dados">
                <div className="sv-dt">Orelhões</div>
                <div className="sv-atl">{filtrados.map((p) => (
                  <button key={p.id} type="button" onClick={() => abrir(p)}><span className="tx"><b>{p.localidade}</b><small>{foneFmt(p.term)}</small></span>{confirmado(p) && <i className="tg pub">Localizado</i>}</button>
                ))}</div>
              </div>
              {filtrados[0] && <BlocoProvedores ibge={filtrados[0].ibge} />}
            </div>
          ) : ispInfo ? (
            <div className="sv-cscroll">
              <div className="sv-crumb">
                <button type="button" className="sv-chipb" onClick={voltarIsp}>‹ Voltar</button>
                <div className="sv-bc">Swap COLR › Provedor › <b>{ispInfo.nome}</b></div>
                <button type="button" className="sv-x" onClick={voltarIsp} aria-label="Fechar">✕</button>
              </div>
              <div className="sv-hero">
                <span className="sv-pill">Provedor (ISP)</span>
                <div className="sv-hn">{ispInfo.nome}</div>
                <div className="sv-hs">CNPJ {ispInfo.cnpj}{receita?.cidade ? ` · sede em ${receita.cidade} · ${receita.uf}` : ''}</div>
              </div>
              <div className="sv-tiles">
                <Tile t="Estados" v={fmt(ispPorUf.length)} /><Tile t="Municípios" v={fmt(ispInfo.muns.size)} />
                <Tile t={mode === 'localizados' ? 'Localizados na área' : 'Orelhões COLR na área'} v={fmt(universo.length)} /><Tile t="Maior provedor em" v={`${fmt(ispInfo.maiorEm)} ${ispInfo.maiorEm === 1 ? 'município' : 'municípios'}`} />
              </div>
              <div className="sv-dados">
                <div className="sv-dt">Área de atuação</div>
                {ispPorUf.map((g) => (
                  <div key={g.uf} className="sv-atl">
                    <span>{UF_NOME[g.uf] || g.uf} · {g.muns.length} {g.muns.length === 1 ? 'município' : 'municípios'} · {fmt(g.n)} {g.n === 1 ? 'orelhão' : 'orelhões'}</span>
                    {g.muns.map((m) => (
                      <button key={m.ibge} type="button" onClick={() => { carregarRegioes(g.uf); setUf(g.uf); setMacro(null); setMunicipio(m.nome); }}>
                        <span className="tx"><b>{m.nome}</b><small>{m.n} {m.n === 1 ? 'orelhão' : 'orelhões'}{m.loc ? ` · ${m.loc} localizado${m.loc > 1 ? 's' : ''}` : ''}</small></span>{m.maior && <i className="tg pub">Maior</i>}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              {(() => { const c = contatoDe(ispsBase, ispInfo.cnpj); return (
                <div className="sv-dados sw-contatos">
                  <div className="sv-dt">Contatos</div>
                  {!c ? <div className="mut">{ispsBase?.contatos ? 'Contatos deste provedor ainda não levantados.' : 'Contatos ainda não carregados: use "Atualizar base" com o arquivo de ISPs com contatos.'}</div> : (
                    <>
                      {c.fones.length > 0 && <div className="sv-atl"><span>Telefones</span>{c.fones.map((x) => (
                        <a key={x.n} className="sw-ct" href={`tel:+55${x.n}`}><span className="tx"><b>{foneFmt(x.n)}</b><small>{x.w ? 'WhatsApp · ' : ''}{x.o === 'Receita Federal' ? 'Receita Federal' : 'Site do provedor'}</small></span></a>))}</div>}
                      {c.emails.length > 0 && <div className="sv-atl"><span>E-mails</span>{c.emails.map((x) => (
                        <a key={x.e} className="sw-ct" href={`mailto:${x.e}`}><span className="tx"><b>{x.e}</b><small>{x.o === 'manual' ? 'digitado à mão' : x.o ? 'publicado em ' + x.o.replace(/^https?:\/\/(www\.)?/, '') : ''}</small></span><i className={`tg ${x.t === 'comercial' ? 'pub' : 'priv'}`}>{TIPO_EMAIL[x.t] || x.t}</i></a>))}</div>}
                      {!c.emails.length && <div className="mut">Nenhum e-mail encontrado no site (a Receita não divulga e-mail).</div>}
                      {c.site && <a className="sw-ct" href={`https://${c.site}`} target="_blank" rel="noopener noreferrer"><span className="tx"><b>{c.site}</b><small>Site com o CNPJ do provedor confirmado</small></span></a>}
                      {c.emails.some((x) => x.t === 'privacidade') && <div className="mut" style={{ fontSize: 12 }}>E-mails de privacidade/ouvidoria não são para venda.</div>}
                    </>
                  )}
                  {ispsBase && (() => { const em = emailUtil(c), man = ispsBase.manuais?.[ispInfo.cnpj]; return (
                    <div className="sv-atl"><span>E-mail para a campanha</span><CampoEmail valor={man?.e || (em?.t === 'comercial' ? em.e : '')} manual={!!man?.e} onSalvar={(v) => salvarEmail(ispInfo.cnpj, v)} /></div>); })()}
                </div>); })()}
              {receita && (
                <div className="sv-dados">
                  <div className="sv-dt">Dados da Receita</div>
                  <div className="sv-tiles"><Tile t="Razão social" v={receita.razao} w2 /><Tile t="Situação" v={receita.situacao} /><Tile t="Sede" v={receita.cidade ? receita.cidade + ' · ' + receita.uf : ''} /><Tile t="Telefone" v={receita.fone} /><Tile t="E-mail" v={receita.email} w2 /></div>
                  <div className="mut" style={{ fontSize: 12 }}>Fonte: Receita Federal (BrasilAPI). Área de atuação: planilha TUPs e provedores, nos municípios dos orelhões COLR.</div>
                </div>
              )}
            </div>
          ) : ufVista ? (
            <div className="sv-cscroll">
              <div className="sv-crumb">
                <button type="button" className="sv-chipb" onClick={irBrasil}>‹ Brasil</button>
                <div className="sv-bc">Swap COLR › <b>{UF_NOME[ufVista] || ufVista}</b>{macro ? <> › Região {macro.nome}</> : null}</div>
                <button type="button" className="sv-x" onClick={irBrasil} aria-label="Fechar">✕</button>
              </div>
              <div className="sv-hero">
                <span className="sv-pill">{macro ? 'Região ' + macro.nome : 'Estado'}</span>
                <div className="sv-hn">{UF_NOME[ufVista] || ufVista}</div>
                <div className="sv-hs">{fmt(munsDoUf.reduce((a, m) => a + m.n, 0))} {mode === 'localizados' ? 'localizados' : 'orelhões com tráfego'} · {fmt(munsDoUf.length)} {munsDoUf.length === 1 ? 'município' : 'municípios'}</div>
              </div>
              {macro && <button type="button" className="sv-lp sw-atualiza" onClick={() => setMacro(null)}>Mostrar todas as regiões</button>}
              <div className="sv-dados">
                <div className="sv-dt">Municípios com orelhão</div>
                {munsDoUf.length ? <div className="sv-atl">{munsDoUf.map((m) => (
                  <button key={m.nome} type="button" onClick={() => { setUf(ufVista); setMacro(null); setMunicipio(m.nome); }}>
                    <span className="tx"><b>{m.nome}</b><small>{m.n} {m.n === 1 ? 'orelhão' : 'orelhões'}{m.loc && mode !== 'localizados' ? ` · ${m.loc} localizado${m.loc > 1 ? 's' : ''}` : ''}</small></span><i className="tg pub">{m.n}</i>
                  </button>
                ))}</div> : <div className="mut">Nenhum orelhão {mode === 'localizados' ? 'localizado ' : ''}neste estado.</div>}
              </div>
            </div>
          ) : (
            <div className="sv-cnpj0">
              <div className="sw-topo"><label htmlFor="swcnpj">Provedor (ISP)</label><button type="button" className="sv-x" onClick={onFechar} aria-label="Fechar o Swap COLR" title="Fechar o Swap COLR (Esc)">✕</button></div>
              <input id="swcnpj" ref={campo} autoComplete="off" placeholder="CNPJ ou nome do ISP" value={cnpj}
                inputMode="text" onChange={(e) => { setCnpj(e.target.value); setMsg(''); if (!/[a-z]/i.test(e.target.value) && soDigitos(e.target.value).length === 14) buscar(e.target.value); }}
                onKeyDown={(e) => { if (e.key === 'Enter') buscar(cnpj); }} />
              {msg && <div className="sv-msg">{msg}</div>}
              {achados.length > 0 && <div className="sv-atl"><span>Provedores encontrados</span>{achados.map((x) => <button key={x.cnpj} type="button" onClick={() => abrirIsp(x.cnpj)}><span className="tx"><b>{x.nome}</b><small>{x.cnpj}</small></span><i className="tg pub">{x.n} mun.</i></button>)}</div>}
              {!achados.length && ranking.length > 0 && <div className="sv-atl"><span>Provedores com mais municípios na base</span>{ranking.slice(0, 5).map((x) => <button key={x.cnpj} type="button" onClick={() => abrirIsp(x.cnpj)}><span className="tx"><b>{x.nome}</b><small>{x.cnpj}</small></span><i className="tg pub">{x.n} mun.</i></button>)}</div>}
              {!ispsBase && base && <div className="sv-gs">A base de ISPs ainda não foi carregada: use "Atualizar base" com o arquivo de ISPs preparado.</div>}
              {recentes.length > 0 && (
                <div className="sv-atl rec"><span>Provedores consultados neste aparelho <button type="button" className="sv-lp" onClick={() => { try { localStorage.removeItem(K_RECENTES); } catch { /* ignora */ } setRecentes([]); }} title="Apagar a lista deste aparelho">Limpar</button></span>
                  {recentes.map((t) => <Atalho key={t.cnpj} t={t} usar={usar} />)}</div>
              )}
              {base && mode === 'localizados' && (
                <div className="sv-atl sw-lista"><span>Orelhões localizados ({fmt(visiveis.length)})</span>
                  {visiveis.map((p) => <button key={p.id} type="button" onClick={() => { setUf(p.uf); setMacro(null); setMunicipio(p.municipio); abrir(p); }}><span className="tx"><b>{p.localidade}</b><small>{p.municipio} · {p.uf} · {foneFmt(p.term)}</small></span></button>)}
                </div>
              )}
              <div className="sv-atl"><span>Base do Swap COLR</span></div>
              {dados === undefined ? <div className="sv-gs">Carregando a base…</div> : base ? (
                <div className="sv-tiles">
                  <Tile t="Com tráfego" v={fmt(pontos.length)} /><Tile t="Municípios" v={fmt(base.municipios)} />
                  <Tile t="Localizados" v={fmt(nLoc)} /><Tile t="Planilha" v={info?.arquivo || base.arquivo} />
                  {ispsBase && <><Tile t="ISPs na área" v={fmt(ispsBase.total_isps)} /><Tile t="Planilha de ISPs" v={ispsBase.arquivo} /></>}
                </div>
              ) : <div className="sv-gs">{erroBase || (dados === null ? 'Banco do Swap COLR ainda não configurado (migração 027).' : 'A base ainda não foi carregada. Use "Atualizar base" com o arquivo preparado.')}</div>}
              {aviso && <div className="sv-msg">{aviso}</div>}
              {dados !== null && dados !== undefined && (
                <>
                  <input ref={arquivo} type="file" accept=".json,application/json" hidden onChange={(e) => atualizarBase(e.target.files?.[0])} />
                  <button type="button" className="sv-lp sw-atualiza" onClick={() => arquivo.current?.click()}>Atualizar base</button>
                  {info?.em && <div className="mut" style={{ fontSize: 12 }}>Atualizada em {dataBr(info.em)}.</div>}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
