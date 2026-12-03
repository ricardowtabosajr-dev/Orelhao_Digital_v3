// Captura as telas reais do sistema para o Guia de Uso, com os botões marcados (círculo + número).
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { fileURLToPath } from 'url';
process.chdir(fileURLToPath(new URL('.', import.meta.url))); // roda sempre a partir de scripts/guia
const esp = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync('fotos', { recursive: true });
const so = process.argv[2] || null; // capturar só uma cena (opcional)
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await p.setRequestInterception(true);
p.on('request', (r) => { if (/\/api\/(uso-log|telefone-log)/.test(r.url())) return r.respond({ status: 204 }); r.continue(); });

// marcas: [{ q: seletor CSS | fn (string JS que devolve o elemento), n: número, pad }]
async function marcar(marcas) {
  await p.evaluate((marcas) => {
    document.querySelectorAll('.guia-marca').forEach((x) => x.remove());
    for (const m of marcas) {
      const el = m.js ? new Function(m.js)() : document.querySelector(m.q);
      if (!el) { console.log('SEM ELEMENTO', m.q || m.js); continue; }
      const r = el.getBoundingClientRect(), pad = m.pad ?? 6;
      const anel = document.createElement('div');
      anel.className = 'guia-marca';
      Object.assign(anel.style, { position: 'fixed', left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px',
        border: '4px solid #fbbf24', borderRadius: (m.raio ?? 14) + 'px', boxShadow: '0 0 0 3px rgba(13,59,60,.85), 0 0 26px rgba(251,191,36,.75)', zIndex: 99999, pointerEvents: 'none' });
      const n = document.createElement('div');
      n.className = 'guia-marca';
      const lado = m.lado || 'esq';
      const cx = lado === 'dir' ? r.right + pad + 4 : lado === 'baixo' ? r.left + r.width / 2 - 19 : r.left - pad - 42;
      const cy = lado === 'baixo' ? r.bottom + pad + 4 : lado === 'cima' ? r.top - pad - 42 : r.top + r.height / 2 - 19;
      Object.assign(n.style, { position: 'fixed', left: (lado === 'cima' ? r.left + r.width / 2 - 19 : cx) + 'px', top: cy + 'px', width: '38px', height: '38px', borderRadius: '50%',
        background: '#0d3b3c', color: '#fff', font: '800 21px/38px system-ui,Segoe UI,sans-serif', textAlign: 'center', border: '3px solid #fbbf24', zIndex: 100000, pointerEvents: 'none', boxShadow: '0 4px 14px rgba(0,0,0,.5)' });
      n.textContent = m.n;
      document.body.append(anel, n);
    }
  }, marcas);
  await esp(250);
}
const limpar = () => p.evaluate(() => document.querySelectorAll('.guia-marca').forEach((x) => x.remove()));
async function foto(nome, clip) {
  if (so && !nome.startsWith(so)) { await limpar(); return; }
  await p.screenshot({ path: `fotos/${nome}.png`, clip: clip || { x: 0, y: 0, width: 1440, height: 900 } });
  console.log('foto', nome);
  await limpar();
}
const clicar = (js) => p.evaluate(new Function(js));
const DRAWER = "return document.querySelector('aside.drawer')";

await p.goto('http://localhost:3007/', { waitUntil: 'networkidle2', timeout: 120000 });
await p.waitForSelector('.uf-selo', { timeout: 60000 }); await esp(5000);

// 1. tela inicial
await marcar([
  { q: '.uf-selo button[title^="MA:"]', n: 1, lado: 'esq' },
  { q: '#abrir-painel', n: 2, lado: 'esq' },
  { q: '#admin', n: 3, lado: 'dir' },
]);
await foto('01-inicio');

// 2. estado
await p.click('.uf-selo button[title^="MA:"]'); await esp(9000);
await marcar([
  { js: "return [...document.querySelectorAll('.reg-card > button')].find((b) => /CENTRO/.test(b.innerText))", n: 1, lado: 'dir' },
  { js: "return document.querySelector('aside.panel .trilha')", n: 2, lado: 'baixo', pad: 8 },
  { q: '#recolher-painel', n: 3, lado: 'esq' },
]);
await foto('02-estado');

// 3. região (passa o mouse para abrir a lista de municípios)
const centro = await p.evaluateHandle(() => [...document.querySelectorAll('.reg-card > button')].find((b) => /CENTRO/.test(b.innerText)));
await centro.click(); await esp(9000);
await marcar([
  { js: "return document.querySelector('aside.panel .grupos .grupo')", n: 1, lado: 'esq', pad: 6 },
  { js: "return document.querySelector('aside.panel .trilha')", n: 2, lado: 'baixo', pad: 8 },
]);
await foto('03-regiao');

// 4. busca do município
await p.click('#search', { clickCount: 3 }); await p.type("#search", "São Raimundo do Doca Bezerra", { delay: 10 }); await esp(6000);
await marcar([{ js: "return document.querySelector('#search').closest('label')", n: 1, lado: 'esq', pad: 6 }]);
await esp(15000); await foto('04-busca');
await p.keyboard.press("Enter"); await esp(25000);

// 5. município: lista de orelhões e pinos
await marcar([
  { js: "return [...document.querySelectorAll('aside.panel .list button')].find((b) => /Centro Do Graça/.test(b.innerText))", n: 1, lado: 'esq', pad: 5 },
  { js: "return document.querySelector('aside.panel .trilha')", n: 2, lado: 'baixo', pad: 8 },
]);
await foto('05-municipio');

// 6. ficha do orelhão
await clicar("[...document.querySelectorAll('aside.panel .list button')].find((b) => /Centro Do Graça/.test(b.innerText)).click()");
await esp(12000);
await marcar([
  { q: '#btn-street-main', n: 1, lado: 'baixo', pad: 5 },
  { q: '#btn-orbit', n: 2, lado: 'baixo', pad: 5 },
  { js: "return document.querySelector('aside.drawer .trilha-voltar')", n: 3, lado: 'esq', pad: 5 },
  { js: "return document.querySelector('aside.drawer .drawer-close, aside.drawer button[aria-label=\"Fechar\"]') || [...document.querySelectorAll('aside.drawer button')].find((b) => b.innerText.trim() === '×')", n: 4, lado: 'esq', pad: 4, raio: 99 },
]);
await foto('06-orelhao');

// 7. dados da localidade e como chegar
const rolarAte = (q, folga = 140) => p.evaluate((q, folga) => { const el = typeof q === 'string' ? document.querySelector(q) : null; const d = document.querySelector('aside.drawer'); const sc = [d, ...d.querySelectorAll('*')].find((x) => x.scrollHeight > x.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(x).overflowY)); if (el && sc) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - folga; }, q, folga);
await rolarAte('#btn-gmaps', 520); await esp(900);
await marcar([
  { q: '#btn-gmaps', n: 1, lado: 'cima', pad: 5 },
  { q: '#btn-waze', n: 2, lado: 'cima', pad: 5 },
  { q: '#btn-copy', n: 3, lado: 'dir', pad: 5 },
]);
await foto('07-chegar');

// 8. município: gestão municipal, CNPJ e carteira
await p.evaluate(() => { const d = document.querySelector('aside.drawer'); const t = [...d.querySelectorAll('*')].find((x) => x.childElementCount === 0 && /Gestão Municipal/.test(x.textContent)); t?.scrollIntoView({ block: 'start' }); });
await esp(900);
const temCnpj = await p.evaluate(() => !![...document.querySelectorAll('aside.drawer button, aside.drawer a')].find((b) => /Busca CNPJ/.test(b.innerText)));
console.log('tem Busca CNPJ:', temCnpj);
await marcar([
  { js: "return [...document.querySelectorAll('aside.drawer button, aside.drawer a')].find((b) => /Busca CNPJ/.test(b.innerText))", n: 1, lado: 'esq', pad: 5 },
]);
await foto('08-municipio-gestao');
// clica em Busca CNPJ e espera o nome completo
await clicar("[...document.querySelectorAll('aside.drawer button, aside.drawer a')].find((b) => /Busca CNPJ/.test(b.innerText))?.click()");
await esp(7000);
await p.evaluate(() => { const d = document.querySelector('aside.drawer'); const t = [...d.querySelectorAll('*')].find((x) => x.childElementCount === 0 && /Gestão Municipal/.test(x.textContent)); t?.scrollIntoView({ block: 'start' }); });
await esp(700);
console.log('CNPJ:', await p.evaluate(() => { const d = document.querySelector('aside.drawer'); const t = [...d.querySelectorAll('*')].find((x) => x.childElementCount === 0 && /CNPJ da prefeitura/i.test(x.textContent)); return t?.parentElement?.parentElement?.innerText.replace(/\n+/g, ' / ').slice(0, 300); }));
await marcar([
  { js: "const d=document.querySelector('aside.drawer'); const t=[...d.querySelectorAll('*')].find((x)=>x.childElementCount===0&&/CNPJ da prefeitura/i.test(x.textContent)); return t?.parentElement", n: 1, lado: 'esq', pad: 6 },
]);
await foto('09-cnpj');
await p.evaluate(() => { const d = document.querySelector('aside.drawer'); const t = [...d.querySelectorAll('*')].find((x) => x.childElementCount === 0 && /Carteira e ação comercial/i.test(x.textContent)); t?.scrollIntoView({ block: 'center' }); });
await esp(700);
await marcar([
  { js: "const d=document.querySelector('aside.drawer'); const t=[...d.querySelectorAll('*')].find((x)=>x.childElementCount===0&&/Carteira e ação comercial/i.test(x.textContent)); let e=t; for(let i=0;i<3&&e&&e.getBoundingClientRect().height<90;i++) e=e.parentElement; return e", n: 1, lado: 'esq', pad: 6 },
]);
await foto('10-carteira');

// 11. como voltar: trilha + Voltar + Início
await p.evaluate(() => { const d = document.querySelector('aside.drawer'); [d, ...d.querySelectorAll('*')].forEach((x) => { x.scrollTop = 0; }); });
await esp(700);
await marcar([
  { js: "return document.querySelector('aside.drawer .trilha-voltar')", n: 1, lado: 'esq', pad: 5 },
  { js: "return document.querySelector('aside.drawer .trilha ol')", n: 2, lado: 'baixo', pad: 6 },
]);
await foto('11-voltar', { x: 1000, y: 140, width: 440, height: 130 });

// 12. Apoio > Propostas
await clicar("[...document.querySelectorAll('aside.drawer button')].find((b) => b.innerText.trim() === '×')?.click()");
await esp(1500);
for (let i = 0; i < 15 && !(await p.$('#admin-painel')); i++) { await p.click('#admin').catch(() => {}); await esp(700); }
await marcar([{ q: '#admin-propostas', n: 1, lado: 'esq', pad: 5 }]);
await foto('12-apoio');
await p.click('#admin-propostas'); await esp(3500);
console.log('PROPOSTAS:', await p.evaluate(() => document.querySelector('.prop-tela, section[class*="prop"]')?.innerText.replace(/\n+/g, ' / ').slice(0, 1500) || document.body.innerText.slice(0, 600)));
await marcar([{ q: '.prop-opcao.gerar', n: 1, lado: 'esq', pad: 6 }]);
await foto('13-propostas');
// 14. Gerar proposta Word: município, TUPs e valor mensal
await clicar("document.querySelector('.prop-opcao.gerar').click()"); await esp(3500);
console.log("MUN NA PROPOSTA:", await p.evaluate(() => document.querySelector(".prop-campo.mun input")?.value));
if (!(await p.evaluate(() => document.querySelector(".prop-campo.mun input")?.value))) { await p.type(".prop-campo.mun input", "São Raimundo do Doca Bezerra", { delay: 10 }); await esp(1200); await clicar("document.querySelector('.prop-sugestoes button')?.click()"); await esp(1500); }
await clicar("[...document.querySelectorAll('.prop-dica button')].find((b) => /usar como/.test(b.innerText))?.click()"); await esp(1200);
console.log("VALOR:", await p.evaluate(() => document.querySelector(".prop-valor")?.innerText.replace(/\s+/g, " ")));
await p.evaluate(() => document.querySelector(".prop-tabela")?.scrollIntoView({ block: "center" })); await esp(800);
await marcar([
  { q: ".prop-tabela", n: 1, lado: "esq", pad: 6 },
  { q: ".prop-valor", n: 2, lado: "esq", pad: 6 },
]);
await foto("14-proposta");

await b.close();
