// Motor de "folhear" em WebGL: a folha se curva como papel em volta de um cilindro que segue o dedo/mouse.
// Coordenadas da folha (px): x a partir da lombada (0) até a borda livre (W), y de cima (0) para baixo (H).
// Folha virando para a esquerda usa esp = 1; para a direita (voltar), esp = -1 (tudo espelhado na lombada).
// Pega-se a folha num ponto G da borda livre; o dedo está em F. A dobra é um cilindro de raio R cuja linha
// (ponto P, normal N) fica entre G e F: o trecho além da linha enrola no cilindro e o resto deita virado por cima.

const PI = Math.PI;
const PAPEL = -2; // verso em branco (modo uma página)
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const VS = `
attribute vec2 aPos;
uniform int uModo;
uniform vec2 uTam;
uniform float uX0;
uniform float uEsp;
uniform vec2 uP;
uniform vec2 uN;
uniform float uR;
uniform vec4 uRet;
uniform vec2 uOrig;
uniform vec2 uTela;
uniform float uPersp;
varying vec2 vL;
varying float vTh;
varying vec2 vB;
const float PI = 3.14159265;
void main() {
  vec3 q; vTh = 0.0;
  if (uModo == 2) { vec2 p = mix(uRet.xy, uRet.zw, aPos); vL = p; q = vec3(p, -2.0); }
  else if (uModo == 0) { vec2 p = aPos * uTam; vL = p; q = vec3(p.x + uX0, p.y, -0.5); }
  else {
    vec2 p = aPos * uTam; vL = p;
    float s = dot(p - uP, uN);
    if (s <= 0.0) { q = vec3(p, 0.0); }
    else {
      vec2 b = p - uN * s;
      if (s < PI * uR) { float th = s / uR; q = vec3(b + uN * uR * sin(th), uR * (1.0 - cos(th)) + 0.3); vTh = th; }
      else { q = vec3(b - uN * (s - PI * uR), 2.0 * uR + 0.6); vTh = PI; }
    }
    q.x *= uEsp;
  }
  vB = q.xy;
  vec2 t = uOrig + q.xy;
  vec2 c = uTela * 0.5;
  t = c + (t - c) * (uPersp / (uPersp - q.z));
  gl_Position = vec4(t.x / uTela.x * 2.0 - 1.0, 1.0 - t.y / uTela.y * 2.0, -q.z / (uTam.x * 4.0), 1.0);
}`;

const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
precision highp int;
#else
precision mediump float;
#endif
uniform int uModo;
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform float uFaceA;
uniform float uEsp;
uniform float uEspS;
uniform vec2 uTam;
uniform vec2 uP;
uniform vec2 uN;
uniform float uR;
uniform float uSombra;
uniform float uGut;
uniform vec4 uRet;
uniform float uBorrao;
varying vec2 vL;
varying float vTh;
varying vec2 vB;
void main() {
  if (uModo == 2) {
    vec2 c = (uRet.xy + uRet.zw) * 0.5;
    vec2 h = (uRet.zw - uRet.xy) * 0.5 - vec2(uBorrao);
    float d = length(max(abs(vL - c) - h, 0.0));
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.55 * (1.0 - smoothstep(0.0, uBorrao, d)));
    return;
  }
  float u = vL.x / uTam.x;
  float v = vL.y / uTam.y;
  vec3 cor; float luz = 1.0;
  if (uModo == 0) {
    cor = texture2D(uTexA, vec2(u, v)).rgb;
    float xg = uGut > 0.0 ? u : 1.0 - u;
    luz *= mix(0.6, 1.0, smoothstep(0.0, 0.08, xg));
    if (uSombra > 0.5) {
      // sombra que a folha curvada joga na página de baixo
      vec2 lp = vec2(vB.x * uEspS, vB.y);
      float s = dot(lp - uP, uN);
      float w = uTam.x * 0.22 * clamp(uR / (uTam.x * 0.13), 0.2, 1.0) + 6.0;
      if (s > 0.0) luz *= 1.0 - 0.55 * (1.0 - smoothstep(uR * 0.5, uR + w, s));
    }
  } else {
    bool ladoA = (gl_FrontFacing ? 1.0 : -1.0) * uFaceA > 0.0;
    float uu = ladoA ? (uEsp > 0.0 ? u : 1.0 - u) : (uEsp > 0.0 ? 1.0 - u : u);
    cor = ladoA ? texture2D(uTexA, vec2(uu, v)).rgb : texture2D(uTexB, vec2(uu, v)).rgb;
    luz *= mix(0.6, 1.0, smoothstep(0.0, 0.08, u));
    if (vTh > 0.001 && vTh < 3.14) {
      float cz = cos(vTh);
      luz *= 0.5 + 0.5 * abs(cz);
      luz += 0.22 * pow(max(0.0, sin(vTh)), 8.0) * (ladoA ? 0.6 : 1.0);
    } else if (vTh >= 3.14) {
      luz *= 0.97;
    }
    // sombra suave na parte ainda deitada, junto da curva
    float s = dot(vL - uP, uN);
    if (s < 0.0 && uR > 0.0) luz *= 1.0 - 0.28 * smoothstep(-uR * 2.5 - 10.0, 0.0, s);
  }
  gl_FragColor = vec4(cor * luz, 1.0);
}`;

export class Folhear {
  constructor(canvas, { urls, minis, aoMudar, aoVirar }) {
    this.cv = canvas; this.urls = urls; this.minis = minis; this.total = urls.length;
    this.aoMudar = aoMudar || (() => {}); this.aoVirar = aoVirar || (() => {}); // aoVirar: aviso opcional a cada virada
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, depth: true, premultipliedAlpha: true });
    if (!gl) throw new Error('WebGL indisponível');
    this.gl = gl;
    this.prog = this.programa(VS, FS);
    this.u = {};
    for (const n of ['uModo', 'uTam', 'uX0', 'uEsp', 'uP', 'uN', 'uR', 'uRet', 'uOrig', 'uTela', 'uPersp', 'uTexA', 'uTexB',
      'uFaceA', 'uEspS', 'uSombra', 'uGut', 'uBorrao']) this.u[n] = gl.getUniformLocation(this.prog, n);
    this.aPos = gl.getAttribLocation(this.prog, 'aPos');
    this.malha = this.criarMalha(44, 60);
    this.quad = this.criarMalha(1, 1);
    this.papel = this.texCor([245, 242, 235]);
    this.texs = new Map(); // índice -> { tex, larg }
    this.pedidos = new Set();
    this.duplo = null; this.v = 0; this.giro = null; this.toque = null;
    this.cw = 0; this.ch = 0; this.W = 0; this.H = 0; this.dpr = 1; this.larguraTex = 0;
    this.vivo = true; this.sujo = true;
    const passo = (t) => { if (!this.vivo) return; this.quadro(t); requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }

  // ---------- WebGL ----------
  programa(vs, fs) {
    const gl = this.gl;
    const sh = (tipo, src) => {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  criarMalha(nx, ny) {
    const gl = this.gl, pos = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pos.push(i / nx, j / ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vb, ib, n: idx.length };
  }
  texCor(rgb) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...rgb, 255]));
    return t;
  }
  tex(i) {
    if (i == null || i < 0 || i >= this.total) return this.papel;
    const t = this.texs.get(i);
    if (t) return t.tex;
    this.carregar(i);
    return this.papel;
  }
  // imagem -> textura (redimensionada para a largura pedida)
  subir(img, larg) {
    const c = document.createElement('canvas');
    c.width = larg; c.height = Math.round(larg * img.naturalHeight / img.naturalWidth);
    const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, c.width, c.height);
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  guardar(i, t) {
    const velha = this.texs.get(i); if (velha) this.gl.deleteTexture(velha.tex);
    this.texs.set(i, t); this.sujo = true;
  }
  // primeiro a miniatura (aparece na hora), depois a página nítida; trocar de tamanho não apaga a que está à vista
  async carregar(i) {
    if (i < 0 || i >= this.total || this.pedidos.has(i)) return;
    const atual = this.texs.get(i);
    if (atual && !atual.prov && atual.larg === this.larguraTex) return;
    this.pedidos.add(i);
    const larg = this.larguraTex;
    const abrir = async (url) => { const img = new Image(); img.src = url; await img.decode(); return img; };
    try {
      if (!atual && this.minis) {
        try { const m = await abrir(this.minis[i]); if (!this.vivo) return; if (!this.texs.has(i)) this.guardar(i, { tex: this.subir(m, m.naturalWidth), prov: true }); } catch {}
      }
      const img = await abrir(this.urls[i]);
      if (!this.vivo) return;
      this.guardar(i, { tex: this.subir(img, larg), larg });
    } catch {} finally { this.pedidos.delete(i); }
  }
  // guarda só as páginas perto da atual (memória do celular) e adianta as próximas
  arrumarTexturas() {
    const centro = this.duplo ? 2 * this.v : this.v;
    for (const [i, t] of this.texs) if (Math.abs(i - centro) > 7) { this.gl.deleteTexture(t.tex); this.texs.delete(i); }
    for (let d = -3; d <= 4; d++) this.carregar(centro + d);
  }

  // ---------- layout ----------
  get maxV() { return this.duplo ? this.total / 2 : this.total - 1; }
  esq(v) { if (!this.duplo) return null; const i = 2 * v - 1; return i >= 0 ? i : null; }
  dir(v) { const i = this.duplo ? 2 * v : v; return i < this.total ? i : null; }
  deslAlvo(v) { return this.duplo ? (v === 0 ? -this.W / 2 : v === this.maxV ? this.W / 2 : 0) : 0; }

  redimensionar(w, h) {
    if (!w || !h) return;
    const duplo = w >= 640 && w / h > 0.95;
    if (this.duplo !== null && duplo !== this.duplo) {
      const pag = this.duplo ? Math.max(0, 2 * this.v - 1) : this.v;
      this.giro = null;
      this.v = duplo ? Math.ceil(pag / 2) : pag;
    }
    this.duplo = duplo;
    this.cw = w; this.ch = h; this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    const mx = duplo ? 74 : 14, my = duplo ? 26 : 16, razao = 1400 / 1964;
    this.W = Math.floor(duplo ? Math.min((w - 2 * mx) / 2, (h - 2 * my) * razao) : Math.min(w - 2 * mx, (h - 2 * my) * razao));
    this.H = Math.floor(this.W / razao);
    this.topo = (h - this.H) / 2;
    const larg = Math.min(1400, Math.ceil((this.W * this.dpr) / 128) * 128);
    if (!this.larguraTex || Math.abs(larg - this.larguraTex) / this.larguraTex > 0.2) this.larguraTex = larg;
    this.arrumarTexturas();
    this.sujo = true;
    this.avisar();
  }
  avisar() { this.aoMudar({ v: this.v, duplo: this.duplo, max: this.maxV }); }
  lombadaX() { return this.duplo ? this.cw / 2 : (this.cw - this.W) / 2; }

  // ---------- giro ----------
  novoGiro(dir, alvo, gy) {
    const v = this.v, d = this.duplo;
    const g = { dir, esp: dir, alvo, G: { x: this.W, y: gy }, F: { x: this.W, y: gy } };
    if (dir > 0) { g.A = this.dir(v); g.B = d ? this.esq(alvo) : PAPEL; g.debaixo = this.dir(alvo); g.outro = this.esq(v); }
    else { g.A = d ? this.esq(v) : PAPEL; g.B = this.dir(alvo); g.debaixo = d ? this.esq(alvo) : null; g.outro = this.dir(v); }
    for (const i of [g.A, g.B, g.debaixo, g.outro]) if (i != null && i >= 0) this.carregar(i);
    return g;
  }
  limitar(g) {
    const F = g.F, H = this.H;
    for (const s of [{ x: 0, y: 0 }, { x: 0, y: H }]) {
      const r = Math.hypot(g.G.x - s.x, g.G.y - s.y), dx = F.x - s.x, dy = F.y - s.y, d = Math.hypot(dx, dy);
      if (d > r) { F.x = s.x + (dx * r) / d; F.y = s.y + (dy * r) / d; }
    }
    F.x = clamp(F.x, -this.W, this.W);
  }
  progresso(g) { return clamp((g.G.x - g.F.x) / (2 * this.W), 0, 1); }
  curva(g) {
    const dx = g.G.x - g.F.x, dy = g.G.y - g.F.y, d = Math.hypot(dx, dy);
    if (d < 0.5) return { P: [this.W * 10, 0], N: [1, 0], R: 0 };
    const p = clamp(d / (2 * this.W), 0, 1);
    const R = this.W * 0.13 * Math.min(1, d / (this.W * 0.35)) * (1 - p * p);
    const N = [dx / d, dy / d], sG = (d + PI * R) / 2;
    return { P: [g.G.x - N[0] * sG, g.G.y - N[1] * sG], N, R };
  }
  animar(g, ate, dur, arco, fim) {
    g.anim = { de: { ...g.F }, ate, t0: performance.now(), dur, arco, fim };
  }

  virar(dir, gy, alvo) {
    if (this.duplo === null) return;
    if (this.giro?.anim && !this.giro.espiar) this.concluir(true);
    if (this.giro?.espiar) this.giro = null;
    alvo = alvo ?? this.v + dir;
    if (alvo < 0 || alvo > this.maxV || alvo === this.v) return;
    gy = gy ?? this.H * 0.86;
    const g = this.novoGiro(dir, alvo, clamp(gy, this.H * 0.04, this.H * 0.96));
    this.giro = g;
    const sobe = g.G.y > this.H / 2 ? 1 : -1;
    this.animar(g, { x: -this.W, y: g.G.y }, this.duplo ? 1050 : 800, this.H * 0.2 * sobe, () => this.concluir(true));
    this.aoVirar();
  }
  irPara(alvo) { alvo = clamp(alvo, 0, this.maxV); if (alvo !== this.v) this.virar(alvo > this.v ? 1 : -1, null, alvo); }
  concluir(virou) {
    const g = this.giro; if (!g) return;
    this.giro = null;
    if (virou) { this.v = g.alvo; this.arrumarTexturas(); this.avisar(); }
    this.sujo = true;
  }

  // ---------- dedo / mouse ----------
  local(x, y) { const off = this.deslAtual(); return { bx: x - (this.lombadaX() + off), by: y - this.topo }; }
  inicio(x, y, tipo) {
    if (this.giro && !this.giro.espiar) return;
    const { bx, by } = this.local(x, y);
    this.toque = { x0: x, y0: y, bx, by, tipo, mov: false, vx: 0, ux: x, ut: performance.now(), espiando: this.giro?.espiar ? this.giro : null };
  }
  mover(x, y, tipo) {
    const t = this.toque;
    if (!t) { if (tipo === 'mouse') this.espiar(x, y); return; }
    const agora = performance.now();
    t.vx = (x - t.ux) / Math.max(1, agora - t.ut); t.ux = x; t.ut = agora;
    const dx = x - t.x0, dy = y - t.y0;
    if (!t.mov) {
      if (Math.hypot(dx, dy) < 7) return;
      t.mov = true;
      let dir;
      if (this.duplo) dir = t.bx >= 0 ? 1 : -1;
      else dir = dx < 0 ? 1 : -1;
      const alvo = this.v + dir;
      if (alvo < 0 || alvo > this.maxV || (this.duplo && Math.abs(t.bx) > this.W)) { t.nada = true; return; }
      const gy = clamp(t.by, this.H * 0.03, this.H * 0.97);
      const g = t.espiando && t.espiando.dir === dir ? t.espiando : this.novoGiro(dir, alvo, gy);
      g.espiar = false; g.anim = null;
      g.G = { x: this.W, y: gy };
      const lx = t.bx * dir;
      t.k = this.duplo ? clamp((2 * this.W) / (lx + this.W), 1, 3) : 2;
      t.g = g; this.giro = g;
    }
    if (t.nada || !t.g) return;
    const g = t.g;
    g.F = { x: g.G.x + dx * g.esp * t.k, y: g.G.y + dy };
    this.limitar(g);
  }
  fim(x, y) {
    const t = this.toque; this.toque = null;
    if (!t) return;
    if (!t.mov) { // clique/toque: vira para o lado tocado
      if (this.giro?.espiar) this.giro = null;
      const { bx, by } = this.local(x, y);
      if (this.duplo) { if (Math.abs(bx) <= this.W) this.virar(bx >= 0 ? 1 : -1, by); }
      else this.virar(bx >= this.W * 0.35 ? 1 : -1, by);
      return;
    }
    const g = t.g; if (!g) return;
    const p = this.progresso(g), vel = t.vx * g.esp;
    if (p > 0.32 || (vel < -0.45 && p > 0.04)) {
      this.animar(g, { x: -this.W, y: g.G.y }, 260 + 520 * (1 - p), 0, () => this.concluir(true));
      this.aoVirar();
    } else this.animar(g, { ...g.G }, 200 + 300 * p, 0, () => this.concluir(false));
  }
  cancelar() { this.toque = null; if (this.giro && !this.giro.anim) this.animar(this.giro, { ...this.giro.G }, 250, 0, () => this.concluir(false)); }
  // mouse perto da borda: a ponta da página levanta um pouco
  espiar(x, y) {
    if (this.giro && !this.giro.espiar) return;
    const { bx, by } = this.local(x, y), W = this.W, H = this.H;
    let dir = 0;
    if (by >= 0 && by <= H) {
      if (bx > W * 0.84 && bx <= W && this.v < this.maxV) dir = 1;
      else if (this.duplo && bx < -W * 0.84 && bx >= -W && this.v > 0) dir = -1;
    }
    if (!dir) { if (this.giro?.espiar) this.giro.alvoF = { ...this.giro.G }; return; }
    let g = this.giro;
    if (!g || g.dir !== dir) { g = this.novoGiro(dir, this.v + dir, clamp(by, H * 0.03, H * 0.97)); g.espiar = true; this.giro = g; }
    const perto = 1 - (W - Math.abs(bx)) / (W * 0.16);
    g.G.y = clamp(by, H * 0.03, H * 0.97);
    g.alvoF = { x: W - W * (0.05 + 0.1 * perto), y: g.G.y + (g.G.y > H / 2 ? -1 : 1) * H * 0.03 };
  }
  sair() { if (this.giro?.espiar) this.giro.alvoF = { ...this.giro.G }; }

  deslAtual() {
    const g = this.giro;
    if (!g || g.espiar) return this.deslAlvo(this.v);
    const p = ease(this.progresso(g));
    return this.deslAlvo(this.v) + (this.deslAlvo(g.alvo) - this.deslAlvo(this.v)) * p;
  }

  // ---------- desenho ----------
  quadro(agora) {
    const g = this.giro;
    if (g?.anim) {
      const a = g.anim, t = clamp((agora - a.t0) / a.dur, 0, 1), e = ease(t);
      g.F = { x: a.de.x + (a.ate.x - a.de.x) * e, y: a.de.y + (a.ate.y - a.de.y) * e - a.arco * Math.sin(PI * t) };
      this.limitar(g);
      if (t >= 1) { g.anim = null; a.fim(); }
      this.sujo = true;
    } else if (g?.espiar && g.alvoF) {
      g.F = { x: g.F.x + (g.alvoF.x - g.F.x) * 0.22, y: g.F.y + (g.alvoF.y - g.F.y) * 0.22 };
      this.limitar(g);
      if (Math.hypot(g.G.x - g.alvoF.x, g.G.y - g.alvoF.y) < 0.5 && Math.hypot(g.F.x - g.G.x, g.F.y - g.G.y) < 0.6) this.giro = null;
      this.sujo = true;
    } else if (g) this.sujo = true;
    if (this.sujo) { this.sujo = false; this.desenhar(); }
  }
  desenhar() {
    const gl = this.gl, u = this.u, W = this.W, H = this.H;
    if (!W) return;
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform2f(u.uTam, W, H);
    gl.uniform2f(u.uOrig, this.lombadaX() + this.deslAtual(), this.topo);
    gl.uniform2f(u.uTela, this.cw, this.ch);
    gl.uniform1f(u.uPersp, Math.max(this.cw, this.ch) * 2.4);
    gl.uniform1i(u.uTexA, 0); gl.uniform1i(u.uTexB, 1);

    const g = this.giro;
    let L, R;
    if (g) { if (g.dir > 0) { L = g.outro; R = g.debaixo; } else { L = g.debaixo; R = g.outro; } }
    else { L = this.esq(this.v); R = this.dir(this.v); }
    if (!this.duplo) L = null;
    const c = g ? this.curva(g) : null;
    gl.uniform2f(u.uP, c ? c.P[0] : W * 10, c ? c.P[1] : 0);
    gl.uniform2f(u.uN, c ? c.N[0] : 1, c ? c.N[1] : 0);
    gl.uniform1f(u.uR, c ? c.R : 0);
    gl.uniform1f(u.uEspS, g ? g.esp : 1);

    // sombra do livro na mesa
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const x0 = L != null ? -W : 0, x1 = R != null ? W : 0;
    if (x1 > x0) {
      const b = Math.max(14, W * 0.07);
      gl.uniform1i(u.uModo, 2); gl.uniform1f(u.uBorrao, b);
      gl.uniform4f(u.uRet, x0 - b * 0.6, 8 - b * 0.4, x1 + b * 0.6, H + 14 + b * 0.6);
      this.desenharMalha(this.quad);
    }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);

    // páginas paradas
    gl.uniform1i(u.uModo, 0);
    for (const [idx, lado] of [[L, -1], [R, 1]]) {
      if (idx == null) continue;
      gl.uniform1f(u.uX0, lado < 0 ? -W : 0);
      gl.uniform1f(u.uGut, lado);
      gl.uniform1f(u.uSombra, g && idx === g.debaixo ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex(idx));
      this.desenharMalha(this.quad);
    }
    // folha virando
    if (g) {
      gl.uniform1i(u.uModo, 1);
      gl.uniform1f(u.uEsp, g.esp);
      gl.uniform1f(u.uFaceA, -g.esp);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.A === PAPEL ? this.papel : this.tex(g.A));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.B === PAPEL ? this.papel : this.tex(g.B));
      this.desenharMalha(this.malha);
    }
  }
  desenharMalha(m) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  }

  destruir() {
    this.vivo = false;
    const gl = this.gl;
    for (const t of this.texs.values()) gl.deleteTexture(t.tex);
    this.texs.clear();
  }
}
