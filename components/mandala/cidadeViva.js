// Cidade inteligente "viva" (teste 15/12/2026): a ilustração isométrica ganha movimento.
// Carros e pessoas foram recortados da imagem original (assets/cidade/*.png) e tirados da base (base.webp);
// aqui eles andam pelas ruas. efeitos.png (metade da resolução) guarda as máscaras dos efeitos de luz:
//   R = linhas ciano de dados, G = fase (distância até a nuvem/satélite, para o pulso "sair" dela),
//   B = 255 nos pontos vermelhos (laser/caminho), 128 no rio.
// Uso: const c = montarCidade(elemento); ... c.parar();

const W = 2720, H = 1530, DIR = "/portfolio/assets/cidade/";

function carregar(nome) {
  return new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = erro; im.src = DIR + nome; });
}

// pinta a lataria (pixels claros e pouco saturados) de outra cor; vidros e pneus continuam como estão
function tingir(im, cor) {
  const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
  const g = c.getContext("2d"); g.drawImage(im, 0, 0);
  if (!cor) return c;
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], gg = p[i + 1], b = p[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    if (p[i + 3] === 0 || mx < 105 || mx - mn > 40) continue;
    const l = (r + gg + b) / 3 / 215;
    p[i] = Math.min(255, cor[0] * l); p[i + 1] = Math.min(255, cor[1] * l); p[i + 2] = Math.min(255, cor[2] * l);
  }
  g.putImageData(d, 0, 0); return c;
}

function rota(pts) {
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0);
    seg.push({ x0, y0, x1, y1, l, a: L }); L += l;
  }
  return { seg, L, em(s) { for (const q of seg) if (s <= q.a + q.l) { const f = (s - q.a) / q.l; return [q.x0 + (q.x1 - q.x0) * f, q.y0 + (q.y1 - q.y0) * f]; } const q = seg[seg.length - 1]; return [q.x1, q.y1]; } };
}

export function montarCidade(host) {
  let vivo = true, raf = 0;
  const cv = document.createElement("canvas");
  cv.style.cssText = "display:block;margin:auto;max-width:100%;max-height:100%;filter:drop-shadow(0 18px 40px rgba(0,0,0,.65))";
  cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "Cidade inteligente em movimento");
  host.appendChild(cv);
  const ctx = cv.getContext("2d");

  const ajustar = () => {
    const w = host.clientWidth || 800, h = host.clientHeight || 450, k = Math.min(w / W, h / H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.style.width = Math.round(W * k) + "px"; cv.style.height = Math.round(H * k) + "px";
    cv.width = Math.min(W, Math.round(W * k * dpr)); cv.height = Math.round(cv.width * H / W);
  };
  ajustar();
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(ajustar) : null;
  if (ro) ro.observe(host);

  Promise.all(["base.webp", "car1.png", "carF.png", "h1.png", "h2.png", "totem.png", "efeitos.png", "../logo_bar.webp"].map(carregar)).then(([base, car1, carF, h1, h2, totem, efe, logoImg]) => {
    if (!vivo) return;
    // máscaras de efeito
    const fw = efe.width, fh = efe.height;
    const fc = document.createElement("canvas"); fc.width = fw; fc.height = fh;
    const fg = fc.getContext("2d"); fg.drawImage(efe, 0, 0);
    const m = fg.getImageData(0, 0, fw, fh).data;
    const ciano = [], rio = [], verm = [];
    for (let i = 0, n = fw * fh; i < n; i++) {
      const r = m[i * 4], g = m[i * 4 + 1], b = m[i * 4 + 2];
      if (r > 20) {
        // 16/12: perto da nuvem as linhas ficavam carregadas demais; o pulso some ali e vai crescendo ao se afastar
        const dx = i % fw - 680, dy = ((i / fw) | 0) - 175, dn = Math.hypot(dx, dy);
        const suave = Math.min(1, Math.max(0, (dn - 110) / 150));
        if (suave > 0) ciano.push(i, (r / 255) * suave * suave, g);
      }
      if (b > 200) verm.push(i); else if (b > 90) rio.push(i);
    }
    fg.clearRect(0, 0, fw, fh);
    const fx = fg.createImageData(fw, fh), px = fx.data;

    // logo MÉTODO no meio da nuvem, na cor principal da marca (#2a8a8e): a nuvem é clara, então o logo vai colorido
    const LW = 210, LH = Math.round(LW * logoImg.height / logoImg.width);
    const logo = document.createElement("canvas"); logo.width = LW * 2; logo.height = LH * 2;
    { const g = logo.getContext("2d"); g.drawImage(logoImg, 0, 0, logo.width, logo.height); g.globalCompositeOperation = "source-in"; g.fillStyle = "#2a8a8e"; g.fillRect(0, 0, logo.width, logo.height); }
    const NUVEM = [1350, 354]; // centro da face da frente da nuvem
    const INCL = 0.17; // 16/12: a nuvem está em perspectiva; o logo acompanha a inclinação da face para parecer reto no vidro

    // carros (prata original + versões pintadas)
    const CORES = [null, [200, 60, 48], [60, 100, 170], [70, 76, 84], [235, 235, 238]];
    const v1 = CORES.map((c) => tingir(car1, c)), vF = CORES.map((c) => tingir(carF, c));
    const rA = rota([[1010, 902], [470, 1150]]);
    const rR1 = rota([[930, 1318], [1290, 1157], [1420, 1074], [1520, 1029]]); // termina antes do caminhão parado
    const rRB = rota([[1345, 1098], [930, 1284]]);
    const carros = [
      { r: rA, sp: v1[0], v: 62, o: 0, gap: 260 },
      { r: rA, sp: v1[1], v: 62, o: 430, gap: 260 },
      { r: rR1, sp: vF[0], v: 70, o: 0, gap: 220 },
      { r: rR1, sp: vF[2], v: 70, o: 560, gap: 220 },
      { r: rRB, sp: v1[3], v: 55, o: 120, gap: 300 },
    ];
    const pessoas = [
      { r: rota([[560, 1016], [380, 1099]]), sp: h1, v: 14, o: 20, gap: 40 },
      { r: rota([[965, 893], [1090, 862]]), sp: h2, v: 12, o: 60, gap: 40 },
    ];
    const ESTRELAS = [[619, 251], [818, 266], [1127, 471], [1513, 616]];
    const WIFI = [[700, 690], [1250, 770], [2090, 820], [2430, 770]];

    const brilho = (x, y, r, cor, a) => {
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${cor},${a})`); gr.addColorStop(1, `rgba(${cor},0)`);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    };
    const naRota = (it, t) => {
      const tot = it.r.L + it.gap, s = ((t * it.v + it.o) % tot + tot) % tot;
      if (s > it.r.L) return null;
      const f = Math.min(1, s / 40, (it.r.L - s) / 40);
      const [x, y] = it.r.em(s); return { x, y, f };
    };

    const t0 = performance.now();
    const quadro = (agora) => {
      if (!vivo) return;
      if (!host.isConnected) { vivo = false; if (ro) ro.disconnect(); return; } // a ampliação trocou de conteúdo
      raf = requestAnimationFrame(quadro);
      if (!host.offsetParent) return; // escondida (Esc): não desenha
      const t = Math.max(0, agora - t0) / 1000, k = cv.width / W;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.drawImage(base, 0, 0, cv.width, cv.height);
      ctx.setTransform(k, 0, 0, k, 0, 0);

      // luzes: pulsos de dados saindo da nuvem, rio cintilando, vermelhos piscando
      const frente = (t * 55) % 256;
      for (let j = 0; j < ciano.length; j += 3) {
        const i = ciano[j], a = ciano[j + 1], d = ((frente - ciano[j + 2]) % 256 + 256) % 256;
        const b = a * (d < 28 ? 1 - d / 28 : 0) * 0.5, o = i * 4;
        px[o] = 90 * b; px[o + 1] = 235 * b; px[o + 2] = 255 * b; px[o + 3] = 255;
      }
      for (const i of rio) {
        const x = i % fw, y = (i / fw) | 0, s = 0.5 + 0.5 * Math.sin(x * 0.21 + y * 0.43 - t * 2.6);
        const b = Math.pow(s, 6) * 0.55, o = i * 4;
        px[o] = 170 * b; px[o + 1] = 215 * b; px[o + 2] = 255 * b; px[o + 3] = 255;
      }
      const fv = 0.35 + 0.3 * Math.sin(t * 5.2);
      for (const i of verm) { const o = i * 4; px[o] = 255 * fv; px[o + 1] = 40 * fv; px[o + 2] = 40 * fv; px[o + 3] = 255; }
      fg.putImageData(fx, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(fc, 0, 0, W, H);
      ESTRELAS.forEach(([x, y], n) => brilho(x, y, 26, "200,245,255", 0.35 + 0.35 * Math.sin(t * 2.4 + n * 1.7)));
      brilho(1640, 820, 22, "255,70,60", Math.max(0, Math.sin(t * 3.1)) * 0.8);
      brilho(1790, 200, 18, "180,255,240", 0.3 + 0.3 * Math.sin(t * 4 + 1));
      brilho(2300, 310, 18, "180,255,240", 0.3 + 0.3 * Math.sin(t * 4 + 2.5));
      ctx.lineWidth = 3;
      WIFI.forEach(([x, y], n) => {
        for (let q = 0; q < 2; q++) {
          const ph = ((t * 0.7 + n * 0.29 + q * 0.5) % 1), r = 8 + ph * 46;
          ctx.strokeStyle = `rgba(120,240,255,${(1 - ph) * 0.55})`;
          ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
        }
      });
      ctx.globalCompositeOperation = "source-over";

      // logo pulsando: cresce um pouco e acende um halo #89ccd0, como se a nuvem fosse da Método
      {
        const pu = 0.5 + 0.5 * Math.sin(t * 2.2), es = 1 + 0.04 * pu, [cx, cy] = NUVEM;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        brilho(cx, cy, 170, "137,204,208", 0.18 + 0.22 * pu);
        ctx.globalCompositeOperation = "source-over";
        ctx.translate(cx, cy); ctx.transform(1, INCL, 0, 1, 0, 0); // daqui em diante, desenha no plano da face da nuvem
        ctx.save(); ctx.scale(1, 0.42); // fundo claro e esfumado atrás do logo, para ele ler bem no vidro
        const gb = ctx.createRadialGradient(0, 0, 0, 0, 0, LW * 0.62);
        gb.addColorStop(0, "rgba(255,255,255,.62)"); gb.addColorStop(0.7, "rgba(255,255,255,.35)"); gb.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(0, 0, LW * 0.62, 0, 7); ctx.fill(); ctx.restore();
        ctx.shadowColor = "rgba(137,204,208,.95)"; ctx.shadowBlur = (10 + 18 * pu) * k;
        ctx.drawImage(logo, -LW * es / 2, -LH * es / 2, LW * es, LH * es);
        ctx.restore();
      }

      // carros e pessoas, de trás para frente
      const lista = [];
      for (const c of carros) { const p = naRota(c, t); if (p) lista.push({ ...p, sp: c.sp, carro: true }); }
      for (const h of pessoas) { const p = naRota(h, t); if (p) lista.push({ ...p, sp: h.sp }); }
      lista.sort((a, b) => a.y - b.y);
      for (const it of lista) {
        ctx.globalAlpha = it.f;
        if (it.carro) {
          ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath();
          ctx.ellipse(it.x, it.y + it.sp.height * 0.22, it.sp.width * 0.46, it.sp.height * 0.24, 0, 0, 7); ctx.fill();
          ctx.drawImage(it.sp, it.x - it.sp.width / 2, it.y - it.sp.height / 2);
        } else {
          const pulo = Math.abs(Math.sin(t * 7.5)) * 1.6;
          ctx.drawImage(it.sp, it.x - it.sp.width / 2, it.y - it.sp.height - pulo);
        }
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(totem, 1330, 1098); // o totem fica na frente do carro que sai de trás dele
    };
    raf = requestAnimationFrame(quadro);
  }).catch(() => {
    if (!vivo) return;
    host.innerHTML = `<img src="/portfolio/assets/tira_cidade.webp" alt="Cidade inteligente" style="width:100%;height:100%;object-fit:contain">`;
  });

  return {
    parar() { vivo = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); },
  };
}
