// Lê o texto de cada painel da Mandala direto da tela (site local) e salva em narracao.json.
// Assim o áudio gravado fala exatamente o que o painel mostra.
// Uso: suba o site (npx next dev -p 3007) e rode  node scripts/mandala/textos-narracao.mjs
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { fileURLToPath } from 'url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const esp = (ms) => new Promise((r) => setTimeout(r, ms));
const URL_SITE = process.env.SITE || 'http://localhost:3007/';

const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.setRequestInterception(true);
p.on('request', (r) => { if (/\/api\/(uso-log|telefone-log)/.test(r.url())) return r.respond({ status: 204 }); r.continue(); });
await p.goto(URL_SITE, { waitUntil: 'networkidle2', timeout: 240000 });
await p.waitForSelector('#admin', { timeout: 120000 }); await esp(1500);
for (let i = 0; i < 20 && !(await p.$('#admin-portfolio')); i++) { await p.click('#admin').catch(() => {}); await esp(700); }
await p.click('#admin-portfolio');
await p.waitForFunction(() => window.__mandala, { timeout: 60000 }); await esp(2000);
const textos = await p.evaluate(() => window.__mandala.textosNarracao());
await b.close();
fs.writeFileSync('narracao.json', JSON.stringify(textos, null, 1) + '\n');
console.log(Object.keys(textos).length, 'textos salvos em scripts/mandala/narracao.json');
