// Registro silencioso de uso do mapa (painel "Uso do sistema" na Administração).
// Anota o que é consultado (abertura, estado, região, município, orelhão, funções da Administração)
// e envia em lotes para /api/uso-log, que grava no Supabase (migração 014).
// Sem login e sem nada na tela: o aparelho recebe um código anônimo guardado no navegador.
// Se o envio falhar, o mapa segue normal.

const ROTA = '/api/uso-log';
const CHAVE_APARELHO = 'usoAparelho';

let sessao = '';
let aparelho = '';
let fila = [];
let ultimo = { k: '', t: 0 };
let rota = ROTA;

function novoId() {
  try { if (crypto?.randomUUID) return crypto.randomUUID(); } catch {}
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
}

function lerAparelho() {
  try {
    let a = localStorage.getItem(CHAVE_APARELHO);
    if (!a || !/^[A-Za-z0-9-]{8,64}$/.test(a)) { a = novoId(); localStorage.setItem(CHAVE_APARELHO, a); }
    return a;
  } catch { return novoId(); } // navegador sem armazenamento: vale só para esta abertura
}

// Envia o que estiver na fila. urgente = a página está saindo (usa sendBeacon).
export function enviarUso(urgente = false) {
  if (!sessao || !fila.length) return;
  const lote = fila.splice(0, 50);
  const agora = Date.now();
  const corpo = JSON.stringify({ aparelho, sessao, eventos: lote.map(({ em, ...e }) => ({ ...e, idade: agora - em })) });
  try {
    if (urgente && navigator.sendBeacon && navigator.sendBeacon(rota, new Blob([corpo], { type: 'text/plain' }))) return;
    fetch(rota, { method: 'POST', body: corpo, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
  } catch {}
  if (fila.length) enviarUso(urgente);
}

// Começa o registro (uma vez por abertura). Devolve false se já começou.
export function iniciarUso() {
  if (sessao || typeof window === 'undefined') return false;
  sessao = novoId();
  aparelho = lerAparelho();
  // teste local: ?geo_teste=SC|Canoinhas simula de onde a pessoa acessa (a rota só aceita fora de produção)
  try { const g = new URLSearchParams(location.search).get('geo_teste'); if (g) rota = ROTA + '?geo=' + encodeURIComponent(g); } catch {}
  setInterval(() => enviarUso(false), 5000);
  addEventListener('pagehide', () => enviarUso(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') enviarUso(true); });
  return true;
}

// Anota um evento. Repetições iguais em sequência (menos de 20 s) são ignoradas.
export function registrarUso(tipo, { uf = null, municipio = null, dados = null } = {}) {
  if (!sessao) return;
  const k = [tipo, uf, municipio, dados && JSON.stringify(dados)].join('|');
  const t = Date.now();
  if (k === ultimo.k && t - ultimo.t < 20000) return;
  ultimo = { k, t };
  fila.push({ tipo, uf: uf || null, municipio: municipio || null, dados: dados || null, em: t });
  if (fila.length >= 50) enviarUso(false);
}
