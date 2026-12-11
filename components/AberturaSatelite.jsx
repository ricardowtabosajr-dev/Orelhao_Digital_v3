'use client';
import { useEffect, useRef } from 'react';

// Abertura "satélite" do sistema (?abertura=classica volta à antiga): o Brasil na curva da Terra,
// um satélite passando e os orelhões acendendo no mapa conforme os dados chegam do banco.
// Os pontos têm as cores de região do modo "Pontos" do mapa. Quando todos acendem, aparece a
// frase da versão TV ("Cada pontinho no mapa é um orelhão…"), e a câmera mergulha no Brasil (onFim).

// mesmas cores de região do mapa (REGION_COLOR em MapView.jsx)
const REGIOES = { Norte: '#34d399', Nordeste: '#fbbf24', 'Centro-Oeste': '#f472b6', Sudeste: '#60a5fa', Sul: '#a78bfa' };
const CORES = [...Object.values(REGIOES), '#ffffff'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const FRASE_MS = 4500;        // tempo da frase na tela antes do mergulho (dá para ler e associar aos pontos)
const MIN_MS = 5200;          // duração mínima do enchimento, mesmo com dados em cache
const MERGULHO_MS = 1300;     // mergulho final até o mapa
const LON0 = -53, LAT0 = -27; // centro da vista (um pouco ao sul do Brasil: o horizonte aparece no alto)
const rad = Math.PI / 180;

function projetor(lon0, lat0) {
  const sl0 = Math.sin(lat0 * rad), cl0 = Math.cos(lat0 * rad);
  return (lon, lat) => {
    const la = lat * rad, dl = (lon - lon0) * rad;
    const cl = Math.cos(la), sl = Math.sin(la);
    const cosc = sl0 * sl + cl0 * cl * Math.cos(dl);
    return [cl * Math.sin(dl), cl0 * sl - sl0 * cl * Math.cos(dl), cosc];
  };
}

function spriteGlow(r, hex) {
  const COR = rgb(hex);
  const c = document.createElement('canvas'); c.width = c.height = r * 2;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.22, `rgba(${COR},0.95)`);
  gr.addColorStop(0.5, `rgba(${COR},0.28)`);
  gr.addColorStop(1, `rgba(${COR},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
  return c;
}

export default function AberturaSatelite({ pontosRef, progresso, pronto, erro, onFim }) {
  const cvRef = useRef(null);
  const estado = useRef({ progresso: 0, pronto: false });
  estado.current.progresso = progresso;
  estado.current.pronto = pronto;
  const fimRef = useRef(onFim); fimRef.current = onFim;
  const fraseRef = useRef(null);

  useEffect(() => {
    const cv = cvRef.current; const ctx = cv.getContext('2d');
    let w = 0, h = 0, dpr = 1, raf = 0, vivo = true;
    const proj = projetor(LON0, LAT0);
    const glows = CORES.map((c) => spriteGlow(24, c));
    const sat = new Image(); sat.src = '/portfolio/assets/satelite.webp';

    // contorno do Brasil (IBGE), já em coordenadas da esfera
    let contorno = [];
    fetch('/dados/brasil-mascara.json').then((r) => r.json()).then((d) => {
      const f = d.features.find((x) => x.properties?.tipo === 'contorno');
      if (f) contorno = f.geometry.coordinates.map((ln) => ln.map(([lo, la]) => proj(lo, la)));
    }).catch(() => {});

    // estrelas fixas
    const estrelas = Array.from({ length: 260 }, () => [Math.random(), Math.random(), Math.random() * 1.1 + 0.2, Math.random()]);

    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
    };
    resize(); addEventListener('resize', resize);

    // pontos: entram em ordem aleatória, cada um com a hora em que acendeu
    const fila = []; const acesos = []; let lidos = 0; const vistos = new Set();
    const t0 = performance.now(); let tFim = 0, tFrase = 0;
    const tFixo = Number(new URLSearchParams(location.search).get('abertura_t')) || 0; // só p/ conferir um quadro parado

    const quadro = (agora) => {
      if (!vivo) return;
      const t = tFixo || agora - t0;
      const src = pontosRef.current || [];
      while (lidos < src.length) {
        const p = src[lidos++];
        if (p?.lat == null || p?.lng == null || vistos.has(p.id)) continue;
        vistos.add(p.id);
        const ci = Object.keys(REGIOES).indexOf(p.regiao);
        const v = [...proj(+p.lng, +p.lat), ci < 0 ? CORES.length - 1 : ci];
        const j = Math.floor(Math.random() * (fila.length + 1));
        fila.splice(j, 0, v);
      }
      const { progresso: prog, pronto: ok } = estado.current;
      const fracTempo = Math.min(1, t / MIN_MS);
      const fracDados = ok ? 1 : prog / 100;
      const alvo = Math.floor(Math.min(fracTempo, fracDados) * (acesos.length + fila.length));
      while (acesos.length < alvo && fila.length) acesos.push([...fila.pop(), tFixo ? t - Math.random() * t : t]); // [x, y, z, cor, hora]
      if (ok && !fila.length && fracTempo >= 1 && !tFrase) {
        tFrase = t; tFim = t + FRASE_MS;
        cv.parentElement.classList.add('com-frase');
      }
      const m = tFim ? Math.min(1, Math.max(0, (t - tFim) / MERGULHO_MS)) : 0;
      const mE = m * m * (3 - 2 * m);

      // geometria da Terra na tela (o mergulho aumenta o raio e desce o centro)
      const retrato = h > w;
      const R = (retrato ? w * 1.32 : Math.max(h * 1.1, w * 0.55)) * (1 + mE * 2.4);
      const cx = w * (retrato ? 0.5 : 0.44), cy = h * (retrato ? 0.55 : 0.7) + mE * h * 0.25;
      const X = (v) => cx + v[0] * R, Y = (v) => cy - v[1] * R;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, w, h);
      for (const [sx, sy, sr, sa] of estrelas) {
        ctx.globalAlpha = 0.25 + 0.5 * sa * (0.7 + 0.3 * Math.sin(t / 700 + sa * 9));
        ctx.fillStyle = '#cbd5ff'; ctx.fillRect(sx * w, sy * h, sr, sr);
      }
      ctx.globalAlpha = 1;

      // Terra: disco escuro, borda de atmosfera e brilho do sol no alto à direita
      const terra = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.5, R * 0.1, cx, cy, R);
      terra.addColorStop(0, '#141a2e'); terra.addColorStop(0.7, '#090c18'); terra.addColorStop(1, '#05060d');
      ctx.fillStyle = terra; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      const atm = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.06);
      atm.addColorStop(0, 'rgba(120,140,255,0)'); atm.addColorStop(0.45, 'rgba(150,160,255,0.35)'); atm.addColorStop(1, 'rgba(120,140,255,0)');
      ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, Math.PI * 2); ctx.fill();
      const sol = ctx.createRadialGradient(w * 0.97, h * 0.02, 0, w * 0.97, h * 0.02, Math.max(w, h) * 0.45);
      sol.addColorStop(0, 'rgba(255,250,240,0.85)'); sol.addColorStop(0.18, 'rgba(200,225,255,0.28)'); sol.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.fillStyle = sol; ctx.fillRect(0, 0, w, h);

      // Brasil: contorno suave, que some no mergulho (o mapa de verdade entra no lugar)
      if (contorno.length) {
        ctx.save(); ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(226,232,240,${0.45 * (1 - mE)})`;
        ctx.shadowColor = 'rgba(148,197,255,0.6)'; ctx.shadowBlur = 6;
        ctx.beginPath();
        for (const ln of contorno) ln.forEach((v, i) => (i ? ctx.lineTo(X(v), Y(v)) : ctx.moveTo(X(v), Y(v))));
        ctx.stroke(); ctx.restore();
      }

      // orelhões acesos: cada um nasce num clarão e assenta num ponto nítido (sem virar mancha)
      const base = Math.max(1.4, Math.min(w, h) / 420) * (1 + mE * 0.6);
      const fade = 1 - mE * 0.5;
      // pontos assentados: um caminho por cor, com o contorno escuro do mapa
      ctx.lineWidth = Math.max(0.6, base * 0.35); ctx.strokeStyle = `rgba(11,16,32,${0.85 * fade})`; ctx.globalAlpha = fade;
      for (let c = 0; c < CORES.length; c++) {
        ctx.fillStyle = CORES[c]; ctx.beginPath();
        for (const p of acesos) {
          if (p[3] !== c || t - p[4] < 600) continue;
          const x = X(p), y = Y(p);
          ctx.moveTo(x + base * 0.85, y); ctx.arc(x, y, base * 0.85, 0, Math.PI * 2);
        }
        ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
      for (const p of acesos) {
        const idade = (t - p[4]) / 600, glow = glows[p[3]];
        if (idade >= 1) { ctx.globalAlpha = 0.06 * fade; ctx.drawImage(glow, X(p) - base * 3, Y(p) - base * 3, base * 6, base * 6); continue; }
        const s = base * (1 + 2.4 * (1 - idade));
        ctx.globalAlpha = (1 - idade * 0.6) * fade;
        ctx.drawImage(glow, X(p) - s * 2, Y(p) - s * 2, s * 4, s * 4);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;

      // satélite: passa em primeiro plano e liga-se aos últimos pontos acesos
      if (sat.complete && sat.naturalWidth) {
        const sw = (retrato ? w * 0.42 : Math.min(w * 0.32, 440)) * (1 + mE * 0.8);
        const sh = sw * sat.naturalHeight / sat.naturalWidth;
        const sx = w * ((retrato ? 0.08 : 0.04) + 0.1 * Math.min(1, t / (MIN_MS + 1500))) - mE * w * 0.6;
        const sy = h * ((retrato ? 0.6 : 0.55) + 0.03 * Math.sin(t / 1400)) + mE * h * 0.3;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = acesos.length - 1, n = 0; k >= 0 && n < 4; k--) {
          const p = acesos[k]; const idade = (t - p[4]) / 600; if (idade > 1) break; n++;
          ctx.strokeStyle = CORES[p[3]]; ctx.globalAlpha = 0.4 * (1 - idade) * (1 - mE); ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(sx + sw * 0.55, sy + sh * 0.5); ctx.lineTo(X(p), Y(p)); ctx.stroke();
        }
        ctx.restore();
        ctx.save(); ctx.globalAlpha = (1 - mE) * (retrato && tFrase ? Math.max(0, 1 - (t - tFrase) / 500) : 1);
        ctx.translate(sx + sw / 2, sy + sh / 2); ctx.rotate(-0.18 + Math.sin(t / 2600) * 0.04);
        ctx.drawImage(sat, -sw / 2, -sh / 2, sw, sh); ctx.restore();
      }

      cv.parentElement.style.opacity = m > 0.7 ? String(1 - (m - 0.7) / 0.3) : '1';
      // a frase some logo no começo do mergulho, antes de o mapa de abertura aparecer por baixo
      if (fraseRef.current) fraseRef.current.style.opacity = String(Math.max(0, 1 - m * 4));

      if (m >= 1) { vivo = false; fimRef.current?.(); return; }
      raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => { vivo = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="abertura-sat" aria-hidden="true">
      <canvas ref={cvRef} />
      {erro && <div className="abertura-sat-txt"><div className="splash-sub">Erro: {erro}</div></div>}
      {/* a mesma frase da abertura da versão TV (classes .tv-frase), quando o mapa enche */}
      <div className="tv-frase abertura-sat-frase" ref={fraseRef}>
        <span className="tv-frase-seta"><i /></span>
        <div className="tv-frase-texto">
          <span className="tv-frase-pontos">{CORES.slice(0, 5).map((c, i) => <i key={c} style={{ background: c, animationDelay: `${0.5 + i * 0.12}s` }} />)}</span>
          <p>Cada pontinho no mapa é um <b>orelhão</b> conectado ao</p>
          <strong>BRASIL</strong>
        </div>
      </div>
    </div>
  );
}
