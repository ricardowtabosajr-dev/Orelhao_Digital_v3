// folha de contato: node folha.mjs <pasta> <saida.png> [filtros...]
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import path from 'path'; import os from 'os';
const [dir, saida, ...filtro] = process.argv.slice(2);
const url = (f) => 'file:///' + path.resolve(dir, f).split(path.sep).join('/');
const lista = fs.readdirSync(dir).filter((f) => /\.(png|webp|jpg)$/.test(f) && (!filtro.length || filtro.some((x) => f.includes(x)))).sort();
const cols = Number(process.env.COLS || 3);
const html = `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;font:14px sans-serif;color:#fff">${lista.map((f) => `<div><img src="${url(f)}" style="width:100%"><div>${f}</div></div>`).join('')}</body>`;
const tmp = path.join(os.tmpdir(), 'folha-guia.html'); fs.writeFileSync(tmp, html);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files'] });
const p = await b.newPage(); await p.setViewport({ width: Number(process.env.LARG || 1500), height: 800 });
await p.goto('file:///' + tmp.split(path.sep).join('/')); await new Promise((r) => setTimeout(r, 1000));
await p.screenshot({ path: saida, fullPage: true }); await b.close();
