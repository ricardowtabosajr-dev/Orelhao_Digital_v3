// Musica de fundo: uma faixa classica por item do menu (gravacoes em dominio publico / licenca livre,
// ver /portfolio/assets/music/CREDITOS.txt). Toca em loop; ao trocar de menu faz crossfade longo e suave.
// Usa <audio> (e nao WebAudio). criarMusica() da um tocador novo a cada abertura da Mandala; destruir() para tudo.
export const TRACKS = {
  all:   { src: "/portfolio/assets/music/all.mp3",   title: "Boléro", by: "Maurice Ravel (gravação cedida pela Método)" },
  com:   { src: "/portfolio/assets/music/com.mp3",   title: "An der schönen blauen Donau", by: "J. Strauss II (domínio público)" },
  seg:   { src: "/portfolio/assets/music/seg.mp3",   title: "Marte, o Portador da Guerra", by: "Holst · U.S. Air Force Band (domínio público)" },
  col:   { src: "/portfolio/assets/music/col.mp3",   title: "Cânone em Ré", by: "Pachelbel · U.S. Air Force Strolling Strings (domínio público)" },
  cases: { src: "/portfolio/assets/music/cases.mp3", title: "Also sprach Zarathustra", by: "R. Strauss · Kevin MacLeod (CC BY 3.0) incompetech.com" },
};
const XFADE = 7;      // segundos do crossfade entre faixas (longo = imperceptivel)
const FADE_ON = 2.2;  // segundos para ligar
const FADE_OFF = 1.2; // segundos para silenciar
const MAXV = 0.9;

export function criarMusica() {
const timers = [];

let vol = 70;         // 0..100
let playing = false, ducked = false, duckLv = 1;
let want = "all";
const T = {};         // key -> { a: Audio, g: 0..1 }

function track(k) {
  if (!T[k]) {
    const a = new Audio(TRACKS[k].src);
    a.loop = true; a.preload = "auto"; a.volume = 0;
    T[k] = { a, g: 0 };
  }
  return T[k];
}

// nada é baixado com a música desligada (antes pré-carregava as 5 faixas, ~30-50 MB, mesmo sem tocar: pesado no 4G).
// Ao ligar, baixa só a faixa do menu atual; ao trocar de menu, a nova faixa entra quando já pode tocar (o tick espera).

let blocked = false; // o navegador pode bloquear o play automatico (papel de parede): tenta de novo no primeiro clique/tecla
const retry = () => { if (blocked && playing) { blocked = false; start(want); } };
addEventListener("pointerdown", retry, { passive: true }); addEventListener("keydown", retry);

let last = performance.now(), timer = null;
function tick() {
  const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
  duckLv += ((ducked ? 0.3 : 1) - duckLv) * Math.min(1, dt * 2.5);
  const base = Math.pow(vol / 100, 2) * MAXV * duckLv;
  // sem intervalo: so comeca a baixar a faixa antiga quando a nova ja esta realmente tocando
  const w = T[want], wantReady = !!w && !w.a.paused && w.a.readyState >= 3;
  for (const k in T) {
    const t = T[k];
    const target = playing && k === want ? 1 : 0;
    if (playing && !wantReady && t.g > 0 && k !== want) continue; // segura a faixa antiga
    if (playing && !wantReady && k === want && t.g === 0 && !t.intro && Object.values(T).some((o) => o !== t && o.g > 0)) { /* espera ficar pronta */ continue; }
    const dur = target === 0 ? (playing ? XFADE : FADE_OFF) : (t.intro ? FADE_ON : XFADE);
    const step = dt / dur;
    t.g = target > t.g ? Math.min(target, t.g + step) : Math.max(target, t.g - step);
    t.a.volume = Math.max(0, Math.min(1, base * Math.sin(t.g * Math.PI / 2))); // potencia constante no crossfade
    if (t.g >= 1) t.intro = false;
    if (t.g === 0 && !t.a.paused) t.a.pause(); // mantem a posicao: ao voltar, continua de onde parou
  }
}
function ensureTimer() { if (!timer) timer = setInterval(tick, 50); }

function isPlaying() { return playing; }
function getVolume() { return vol; }
function setVolume(v) { vol = Math.max(0, Math.min(100, Math.round(v))); tick(); return vol; }
function duckMusic(on) { ducked = on; }
function getMood() { return want; }
function info(k = want) { return TRACKS[k]; }

function start(k) {
  const t = track(k);
  if (t.a.paused) { const p = t.a.play(); if (p && p.catch) p.catch(() => { blocked = true; }); }
}

async function setPlaying(on) {
  if (on === playing) return playing;
  playing = on;
  ensureTimer(); last = performance.now();
  if (on) { start(want); track(want).intro = true; }
  return playing;
}

function setMood(k) {
  if (!TRACKS[k] || k === want) return;
  want = k;
  if (playing) start(k); // a faixa antiga some aos poucos enquanto a nova entra
}

// para testes
function debug() {
  const o = {};
  for (const k in T) o[k] = { g: +T[k].g.toFixed(3), vol: +T[k].a.volume.toFixed(4), time: +T[k].a.currentTime.toFixed(2), paused: T[k].a.paused, err: !!T[k].a.error };
  return o;
}

// para tudo e solta os arquivos de audio (a Mandala fechou)
function destruir() {
  playing = false;
  timers.splice(0).forEach(clearTimeout);
  if (timer) { clearInterval(timer); timer = null; }
  removeEventListener("pointerdown", retry); removeEventListener("keydown", retry);
  for (const k in T) { try { T[k].a.pause(); T[k].a.removeAttribute("src"); T[k].a.load(); } catch (e) {} delete T[k]; }
}
return { isPlaying, getVolume, setVolume, duckMusic, getMood, info, setPlaying, setMood, debug, destruir };
}
