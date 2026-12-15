import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GROUPS, NODES, CONTACT, COLR, COLR_NODE, TPLINK, STARLINK, FIBRA, OI, METODO, QR, VIVO, PARCEIROS, INTERNOS } from "./data.js";
import { diagramaNuvem } from "./diagrama.js";
import icons, { COM_PLACA } from "./icons3d.js"; // ícones 3D (Fluent Emoji 3D)
// cores do manual da marca Método (#2a8a8e principal, #89ccd0 claro, #929497 cinza, #e8e8e8 cinza claro)
const COR_MARCA = { principal: "#2a8a8e", destaque: "#89ccd0", tinta: "#04283e" };
const qrUrl = "/portfolio/assets/qr_projeto.png", oiUrl = "/portfolio/assets/oi.png", logoUrl = "/portfolio/assets/logo.webp";
import { criarMusica } from "./musica.js";
import { montarCidade } from "./cidadeViva.js";


// Inicia a Mandala dentro de `raiz` (o esqueleto de esqueleto.js já montado). Devolve { destruir, controles, ... }.
// opcoes: { abrir: id inicial, telaCheia(), reiniciar(), aoMudarSom({ tocando, vol }) }
export function iniciarMandala(raiz, opcoes = {}) {
const music = criarMusica();
const limpezas = [];
let vivo = true, rafId = 0;
const on = (alvo, ev, fn, op) => { alvo.addEventListener(ev, fn, op); limpezas.push(() => alvo.removeEventListener(ev, fn, op)); };
const $ = (s) => raiz.querySelector(s);
const startId = opcoes.abrir || "";
const stage = $("#stage");
const labelsEl = $("#labels");
const panel = $("#panel");
// foco (11/12): ícone grande do serviço aberto, no lugar da roda (ver showFoco)
const foco = document.createElement("div");
foco.id = "foco";
foco.innerHTML = '<div class="fc-box"><div class="fc-halo"></div><img alt=""><b></b></div>';
labelsEl.after(foco);
const focoBox = foco.firstChild, focoImg = foco.querySelector("img"), focoTit = foco.querySelector("b");
focoBox.addEventListener("click", (e) => e.stopPropagation()); // clicar no ícone grande não fecha; clicar fora dele (na roda apagada) fecha
const panelBody = $("#panel-body");
// encolhe o conteudo do painel (zoom) ate caber na altura da tela, sem precisar rolar
let fitObs = null;
const panelW = (w) => panel.classList.contains("xwide") ? Math.min(0.66 * w, 1060) : panel.classList.contains("wide") ? Math.min(0.5 * w, 780) : Math.min(0.46 * w, 680);
function fitPanel() {
  const pz = $("#pz"); if (!pz) return;
  pz.style.zoom = 1;
  if (pz.querySelector(".gq-body") && (raiz.clientWidth <= 700)) return; // celular em pe: o painel do Grupo rola, com letra normal
  const cs = getComputedStyle(panelBody);
  const avail = panelBody.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 8;
  // 1) afina a foto; 2) so depois reduz o zoom
  let h = 0;
  if (pz.classList.contains("dp")) { for (const dh of [320, 280, 245, 215, 190, 175, 160]) { pz.style.setProperty("--dh", dh + "px"); h = pz.getBoundingClientRect().height; if (h <= avail) break; } } // painel de duas fotos: a foto cresce ate ocupar o espaco que sobra
  else for (const ha of [2.6, 3.2, 4, 5, 6.5, 8]) { pz.style.setProperty("--ha", ha); h = pz.getBoundingClientRect().height; if (h <= avail) break; }
  // acha o maior zoom (0,42x a 1,6x) em que tudo cabe: encolhe se faltar espaco, amplia fotos e letras se sobrar
  let lo = 0.42, hi = pz.querySelector(".gq-body") ? 2.4 : 1.6;
  for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; pz.style.zoom = m.toFixed(3); if (pz.getBoundingClientRect().height <= avail) lo = m; else hi = m; }
  // 11/12: em tela de toque (tablet, celular) a letra não fica miúda: abaixo do piso o painel rola com o dedo
  const piso = raiz.clientWidth <= 600 ? 0.62 : 0.78; // celular: as letras do painel já são maiores na base
  if (lo < piso && matchMedia("(pointer: coarse)").matches) lo = piso;
  pz.style.zoom = lo.toFixed(3);
}
function watchFit() {
  const pz = $("#pz"); if (fitObs) fitObs.disconnect();
  fitPanel();
  fitObs = new MutationObserver(() => requestAnimationFrame(fitPanel));
  fitObs.observe(pz, { childList: true, subtree: true });
  pz.addEventListener("load", () => fitPanel(), true);
}
on(window, "resize", fitPanel);
const TAU = Math.PI * 2;
const wrap = (x) => ((((x + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const BG = 0x04152a;

// ---- renderer / cena ----
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) raiz.classList.add("mobile-os"); // celular/tablet: sem botao de baixar o .exe nem tela cheia
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(BG);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(BG, 0.02);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);

scene.add(new THREE.AmbientLight(0x88bbdd, 0.9));
const key = new THREE.PointLight(0xffffff, 60, 40);
key.position.set(4, 7, 9);
scene.add(key);

// ---- texturas ----
function glowTexture(color) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, color + "cc");
  grd.addColorStop(0.35, color + "55");
  grd.addColorStop(1, color + "00");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
// icone 3D colorido (PNG) com sombra suave projetada
const ICONE_LIMPO = true;
const ICONE_ESC = 2.25;
const NOME_FIXO = false; // 11/12 (teste): nome fixo embaixo de cada ícone da roda (false = só ao passar o mouse)
// 11/12: o nome fixo é uma plaquinha de latão presa no rodapé de cada maquete (como a placa "On-premises" da arte):
// [x, y] = centro da placa na imagem do ícone (0 a 1), ang = inclinação da face da base (negativo: face da direita,
// que sobe para a direita; 0: base redonda ou sem base, placa de frente)
const PLACA = {
  veiculos: [0.69, 0.66, -28], stfc: [0.72, 0.70, -27], centrais: [0.69, 0.67, -28], onprem: [0.71, 0.77, -20], unificada: [0.69, 0.73, -22],
  nuvem: [0.5, 0.87, 0], callcenter: [0.6, 0.95, 0], omni: [0.5, 0.88, 0], orelhao: [0.5, 0.87, 0], firewall: [0.5, 0.86, 0],
  redes: [0.5, 0.9, 0], wifi: [0.5, 0.89, 0], starlink: [0.72, 0.77, -24], audiovideo: [0.5, 0.91, 0], suporte: [0.5, 0.95, 0],
  iot: [0.7, 0.81, -26], inteligentes: [0.7, 0.78, -28], facial: [0.7, 0.78, -28], acesso: [0.7, 0.80, -26], cases: [0.5, 0.91, 0],
};
// nome curto na plaquinha (nomes grandes não cabem na base)
const NOME_PLACA = { stfc: "STFC", callcenter: "Call Center", firewall: "Firewall", wifi: "Wi-Fi", starlink: "Starlink", iot: "IoT", veiculos: "Veículos", centrais: "PABX", onprem: "On-premises", unificada: "Unificada", nuvem: "Nuvem", omni: "Omnichannel",
  orelhao: "COLR", redes: "Redes", audiovideo: "Áudio e Vídeo", suporte: "Suporte", inteligentes: "Inteligentes", facial: "Facial", acesso: "Acesso", cases: "Cases" };
const NOME_CURTO = { starlink: "Starlink", omni: "Omnichannel", onprem: "On-Premises", nuvem: "Comunicação em Nuvem", orelhao: "COLR · Orelhão" }; // tamanho dos ícones na roda (era 1.9 até 11/12)
// 11/12: plaquinha de latão desenhada DENTRO da imagem do ícone (igual à placa "On-premises" da arte): faz parte da
// maquete, não se move à parte. Latão escovado, borda chanfrada, 4 parafusos, letra preta; inclinada como a face da base.
// estilo da plaquinha (11/12, em teste): latao | vidro | area | aco  (?placa=... na URL para comparar)
const PLACA_ESTILO = (() => { try { return new URLSearchParams(location.search).get("placa") || "latao"; } catch (e) { return "latao"; } })();
const FONTE_PLACA = PLACA_ESTILO === "latao" ? "Arial, Helvetica, sans-serif" : "Montserrat, 'Segoe UI', Arial, sans-serif";
function desenhaPlaca(g, off, size, id, cor = "#33c4ae") {
  const pl = PLACA[id]; if (!pl || COM_PLACA[id]) return; // a arte nova já traz a plaquinha
  const [fx, fy, ang] = pl, nome = NOME_PLACA[id] || NOME_CURTO[id] || id;
  g.save();
  g.translate(off + fx * size, off + fy * size);
  g.transform(1, Math.tan((ang * Math.PI) / 180), 0, 1, 0, 0); // inclina como a face da base (verticais continuam em pé)
  const peso = PLACA_ESTILO === "latao" ? 700 : 800;
  let fs = 36; g.font = `${peso} ${fs}px ${FONTE_PLACA}`;
  const maxTxt = 220; let tw = g.measureText(nome).width;
  if (tw > maxTxt) { fs = Math.max(26, Math.floor(fs * maxTxt / tw)); g.font = `${peso} ${fs}px ${FONTE_PLACA}`; tw = g.measureText(nome).width; }
  const W = Math.max(120, tw + 50), H = Math.round(fs * 1.5), x = -W / 2, y = -H / 2, R = H * 0.3; // cantos boleados
  const caminho = (dx = 0, dy = 0, enc = 0) => { g.beginPath(); g.roundRect(x + dx + enc, y + dy + enc, W - enc * 2, H - enc * 2, Math.max(1, R - enc)); };
  const brilhoCima = (a) => { const br = g.createLinearGradient(0, y, 0, y + H); br.addColorStop(0, `rgba(255,255,255,${a})`); br.addColorStop(0.45, "rgba(255,255,255,0)"); g.save(); caminho(); g.clip(); g.fillStyle = br; g.fillRect(x, y, W, H); g.restore(); };
  g.textAlign = "center"; g.textBaseline = "middle";
  if (PLACA_ESTILO === "vidro") { // vidro escuro com borda ciano: o mesmo holograma das telinhas das maquetes e do globo
    g.save(); g.shadowColor = "rgba(95,227,224,.75)"; g.shadowBlur = 14; g.fillStyle = "rgba(4,21,42,.92)"; caminho(); g.fill(); g.restore();
    const lg = g.createLinearGradient(0, y, 0, y + H); lg.addColorStop(0, "rgba(20,70,100,.95)"); lg.addColorStop(1, "rgba(4,21,42,.95)");
    g.fillStyle = lg; caminho(); g.fill(); brilhoCima(0.18);
    g.lineWidth = 3; g.strokeStyle = "#5fe3e0"; caminho(0, 0, 1.5); g.stroke();
    g.fillStyle = "#ffffff"; g.fillText(nome, 0, fs * 0.05);
  } else if (PLACA_ESTILO === "area") { // na cor da área do serviço (a mesma da legenda e dos menus)
    g.save(); g.shadowColor = cor; g.shadowBlur = 10; g.fillStyle = "#04152a"; caminho(); g.fill(); g.restore();
    const lg = g.createLinearGradient(0, y, 0, y + H); lg.addColorStop(0, cor); lg.addColorStop(1, "#04152a");
    g.globalAlpha = 0.75; g.fillStyle = lg; caminho(); g.fill(); g.globalAlpha = 1; brilhoCima(0.22);
    g.lineWidth = 3; g.strokeStyle = cor; caminho(0, 0, 1.5); g.stroke();
    g.lineJoin = "round"; g.lineWidth = Math.max(3, fs * 0.14); g.strokeStyle = "rgba(4,21,42,.85)"; g.strokeText(nome, 0, fs * 0.05);
    g.fillStyle = "#ffffff"; g.fillText(nome, 0, fs * 0.05);
  } else if (PLACA_ESTILO === "aco") { // aço escovado claro, como o concreto e o metal das bases; letra azul-marinho
    g.fillStyle = "rgba(0,0,0,.45)"; caminho(1.5, 2.5); g.fill();
    const lg = g.createLinearGradient(x, y, x + W, y + H);
    lg.addColorStop(0, "#aeb8c2"); lg.addColorStop(0.3, "#e6ebf0"); lg.addColorStop(0.55, "#c3cbd4"); lg.addColorStop(0.8, "#eef2f5"); lg.addColorStop(1, "#9aa5b1");
    g.fillStyle = lg; caminho(); g.fill(); brilhoCima(0.35);
    g.lineWidth = 1.2; g.strokeStyle = "rgba(30,40,55,.8)"; caminho(); g.stroke();
    g.fillStyle = "#0b2340"; g.fillText(nome, 0, fs * 0.05);
  } else {
    // sombra rente (a placa está presa na base)
    g.fillStyle = "rgba(0,0,0,.45)"; caminho(1.5, 2.5); g.fill();
    // latão escovado
    const lg = g.createLinearGradient(x, y, x + W, y + H);
    lg.addColorStop(0, "#9c8460"); lg.addColorStop(0.25, "#c2a87e"); lg.addColorStop(0.5, "#b0966d"); lg.addColorStop(0.75, "#c7ae85"); lg.addColorStop(1, "#8e7756");
    g.fillStyle = lg; caminho(); g.fill();
    g.save(); caminho(); g.clip();
    let sem = 0; for (const ch of id) sem = (sem * 31 + ch.charCodeAt(0)) >>> 0; // riscos sempre iguais para o mesmo ícone
    const rnd = () => ((sem = (sem * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < H * 1.6; k++) { const yy = y + rnd() * H; g.fillStyle = rnd() < 0.5 ? `rgba(255,240,205,${0.05 + rnd() * 0.08})` : `rgba(60,42,20,${0.04 + rnd() * 0.07})`; g.fillRect(x, yy, W, 0.8); }
    // brilho suave em cima (metal curvo na borda boleada)
    const br = g.createLinearGradient(0, y, 0, y + H); br.addColorStop(0, "rgba(255,246,220,.35)"); br.addColorStop(0.35, "rgba(255,246,220,0)"); br.addColorStop(0.8, "rgba(60,40,15,0)"); br.addColorStop(1, "rgba(60,40,15,.3)");
    g.fillStyle = br; g.fillRect(x, y, W, H);
    g.restore();
    // chanfro claro por dentro e filete escuro por fora
    g.lineWidth = 1.6; g.strokeStyle = "rgba(255,240,210,.5)"; caminho(0, 0, 1.6); g.stroke();
    g.lineWidth = 1.2; g.strokeStyle = "rgba(40,30,15,.85)"; caminho(); g.stroke();
    // parafusos
    const r = Math.max(2.4, H * 0.065), m = R * 0.75 + r; // parafusos dentro da curva dos cantos
    for (const [px, py] of [[x + m, y + m], [x + W - m, y + m], [x + m, y + H - m], [x + W - m, y + H - m]]) {
      const rg = g.createRadialGradient(px - r * 0.4, py - r * 0.4, 0.2, px, py, r);
      rg.addColorStop(0, "#f2efe8"); rg.addColorStop(0.6, "#9d978c"); rg.addColorStop(1, "#4a443a");
      g.fillStyle = rg; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
    }
    // letra preta, levemente gravada
    g.textAlign = "center"; g.textBaseline = "middle";
    // 11/12: letra branca com contorno escuro: fica legível no latão mesmo pequena (a preta se perdia no tom do metal)
    g.lineJoin = "round"; g.lineWidth = Math.max(4, fs * 0.2); g.strokeStyle = "#2a1c0a"; g.strokeText(nome, 0, fs * 0.04);
    g.fillStyle = "#ffffff"; g.fillText(nome, 0, fs * 0.04);

  }
  g.restore();
}
function iconTexture(name, placa, cor) {
  const tex = new THREE.Texture();
  const img = new Image();
  // a fonte da plaquinha precisa estar carregada antes de desenhar no canvas
  const fonte = () => (placa && document.fonts?.load ? document.fonts.load(`800 36px ${FONTE_PLACA}`).catch(() => {}) : Promise.resolve());
  img.onload = () => fonte().then(() => {
    const S = 512, size = 448, off = (S - size) / 2 - 6; // 11/12: ícones realistas (cenas 3D) pedem mais resolução
    const c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d");
    g.save(); g.filter = "blur(10px)"; g.globalAlpha = 0.5; g.shadowColor = "#000";
    const sh = document.createElement("canvas"); sh.width = sh.height = S;
    const sg = sh.getContext("2d"); sg.drawImage(img, off, off, size, size); sg.globalCompositeOperation = "source-in"; sg.fillStyle = "#001018"; sg.fillRect(0, 0, S, S);
    if (!ICONE_LIMPO) g.drawImage(sh, 6, 18); g.restore(); // 11/12: sem a sombra desenhada embaixo (as maquetes já têm sombra própria)
    g.drawImage(img, off, off, size, size);
    if (placa) desenhaPlaca(g, off, size, placa, cor);
    tex.image = c; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
  });
  img.src = icons[name];
  return tex;
}

// ---- fundo: particulas ----
let stars;
{
  const n = 1800, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 18 + Math.random() * 60, t = Math.random() * TAU, p = Math.acos(2 * Math.random() - 1);
    pos.set([r * Math.sin(p) * Math.cos(t), r * Math.cos(p) * 0.6, r * Math.sin(p) * Math.sin(t)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8fd8ff, map: glowTexture("#ffffff"), size: 0.28, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(stars);
}

// ---- hub central ----
let logoSprite = null, logoPivot = null;
// 11/12 (teste): a logo da Método gira em volta do globo, no plano da roda (false = fica parada abaixo do globo)
const LOGO_GIRA = true, LOGO_R = 2.75;
const hub = new THREE.Group();
scene.add(hub);
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 2), new THREE.MeshBasicMaterial({ color: 0x33c4ae, wireframe: true, transparent: true, opacity: 0.35 }));
hub.add(core);
const core2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshBasicMaterial({ color: 0xa8e8ff, wireframe: true, transparent: true, opacity: 0.22 }));
hub.add(core2);
const hubGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("#33c4ae"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
hubGlow.scale.set(6, 6, 1);
hub.add(hubGlow);
// 11/12: o nome da Método saiu da frente do globo (cobria a I.A) e virou uma faixa logo abaixo dele, em branco com brilho
const LOGO_W = 2.7, LOGO_H = LOGO_W * 185 / 721;
{
  const im = new Image();
  im.onload = () => {
    const c = Object.assign(document.createElement("canvas"), { width: 801, height: 265 }), g = c.getContext("2d");
    const t2 = Object.assign(document.createElement("canvas"), { width: 721, height: 185 }), c2 = t2.getContext("2d");
    c2.drawImage(im, 90, 374, 721, 185, 0, 0, 721, 185); c2.globalCompositeOperation = "source-in"; c2.fillStyle = "#ffffff"; c2.fillRect(0, 0, 721, 185);
    g.shadowColor = "rgba(90,230,215,.9)"; g.shadowBlur = 26; g.drawImage(t2, 40, 40); g.shadowBlur = 0; g.drawImage(t2, 40, 40);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.scale.set(LOGO_W * 801 / 721, LOGO_H * 265 / 185, 1);
    s.material.depthTest = false; s.renderOrder = 5;
    logoSprite = s;
    if (LOGO_GIRA) { logoPivot = new THREE.Group(); tilt.add(logoPivot); s.position.set(LOGO_R, 0, 0); logoPivot.add(s); }
    else { s.position.set(0, -2.35, 0); hub.add(s); }
  };
  im.src = logoUrl;
}

// "I.A" 3D preso dentro do globo interno, girando; a cor acompanha o icone que passa no topo
let aiGroup = null, aiMat = null, aiGlow = null;
const aiColor = new THREE.Color("#33c4ae");
{
  const depth = 0.24, bev = { depth, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 18 };
  const poly = (pts, hole) => { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); if (hole) sh.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y)))); return sh; };
  const shapes = [
    poly([[-1.02, 0], [-0.74, 0], [-0.74, 1], [-1.02, 1]]),                                  // I
    (() => { const sh = new THREE.Shape(); sh.absarc(-0.5, 0.14, 0.14, 0, TAU, false); return sh; })(), // .
    poly([[-0.34, 0], [-0.03, 0], [0.06, 0.26], [0.46, 0.26], [0.55, 0], [0.86, 0], [0.42, 1], [0.1, 1]], // A
      [[0.14, 0.5], [0.38, 0.5], [0.26, 0.82]]),
  ];
  const geo = new THREE.ExtrudeGeometry(shapes, bev);
  geo.translate(-0.1, -0.5, -depth / 2); // centraliza (largura ~1,9 / altura 1)
  aiMat = new THREE.MeshStandardMaterial({ color: aiColor, emissive: aiColor, emissiveIntensity: 0.85, metalness: 0.25, roughness: 0.3, envMapIntensity: 1.2 });
  const mesh = new THREE.Mesh(geo, aiMat);
  aiGroup = new THREE.Group();
  aiGroup.add(mesh);
  aiGroup.scale.setScalar(0.88);
  aiGroup.position.set(0, 0, 0); // exatamente no centro do globo, por tras do nome
  aiGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("#ffffff"), color: aiColor, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0.5 }));
  aiGlow.scale.set(3.2, 2.4, 1); aiGlow.position.copy(aiGroup.position); aiGlow.renderOrder = 4;
  hub.add(aiGroup); hub.add(aiGlow);
}

// ---- itens: 16 da mandala geral + filhos (Colaboracao e Cases) ----
const ITEMS = NODES.map((d) => ({ d, kind: "base", parent: null }));

const VIEWS = { all: "Todas as soluções", com: GROUPS.com.name, con: GROUPS.con.name, seg: GROUPS.seg.name, tic: GROUPS.tic.name, loc: GROUPS.loc.name, col: GROUPS.col.name, cases: GROUPS.cases.name };
// 11/12: a Oi saiu da abertura (a roda já começa viva). COM_OI = true traz de volta a Oi, a placa Método + Oi e a entrada do COLR.
const COM_OI = false;
let colrStarted = false;
let colrIn = !COM_OI; // com a Oi, o COLR entra na roda quando a Oi entra no globo; sem ela, o orelhão já está na roda
let view = "all";
// papel de cada esfera em cada visao: "main" gira na mandala, "sat" orbita ao redor como satelite, "hidden" fica oculta
const roleOf = (it, v) => {
  if (INTERNOS.includes(it.d.id)) return "hidden"; // ficam dentro de outros servicos (abas), nao giram como esferas
  if (it.d.id === "orelhao" && !colrIn) return "hidden";
  if (v === "all") return "main";
  if (v === "col") return it.d.id === "unificada" ? "main" : "sat"; // Colaboracao = Comunicacao Unificada e Colaboracao
  return it.d.group === v ? "main" : "sat";
};

// ---- orbita inclinada (efeito satelite) ----
const tilt = new THREE.Group();
tilt.rotation.set(0.68, 0, 0.2); // 11/12: roda mais de frente (mais redonda na tela); antes 0.5
scene.add(tilt);
const ring = new THREE.Group();
tilt.add(ring);
const RADIUS = 6;
const orbGeo = new THREE.SphereGeometry(0.62, 48, 48);
const satGeo = new THREE.TorusGeometry(0.9, 0.014, 8, 90);
const glowTex = {};
// orbita dos satelites (esferas fora do grupo escolhido): maior, inclinada ao contrario, sem ligacao com o centro
const RS = 9.8;
const satTilt = new THREE.Group();
satTilt.rotation.set(-0.38, 0, 0.42);
scene.add(satTilt);
const satTrail = (() => {
  const pts = [];
  for (let i = 0; i <= 200; i++) { const a = (i / 200) * TAU; pts.push(new THREE.Vector3(Math.cos(a) * RS, 0, Math.sin(a) * RS)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x8fd8ff, dashSize: 0.25, gapSize: 0.35, transparent: true, opacity: 0 }));
  l.computeLineDistances();
  satTilt.add(l);
  return l;
})();
const nodes = ITEMS.map((it, i) => {
  const d = it.d;
  const color = GROUPS[d.group].color;
  const holder = new THREE.Group();
  const orb = new THREE.Mesh(
    orbGeo,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color).multiplyScalar(["cases", "loc", "tic"].includes(d.group) ? 0.85 : 0.4), emissive: color, emissiveIntensity: ["cases", "loc", "tic"].includes(d.group) ? 0.15 : 0.22,
      metalness: 0.2, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5, transparent: true,
      colorWrite: false, depthWrite: false, // 09/12: a bola de vidro saiu (só o ícone com o contorno); ela continua invisível como área de clique
    })
  );
  holder.add(orb);
  const pivot = new THREE.Group();
  pivot.rotation.set(1.1 + (i % 4) * 0.35, 0.3 * i, 0);
  const sat = new THREE.Mesh(satGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 }));
  pivot.add(sat);
  holder.add(pivot);
  glowTex[color] ||= glowTexture(color);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex[color], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(2.3, 2.3, 1);
  holder.add(glow);
  glow.visible = false; sat.visible = false; // 11/12: ícones limpos, sem o brilho (sombreado) atrás e sem o anel em volta
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(d.icon, d.id, color), transparent: true, depthWrite: false, depthTest: false }));
  icon.scale.set(ICONE_ESC, ICONE_ESC, 1); // 11/12: ícones realistas (cenas 3D) maiores, para ler o serviço
  icon.renderOrder = 10;
  holder.add(icon);
  scene.add(holder); // posicao em coordenadas do mundo (mistura orbita principal e de satelite)
  const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.18 }));
  ring.add(line);
  const el = document.createElement("div");
  el.className = "label";
  el.style.setProperty("--c", color);
  el.style.setProperty("--ink", GROUPS[d.group].ink);
  el.innerHTML = `<small>${GROUPS[d.group].name.replace(/</g, "&lt;")}</small><b>${d.title.replace(/</g, "&lt;")}</b>`; // etiqueta holográfica: área em cima, serviço embaixo
  labelsEl.appendChild(el);
  // 11/12 (teste): nome fixo embaixo de cada ícone, para reconhecer rápido (o nome grande ao passar o mouse continua)
  let cap = null;
  if (NOME_FIXO) { cap = document.createElement("div"); cap.className = "ncap"; cap.style.setProperty("--c", color); cap.textContent = NOME_PLACA[d.id] || NOME_CURTO[d.id] || d.title; labelsEl.appendChild(cap); }
  el.addEventListener("click", (e) => { e.stopPropagation(); if (hovered === i) { hovered = -1; activate(i); } }); // toque no nome abre o card
  orb.userData.idx = i;
  return { it, d, holder, orb, pivot, sat, glow, icon, e: 0, el, cap, line, color, role: "main", a: 0, ta: 0, sbase: 0, vis: 1, tvis: 1, m: 0, tm: 0, phase: Math.random() * 6.28, scale: 1 };
});
function layout(snap) {
  const mains = [], sats = [];
  nodes.forEach((n) => {
    const wasMain = n.role === "main" && n.vis > 0.05 && n.m < 0.5;
    n.role = roleOf(n.it, view);
    n.wasMain = wasMain;
    n.tvis = n.role === "hidden" ? 0 : 1;
    n.tm = n.role === "sat" ? 1 : 0;
    if (n.role === "main") mains.push(n); else if (n.role === "sat") sats.push(n);
  });
  mains.forEach((n, k) => { const ta = (k / mains.length) * TAU; if (snap && !n.wasMain) n.a = ta; n.ta = ta; });
  sats.forEach((n, k) => (n.sbase = (k / sats.length) * TAU));
}
layout(true);
nodes.forEach((n) => { n.a = n.ta; n.vis = n.tvis; n.m = n.tm; });

// trilha orbital
{
  const pts = [];
  for (let i = 0; i <= 160; i++) { const a = (i / 160) * TAU; pts.push(new THREE.Vector3(Math.cos(a) * RADIUS, 0, Math.sin(a) * RADIUS)); }
  tilt.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x33c4ae, transparent: true, opacity: 0.22 })));
}

// ---- projetos futuros: satelites em orbita distante, sem ligacao; de tempos em tempos "tentam se conectar" (ida e volta) ----
const FUTURES = [
  { name: "TP-Link", sub: "Modems", color: "#4acbd6", dish: 0.28, clickable: true, data: TPLINK },
  { name: "Starlink", sub: "Internet por satélite", color: "#e8f1ff", dish: 0.5, clickable: true, data: STARLINK },
  { name: "COLR · Orelhão", sub: "Telefonia pública", color: "#ffc247", dish: 0.26, clickable: true, data: COLR },
  { name: "Projeto QR CODE", sub: "Seu orelhão agora é digital", color: "#7dff9a", dish: 0.3, clickable: true, data: QR, qr: true },
  { name: "Vivo Emergência Brasil", sub: "190 · 192 · 193", color: "#b36bff", dish: 0.3, clickable: true, data: VIVO },
  { name: "Parceiros Método", sub: "Clientes públicos e privados", color: "#ff9a5c", dish: 0.3, clickable: true, data: PARCEIROS },
  { name: "Fibra óptica", sub: "Ligações de fibra", color: "#4d84ff", dish: 0.26, clickable: true, data: FIBRA },
];
// 11/12: fora da órbita por enquanto (voltam no futuro: é só tirar daqui). Starlink entrou na roda; sem a Oi, o COLR já está na roda.
const FORA_DA_ORBITA = [VIVO, FIBRA, STARLINK, PARCEIROS, ...(COM_OI ? [] : [COLR])]; // 11/12: Parceiros virou aba do painel do Grupo MÉTODO
FUTURES.splice(0, FUTURES.length, ...FUTURES.filter((f) => !FORA_DA_ORBITA.includes(f.data)));
// 11/12: a órbita fica no mesmo plano da roda e por fora dela: os satélites dão a volta sem passar por cima dos ícones
const RFX = 10.6, RFZ = 10.6;
const futTilt = new THREE.Group();
futTilt.rotation.copy(tilt.rotation); // mesmo plano da roda (antes: inclinada, cruzava os ícones)
scene.add(futTilt);
futTilt.updateMatrix();
{
  const pts = [];
  for (let i = 0; i <= 200; i++) { const a = (i / 200) * TAU; pts.push(new THREE.Vector3(Math.cos(a) * RFX, 0, Math.sin(a) * RFZ)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xffd9a0, dashSize: 0.12, gapSize: 0.5, transparent: true, opacity: 0.16 }));
  l.computeLineDistances();
  futTilt.add(l);
}
const futBody = new THREE.BoxGeometry(0.9, 0.4, 0.4), futPanel = new THREE.BoxGeometry(0.62, 0.02, 0.34), futPole = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8);
// textura da logo (recortada, verde do cabecalho) usada como "marca" pintada nos satelites
const LOGO_AR = 721 / 185;
const decalTex = new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 1000, height: 300 }));
decalTex.colorSpace = THREE.SRGBColorSpace; decalTex.anisotropy = 8;
{
  const im = new Image();
  im.onload = () => {
    const c = decalTex.image, g = c.getContext("2d");
    g.drawImage(im, 90, 374, 721, 185, 140, 57, 721, 185);
    g.globalCompositeOperation = "source-in"; g.fillStyle = "#2f9190"; g.fillRect(0, 0, 1000, 300);
    decalTex.needsUpdate = true;
  };
  im.src = logoUrl;
}
const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const qrTex = new THREE.TextureLoader().load(qrUrl); qrTex.colorSpace = THREE.SRGBColorSpace; qrTex.anisotropy = 8;
const qrMat = new THREE.MeshBasicMaterial({ map: qrTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
// 11/12: os satélites da órbita usam o mesmo satélite que aparece dentro do ícone da Starlink (recorte em assets/satelite.webp);
// SAT_IMAGEM = false volta para o satélite montado em 3D (caixa, painéis, antena e plaquinha da Método)
const SAT_IMAGEM = true;
const satImgTex = SAT_IMAGEM ? new THREE.TextureLoader().load("/portfolio/assets/satelite.webp", (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }) : null;
const futs = FUTURES.map((f, i) => {
  const holder = new THREE.Group();
  const col = new THREE.Color(f.color);
  const body = SAT_IMAGEM
    ? new THREE.Sprite(new THREE.SpriteMaterial({ map: satImgTex, transparent: true, depthWrite: false }))
    : new THREE.Mesh(futBody, new THREE.MeshStandardMaterial({ color: 0xcfd8e2, metalness: 0.7, roughness: 0.3, emissive: col, emissiveIntensity: 0.25 }));
  if (SAT_IMAGEM) { body.scale.set(2.5, 2.5 * 229 / 431, 1); body.position.y = 0.3; }
  holder.add(body);
  if (!SAT_IMAGEM) {
  const pm = new THREE.MeshStandardMaterial({ color: 0x1d4f9a, metalness: 0.5, roughness: 0.25, emissive: 0x0a3c8a, emissiveIntensity: 0.55 });
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(futPanel, pm); p.position.x = sx * 0.9; holder.add(p); }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(f.dish, 20, 10, 0, TAU, 0, Math.PI / 2.2), new THREE.MeshStandardMaterial({ color: 0xf2f6fa, metalness: 0.4, roughness: 0.35, side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.15 }));
  dish.rotation.x = Math.PI * 0.5 + 0.35; dish.position.set(0, 0.06, 0.34);
  if (f.qr) { dish.rotation.x *= -1; dish.position.z *= -1; } // no satelite do QR Code a cupula vai para tras e a frente da caixa fica livre para o QR
  holder.add(dish);
  if (f.qr) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.37), qrMat); q.position.set(0, 0, 0.202); holder.add(q); } // QR colado so na frente da caixa
  // nome da Metodo estampado na cupula (antena): acompanha o satelite e so aparece quando a cupula passa de frente
  // plaquinha branca com a marca da Metodo sobre uma haste, no alto do satelite: cresce e diminui junto com ele
  { const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.03), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.25 }));
    plate.position.set(0, 0.66, 0); holder.add(plate);
    for (const sz of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.3), decalMat); m.position.set(0, 0.66, sz * 0.0165); if (sz < 0) m.rotation.y = Math.PI; holder.add(m); } }
  const pole = new THREE.Mesh(futPole, new THREE.MeshBasicMaterial({ color: 0xcfd8e2 })); pole.position.set(0, 0.31, 0); holder.add(pole); // anteninha pequena sobre a caixa
  }
  const hit = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = 0.4; hit.userData.data = f.data; holder.add(hit);
  const led = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(f.color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  if (SAT_IMAGEM) { led.scale.set(0.55, 0.55, 1); led.position.set(-0.29, -0.08, 0.05); } else { led.scale.set(0.9, 0.9, 1); led.position.set(0, 0.43, 0); }
  holder.add(led);
  scene.add(holder);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: col, dashSize: 0.22, gapSize: 0.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  line.frustumCulled = false; scene.add(line);
  const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(f.color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  tip.scale.set(1.1, 1.1, 1); scene.add(tip);
  const el = document.createElement("div");
  el.className = "flabel"; el.style.setProperty("--c", f.color);
  el.innerHTML = `<b>${f.name}</b><span>${f.sub}</span>`;
  labelsEl.appendChild(el);
  return { f, sl: i / FUTURES.length, tsl: i / FUTURES.length, holder, body, hit, led, line, tip, el, base: (i / FUTURES.length) * TAU + 0.5, off: i * 4.3, per: 17 + i * 2.1 };
});
let futLastT = 0, colrArrive = null; // colrArrive: instante em que o satelite do COLR entrou no icone do orelhao
// o satelite COLR deixa a orbita e entra na roda como item do grupo Comunicacao (quando a Oi comeca a entrar no globo)
function startColrEntry() {
  const c = futs.find((o) => o.f.data === COLR);
  if (!c || c.leaving !== undefined) return;
  c.leaving = clockT;
  const rest = futs.filter((o) => o.leaving === undefined);
  rest.forEach((o, k) => (o.tsl = k / rest.length));
}
function pickFuture(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const near = ray.intersectObjects(nodes.filter((n) => n.tvis > 0 && n.vis > 0.6).map((n) => n.orb))[0];
  const hit = ray.intersectObjects(futs.filter((o) => o.f.clickable).map((o) => o.hit))[0];
  return hit && (!near || hit.distance < near.distance) ? hit.object.userData.data : null;
}
const fPos = new THREE.Vector3(), fEnd = new THREE.Vector3(), colrFront = new THREE.Vector3();
const colrBeam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0xffd36b, dashSize: 0.28, gapSize: 0.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
colrBeam.frustumCulled = false; scene.add(colrBeam);
function colrBeamTo(a, from, cn) { // traco listrado do satelite ate o icone do orelhao
  colrBeam.material.opacity = a * 0.95; colrBeam.visible = a > 0.01;
  if (a <= 0.01 || !cn) return;
  const ps = colrBeam.geometry.attributes.position; ps.setXYZ(0, from.x, from.y, from.z); ps.setXYZ(1, cn.holder.position.x, cn.holder.position.y, cn.holder.position.z); ps.needsUpdate = true; colrBeam.computeLineDistances();
}
// satelites chegam perto dos icones, mas nunca por cima: empurra o satelite para fora do icone (na tela)
const dvP = new THREE.Vector3(), dvN = new THREE.Vector3();
function desviar(o, wpx, hpx) {
  dvP.copy(fPos).project(camera);
  let sx = (dvP.x * 0.5 + 0.5) * wpx, sy = (-dvP.y * 0.5 + 0.5) * hpx, ox = 0, oy = 0;
  const ppu = hpx / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(fPos)); // pixels por unidade do mundo, na distancia do satelite
  const minD = 2.1 * ppu;
  for (let pass = 0; pass < 2; pass++) nodes.forEach((n) => {
    if (n.vis < 0.3 || !n.holder.visible) return;
    dvN.copy(n.holder.position).project(camera);
    const nx = (dvN.x * 0.5 + 0.5) * wpx, ny = (-dvN.y * 0.5 + 0.5) * hpx;
    const dx = sx + ox - nx, dy = sy + oy - ny, d = Math.hypot(dx, dy) || 1;
    if (d < minD) { ox += (dx / d) * (minD - d); oy += (dy / d) * (minD - d); }
  });
  o.px = (o.px || 0) + (ox - (o.px || 0)) * 0.12; o.py = (o.py || 0) + (oy - (o.py || 0)) * 0.12;
  if (Math.abs(o.px) + Math.abs(o.py) < 0.5) return;
  dvP.set(((sx + o.px) / wpx) * 2 - 1, -((sy + o.py) / hpx) * 2 + 1, dvP.z).unproject(camera);
  fPos.copy(dvP);
}
const ease = (x) => x * x * (3 - 2 * x);
// distancia igual entre os satelites ao longo da orbita (comprimento de arco, nao angulo): ficam sempre simetricos
const ARC = (() => { const n = 720, c = [0]; let px = RFX, pz = 0; for (let k = 1; k <= n; k++) { const q = (k / n) * TAU, x = Math.cos(q) * RFX, z = Math.sin(q) * RFZ; c.push(c[k - 1] + Math.hypot(x - px, z - pz)); px = x; pz = z; } return c; })();
function arcAngle(f) {
  f = ((f % 1) + 1) % 1; const n = ARC.length - 1, L = ARC[n] * f;
  let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ARC[m] <= L) lo = m; else hi = m; }
  return ((lo + (L - ARC[lo]) / (ARC[hi] - ARC[lo])) / n) * TAU;
}
const tiltInv = new THREE.Matrix4();
function updateFutures(t, w, h) {
  futLastT = futLastT || t;
  futs.forEach((o, i) => {
    o.sl += (o.tsl - o.sl) * (1 - Math.exp(-Math.min(0.1, t - futLastT) * 1.2));
    const a = arcAngle(o.sl + 0.5 / TAU - t * 0.045 / TAU);
    fPos.set(Math.cos(a) * RFX, Math.sin(t * 0.6 + i) * 0.25, Math.sin(a) * RFZ).applyMatrix4(futTilt.matrix);
    let lp = 0;
    let gl = 0; // brilho do satelite que vai entrar
    const apos = o.leaving !== undefined && t >= o.leaving + 9; // durante o voo de entrada nao desvia dos icones
    if (!apos) desviar(o, w, h);
    if (o.leaving !== undefined) {
      // roteiro (s depois da Oi terminar): 3 icone do orelhao nasce | 6-9 o satelite se ilumina | 8,5 o traco listrado cai sobre o icone | 9,5-14,5 voa ate a frente do icone | para 1,5 s | entra, com clarao
      const L = o.leaving, cn = nodes.find((x) => x.d.id === "orelhao");
      if (!colrIn && t >= L + 3) { colrIn = true; layout(true); applyPose(); }
      gl = t >= L + 6 && t < L + 9 ? Math.sin((t - L - 6) / 3 * Math.PI) : 0;
      const el = t - L - 9.5;
      const tracoOn = colrIn && cn && t >= L + 8.5 && colrArrive === null;
      if (el > 0 && cn && colrIn) {
        colrFront.copy(camera.position).sub(cn.holder.position).normalize().multiplyScalar(1.5).add(cn.holder.position);
        fPos.lerp(colrFront, ease(Math.min(1, el / 5)));
        lp = Math.min(1, Math.max(0, (el - 6.5) / 1.3));
        if (lp > 0) fPos.copy(colrFront).lerp(cn.holder.position, ease(lp));
        o.el.style.opacity = 0; o.line.material.opacity = 0; o.tip.material.opacity = 0;
        colrBeamTo(tracoOn ? Math.min(1, (t - L - 8.5) / 0.8) * (1 - ease(lp)) : 0, fPos, cn);
        if (lp >= 1) { o.holder.visible = false; colrBeamTo(0, fPos, cn); if (colrArrive === null) colrArrive = t; return; }
        o.holder.visible = true;
        o.holder.position.copy(fPos); o.holder.scale.setScalar(0.5 * 0.85 * (1 - ease(lp)) + 0.001);
        o.holder.rotation.y = t * 0.35 + i;
        return;
      }
      colrBeamTo(tracoOn ? Math.min(1, (t - L - 8.5) / 0.8) : 0, fPos, cn);
      if (gl > 0) { const q = fPos.clone().project(camera); colrGlow.style.transform = `translate(${(q.x * 0.5 + 0.5) * w}px, ${(-q.y * 0.5 + 0.5) * h}px) translate(-50%, -50%) scale(${(0.5 + gl * 1.1).toFixed(2)})`; }
      colrGlow.style.opacity = gl.toFixed(3);
    }
    o.holder.position.copy(fPos);
    const dg = fPos.length(), kk = THREE.MathUtils.clamp((dg - 5) / 7, 0, 1);
    // 11/12: perto do alto e do fim da tela o satélite encolhe; nas laterais cresce, para ver e reconhecer o produto
    v.copy(fPos).project(camera);
    const borda = Math.min(1, Math.abs(h > w ? v.x : v.y)), // em pé (celular) o espaço livre fica em cima e embaixo: lá ele cresce e encolhe nas laterais
      kTela = THREE.MathUtils.clamp(1.3 - 0.75 * Math.pow(borda, 1.6), 0.55, 1.3);
    // por dentro da roda (celular em pé, ao passar pelas laterais): bem pequeno e sem nome, para não disputar com os ícones
    dvN.copy(fPos).applyMatrix4(tiltInv.copy(tilt.matrix).invert());
    const dentro = Math.hypot(dvN.x, dvN.z) < RADIUS + 0.6, kAlvo = dentro ? 0.5 : kTela;
    o.kTela = o.kTela === undefined ? kAlvo : o.kTela + (kAlvo - o.kTela) * 0.15;
    o.holder.scale.setScalar((0.85 + 0.8 * kk) * 0.5 * (1 - ease(lp)) * (1 + 0.55 * gl) * o.kTela); // o satelite (e a logo pintada nele) cresce ao se afastar do globo e diminui ao se aproximar
    if (SAT_IMAGEM) { o.holder.rotation.y = 0; o.body.material.rotation = Math.sin(t * 0.5 + i) * 0.12; } // imagem: só balança de leve (girar a imagem não faz sentido)
    else { o.holder.rotation.y = o.fixRot ?? t * 0.35 + i; o.body.rotation.z = Math.sin(t * 0.5 + i) * 0.1; }
    o.led.material.opacity = 0.55 + 0.45 * Math.sin(t * 3 + i * 2);
    // ciclo: espera -> estica o traco ate perto do globo -> segura piscando -> volta
    const u = ((t + o.off) % o.per) / o.per;
    let p = 0;
    if (u > 0.14 && u < 0.38) p = ease((u - 0.14) / 0.24);
    else if (u >= 0.38 && u < 0.52) p = 1;
    else if (u >= 0.52 && u < 0.76) p = 1 - ease((u - 0.52) / 0.24);
    const hold = u >= 0.38 && u < 0.52;
    const dir = fPos.clone().normalize();
    fEnd.copy(dir).multiplyScalar(RADIUS + 1.6);
    const tipP = fPos.clone().lerp(fEnd, p);
    const pos = o.line.geometry.attributes.position;
    pos.setXYZ(0, fPos.x, fPos.y, fPos.z); pos.setXYZ(1, tipP.x, tipP.y, tipP.z); pos.needsUpdate = true;
    o.line.computeLineDistances();
    const blink = hold ? 0.6 + 0.4 * Math.sin(t * 14) : 1;
    o.line.material.opacity = Math.min(p * 3, 1) * 0.75 * blink;
    o.tip.position.copy(tipP);
    o.tip.material.opacity = Math.min(p * 3, 1) * blink;
    o.tip.scale.setScalar(hold ? 1.5 + 0.5 * Math.sin(t * 14) : 1.0);
    v.copy(fPos).project(camera);
    const behind = v.z > 1;
    const gap = 6 + 24 * o.holder.scale.x;
    o.el.style.setProperty("--gap", (gap + 2).toFixed(1) + "px");
    const ek = 0.55 + 0.45 * (o.kTela ?? 1), meia = (o.el.offsetWidth * ek) / 2 + 6; // o nome não sai pela lateral da tela
    const ex = Math.min(Math.max((v.x * 0.5 + 0.5) * w, meia), w - meia);
    o.el.style.transform = `translate(-50%, 0) translate(${ex}px, ${(-v.y * 0.5 + 0.5) * h + gap}px) scale(${ek.toFixed(3)})`;
    o.el.style.opacity = behind || (o.kTela ?? 1) < 0.8 ? 0 : 1; // 11/12: pequeno (perto da borda) fica sem o nome
    o.el.classList.toggle("conn", hold);
    if (lp > 0) { o.line.material.opacity = 0; o.tip.material.opacity = 0; o.el.style.opacity = 0; }
  });
  futLastT = t;
}


// ---- Grupo Oi: "meteoro" parado no alto a direita, esperando para entrar no globo da Metodo (aquisicao); de tempos em tempos avanca e se funde ao globo ----
const OI_PER = 121; // 0-30 s no canto | 30-40 viaja (meteoro) | 40-47 fica embaixo, placa surge | 47-53 sobe para a placa | 53-113 juntos (balanco leve, 60 s) | 113-121 volta como meteoro; logo branca de novo
const oiEl = document.createElement("div");
oiEl.className = "oi";
oiEl.innerHTML = `<i class="oi-tail"></i><i class="oi-glow"></i><img src="${oiUrl}" alt="Oi"><span class="oi-cap"><b>Telefonia fixa da Oi</b><em>orelhões, imóveis e antenas<br>a caminho da Método</em></span><span class="oi-arrow">Clique aqui &#10230;</span>`;
const oiFlash = document.createElement("div"); oiFlash.className = "oi-flash";
const colrFlash = document.createElement("div"); colrFlash.className = "oi-flash";
const colrGlow = document.createElement("div"); colrGlow.className = "oi-flash gold"; colrGlow.style.opacity = 0;
labelsEl.append(...(COM_OI ? [oiEl] : []), oiFlash, colrFlash, colrGlow);
oiEl.querySelector("img").addEventListener("click", (e) => { e.stopPropagation(); if (oiStart === null) oiStart = clockT; }); // 1o clique: a Oi entra no globo (so uma vez por sessao)
const oiLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0x5be34f, dashSize: 0.3, gapSize: 0.22, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
oiLine.frustumCulled = false; scene.add(oiLine);
const oiTip = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("#5be34f"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
oiTip.scale.set(1.3, 1.3, 1); scene.add(oiTip);
let oiStart = null, oiDone = false, clockT = 0;
let oiX = 0, oiY = 0, oiInit = false, oiPow = 0, oiLastT = 0, oiPlate = null, oiBadge = null, oiDockX = null, oiDockY = null;
const oiW = new THREE.Vector3();
const oiGreen = new THREE.Color(0x2f9190);
const oiV = new THREE.Vector3(), oiA = new THREE.Vector3(), oiG = new THREE.Vector3();
function oiWorld(px, py, w, h, out) {
  oiV.set((px / w) * 2 - 1, -(py / h) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
  return out.copy(camera.position).addScaledVector(oiV, camera.position.length());
}
function updateOi(t, w, h) {
  if (!COM_OI) { clockT = t; return; }
  const narrow = w <= 800 || w / h < 1, open = selected >= 0 || futOpen;
  const pw = narrow || !open ? 0 : panelW(w);
  const retrato = narrow && w / h < 0.8; // celular em pé: Oi pequena no canto de cima, texto à esquerda dela (mandala.css)
  const ax = retrato ? w - 52 : narrow ? w - 110 : w - pw - (pw ? 250 : 190), ay = retrato ? 64 + 6 : (narrow ? 64 : 82) + 100;
  if (!oiInit) { oiX = ax; oiY = ay; oiInit = true; }
  oiX += (ax - oiX) * 0.1; oiY += (ay - oiY) * 0.1;
  const g = oiG.set(0, 0, 0).project(camera), gx = (g.x * 0.5 + 0.5) * w, gy = (-g.y * 0.5 + 0.5) * h;
  clockT = t;
  const u = oiStart === null ? 0 : Math.min(t - oiStart + 30, 60); // segundos do roteiro; depois de entrar, fica la
  oiDone = u >= 53;
  if (oiDone && !colrStarted) { colrStarted = true; startColrEntry(); } // so depois da Oi terminar comeca o evento do COLR (ele nao fica ofuscado pela Oi)
  oiEl.classList.toggle("busy", oiStart !== null);
  oiEl.classList.toggle("recolhida", retrato && open); // celular em pé com painel aberto: a roda sobe para a faixa da Oi
  // 0-.58 espera | .58-.62 carrega | .62-.76 viaja ate o globo | .76-.90 fica sob o nome da Metodo | .90-1 volta ao lugar dela
  const p = u < 30 ? 0 : u < 40 ? ease((u - 30) / 10) : u < 113 ? 1 : 1 - ease((u - 113) / 8);
  // 1) a Oi chega e fica embaixo, no globo; 2) a placa da Metodo se forma; 3) so entao a Oi sobe para dentro da placa, sob o nome
  let dx = gx, dy = gy + Math.min(w, h) * 0.13;
  const q = u < 47 ? 0 : u < 53 ? ease((u - 47) / 6) : 1;
  if (u < 113 && oiBadge && oiPlate.visible && q > 0) { oiBadge.getWorldPosition(oiW); oiW.project(camera); dx += ((oiW.x * 0.5 + 0.5) * w - dx) * q; dy += ((-oiW.y * 0.5 + 0.5) * h - dy) * q; if (q >= 1) { oiDockX = dx; oiDockY = dy; } }
  else if (u >= 113 && oiDockX !== null) { dx = oiDockX; dy = oiDockY; } // na volta, parte do ponto onde estava (a placa some e nao pode puxar o destino para baixo)
  const x = oiX + (dx - oiX) * p, y = oiY + (dy - oiY) * p, sc = 1 - 0.78 * p, op = 1;
  const ang = Math.atan2(oiY - dy, oiX - dx) * 180 / Math.PI;
  oiEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc.toFixed(3)})`;
    oiEl.style.setProperty("--ang", ang.toFixed(1) + "deg");
  oiEl.style.setProperty("--tl", (u < 30 ? 1 : 0.4 + 1.4 * Math.sin(p * Math.PI)).toFixed(2));
  oiEl.classList.toggle("charge", oiStart === null);
  oiEl.classList.toggle("nudge", oiStart === null && t > 30); // demorou para clicar: surge uma setinha discreta apontando para a Oi
  oiEl.classList.toggle("go", p > 0.02);
  const fl = Math.max(0, 1 - Math.abs(u - 40) / 1.2);
  oiFlash.style.transform = `translate(${dx}px, ${dy}px) translate(-50%, -50%) scale(${(0.5 + fl * 0.7).toFixed(2)})`;
  oiFlash.style.opacity = fl.toFixed(3);
  { // luz quando o satelite do COLR entra no icone do orelhao (acende e apaga)
    const cn = nodes.find((x) => x.d.id === "orelhao"), cu = colrArrive === null ? 9 : t - colrArrive, cf = cu < 2.2 ? Math.sin(Math.min(1, cu / 2.2) * Math.PI) : 0;
    if (cn && cf > 0) { const q = cn.holder.position.clone().project(camera); colrFlash.style.transform = `translate(${(q.x * 0.5 + 0.5) * w}px, ${(-q.y * 0.5 + 0.5) * h}px) translate(-50%, -50%) scale(${(0.5 + cf * 1.1).toFixed(2)})`; }
    colrFlash.style.opacity = cf.toFixed(3);
  }
  // com a Oi dentro do globo, o nome Metodo (branco) ganha uma placa verde do cabecalho (#2f9190), maior e levemente curva, como se estivesse sobre o globo
  const oiDt = Math.min(0.1, Math.max(0, t - oiLastT)); oiLastT = t;
  const oiTgt = u >= 41 ? 1 : 0;
  oiPow += (oiTgt - oiPow) * (1 - Math.exp(-oiDt / (oiTgt ? 2.2 : 3.5))); // sobe em ~6 s (a partir de 41 s) e desce devagar, em ~10 s, depois que a Oi sai
  if (logoSprite) {
    if (!oiPlate) {
      const cv = Object.assign(document.createElement("canvas"), { width: 1200, height: 620 }), g = cv.getContext("2d");
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const rr = (x, y, w2, h2, r) => { g.beginPath(); g.roundRect(x, y, w2, h2, r); };
      const draw = (im) => {
        g.clearRect(0, 0, 1200, 620);
        rr(40, 70, 1120, 500, 120); g.fillStyle = "#1d6463"; g.fill();               // espessura (borda de baixo)
        const gr = g.createLinearGradient(0, 40, 0, 540); gr.addColorStop(0, "#35a8a3"); gr.addColorStop(1, "#2a8584");
        rr(40, 40, 1120, 500, 120); g.fillStyle = gr; g.fill();
        g.save(); rr(40, 40, 1120, 500, 120); g.clip();
        const hl = g.createLinearGradient(0, 40, 0, 260); hl.addColorStop(0, "rgba(255,255,255,.28)"); hl.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = hl; g.fillRect(40, 40, 1120, 230); g.restore();
        rr(46, 46, 1108, 488, 114); g.lineWidth = 6; g.strokeStyle = "rgba(190,255,250,.55)"; g.stroke();
        if (im) { // logo da Metodo em branco
          const t2 = document.createElement("canvas"); t2.width = 721; t2.height = 185; const c2 = t2.getContext("2d");
          c2.drawImage(im, 90, 374, 721, 185, 0, 0, 721, 185); c2.globalCompositeOperation = "source-in"; c2.fillStyle = "#fff"; c2.fillRect(0, 0, 721, 185);
          g.drawImage(t2, 600 - 380, 185 - 98, 760, 195);
        }
        tex.needsUpdate = true;
      };
      draw(null);
      const im2 = new Image(); im2.onload = () => draw(im2); im2.src = logoUrl;
      const geo = new THREE.PlaneGeometry(3.5, 3.5 * 620 / 1200, 28, 1) // mesma largura do globo (diametro ~3,4);
      const pa = geo.attributes.position; for (let k = 0; k < pa.count; k++) pa.setZ(k, -0.19 * pa.getX(k) ** 2); // curva suave, acompanhando o globo
      oiPlate = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, opacity: 0, fog: false, toneMapped: false, color: new THREE.Color(1.12, 1.12, 1.12) })); // fog/tone mapping deixavam a placa apagada
      oiPlate.renderOrder = 5; hub.add(oiPlate);
      // simbolo da Oi dentro da placa, embaixo do nome da Metodo: as duas viram uma so
      oiBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68 * 344 / 400), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load(oiUrl, (t) => { t.colorSpace = THREE.SRGBColorSpace; }), transparent: true, depthWrite: false, depthTest: false, opacity: 0, fog: false, toneMapped: false }));
      oiBadge.position.set(0, -0.25, 0.02); oiBadge.renderOrder = 6; oiPlate.add(oiBadge);
    }
    oiPlate.visible = oiPow > 0.01;
    oiPlate.material.opacity = oiPow; const bd = Math.min(1, Math.max(0, (q - 0.95) / 0.05)) * Math.min(1, Math.max(0, (oiPow - 0.85) / 0.15)); oiBadge.material.opacity = bd; oiEl.style.opacity = (1 - bd).toFixed(3);
    oiPlate.scale.setScalar(0.55 + 0.45 * oiPow);
    oiPlate.rotation.set(-0.05, Math.sin(t * 0.45) * 0.5 * q - hub.rotation.y, 0); // desconta o giro do hub: so balanca, nunca da a volta // balanca de leve: um pouco para a lateral, volta de frente, vai para a outra lateral (nunca da a volta)
    logoSprite.material.opacity = Math.max(0, 1 - oiPow * 2.5); // o logo normal some e a placa assume
    hubGlow.material.color.lerp(oiGreen, oiPow);
    hubGlow.scale.setScalar(hubGlow.scale.x * (1 + 0.9 * oiPow));
    core.material.color.lerp(oiGreen, oiPow * 0.6);
  }
  // feixe tracejado do meteoro ate o globo
  oiWorld(x, y, w, h, oiA);
  const dir = oiA.clone().normalize(), end = dir.clone().multiplyScalar(RADIUS * 0.25); // a linha entra no globo
  const pos = oiLine.geometry.attributes.position;
  pos.setXYZ(0, oiA.x, oiA.y, oiA.z); pos.setXYZ(1, end.x, end.y, end.z); pos.needsUpdate = true; oiLine.computeLineDistances();
  const vis = true;
  oiLine.material.opacity = vis ? (0.7 + 0.3 * Math.sin(t * 2.4)) * op : 0;
  oiTip.position.copy(oiA); oiTip.material.opacity = vis ? 0.55 * op : 0;
}

// feixe que sai do centro (hub) e aponta para a esfera escolhida
const beamMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 10, 1, true), beamMat());
const beamHalo = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1, 16, 1, true), beamMat());
scene.add(beam, beamHalo);
const UP = new THREE.Vector3(0, 1, 0);

// ---- camera: a mandala sempre cabe inteira na area livre da tela ----
const camPos = new THREE.Vector3(0, 5, 18), camLook = new THREE.Vector3();
const tgtPos = camPos.clone(), tgtLook = camLook.clone();
let parX = 0, parY = 0, mx = 0, my = 0;
let selected = -1, hovered = -1, focusTheta = 0, futOpen = false, futData = null;

function applyPose(snap) {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const narrow = w <= 800 || w / h < 1, TOP = narrow ? 64 : 82, BOTTOM_PAD = 0;
  let x0 = 0, x1 = w, y0 = TOP, y1 = h - BOTTOM_PAD;
  // celular em pé (tela bem mais alta que larga): a faixa de cima fica para a Oi; a roda desce e cresce (ocupa a parte
  // de baixo, antes vazia), e a órbita dos satélites fica estreita na largura e comprida na altura: eles passam acima
  // e abaixo da roda, sem sair pelas laterais nem cobrir o globo
  const retrato = narrow && w / h < 0.8, livre = !(selected >= 0 || futOpen);
  if (retrato && livre && COM_OI) y0 = TOP + h * 0.24; // sem a Oi, a faixa de cima não precisa ficar reservada
  if (selected >= 0 || futOpen) { if (narrow) y1 = h * 0.42; else { x1 = w - panelW(w); if (panel.classList.contains("xwide")) { x0 = -w * 0.04; x1 -= w * 0.05; } } }
  placeFoco(x0, y0, x1, y1);
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * camera.aspect;
  const fw = (x1 - x0) / w, fh = (y1 - y0) / h;
  const withSats = view !== "all";
  { const k = retrato ? 0.48 : narrow ? 0.62 : 0.88, kz = retrato ? 1.2 : k, kf = retrato ? 0.5 : narrow ? 0.8 : 0.88, kfz = retrato ? 1.45 : narrow ? kf : 0.92; // 11/12: em pé a órbita fica estreita e comprida: os satélites passam acima e abaixo da roda, dentro da tela // satélites dos projetos (kf): por fora da roda, também no celular
    if (futTilt.scale.x !== kf || futTilt.scale.z !== kfz) { futTilt.scale.set(kf, 1, kfz); futTilt.updateMatrix(); }
    if (satTilt.scale.x !== k || satTilt.scale.z !== kz) { satTilt.scale.set(k, 1, kz); satTilt.updateMatrix(); } } // telas estreitas: os satelites ficam mais perto da roda
  const d = Math.max((narrow ? (withSats ? 10.4 : 10) * (retrato ? (COM_OI ? 0.85 : 0.66) : 1) : withSats ? 11.2 : 10.6) / (tanH * fw), (retrato && livre ? 9.4 : withSats ? 6.1 : 5.9) / (tanV * fh)); // 11/12: no computador a roda ficou maior (satélites um pouco mais perto) // em pé: reserva a altura da órbita (satélites acima e abaixo)
  const cx = ((x0 + x1) / 2 / w) * 2 - 1, cy = 1 - ((y0 + y1) / 2 / h) * 2;
  const sx = -cx * tanH * d, sy = -cy * tanV * d - (narrow ? 0 : tanV * d * 0.27); // 11/12: no computador a roda sobe um pouco (a frente, mais perto da câmera, ocupa mais tela e era cortada embaixo)
  tgtPos.set(sx, sy + d * (retrato && livre ? 0.3 : 0.27), d);
  tgtLook.set(sx, sy, 0);
  if (snap) { camPos.copy(tgtPos); camLook.copy(tgtLook); }
}
function resize() {
  if (!vivo) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  applyPose(true);
}
const roStage = new ResizeObserver(resize); roStage.observe(stage); limpezas.push(() => roStage.disconnect());
on(window, "resize", resize);
on(document, "fullscreenchange", () => { resize(); setTimeout(resize, 250); setTimeout(resize, 700); });
resize();

// ---- selecao ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(nodes.filter((n) => n.tvis > 0 && n.vis > 0.6).map((n) => n.orb))[0];
  return hit ? hit.object.userData.idx : -1;
}
// placa da Metodo (depois que a Oi entrou): parte de baixo = Oi (abre o painel da Oi), parte de cima = Metodo (abre o painel da Metodo)
// tela inicial: o unico clique possivel e o botao da Oi (ate ela entrar, ou ate abrir por endereco direto)
const locked = () => COM_OI && oiStart === null && !startId && selected < 0 && !futOpen;
function pickPlate(ev) {
  if (!COM_OI) { // 11/12: sem a Oi, o nome da Método (abaixo do globo) abre o painel da Método, como fazia a placa
    if (!logoSprite) return null;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(logoSprite)[0] ? METODO : null;
  }
  if (!oiDone || !oiPlate || oiPow < 0.9) return null;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const h = ray.intersectObject(oiPlate)[0];
  return h ? (h.uv.y < 0.52 ? OI : METODO) : null;
}
// 11/12: tela de toque (celular, tablet) não tem "passar o mouse": o 1º toque num ícone mostra o nome,
// o 2º toque (no ícone ou no nome) abre o card. Com mouse continua igual (passar mostra, clicar abre).
let toque = false;
renderer.domElement.addEventListener("pointerdown", (e) => { toque = e.pointerType === "touch" || e.pointerType === "pen"; raiz.classList.toggle("toque", toque); });
renderer.domElement.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return; // no toque o nome fica no ícone tocado (não acompanha o dedo)
  mx = (e.clientX / raiz.clientWidth) * 2 - 1;
  my = (e.clientY / raiz.clientHeight) * 2 - 1;
  if (locked()) { hovered = -1; renderer.domElement.style.cursor = "default"; return; }
  hovered = pick(e);
  renderer.domElement.style.cursor = hovered >= 0 || pickFuture(e) || pickPlate(e) ? "pointer" : "default";
});
renderer.domElement.addEventListener("click", (e) => {
  if (locked()) return;
  const pl = pickPlate(e), i = pick(e);
  if (toque && !pl && i >= 0 && i !== hovered && i !== selected && !(selected >= 0 || futOpen)) { hovered = i; return; } // 1º toque: só o nome
  if (toque && hovered >= 0) { const tinha = hovered; hovered = -1; if (i < 0 && !pl && !pickFuture(e) && tinha !== selected) return; } // toque no vazio: só some o nome
  if (pl) openFuture(pl);
  else if (i >= 0) activate(i);
  else if (pickFuture(e)) openFuture(pickFuture(e));
  else if (selected >= 0 || futOpen) closePanel();
  else raiz.classList.toggle("menu-on"); // espaco vazio: mostra/esconde o menu lateral
});
// clicar em um satelite traz o grupo dele para a mandala; clicar na mandala abre o item
function activate(i) {
  const n = nodes[i];
  if (n.role === "sat") {
    const g = n.d.group;
    setView(g === "col" ? "col" : g === "cases" ? "cases" : g, true);
    if (nodes[i].role === "main") select(i);
    else { const c = nodes.findIndex((x) => x.it.parent === n.d.id); if (c >= 0) select(c); }
  } else select(i);
}
const isMain = () => selected >= 0 && nodes[selected].role === "main";
function focusSelected() {
  const target = nodes[selected].ta - Math.PI / 2, cur = ring.rotation.y;
  focusTheta = cur + wrap(target - cur);
}
function select(i) {
  stopSpeech();
  selected = i;
  if (isMain()) focusSelected();
  openPanel(nodes[i].d);
  applyPose();
  raiz.classList.add("focus");
}
function openFuture(d) {
  stopSpeech();
  selected = -1; futOpen = true; futData = d;
  openPanel(d); // abre antes: a largura do painel (xwide) define a area livre da roda
  applyPose();
  raiz.classList.add("focus");
}
// ---- foco (11/12): ao abrir um serviço, o ícone dele aparece grande no lugar da roda, ao lado do painel ----
const SEM_FOCO = ["oi", "metodo", "parceiros", "vivo"]; // painéis sem ícone próprio (logos, slides): a roda continua visível
function showFoco(d, icon = d.icon, titulo = d.title) {
  if (d.grupo || SEM_FOCO.includes(d.id) || !icons[icon]) { hideFoco(); return; }
  const novo = !raiz.classList.contains("foco-on") || focoImg.dataset.n !== icon;
  focoImg.dataset.n = icon; focoImg.src = icons[icon]; focoTit.textContent = titulo;
  foco.style.setProperty("--c", GROUPS[d.group].color);
  if (novo) { focoBox.classList.remove("in", "varre"); void focoBox.offsetWidth; focoBox.classList.add("in", "varre"); } // anima a entrada (e a varredura de luz) a cada ícone
  raiz.classList.add("foco-on");
}
function hideFoco() { raiz.classList.remove("foco-on"); }
function placeFoco(x0, y0, x1, y1) {
  const s = Math.max(Math.min(x1 - x0, y1 - y0) * 1.0, 120);
  Object.assign(focoBox.style, { left: (x0 + x1 - s) / 2 + "px", top: (y0 + y1 - s) / 2 + "px", width: s + "px", height: s + "px" });
}
function closePanel() {
  stopSpeech(); pararVideos(); hideFoco();
  selected = -1; futOpen = false;
  applyPose();
  panel.classList.remove("open");
  raiz.classList.remove("focus");
}
function step(dir) {
  const vis = nodes.map((n, i) => i).filter((i) => nodes[i].role === "main");
  const k = vis.indexOf(selected);
  select(vis[k < 0 ? 0 : (k + dir + vis.length) % vis.length]);
}

// ---- painel ----
const md = (s) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
let stag = 0; // atraso escalonado da animacao de entrada dos cartoes
const sty = () => `style="--i:${stag++}"`;
const listHTML = (l) => `<section class="card" ${sty()}><h4>${md(esc(l.title))}</h4><ul>${l.items.map((t) => `<li>${md(esc(t))}</li>`).join("")}</ul></section>`;
const paras = (a) => a.map((t, k) => (k === 0 ? `<p class="lead" ${sty()}>${md(esc(t))}</p>` : `<p class="body" ${sty()}>${md(esc(t))}</p>`)).join("");
const statsHTML = (st) => `<div class="stats">${st.map(([v, l]) => `<div class="stat" ${sty()}><b>${v}</b><span>${l}</span></div>`).join("")}</div>`;
// enquadramento de cada foto (object-position vertical, em %): mantem rostos/objetos dentro do quadro; "contain" mostra a foto inteira
const FOCUS = { acesso: 45, analitica: 50, callcenter: 28, centrais: 30, facial: 42, foto_cases: 20, foto_colab: 50, foto_omni_cx: 55, foto_omni_wapp: 8, foto_teams: 15, foto_webex: 25, omni: 4, onprem: 0, stfc: 0, unificada: 25, suporte: 25, case_uberlandia: 35, foto_c_ship: 40, foto_c_law: 50, veiculos: 50, veiculos2: 62, redes: 40, iot: 40, inteligentes: 40, firewall: 40, audiovideo: 35, foto_colr: 58, foto_colr_revista: 4, oi_servicos: 50, fibra_feixe: 50, fibra_corte: "contain", starlink_passos: "contain", starlink_qr: "contain", starlink_combo: "contain", starlink_mini: "contain", starlink_standard: "contain", starlink_telefone: "contain", tp_modem: "contain", tp_router: "contain", foto_qr: "contain", foto_vivo: "contain", wifi: 65, monit: 65, perim: 55, case_delrey: 50, case_ufu: 50 };
// fotos com rosto ficam mais altas (o zoom do painel compensa)
const TALL = { facial: 1.8, foto_teams: 2.1, foto_webex: 2.1, foto_omni_wapp: 2.1, omni: 2.0, onprem: 2.1, stfc: 2.1, unificada: 2.1, oi_servicos: 1.78 };
const shot = (src, cls = "") => {
  if (!src) return "";
  const key = (src.match(/([^/]+)\.webp/) || [])[1], f = FOCUS[key] ?? 40;
  const fit = f === "contain" ? "object-fit:contain;background:#04182a;" : `object-position:center ${f}%;`;
  return `<figure class="shot ${cls}" style="--i:${stag++}${TALL[key] ? `;--ha:${TALL[key]}` : ""}"><img class="hero" src="${src}" alt="" loading="eager" style="${fit}"></figure>`;
};

// painel estilo TV/totem: moldura de televisao; toca /portfolio/assets/video/<id>.mp4 se existir, senao mostra as informacoes em destaque
function tvHTML(d) {
  const sc = d.screen || {};
  const info = `<div class="tv-info"><div class="tv-k">${esc(sc.kicker || "")}</div><div class="tv-h">${esc(sc.headline || d.title)}</div><ul class="tv-p">${(sc.points || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
  const ctl = "";
  return `<figure class="tv no-video" ${sty()}><div class="tv-bezel"><div class="tv-screen">${info}${ctl}<span class="tv-gloss"></span></div><i class="tv-led"></i></div><div class="tv-stand"></div></figure>` + paras(d.intro || []);
}
// Vídeos oficiais do painel (migrações 021/022, enviados pelo Painel de Gestão > Vídeos da Mandala): a imagem fica fixa no
// quadro; "Assistir vídeo(s)" só aparece quando o painel tem vídeo; "Voltar à imagem" retorna. Sem vídeo, fica só a foto.
// Com mais de um vídeo, uma faixa "◀ 2 de 3 · título ▶" troca de vídeo; o seguinte NUNCA começa sozinho (sempre um clique).
const chaveVideo = (d) => d.videoDe || d.id; // COLR na roda usa os mesmos vídeos do COLR do satélite
const listaVideos = (id) => [].concat(opcoes.video?.(id) || []).filter(Boolean).map((x) => (typeof x === "string" ? { url: x, titulo: "" } : x)).filter((x) => x.url);
const tituloVideo = (lista, i) => `${i + 1} de ${lista.length}${lista[i].titulo ? " · " + esc(lista[i].titulo) : ""}`;
// vídeo ampliado (tela toda da Mandala), continuando de onde parou; fecha no X, clicando fora ou com Esc
function fecharVideoGrande() { const o = $("#vidbig"); if (!o) return; const v = o.querySelector("video"); if (v) { v.pause(); v.removeAttribute("src"); v.load(); } o.classList.remove("on"); o.innerHTML = ""; }
// fechar o painel ou trocar de painel para todo vídeo (o elemento removido da tela continuaria tocando)
function pararVideos() { panelBody.querySelectorAll("video").forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); }); fecharVideoGrande(); }
function bigVideo(lista, i = 0, t = 0, tocar = false) { // 15/12: só toca sozinho se o vídeo pequeno já estava tocando
  let o = $("#vidbig");
  if (!o) {
    o = document.createElement("div"); o.id = "vidbig"; raiz.appendChild(o);
    o.addEventListener("click", (e) => {
      if (e.target === o || e.target.closest(".vb-x")) { fecharVideoGrande(); return; }
      const b = e.target.closest("[data-vi]"); if (b && o._ir) o._ir(+b.dataset.vi);
    });
  }
  o.innerHTML = '<button type="button" class="vb-x" title="Fechar (Esc)" aria-label="Fechar">&#10005;</button><div class="vb-col"></div>';
  const col = o.querySelector(".vb-col");
  const v = document.createElement("video");
  v.controls = v.playsInline = true; v.loop = lista.length === 1;
  col.appendChild(v);
  const nav = document.createElement("div"); nav.className = "vb-lista"; if (lista.length > 1) col.appendChild(nav);
  o._ir = (k, tempo = 0, play = false) => {
    i = (k + lista.length) % lista.length;
    v.preload = "metadata"; v.src = lista[i].url;
    if (tempo) v.addEventListener("loadedmetadata", () => { try { v.currentTime = tempo; } catch (e) {} }, { once: true });
    if (play) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    nav.innerHTML = `<button type="button" class="vb-seta" data-vi="${i - 1}" title="Vídeo anterior">&#9664;</button>` +
      lista.map((x, k2) => `<button type="button" data-vi="${k2}" class="${k2 === i ? "on" : ""}"><b>${k2 + 1}</b>${x.titulo ? " " + esc(x.titulo) : ""}</button>`).join("") +
      `<button type="button" class="vb-seta" data-vi="${i + 1}" title="Próximo vídeo">&#9654;</button>`;
  };
  o.classList.add("on");
  o._ir(i, t, tocar);
}
function mountVideo(host, hide, id) {
  const lista = listaVideos(id);
  if (!lista.length) return;
  const varios = lista.length > 1;
  host.classList.add("vslot"); host.classList.toggle("multi", varios);
  // 15/12: "Assistir" abre o vídeo PARADO (para o apresentador falar antes); só toca no play
  host.insertAdjacentHTML("beforeend", '<div class="vctl"></div>' + (varios ? '<div class="vbar"></div>' : "") + '<button type="button" class="vstart" data-act="start" title="Tocar o vídeo" aria-label="Tocar o vídeo">&#9654;</button>');
  const ctl = host.querySelector(".vctl"), bar = host.querySelector(".vbar");
  let v = null, i = 0;
  const B = (act, label, t = "") => `<button type="button" data-act="${act}" title="${t || label.replace(/<[^>]+>|&#\d+;/g, "").trim()}">${label}</button>`;
  const render = () => {
    ctl.innerHTML = v ? B("img", "&#128247; Voltar à imagem") + B("big", "&#9974; Ampliar") : B("play", varios ? `&#9654; Assistir vídeos (${lista.length})` : "&#9654; Assistir vídeo");
    host.classList.toggle("playing", !!v); if (!v) host.classList.remove("tocando");
    if (bar) bar.innerHTML = v ? B("ant", "&#9664;", "Vídeo anterior") + `<span>${tituloVideo(lista, i)}</span>` + B("prox", "&#9654;", "Próximo vídeo") : "";
  };
  const stop = () => { if (v) { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); v = null; } hide(false); render(); };
  const play = (k = i) => {
    i = (k + lista.length) % lista.length;
    if (!v) {
      const el = v = document.createElement("video");
      el.className = "vplay"; el.playsInline = el.controls = true; el.loop = !varios; // vários: no fim, para; o próximo só com clique
      el.onerror = () => { if (v === el) stop(); };
      el.preload = "metadata";
      el.onplay = () => { if (v === el) host.classList.add("tocando"); };
      el.onpause = () => { if (v === el) host.classList.remove("tocando"); };
      host.insertBefore(el, ctl); hide(true);
    }
    const el = v;
    el.src = lista[i].url; el.muted = false; host.classList.remove("tocando");
    render(); // não toca sozinho: espera o play
  };
  const tocar = () => {
    const el = v; if (!el) return;
    el.play().catch(() => { if (v !== el) return; el.muted = true; el.play().catch(() => {}); });
  };
  host.addEventListener("click", (e) => {
    const b = e.target.closest(".vctl button, .vbar button, .vstart"); if (!b) return;
    e.stopPropagation();
    const a = b.dataset.act;
    if (a === "play") play();
    else if (a === "start") tocar();
    else if (a === "img") stop();
    else if (a === "ant") play(i - 1);
    else if (a === "prox") play(i + 1);
    else if (a === "big") { if (v) { const t = v.currentTime, k = i, ia = !v.paused; stop(); bigVideo(lista, k, t, ia); } }
  });
  render();
}
function bindTV(d) {
  const tv = $(".tv"); if (!tv) return;
  const scr = tv.querySelector(".tv-screen"), info = tv.querySelector(".tv-info");
  mountVideo(scr, (on) => { info.style.visibility = on ? "hidden" : ""; }, chaveVideo(d));
}
function bindPhotoVideo(d) {
  const fig = $("#pz .shot:not(.tab)"); if (!fig) return;
  const img = fig.querySelector(".hero"); if (!img) return;
  mountVideo(fig, (on) => { img.style.visibility = on ? "hidden" : ""; }, chaveVideo(d));
  if (/foto_colr_revista/.test(img.src)) fig.insertAdjacentHTML("beforeend", '<span class="qr-hint">&#128269; Clique para ampliar</span>'); // 11/12: a imagem da revista mostra só o topo no card; ampliada, aparece inteira
}
// clicar em qualquer foto do painel abre a imagem ampliada; clicar de novo (ou Esc) volta ao tamanho original
{
  let cidade = null; // cidade inteligente animada (cidadeViva.js), parada ao fechar
  const fechar = () => { const o = $("#imgbig"); if (o) o.classList.remove("on"); if (cidade) { cidade.parar(); cidade = null; if (o) o.innerHTML = ""; } };
  on(raiz, "click", (e) => {
    const big = $("#imgbig");
    if (big && big.classList.contains("on")) { fechar(); return; }
    const bz = e.target.closest && e.target.closest("#panel-body [data-zoom]");
    if (bz) {
      let o = big;
      if (!o) { o = document.createElement("div"); o.id = "imgbig"; raiz.appendChild(o); }
      if (bz.classList.contains("vermapa")) {
        o.innerHTML = `<div class="cidade-viva"></div><span>Clique para voltar</span>`;
        if (cidade) cidade.parar();
        o.classList.add("on"); cidade = montarCidade(o.querySelector(".cidade-viva")); return;
      }
      o.innerHTML = `<img src="${bz.dataset.zoom}" alt="${bz.dataset.alt || "Cidade inteligente"}"><span>Clique para voltar</span>`;
      o.classList.add("on"); return;
    }
    const des = e.target.closest && e.target.closest("#panel-body .diagrama");
    if (des) {
      let o = big;
      if (!o) { o = document.createElement("div"); o.id = "imgbig"; raiz.appendChild(o); }
      o.innerHTML = des.innerHTML + "<span>Clique para voltar</span>";
      o.classList.add("on"); return;
    }
    const fig = e.target.closest && e.target.closest("#panel-body .shot");
    if (!fig || fig.classList.contains("zoomqr") || e.target.closest("button, video, input, a")) return;
    const im = fig.querySelector("img.hero"); if (!im || im.style.visibility === "hidden") return;
    let o = big;
    if (!o) { o = document.createElement("div"); o.id = "imgbig"; raiz.appendChild(o); }
    o.innerHTML = `<img src="${im.currentSrc || im.src}" alt=""><span>Clique para voltar</span>`;
    o.classList.add("on");
  });
}
// foto com QR Code: clicar amplia o QR (grande o bastante para escanear com o celular)
function bindQR(d) {
  const fig = $(".shot.side") || $("#pz .shot:not(.tab)"); if (!fig) return;
  fig.classList.add("zoomqr"); fig.title = "Clique para ampliar o QR Code";
  fig.insertAdjacentHTML("beforeend", '<span class="qr-hint">&#128269; Clique para ampliar o QR Code</span>');
  fig.addEventListener("click", (e) => {
    if (e.target.closest("button, video, input")) return;
    let o = $("#qrbig");
    if (!o) { o = document.createElement("div"); o.id = "qrbig"; o.addEventListener("click", () => o.classList.remove("on")); raiz.appendChild(o); }
    o.innerHTML = `<div class="qb-card"><img src="${d.qrBig}" alt="QR Code"><b>Aponte a câmera do celular</b><span>Telefone virtual por QR Code · clique para fechar</span></div>`;
    o.classList.add("on");
  });
}
// painel do Grupo Metodo: logo + frase no topo, numeros, solucoes por area, empresas do grupo, filiais e contatos
function grupoHTML(d) {
  const g = d.grupo, v = g.provas, c = v.cases, pi = v.pion, t = v.taas;
  const cats = g.cats.map((k, n) => `<section class="gq-area gq-a${n}" style="--k:${k.c}" ${sty()}><h4><i></i>${esc(k.n)}</h4><ul>${k.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>`).join("");
  const emp = g.empresas.map(([n, x]) => `<div class="gq-co" ${sty()}><b>${esc(n)}</b><span>${esc(x)}</span></div>`).join("");
  const pg = (n, body) => `<div class="gq-pg${n === 0 ? " on" : ""}" data-pg="${n}">${body}</div>`;
  // 11/12: a aba Parceiros (antes o satélite "Parceiros Método") é a nº 4 (narração metodo.t4), mostrada antes de "Como contratar"
  // 14/12: a aba "A Oi" (nº 5, narração metodo.t5 = a antiga oi.mp3) traz o painel da Oi, mostrada logo depois de "O Grupo"
  const tabs = [[0, "O Grupo"], [5, "A Oi"], [1, "Soluções"], [2, "Resultados"], [4, "Parceiros"], [3, "Como contratar"]].map(([n, x]) => `<button class="gq-tab${n === 0 ? " on" : ""}" data-gp="${n}">${esc(x)}</button>`).join("");
  const p0 = `<div class="gp-top"><figure class="gp-logo" ${sty()}><img src="/portfolio/assets/logo_bar.webp" alt="Método"><span>${esc(g.mission)}</span></figure><div class="tagcard" ${sty()}><span>${esc(g.label)}</span><b>${esc(g.tagline)}</b></div></div>` +
    `<p class="lead" ${sty()}>${md(esc(g.intro))}</p>` +
    `<div class="gq-stats">${g.stats.map(([x, l]) => `<div class="gp-stat" ${sty()}><b>${esc(x)}</b><span>${esc(l)}</span></div>`).join("")}</div>` +
    (opcoes.abrirRevista ? `<div class="bx-bts gq-rev"><button type="button" data-acao="revista">Ver na revista</button></div>` : "") +
    `<h4 class="gq-h">As empresas do grupo</h4><div class="gq-cos">${emp}</div>`;
  const p1 = `<h4 class="gq-h">Um grupo. Múltiplas soluções.</h4><div class="gq-areas">${cats}</div>`;
  const p2 = `<div class="gq-res"><section class="card gq-cases" ${sty()}><h4>${esc(c[0])}</h4><p>${esc(c[1])}</p>${c[2].map(([n, w, x]) => `<div class="gq-row"><b>${esc(n)}</b><span><i>${esc(w)}</i>${esc(x)}</span></div>`).join("")}<p class="gq-mp">${esc(c[3])}</p></section>` +
    `<section class="card gq-pion" ${sty()}><h4>${esc(pi[0])}</h4><div class="gq-pg4">${pi[1].map(([n, x]) => `<div><b>${esc(n)}</b><span>${esc(x)}</span></div>`).join("")}</div></section></div>`;
  const p3 = `<section class="card gq-taas" ${sty()}><h4>${esc(t[0])}</h4><div class="gq-t4">${t[1].map(([n, x]) => `<div><b>${esc(n)}</b><span>${esc(x)}</span></div>`).join("")}</div><p class="gq-mp">${esc(t[2])}</p><div class="gq-steps">${t[3].map((x, n) => `<div><b>0${n + 1}</b><span>${esc(x)}</span></div>`).join("")}</div></section>` +
    `<section class="gp-where" ${sty()}><b>${esc(g.matriz)}</b><div>${g.filiais.map((f) => `<span>${esc(f)}</span>`).join("")}</div></section>`;
  const p4 = `<div class="gq-parc">${partnersHTML(PARCEIROS)}</div>`;
  stag = 0; // a aba Oi é montada por último: sem isso, o atraso da animação de entrada passa de segundos
  const p5 = `<div class="gq-oi">${tagHTML(OI)}<div class="gq-oi-row"><figure class="gq-oi-slide" data-zoom="${OI.img}" data-alt="${esc(OI.title)}" ${sty()} title="Clique para ampliar"><img src="${OI.img}" alt="${esc(OI.title)}"><span class="qr-hint">&#128269; Clique para ampliar</span></figure><div class="gq-oi-txt">${paras(OI.intro)}<div class="cols">${OI.lists.map(listHTML).join("")}</div></div></div></div>`;
  return `<div class="gq-tabs">${tabs}</div><div class="gq-body">${pg(0, p0)}${pg(1, p1)}${pg(2, p2)}${pg(3, p3)}${pg(4, p4)}${pg(5, p5)}</div>` +
    `<div class="cta"><div class="cta-t"><b>${esc(g.cta[0])}</b><span>${esc(g.cta[1])}</span></div><div class="cta-b">${g.cta[2].map((x, k) => `<a ${k < 2 ? `href="tel:${x.replace(/[^\d+]/g, "")}"` : ""}>${esc(x)}</a>`).join("")}</div></div>` +
    `<p class="note gp-note">${esc(g.nota)}</p>`;
}
panelBody.addEventListener("click", (e) => { // atalhos para o sistema: mapa, proposta, revista
  const b = e.target.closest("[data-acao]");
  if (!b) return;
  stopSpeech();
  const a = b.dataset.acao;
  if (a === "mapa") opcoes.verMapa?.(); else if (a === "proposta") opcoes.gerarProposta?.(); else if (a === "revista") opcoes.abrirRevista?.();
});
panelBody.addEventListener("click", (e) => { // abas do painel do Grupo Metodo
  const b = e.target.closest("[data-gp]"); if (!b) return;
  stopSpeech(); curTab = +b.dataset.gp; // cada aba tem a sua narração
  panelBody.querySelectorAll("[data-gp]").forEach((x) => x.classList.toggle("on", x === b));
  panelBody.querySelectorAll(".gq-pg").forEach((x) => x.classList.toggle("on", x.dataset.pg === b.dataset.gp));
  fitPanel();
});
function partnersHTML(d) {
  const frame = (cls, ico, label, sub, folder, n) => `<section class="pframe ${cls}" ${sty()}><div class="plabel"><i>${ico}</i><b>${label}</b><span>${sub}</span></div><div class="pgrid">${Array.from({ length: n }, (_, k) => `<div class="plogo"><img src="/portfolio/assets/parceiros/${folder}/${String(k + 1).padStart(2, "0")}.webp" alt="" loading="eager"></div>`).join("")}</div></section>`;
  return paras(d.intro) + statsHTML(d.stats) +
    frame("pub", "&#127963;", "PARCEIROS PÚBLICOS", `${d.partners.pub} instituições`, "publicos", d.partners.pub) +
    frame("priv", "&#127970;", "PARCEIROS PRIVADOS", `${d.partners.priv} empresas`, "privados", d.partners.priv);
}
const tagHTML = (d) => `<div class="tagcard" ${sty()}><span>${esc(d.tagLabel || d.subtitle || "Em uma frase")}</span><b>${esc(d.tagline)}</b></div>`;
// {oi} e {metodo} no subtitulo viram as logos
const subHTML = (t) => esc(t).replace("{oi}", `<img class="sublogo oilogo" src="${oiUrl}" alt="Oi">`).replace("{metodo}", '<img class="sublogo" src="/portfolio/assets/logo_bar.webp" alt="Método">');
// COLR e QR Code: números ao vivo da nossa base e atalhos do sistema (mapa e gerador de propostas)
const fmtN = (n) => Number(n || 0).toLocaleString("pt-BR");
function baseHTML() {
  const n = opcoes.numeros?.();
  const nums = n && n.orelhoes ? `<div class="bx-nums">${[[n.orelhoes, "orelhões"], [n.municipios, "municípios"], [n.estados, "estados"]].map(([x, l]) => `<div class="stat" ${sty()}><b>${fmtN(x)}</b><span>${l}</span></div>`).join("")}</div>` : "";
  const bts = (opcoes.verMapa ? `<button type="button" data-acao="mapa">Ver os orelhões no mapa</button>` : "") + (opcoes.gerarProposta ? `<button type="button" data-acao="proposta">Gerar proposta para a Prefeitura</button>` : "");
  if (!nums && !bts) return "";
  return `<section class="bx-base" ${sty()}><h4>Na nossa base hoje</h4>${nums}${bts ? `<div class="bx-bts">${bts}</div>` : ""}</section>`;
}
function openPanel(d) {
  curNode = d; curTab = 0; curCase = 0; stag = 0;
  const duo = !!(d.tabs || d.cases || d.tagline) && !d.side && !d.tv && !d.partners; // duas fotos lado a lado no topo (a do servico + a da aba/case)
  panel.classList.toggle("wide", !!(d.side || d.wide || duo));
  panel.classList.toggle("xwide", !!d.grupo);
  const g = GROUPS[d.group];
  // 16/12: manual da marca: todos os painéis com a mesma cor de destaque da Método (a categoria continua no selo)
  panel.style.setProperty("--c", COR_MARCA.destaque);
  panel.style.setProperty("--ink", COR_MARCA.tinta);
  let html = `<div class="chip">${d.chip || g.name}</div>`;
  html += `<div class="p-head"><div class="p-icon">${icons[d.icon] ? `<img src="${icons[d.icon]}" alt="">` : ""}</div><div class="p-tt"><h2>${esc(d.title)}</h2>${d.subtitle ? `<div class="sub">${subHTML(d.subtitle)}</div>` : ""}</div></div>`;
  if (d.grupo) html += grupoHTML(d); else if (d.partners) html += partnersHTML(d); else if (d.tv) html += tvHTML(d); else
  html += duo ? `<div class="duo">${d.img ? shot(d.img) : `<figure class="shot"><div class="hero ph"><b>${esc(d.chip || d.title)}</b><span>${esc(d.title)}</span></div></figure>`}<div id="duo2">${d.img2 ? shot(d.img2, "tab") : !(d.tabs || d.cases) && d.tagline ? tagHTML(d) : ""}</div></div>` : d.side ? `<div class="split">${shot(d.img, "side")}<div class="split-r">${paras(d.intro || [])}${d.stats ? statsHTML(d.stats) : ""}${d.tags ? `<div class="tags" ${sty()}>${d.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}</div></div>` : shot(d.img).replace("</figure>", d.qr ? `<img class="qrbadge" src="${d.qr}" alt="QR Code"></figure>` : "</figure>");
  html += d.partners || d.grupo ? "" : `<div id="dyn">${renderMain(d)}</div>`;
  if (["colr", "qr", "orelhao"].includes(d.id)) html += baseHTML();
  if (!d.grupo) html += `<div class="cta"><div class="cta-t"><b>Quer levar essa solução para a sua empresa?</b><span>Fale com um especialista da Método.</span></div><div class="cta-b"><a href="tel:${CONTACT.phone.replace(/[^\d+]/g, "")}">${CONTACT.phone}</a><a href="mailto:${CONTACT.email}">${CONTACT.email}</a></div></div>`;
  pararVideos();
  panelBody.innerHTML = `<div id="pz"${duo ? ' class="dp"' : ""}${d.slide ? " data-slide" : ""}${d.fotoGrande ? " data-foto" : ""}>${html}</div>`;
  panelBody.scrollTop = 0;
  bindDynamic(d);
  if (d.tv) bindTV(d); else if (!d.partners) bindPhotoVideo(d);
  if (d.qrBig) bindQR(d);
  watchFit();
  panel.classList.add("open");
  showFoco(d);
}
function renderMain(d) {
  let h = d.side || d.tv ? "" : paras(d.intro || []);
  if (d.stats && !d.side) h += statsHTML(d.stats);
  if (d.tags && !d.side) h += `<div class="tags" ${sty()}>${d.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>`;
  if (d.lists) h += `<div class="cols${d.side ? " big" : ""}">${d.lists.map(listHTML).join("")}${d.diagrama ? `<figure class="diagrama" ${sty()} title="Clique para ampliar">${diagramaNuvem()}</figure>` : ""}</div>`;
  if (d.note) h += `<p class="note" ${sty()}>${esc(d.note)}</p>`;
  if (d.tabs) h += `<div class="tabs">${d.tabs.map((t, i) => `<button data-tab="${i}">${esc(t.label)}</button>`).join("")}${d.mapa ? `<button type="button" class="vermapa" data-zoom="${d.mapa}">&#128269; Ver a cidade inteligente</button>` : ""}</div><div id="tabbody"></div>`;
  if (d.cases) h += `<div class="cases">${d.cases.map((c, i) => `<button data-case="${i}">${esc(c.name)}</button>`).join("")}</div><div id="casebody"></div>`;
  return h;
}
function bindDynamic(d) {
  const dyn = $("#dyn");
  if (d.tabs) {
    const show = (i) => {
      stopSpeech();
      const t = d.tabs[i];
      curTab = i; stag = 0;
      dyn.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", +b.dataset.tab === i));
      if ($("#duo2")) $("#duo2").innerHTML = shot(t.img, "tab");
      if (d.id === "inteligentes") showFoco(d, t.icon, t.heading); // abas de Soluções Inteligentes: o ícone grande acompanha a aba (ao abrir o card, openPanel mostra o de Soluções Inteligentes)
      $("#tabbody").innerHTML =
        `<h3 ${sty()}>${esc(t.heading)}</h3>${$("#duo2") ? "" : shot(t.img, "tab")}${paras(t.intro)}` + (t.stats ? statsHTML(t.stats) : "") +
        `<div class="cols">${t.lists.map(listHTML).join("")}</div>` + (t.note ? `<p class="note" ${sty()}>${esc(t.note)}</p>` : "");
    };
    dyn.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => show(+b.dataset.tab)));
    show(0);
  }
  if (d.cases) {
    const show = (i) => {
      stopSpeech();
      const c = d.cases[i];
      curCase = i; stag = 0;
      dyn.querySelectorAll("[data-case]").forEach((b) => b.classList.toggle("on", +b.dataset.case === i));
      if ($("#duo2")) $("#duo2").innerHTML = shot(c.img, "tab");
      $("#casebody").innerHTML =
        `<h3 ${sty()}>${esc(c.name)}</h3>${c.headline ? `<p class="headline" ${sty()}>${esc(c.headline)}</p>` : ""}` +
        ($("#duo2") ? "" : shot(c.img, "tab")) + `<div class="cols">${c.blocks.map(listHTML).join("")}</div>` + (c.foto2 ? shot(c.foto2, "tira") : "");
    };
    dyn.querySelectorAll("[data-case]").forEach((b) => (b.onclick = () => show(+b.dataset.case)));
    show(0);
  }
}

// ---- narracao: audio gravado (voz de locutor); se faltar, voz do navegador ----
const synth = window.speechSynthesis;
const speakBtn = $("#speak");
let voice = null, speakToken = 0, curAudio = null, curNode = null, curTab = 0, curCase = 0;
function pickVoice() {
  if (!synth) return;
  const rank = (v) => {
    let r = 0;
    if (/pt[-_]BR/i.test(v.lang)) r += 10;
    if (/natural|online/i.test(v.name)) r += 6;
    if (/francisca|maria|luciana|fernanda|vit[oó]ria|camila|thalita|raquel|google/i.test(v.name)) r += 4;
    if (/antonio|daniel|ricardo|felipe|donato|humberto|cristiano|male/i.test(v.name)) r -= 20;
    return r;
  };
  voice = synth.getVoices().filter((v) => /^pt/i.test(v.lang)).sort((a, b) => rank(b) - rank(a))[0] || null;
}
if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
// texto falado de um trecho do painel, igual ao que está na tela. `fora`: partes a pular (ex.: a aba, que tem áudio próprio).
// As páginas escondidas do Grupo Método ficam de fora, a menos que o trecho seja a própria página.
function textoDe(el0, fora = "") {
  const parts = [];
  // além de títulos, parágrafos e listas: os números (.stat) e os blocos do painel do Grupo Método
  el0.querySelectorAll("h2,.sub,h3,.headline,p,h4,li,.stat,.gp-logo span,.gp-top .tagcard b,.gp-stat,.gq-co,.gq-row,.gq-pg4>div,.gq-t4>div,.gq-steps>div").forEach((el) => {
    if (el.closest(".foot" + (fora ? ", " + fora : ""))) return;
    const pg = el.closest(".gq-pg"); if (pg && pg !== el0 && !pg.classList.contains("on")) return;
    const c = el.cloneNode(true); c.querySelectorAll("img[alt]").forEach((im) => im.replaceWith(" " + im.alt + " ")); // logos no subtítulo: lê o nome
    c.querySelectorAll("b,span,i").forEach((x) => x.after(x.tagName === "B" && el.closest(".gq-co,.gq-t4") ? ": " : x.tagName === "I" ? ", " : " "));
    let t = c.textContent.replace(/\s+/g, " ").replace(/\s+([:,.])/g, "$1").trim();
    if (!t) return;
    t += el.tagName === "H4" && !/[.!?]$/.test(t) ? ":" : /[.!?:;]$/.test(t) ? "" : ".";
    parts.push(t);
  });
  return parts.join(" ");
}
function narrationText() { return textoDe(panelBody); }
// todos os textos da narração, por chave do áudio (<id>, <id>.t<aba>, <id>.c<case>): usado por scripts/mandala para gravar os MP3
function textosNarracao() {
  const out = {};
  for (const d of [...NODES, COLR_NODE, COLR, QR, VIVO, PARCEIROS, TPLINK, STARLINK, FIBRA, OI, METODO]) {
    if (d.audio) continue; // usa o áudio de outro painel (ex.: COLR na roda = COLR do satélite)
    openPanel(d);
    out[d.id] = textoDe(panelBody, "#tabbody, #casebody, .gq-body, .gp-note");
    (d.tabs || []).forEach((t, i) => { panelBody.querySelector(`[data-tab="${i}"]`).click(); out[`${d.id}.t${i}`] = textoDe($("#tabbody")); });
    (d.cases || []).forEach((c, i) => { panelBody.querySelector(`[data-case="${i}"]`).click(); out[`${d.id}.c${i}`] = textoDe($("#casebody")); });
    panelBody.querySelectorAll(".gq-pg").forEach((pg) => { out[`${d.id}.t${pg.dataset.pg}`] = textoDe(pg); });
  }
  closePanel();
  return out;
}
function stopSpeech() {
  speakToken++;
  if (curAudio) { curAudio.onended = curAudio.onerror = null; curAudio.pause(); curAudio = null; }
  if (synth) synth.cancel();
  music.duckMusic(false);
  if (speakBtn) { speakBtn.classList.remove("on"); speakBtn.querySelector("span").textContent = "Ouvir"; }
}
function audioKeys() {
  const d = curNode;
  if (d.audio) return d.audio;
  const keys = [d.id];
  if (d.tabs || d.grupo) keys.push(`${d.id}.t${curTab}`);
  if (d.cases) keys.push(`${d.id}.c${curCase}`);
  return keys;
}
function startSpeech() {
  const my = ++speakToken;
  music.duckMusic(true);
  speakBtn.classList.add("on");
  speakBtn.querySelector("span").textContent = "Parar";
  const keys = audioKeys();
  let n = 0;
  const playNext = () => {
    if (my !== speakToken) return;
    if (n >= keys.length) { stopSpeech(); return; }
    const a = new Audio(`/portfolio/assets/audio/${keys[n++]}.mp3`);
    curAudio = a;
    a.onended = playNext;
    a.onerror = () => { if (my === speakToken && n === 1) { curAudio = null; speakBrowser(); } else if (my === speakToken) stopSpeech(); };
    a.play().catch(() => { if (my === speakToken && n === 1) speakBrowser(); });
  };
  playNext();
}
function speakBrowser() {
  if (!synth) { stopSpeech(); return; }
  pickVoice();
  const chunks = [];
  let cur = "";
  narrationText().split(/(?<=[.!?:;])\s+/).forEach((sn) => {
    if ((cur + " " + sn).length > 190 && cur) { chunks.push(cur); cur = sn; } else cur = (cur + " " + sn).trim();
  });
  if (cur) chunks.push(cur);
  const my = ++speakToken;
  music.duckMusic(true);
  speakBtn.classList.add("on");
  speakBtn.querySelector("span").textContent = "Parar";
  let i = 0;
  const next = () => {
    if (my !== speakToken) return;
    if (i >= chunks.length) { stopSpeech(); return; }
    const u = new SpeechSynthesisUtterance(chunks[i++]);
    u.lang = "pt-BR"; if (voice) u.voice = voice;
    u.rate = 0.98; u.pitch = 1.05;
    u.onend = next; u.onerror = () => { if (my === speakToken) stopSpeech(); };
    synth.speak(u);
  };
  synth.cancel();
  next();
}
if (speakBtn) speakBtn.onclick = () => (speakBtn.classList.contains("on") ? stopSpeech() : startSpeech());

$("#close").onclick = closePanel;
$("#prev").onclick = () => step(-1);
$("#next").onclick = () => step(1);
$("#fs").onclick = () => opcoes.telaCheia?.();
// ---- musica ambiente: liga/silencia (toca em loop enquanto a pagina estiver aberta) ----
const musicBtn = $("#music");
musicBtn.onclick = async () => {
  const on = await music.setPlaying(!music.isPlaying());
  musicBtn.classList.toggle("on", on);
  $("#music-t").textContent = on ? "Silenciar música" : "Ligar música";
  musicBtn.title = on ? "Silenciar a música (M)" : "Ligar a música ambiente (M)";
  showNow();
  avisarSom();
};
const nowEl = $("#nowplaying");
function showNow() {
  const i = music.info();
  nowEl.innerHTML = music.isPlaying() ? `<span>♪</span> ${i.title} <em>— ${i.by}</em>` : "";
  nowEl.classList.toggle("on", music.isPlaying());
}
const vr = $("#vrange"), vn = $("#vnum");
function showVol(v) { vr.value = v; vn.textContent = v; vr.style.setProperty("--p", v + "%"); avisarSom(); }
function avisarSom() { opcoes.aoMudarSom?.({ tocando: music.isPlaying(), vol: music.getVolume() }); }
function setVol(v) { v = music.setVolume(v); showVol(v); try { localStorage.setItem("mandala.vol", v); } catch (e) {} }
vr.oninput = () => setVol(+vr.value);
$("#vdn").onclick = () => setVol(music.getVolume() - 10);
$("#vup").onclick = () => setVol(music.getVolume() + 10);
try { const sv = localStorage.getItem("mandala.vol"); if (sv !== null) setVol(+sv); else showVol(music.getVolume()); } catch (e) { showVol(music.getVolume()); }

on(window, "keydown", (e) => {
  if (e.target && e.target.tagName === "INPUT") return;
  if (opcoes.pausado?.()) return; // revista aberta por cima: as teclas são dela
  if (e.key.toLowerCase() === "m" && !e.ctrlKey && !e.metaKey) { musicBtn.click(); return; }
  if (e.key === "Escape") { // com foto/vídeo/QR ampliado, o Esc fecha só ele; senão fecha o painel
    const ov = raiz.querySelector("#imgbig.on, #vidbig.on, #qrbig.on");
    if (!ov) closePanel(); else if (ov.id === "vidbig") fecharVideoGrande(); else ov.classList.remove("on");
  }
  else if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); step(1); } // PageDown/PageUp: passador de slides
  else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); step(-1); }
  else if (e.key.toLowerCase() === "f") $("#fs").click();
});

// ---- menu lateral: mandala geral ou so o grupo escolhido ----
const legend = $("#legend");
const legendItems = [["all", "#ffffff"], ["com", GROUPS.com.color], ["con", GROUPS.con.color], ["seg", GROUPS.seg.color], ["tic", GROUPS.tic.color], ["loc", GROUPS.loc.color]];
legend.innerHTML = legendItems.map(([k, c]) => `<button data-v="${k}" style="--c:${c}"><i></i>${VIEWS[k]}</button>`).join("");
function setView(v, keepSel) {
  if (v === view) return;
  view = v;
  music.setMood({ con: "col", tic: "cases", loc: "cases" }[v] || v);
  if (typeof showNow === "function") showNow();
  legend.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.v === view));
  layout(true);
  // o item selecionado e o painel permanecem; so troca se o item deixou de existir nesta visao
  if (selected >= 0 && !keepSel) {
    const n = nodes[selected];
    if (n.role === "hidden") {
      const alvo = n.it.kind === "child" ? nodes.findIndex((x) => x.d.id === n.it.parent) : nodes.findIndex((x) => x.it.parent === n.d.id);
      if (alvo >= 0) select(alvo); else closePanel();
    } else if (n.role === "main") focusSelected();
  }
  applyPose();
}
legend.querySelectorAll("button").forEach((b) => (b.onclick = () => setView(b.dataset.v)));
legend.querySelector('[data-v="all"]').classList.add("on");

// ---- simulacao (advance) + desenho (frame) ----
const clock = new THREE.Clock();
const v = new THREE.Vector3(), q = new THREE.Vector3(), fwd = new THREE.Vector3();
const pMain = new THREE.Vector3(), pSat = new THREE.Vector3();
let T = 0, beamA = 0, beamIdx = -1, activeTop = -1, pulse = 0;
function advance(dt) {
  T += dt;
  const t = T;
  const selMain = isMain();
  if (selMain) ring.rotation.y += (focusTheta - ring.rotation.y) * (1 - Math.exp(-dt * 3));
  else if (!(hovered >= 0 && raiz.classList.contains("toque"))) ring.rotation.y += dt * 0.07; // no toque, a roda para enquanto o nome está na tela (para o 2º toque acertar o ícone)
  tilt.rotation.z = 0.2 + Math.sin(t * 0.25) * 0.03;
  hub.rotation.y += dt * 0.15;
  core2.rotation.x -= dt * 0.3;
  stars.rotation.y += dt * 0.004;
  ring.updateMatrix(); tilt.updateMatrix(); satTilt.updateMatrix(); futTilt.updateMatrix();
  satTrail.material.opacity += ((view === "all" ? 0 : 0.28) - satTrail.material.opacity) * 0.08;

  parX += (mx - parX) * 0.04; parY += (my - parY) * 0.04;
  const k = 1 - Math.exp(-dt * 2.6);
  camPos.lerp(tgtPos, k); camLook.lerp(tgtLook, k);
  camera.position.copy(camPos).add(v.set(parX * 0.7, -parY * 0.4, 0));
  camera.lookAt(camLook);
  camera.updateMatrixWorld(true);
  camera.getWorldDirection(fwd);

  // posicao de cada esfera: mistura da orbita principal com a orbita de satelite
  const ka = 1 - Math.exp(-dt * 3.5), kv = 1 - Math.exp(-dt * 5), km = 1 - Math.exp(-dt * 2.2);
  nodes.forEach((n) => {
    n.a += wrap(n.ta - n.a) * ka;
    n.vis += (n.tvis - n.vis) * kv;
    n.m += (n.tm - n.m) * km;
    const bob = Math.sin(t * 0.8 + n.phase) * 0.15;
    pMain.set(Math.cos(n.a) * RADIUS, bob, Math.sin(n.a) * RADIUS);
    // ligacao com o centro (so para quem esta na mandala)
    const pos = n.line.geometry.attributes.position;
    pos.setXYZ(0, pMain.x, pMain.y, pMain.z); pos.setXYZ(1, pMain.x * (1.9 / RADIUS), 0, pMain.z * (1.9 / RADIUS)); pos.needsUpdate = true;
    n.line.visible = n.vis > 0.02 && n.m < 0.98;
    n.line.material.opacity = 0.18 * n.vis * (1 - n.m);
    pMain.applyMatrix4(ring.matrix).applyMatrix4(tilt.matrix);
    const sa = n.sbase - t * 0.05;
    pSat.set(Math.cos(sa) * RS, bob * 1.5, Math.sin(sa) * RS).applyMatrix4(satTilt.matrix);
    const e = n.m * n.m * (3 - 2 * n.m);
    n.e = e;
    n.holder.position.lerpVectors(pMain, pSat, e);
    const arr = 1; // o icone do orelhao surge na roda primeiro; o satelite orbita um pouco, ve o icone e entra nele
    n.holder.scale.setScalar(Math.max(n.vis * arr * (1 - 0.38 * e), 0.001));
    n.holder.visible = n.vis > 0.02 && arr > 0.01;
  });

  // esfera que passa pelo topo da mandala: o destaque comeca um pouco antes do centro e termina depois
  const mains = nodes.filter((n) => n.role === "main");
  if (!selMain) {
    const slot = Math.min(TAU / Math.max(mains.length, 1), 0.7);
    let best = -1;
    mains.forEach((n) => { const psi = wrap(n.a - ring.rotation.y + Math.PI / 2); if (psi <= slot * 0.35 && psi > -slot * 0.65) best = nodes.indexOf(n); });
    if (best !== activeTop) { activeTop = best; if (best >= 0) pulse = 1; }
  } else activeTop = -1;

  const selColor = selected >= 0 ? nodes[selected].color : activeTop >= 0 ? nodes[activeTop].color : "#33c4ae";
  core.material.color.lerp(new THREE.Color(selColor), 0.08);
  hubGlow.material.color.copy(core.material.color);
  pulse *= Math.exp(-dt * 1.8);
  if (logoSprite) {
    let ps = 1 + 0.05 * pulse + 0.015 * Math.sin(t * 2.2);
    if (logoPivot) {
      logoPivot.rotation.y = ring.rotation.y + t * 0.3; // segue a roda e dá a volta no globo (~21 s por volta)
      logoSprite.getWorldPosition(q);
      const atras = q.distanceTo(camera.position) > camera.position.length(); // do outro lado do globo
      logoSprite.material.opacity += ((atras ? 0.28 : 1) - logoSprite.material.opacity) * 0.08;
      ps *= atras ? 0.78 : 0.9;
    }
    logoSprite.scale.set(LOGO_W * 801 / 721 * ps, LOGO_H * 265 / 185 * ps, 1);
  }
  hubGlow.scale.setScalar(6 * (1 + 0.25 * pulse));
  if (aiGroup) {
    aiGroup.rotation.y += dt * (0.3 + 1.1 * Math.abs(Math.sin(aiGroup.rotation.y)) + 1.0 * pulse); // demora mais de frente (legivel), passa rapido de lado
    aiGroup.rotation.x = Math.sin(t * 0.7) * 0.12;
    if (activeTop >= 0) aiColor.lerp(nodes[activeTop].cor3 ||= new THREE.Color(nodes[activeTop].color), 1 - Math.exp(-dt * 3.5)); // globo na cor da área do ícone em destaque
    aiMat.color.copy(aiColor); aiMat.emissive.copy(aiColor); aiMat.emissiveIntensity = 0.7 + 0.5 * pulse;
    aiGlow.material.color.copy(aiColor); aiGlow.material.opacity = 0.4 + 0.15 * Math.sin(t * 1.7) + 0.3 * pulse;
  }

  const w = stage.clientWidth, h = stage.clientHeight;
  nodes.forEach((n, i) => {
    const top = i === activeTop;
    const on = i === hovered || i === selected || top;
    n.scale += ((top ? 1.5 : on ? 1.3 : 1) - n.scale) * 0.1;
    n.orb.scale.setScalar(n.scale);
    n.icon.scale.set(ICONE_ESC * n.scale, ICONE_ESC * n.scale, 1); // 11/12: o ícone em destaque (ou sob o mouse) também cresce
    n.pivot.rotation.z += dt * 0.25;
    const sat = n.m > 0.5;
    // icones que estao fora da bola (satelites do menu) ficam bem fracos, para nao poluir; ao passar o mouse ficam mais visiveis
    const fade = 1 - n.e * (on ? 0.35 : 0.82);
    n.orb.material.opacity = fade; n.icon.material.opacity = fade;
    n.sat.material.opacity += (((on ? 0.9 : sat ? 0.3 : 0.5) * fade) - n.sat.material.opacity) * 0.15;
    n.orb.material.emissiveIntensity = on ? 0.8 : ["cases", "loc", "tic"].includes(n.d.group) ? 0.15 : 0.22;
    n.glow.material.opacity = (on ? 1 : sat ? 0.5 : 0.75) * fade;
    n.holder.getWorldPosition(q);
    v.copy(q).project(camera);
    const show = n.vis > 0.5 && i === hovered && i !== selected; // 11/12: os nomes saíram da roda; aparece só ao passar o mouse
    const acima = w <= 800 && w / h < 0.8 ? -40 : -54; // celular em pé: nome mais perto da esfera
    const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
    let focusBelow = selMain && i === selected && w / h >= 1, abaixo = 46;
    // 11/12: ícone perto do alto da tela: o nome iria para baixo da faixa do topo; então aparece embaixo do ícone
    if (show && !focusBelow && sy + acima * n.scale - n.el.offsetHeight < 8) {
      q.y += ICONE_ESC * n.scale * 0.5; v.copy(q).project(camera);
      abaixo = Math.max(46, (sy - (-v.y * 0.5 + 0.5) * h) * 0.7 / n.scale); focusBelow = true;
    }
    // 11/12: o nome não sai pela lateral da tela (celular): encosta na borda e o fio continua apontando para o ícone
    let lx = sx;
    if (show) { const meia = n.el.offsetWidth / 2 + 6; lx = Math.min(Math.max(sx, meia), w - meia); n.el.style.setProperty("--ax", (sx - lx).toFixed(1) + "px"); }
    n.el.style.transform = `translate(-50%, ${focusBelow ? "0" : "-100%"}) translate(${lx}px, ${sy + (focusBelow ? abaixo : acima) * n.scale}px)`;
    n.el.style.opacity = show ? 1 : 0;
    n.el.classList.toggle("hot", show);
    n.el.classList.toggle("below", show && focusBelow);
    if (n.cap) { // nome fixo: logo abaixo da maquete, do tamanho proporcional ao ícone (os de trás ficam menores)
      const vis = n.vis > 0.5 && !show && i !== selected && n.holder.visible;
      if (vis) { // plaquinha presa na base: posição medida na imagem do ícone (PLACA), acompanha o ícone e o tamanho dele
        const [fx, fy, ang] = PLACA[n.d.id] || [0.5, 0.9, 0];
        n.holder.getWorldPosition(q); q.y += ICONE_ESC * n.scale * 0.5; v.copy(q).project(camera);
        const lado = 2 * (sy - (-v.y * 0.5 + 0.5) * h); // altura do ícone na tela, em px
        const px = sx + ((26 + fx * 448) / 512 - 0.5) * lado, py = sy + ((26 + fy * 448) / 512 - 0.5) * lado; // a imagem ocupa 448 de 512 no ícone
        const k = THREE.MathUtils.clamp(lado / 165, w <= 600 ? 0.5 : 0.55, 1.1);
        const meia = ((n.capW ||= n.cap.offsetWidth) * k) / 2 + 4, cx = Math.min(Math.max(px, meia), w - meia); // não sai pela lateral da tela
        n.cap.style.transform = `translate(-50%, -50%) translate(${cx.toFixed(1)}px, ${py.toFixed(1)}px) scale(${k.toFixed(3)}) skewY(${(ang * 0.8).toFixed(1)}deg)`;
      }
      n.cap.style.opacity = vis ? 1 : 0;
    }
  });

  updateFutures(t, w, h);
  updateOi(t, w, h);

  // feixe hub -> esfera selecionada (somente se ela esta na mandala)
  if (selMain) beamIdx = selected;
  beamA += ((selMain ? 1 : 0) - beamA) * 0.1;
  const vis = beamA > 0.02 && beamIdx >= 0;
  beam.visible = beamHalo.visible = vis;
  if (vis) {
    nodes[beamIdx].holder.getWorldPosition(q);
    const len = q.length(), dir = q.clone().normalize(), s0 = 1.9, s1 = len - 0.9, L = Math.max(s1 - s0, 0.1);
    for (const m of [beam, beamHalo]) {
      m.position.copy(dir).multiplyScalar(s0 + L / 2);
      m.quaternion.setFromUnitVectors(UP, dir);
      m.scale.set(1, L, 1);
      m.material.color.set(nodes[beamIdx].color);
    }
    beam.material.opacity = beamA * 0.85;
    beamHalo.material.opacity = beamA * 0.16;
  }
}
let vidOn = false, vidChk = 0, lastR = 0;
// qualidade adaptativa (celular mais fraco): mede os quadros por segundo a cada 2 s, depois da abertura; abaixo de 40
// em duas medições seguidas (um engasgo isolado não conta), desce um degrau na resolução do desenho. Se descer não ajudou (o gargalo não é a resolução), volta ao degrau anterior
// e para de mexer. Só desce, nunca sobe (sem ficar oscilando). Em aparelho bom nada muda.
const DEGRAUS = [2, 1.5, 1.25, 1, 0.85];
let qPr = renderer.getPixelRatio(), qN = 0, qT = 0, qIni = 0, qAnt = 0, qFim = false, qAntes = null, qLenta = 0;
const qHist = []; // para testes: [{ fps, resolucao }]
function medirQualidade(now) {
  const dt = qAnt ? now - qAnt : 0; qAnt = now;
  if (qFim) return;
  if (!dt || vidOn || dt > 1000 || document.hidden) { qN = qT = 0; return; } // vídeo tocando (3D limitado de propósito) ou aba parada
  if (!qIni) qIni = now;
  if (now - qIni < 2500) return; // ignora a abertura (ícones e texturas ainda chegando)
  qN++; qT += dt;
  if (qT < 2000) return;
  const fps = (qN * 1000) / qT; qN = qT = 0;
  qHist.push({ fps: Math.round(fps), resolucao: qPr });
  if (qAntes) { // acabou de descer: confere se valeu a pena
    if (fps < qAntes.fps * 1.12) { qPr = qAntes.pr; renderer.setPixelRatio(qPr); qFim = true; qHist.push({ volta: qPr }); return; }
    qAntes = null;
  }
  if (fps >= 40) { qLenta = 0; return; }
  if (!qLenta) { qLenta = fps; return; } // primeira medição lenta: espera a próxima
  const media = (qLenta + fps) / 2; qLenta = 0;
  const prox = DEGRAUS.find((d) => d < qPr - 0.01);
  if (prox == null) { qFim = true; return; }
  qAntes = { fps: media, pr: qPr };
  qPr = prox; renderer.setPixelRatio(qPr); // o three já refaz o tamanho do desenho
}
function frame(now) {
  if (++vidChk % 15 === 0) { const v = !!raiz.querySelector("#panel.open video, #vidbig.on video"); if (v !== vidOn) { vidOn = v; raiz.classList.toggle("vid-on", v); } }
  // com video tocando, o 3D desenha a ~20 quadros/s: sobra processamento para o video rodar fluido
  if (!vivo) return;
  if (vidOn && now - lastR < 48) { rafId = requestAnimationFrame(frame); return; }
  lastR = now;
  medirQualidade(now);
  advance(Math.min(clock.getDelta(), 0.05));
  renderer.render(scene, camera);
  rafId = requestAnimationFrame(frame);
}
frame();

// ======== Fase 5, parte A (11/12/2026): navegação ========
// 2) arrastar com o dedo (celular/tablet): para a esquerda vai ao próximo, para a direita volta
let arrasto = null, arrastou = 0;
// (eventos de toque, não de ponteiro: o navegador cancela o ponteiro quando o dedo rola a página, e o arrasto se perdia)
raiz.addEventListener("touchstart", (e) => { const t = e.touches[0]; arrasto = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: performance.now() } : null; }, { capture: true, passive: true });
raiz.addEventListener("touchend", (e) => {
  if (!arrasto) return;
  const t = e.changedTouches[0], dx = t.clientX - arrasto.x, dy = t.clientY - arrasto.y, dt = performance.now() - arrasto.t; arrasto = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8 && dt < 700 && !e.target.closest?.("input, video, .gq-tab, .gq-tabs")) {
    arrastou = performance.now(); hovered = -1; step(dx < 0 ? 1 : -1);
  }
}, { capture: true, passive: true });
raiz.addEventListener("click", (e) => { if (performance.now() - arrastou < 400) { e.stopPropagation(); e.preventDefault(); } }, true); // o arrasto não vira toque

// 3) comando de voz (11/12, versão 2). O navegador (Chrome/Edge/Safari) transcreve; a decisão é nossa:
//    - aperta e fala (ou segura enquanto fala): uma frase por vez, sem microfone sempre aberto (o contínuo pegava ruído);
//    - o navegador manda até 5 transcrições possíveis e todas são comparadas com o vocabulário abaixo;
//    - a comparação é pelo som (fonética simples do português) e tolera erro de letra: "colsenter" acha Call Center;
//    - cada serviço tem apelidos (APELIDOS); na dúvida entre dois, pergunta "Você quis dizer…?" com botões.
const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const VAZIAS = new Set("abrir abre abra mostrar mostra mostre me ir vai va para pra ver veja quero queria gostaria o a os as de do da dos das e um uma por favor sobre falar fala tela pagina no na em com".split(" "));
function fonetica(t) {
  return semAcento(t).replace(/\b(para|pare|parar) de (falar|ler|narrar)\b/g, "parar").split(" ").filter((p) => p && !VAZIAS.has(p)).map((p) => p
    .replace(/ph/g, "f").replace(/th/g, "t").replace(/sh|ch/g, "x").replace(/lh/g, "li").replace(/nh/g, "ni")
    .replace(/qu|q|k/g, "K").replace(/w/g, "u").replace(/y/g, "i").replace(/c([ei])/g, "s$1").replace(/K/g, "c").replace(/z/g, "s")
    .replace(/h/g, "").replace(/(.)\1+/g, "$1").replace(/e$/, "i").replace(/o$/, "u")).join(" ");
}
function parecido(a, b) { // 0..1 pela distância de edição
  if (a === b) return 1;
  const m = a.length, n = b.length; if (!m || !n) return 0;
  let ant = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = cur; }
  return 1 - ant[n] / Math.max(m, n);
}
function nota(frase, rotulo) { // quanto a frase (já fonética) contém o rótulo (já fonético)
  if (!frase || !rotulo) return 0;
  const fp = frase.split(" "), rp = rotulo.split(" ");
  if ((" " + frase + " ").includes(" " + rotulo + " ")) return 1;
  if (rotulo.length < 5) return fp.includes(rotulo) ? 1 : 0;
  // a frase é só uma parte do nome ("comunicação" de "Comunicação em Nuvem"): serve para perguntar, não para abrir
  const parcial = rp.length > 1 && fp.every((p) => rp.includes(p)) ? 0.7 : 0; // siglas curtas (IoT, TUP): só se vier igual
  let best = parcial;
  for (let tam = Math.max(1, rp.length - 1); tam <= rp.length + 1; tam++)
    for (let i = 0; i + tam <= fp.length; i++) best = Math.max(best, parecido(fp.slice(i, i + tam).join(" "), rotulo));
  return best;
}
// apelidos: como as pessoas falam de cada serviço (o nome oficial já entra sozinho)
const APELIDOS = {
  veiculos: ["veiculos pesados", "veiculo", "frota", "caminhao", "caminhoes"],
  stfc: ["s t f c", "esse te efe ce", "telefonia fixa", "telefone fixo", "linha fixa"],
  centrais: ["central telefonica", "pabx", "pabex", "pabeks", "pabequis", "pabe xis", "ramal", "ramais"],
  onprem: ["on premises", "on premise", "on primises", "onpremises", "servidor local", "comunicacao local"],
  unificada: ["comunicacao unificada", "unificada", "u c"],
  nuvem: ["comunicacao em nuvem", "nuvem", "cloud", "telefonia em nuvem"],
  callcenter: ["call center", "colsenter", "col center", "cal center", "central de atendimento", "telemarketing"],
  omni: ["omnichannel", "omni channel", "omini", "omni", "contact center", "contato center", "multicanal", "whatsapp"],
  orelhao: ["orelhao", "colr", "c o l r", "telefone publico", "tup", "tups"],
  firewall: ["firewall", "fire wall", "faiaruol", "faier wall", "seguranca de rede"],
  redes: ["redes e perifericos", "redes", "rede", "perifericos", "cabeamento", "switch"],
  wifi: ["wi fi", "wifi", "uai fai", "uaifai", "wireless", "internet sem fio"],
  starlink: ["starlink", "star link", "estar link", "estarlink", "satelite", "internet via satelite"],
  audiovideo: ["audio e video", "audio video", "videoconferencia", "video conferencia", "sinalizacao digital"],
  suporte: ["suporte e manutencao", "suporte", "manutencao", "assistencia tecnica"],
  iot: ["iot", "i o t", "ai o ti", "internet das coisas", "sensores"],
  inteligentes: ["solucoes inteligentes", "cidade inteligente", "inteligentes"],
  facial: ["reconhecimento facial", "facial", "rosto", "biometria facial"],
  acesso: ["controle de acesso", "acesso", "catraca", "catracas", "portaria"],
  cases: ["cases de sucesso", "cases", "case", "queises", "casos de sucesso", "clientes"],
};
const abreAba = (n) => setTimeout(() => panelBody.querySelector(`[data-gp="${n}"]`)?.click(), 400);
let VOCAB = null; // [{nome, rotulos(fonéticos), fazer}]
function vocab() {
  if (VOCAB) return VOCAB;
  VOCAB = [
    { nome: "Próximo", cmd: 1, rotulos: ["proximo", "proxima", "avancar", "seguinte", "passa", "next"], fazer: () => step(1) },
    { nome: "Anterior", cmd: 1, rotulos: ["anterior", "voltar", "volta", "retornar", "back"], fazer: () => step(-1) },
    { nome: "Fechar", cmd: 1, rotulos: ["fechar", "fecha", "sair", "encerrar", "fechar painel"], fazer: () => closePanel() },
    { nome: "Parar narração", cmd: 1, rotulos: ["parar", "pare", "silencio", "chega", "parar narracao"], fazer: () => stopSpeech() },
    { nome: "Ouvir", cmd: 1, rotulos: ["ouvir", "narrar", "ler", "leia", "escutar"], fazer: () => $("#speak")?.click() },
    { nome: "Grupo MÉTODO", ativo: () => futOpen && futData === METODO && !!panelBody.querySelector('[data-gp="0"].on'), rotulos: ["grupo metodo", "metodo", "o grupo", "quem somos"], fazer: () => openFuture(METODO) },
    { nome: "A Oi", ativo: () => futOpen && futData === METODO && !!panelBody.querySelector('[data-gp="5"].on'), rotulos: ["telefonia da oi", "aquisicao da oi", "aquisicao", "compra da oi"], fazer: () => { openFuture(METODO); abreAba(5); } },
    { nome: "Parceiros", ativo: () => futOpen && futData === METODO && !!panelBody.querySelector('[data-gp="4"].on'), rotulos: ["parceiros", "parceiro", "parcerias"], fazer: () => { openFuture(METODO); abreAba(4); } },
    { nome: "Como contratar", ativo: () => futOpen && futData === METODO && !!panelBody.querySelector('[data-gp="3"].on'), rotulos: ["como contratar", "contratar", "contato"], fazer: () => { openFuture(METODO); abreAba(3); } },
    { nome: "Projeto QR Code", ativo: () => futOpen && futData === QR, rotulos: ["qr code", "q r code", "cuer code", "quiu ar code", "qrcode", "orelhao digital"], fazer: () => openFuture(QR) },
    { nome: "TP-Link", ativo: () => futOpen && futData === TPLINK, rotulos: ["tp link", "t p link", "tepe link", "te pe link", "modem", "modems"], fazer: () => openFuture(TPLINK) },
  ];
  nodes.forEach((n, i) => {
    if (n.role !== "main") return;
    const id = n.d.id;
    VOCAB.push({ nome: NOME_CURTO[id] || n.d.title, ativo: () => selected === i && !futOpen, rotulos: [n.d.title, NOME_CURTO[id] || "", ...(APELIDOS[id] || [])], fazer: () => select(i) });
  });
  VOCAB.forEach((v) => { v.rotulos = [...new Set(v.rotulos.map(fonetica).filter(Boolean))]; });
  return VOCAB;
}
// ---- modo apresentação (11/12, versão 3): liga uma vez e fica ouvindo enquanto você apresenta ----
// Não precisa apertar nada a cada fala: quando a fala tiver a palavra-chave de um serviço ("...agora vou mostrar os
// produtos de wireless..."), ele abre sozinho. Para não abrir por engano no meio da conversa:
//   - só abre com a palavra-chave clara (sem perguntar "você quis dizer"); comandos como "volta"/"próximo" ficam
//     desligados nesse modo (são palavras comuns na fala; para navegar, o passador de slides ou as setas);
//   - palavras genéricas (rede, acesso, nuvem, clientes...) não disparam sozinhas: use o nome ou um apelido específico;
//   - não reabre o que já está aberto, espera 3 s entre uma abertura e outra e ignora o que a narração estiver falando.
// Liga/desliga: botão do microfone (fica um pontinho discreto enquanto ouve) ou a tecla V. Fica ligado na aba até desligar.
const COMUNS = new Set(["rede", "redes", "acesso", "nuvem", "clientes", "case", "cases", "contato", "contratar", "metodo", "o grupo",
  "inteligentes", "unificada", "rosto", "omni", "frota", "sensores", "ramal", "ramais", "caminhao", "caminhoes", "veiculo", "suporte",
  "manutencao", "satelite", "local", "parceiro", "modem", "modems", "orelhao digital"].map(fonetica));
function chavesDe(v) { return v.rotulos.filter((r) => !COMUNS.has(r)); }
function entenderPalavras(frases, exato = false) { // devolve o item do vocabulário a abrir, ou null
  const lista = (Array.isArray(frases) ? frases : [frases]).map(fonetica).filter(Boolean);
  if (!lista.length) return null;
  const notas = vocab().filter((v) => !v.cmd).map((v) => {
    let n = 0, pos = 1e9;
    lista.forEach((f, k) => chavesDe(v).forEach((r) => {
      const x = nota(f, r); if (x === 1 || (!exato && r.length >= 6)) n = Math.max(n, x - k * 0.03);
      if (k === 0 && x === 1) pos = Math.min(pos, (" " + f + " ").indexOf(" " + r + " "));
    }));
    return { v, n, pos };
  }).sort((a, b) => b.n - a.n || a.pos - b.pos);
  const [a, b] = notas;
  if (a.n === 1 && b.n === 1 && a.pos < b.pos) return a.v; // duas palavras-chave na mesma frase: vale a que foi dita primeiro
  if (a.n < 0.86 || b.n > a.n - 0.05) return null; // fraco ou empatado: na apresentação, melhor não abrir nada
  return a.v;
}
const Reconhecer = window.SpeechRecognition || window.webkitSpeechRecognition;
const vozBtn = document.createElement("button");
vozBtn.id = "voz"; vozBtn.type = "button";
vozBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span>Voz</span>';
const vozAviso = document.createElement("div"); vozAviso.id = "voz-aviso";
raiz.append(vozBtn, vozAviso);
let rec = null, vozLigada = false, avisoT = 0, ultimaAbertura = 0, falhas = 0, religaT = 0;
const narrando = () => !!speakBtn?.classList.contains("on");
function titulo() { vozBtn.title = vozLigada ? "Modo apresentação ligado: fale o nome de um serviço e ele abre. Toque (ou tecla V) para desligar." : "Modo apresentação por voz: liga uma vez e abre os serviços quando você fala o nome deles (tecla V)"; }
titulo();
function avisoVoz(t, ok = true, ms = 2600) {
  vozAviso.textContent = t; vozAviso.classList.toggle("erro", !ok); vozAviso.classList.add("on");
  clearTimeout(avisoT); if (ms) avisoT = setTimeout(() => vozAviso.classList.remove("on"), ms);
}
function estaAberto(v) { return v.ativo?.(); }
function ouviu(frases, exato) {
  if (narrando() || performance.now() - ultimaAbertura < 3000) return null;
  const v = entenderPalavras(frases, exato);
  if (!v || estaAberto(v)) return null;
  ultimaAbertura = performance.now(); v.fazer(); avisoVoz("🎤 " + v.nome, true, 1800);
  return v.nome;
}
function ligaVoz(ligar, silencioso = false) {
  vozLigada = ligar; vozBtn.classList.toggle("on", ligar); raiz.classList.toggle("voz-on", ligar); titulo();
  try { sessionStorage.setItem("mandalaVoz", ligar ? "1" : ""); } catch (e) {}
  clearTimeout(religaT);
  if (!ligar) { try { rec?.abort(); } catch (e) {} rec = null; if (!silencioso) avisoVoz("🎤 Modo apresentação desligado"); return; }
  if (!Reconhecer) { avisoVoz("Este navegador não reconhece voz (use o Chrome ou o Edge).", false, 4000); vozLigada = false; vozBtn.classList.remove("on"); raiz.classList.remove("voz-on"); return; }
  falhas = 0; comecar();
  if (!silencioso) avisoVoz("🎤 Modo apresentação ligado: fale normalmente; ao dizer o nome de um serviço, ele abre", true, 4000);
}
function comecar() {
  if (!vozLigada) return;
  rec = new Reconhecer(); rec.lang = "pt-BR"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
  rec.onresult = (ev) => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      // enquanto a frase ainda está saindo, só a palavra exata abre (mais rápido); no fim da frase, vale a comparação pelo som
      ouviu(Array.from(r, (x) => x.transcript), !r.isFinal);
    }
    falhas = 0;
  };
  rec.onerror = (ev) => {
    if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { avisoVoz("Microfone bloqueado: libere o microfone para este site (cadeado ao lado do endereço).", false, 5000); ligaVoz(false, true); }
    else if (ev.error === "audio-capture") { avisoVoz("Nenhum microfone encontrado.", false, 4000); ligaVoz(false, true); }
    else if (ev.error === "network") falhas++;
  };
  // o navegador encerra a escuta de tempos em tempos (silêncio, ~1 min): religa sozinho enquanto o modo estiver ligado
  rec.onend = () => {
    if (!vozLigada) return;
    if (falhas >= 5) { avisoVoz("Sem internet para reconhecer a voz: modo apresentação desligado.", false, 5000); ligaVoz(false, true); return; }
    religaT = setTimeout(comecar, falhas ? 1500 : 250);
  };
  try { rec.start(); } catch (e) {}
}
vozBtn.addEventListener("click", (e) => { e.stopPropagation(); ligaVoz(!vozLigada); });
on(window, "keydown", (e) => {
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (opcoes.pausado?.()) return;
  if (e.key.toLowerCase() === "v" && !e.ctrlKey && !e.metaKey && !e.altKey) ligaVoz(!vozLigada);
});
try { if (sessionStorage.getItem("mandalaVoz") === "1") ligaVoz(true, true); } catch (e) {} // já estava ligado nesta aba: continua

// gancho para testes automaticos (tools/testar.mjs)
window.__mandala = {
  futs,
  music: { mood: music.getMood, vol: music.getVolume, debug: music.debug, playing: music.isPlaying, setVol: (v) => setVol(v), toggle: () => musicBtn.click() },
  advance: (sec) => { for (let i = 0; i < Math.round(sec / 0.05); i++) advance(0.05); },
  select: (id) => activate(nodes.findIndex((n) => n.d.id === id)),
  voz: (frase, exato = false) => ouviu(frase, exato), // simula o que o microfone ouviu (sem microfone)
  vozPalavra: (frase) => entenderPalavras(frase)?.nome || null, // só compara, não abre
  vozLigada: () => vozLigada,
  iconeImg: (id) => nodes.find((n) => n.d.id === id)?.icon.material.map.image?.toDataURL?.(), // imagem do ícone com a plaquinha (conferência)
  setView, closePanel, textosNarracao, openFuture,
  abrir: (id) => { const d = [COLR, QR, VIVO, PARCEIROS, TPLINK, STARLINK, FIBRA, OI, METODO].find((x) => x.id === id); if (d) openFuture(d); },
  state() {
    camera.updateMatrixWorld(true);
    const out = {};
    nodes.forEach((n) => {
      n.holder.getWorldPosition(q);
      const d = q.length(); v.copy(q).project(camera);
      out[n.d.id] = { role: n.role, vis: +n.vis.toFixed(2), m: +n.m.toFixed(2), dist: +d.toFixed(2), x: +v.x.toFixed(3), y: +v.y.toFixed(3), labelShown: n.el.style.opacity === "1", line: n.line.visible && n.line.material.opacity > 0.01 };
    });
    const r = panel.getBoundingClientRect();
    return { view, selected: selected >= 0 ? nodes[selected].d.id : null, panelOpen: panel.classList.contains("open"), panelLeft: Math.round(r.left), title: panelBody.querySelector("h2")?.textContent || null, activeTop: activeTop >= 0 ? nodes[activeTop].d.id : null, beam: beam.visible, ai: aiColor.getHexString(), topIcon: activeTop >= 0 ? nodes[activeTop].d.icon : null, nodes: out, w: stage.clientWidth, h: stage.clientHeight, resolucao: renderer.getPixelRatio(), qualidade: qHist };
  },
};

// Cada apresentacao e uma sessao nova: dentro da sessao o estado fica (Oi dentro da logo Metodo); ao voltar depois de sair, recomeca do inicio com o botao da Oi.
{
  const novaSessao = () => { if (oiStart !== null) opcoes.reiniciar?.(); };
  let saiu = 0;
  on(document, "visibilitychange", () => {
    if (document.hidden) saiu = Date.now();
    else if (saiu && Date.now() - saiu > 10 * 60 * 1000) novaSessao(); // ficou fora da apresentacao por mais de 10 min
  });
}

// abre direto por #id (ex.: #wifi, #colab.1, #cases.2)
if (startId === "metodo") openFuture(METODO); else if (startId === "oi") openFuture(OI); else if (startId === "tplink") openFuture(TPLINK); else if (startId === "starlink") openFuture(STARLINK); else if (startId === "fibra") openFuture(FIBRA); else if (startId === "colr") openFuture(COLR); else if (startId === "qr") openFuture(QR); else if (startId === "vivo") openFuture(VIVO); else if (startId === "parceiros") openFuture(PARCEIROS);
if (startId) {
  const i = nodes.findIndex((n) => n.d.id === startId);
  if (i >= 0) {
    const it = nodes[i].it;
    if (it.kind === "child") setView(it.parent === "colab" ? "col" : "cases");
    nodes.forEach((n) => (n.a = n.ta, n.vis = n.tvis, n.m = n.tm));
    select(i);
    camPos.copy(tgtPos); camLook.copy(tgtLook); ring.rotation.y = focusTheta;
  }
}

// ---- desmontar: para o desenho, o som, a narração e solta a placa de vídeo ----
function destruir() {
  vivo = false;
  cancelAnimationFrame(rafId);
  try { stopSpeech(); } catch (e) {}
  try { vozLigada = false; clearTimeout(religaT); rec?.abort(); } catch (e) {} // desliga o microfone (o modo continua guardado na aba)
  if (fitObs) fitObs.disconnect();
  limpezas.splice(0).forEach((f) => { try { f(); } catch (e) {} });
  music.destruir();
  raiz.querySelectorAll("video").forEach((v) => { try { v.pause(); v.removeAttribute("src"); v.load(); } catch (e) {} });
  scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { for (const k in x) if (x[k]?.isTexture) x[k].dispose(); x.dispose(); }); });
  renderer.dispose(); renderer.forceContextLoss?.();
  if (window.__mandala === api) delete window.__mandala;
}
const api = window.__mandala;
api.destruir = destruir;
return {
  destruir,
  painelAberto: () => panel.classList.contains("open") || !!raiz.querySelector("#imgbig.on, #qrbig.on, #vidbig.on"),
  controles: { musica: () => musicBtn.click(), mais: () => setVol(music.getVolume() + 10), menos: () => setVol(music.getVolume() - 10) },
  som: () => ({ tocando: music.isPlaying(), vol: music.getVolume() }),
};
}
