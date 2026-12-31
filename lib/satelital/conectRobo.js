// Projeto de Conectividade: regras do piloto automático (funções puras, sem rede: dá para testar à parte).
//  - janela de envio: dias úteis, faixas de horário de Brasília, sem feriado nacional e sem o recesso de 24/12 a 02/01;
//  - parada automática: devolvidos demais ou resposta reclamando de spam;
//  - códigos da Microsoft que indicam caixa bloqueada (param na hora).
// Valores padrão vêm da pesquisa de 31/12/2026 (limites do Exchange Online e boas práticas de envio frio B2B).

export const PADRAO_AUTO = { janelas: '09:00-11:30,14:00-17:00', porExecucao: 'auto', limiteSemana1: 20 };

// 5.1.8 = caixa bloqueada por suspeita de spam; 5.7.233 = limite externo do tenant; 5.7.236 = domínio onmicrosoft;
// 403 / acesso negado = permissão retirada. Qualquer um desses para o piloto na hora.
export const CODIGOS_FATAIS = /5\.1\.8|5\.7\.23[36]|ErrorAccessDenied|AccessDenied|Forbidden|SendAsDenied|MailboxNotEnabled|ErrorExceededMessageLimit|QuotaExceeded|\b403\b/i;

// hora local de Brasília (sem horário de verão desde 2019)
function emBrasilia(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { ano: +p.year, mes: +p.month, dia: +p.day, hora: +p.hour % 24, min: +p.minute, semana: p.weekday };
}
// domingo de Páscoa (algoritmo de Meeus/Jones/Butcher)
function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(ano, mes - 1, dia);
}
export function feriado(ano, mes, dia) {
  const fixo = { '1-1': 'Confraternização Universal', '4-21': 'Tiradentes', '5-1': 'Dia do Trabalho', '9-7': 'Independência', '10-12': 'Nossa Senhora Aparecida', '11-2': 'Finados', '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-25': 'Natal' }[`${mes}-${dia}`];
  if (fixo) return fixo;
  const p = pascoa(ano), hoje = Date.UTC(ano, mes - 1, dia), D = 864e5;
  if (hoje === p - 48 * D || hoje === p - 47 * D) return 'Carnaval';
  if (hoje === p - 2 * D) return 'Sexta-feira Santa';
  if (hoje === p + 60 * D) return 'Corpus Christi';
  if ((mes === 12 && dia >= 24) || (mes === 1 && dia <= 2)) return 'recesso de fim de ano';
  return '';
}
// "09:00-11:30,14:00-17:00" -> [[540, 690], [840, 1020]] (minutos do dia)
export function lerJanelas(txt) {
  return String(txt || '').split(',').map((f) => f.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/)).filter(Boolean)
    .map((m) => [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]]).filter(([a, b]) => a < b && b <= 24 * 60);
}
export function avaliarJanela(agora, janelasTxt) {
  const t = emBrasilia(agora);
  if (t.semana === 'Sat' || t.semana === 'Sun') return { aberta: false, motivo: 'fim de semana' };
  const f = feriado(t.ano, t.mes, t.dia);
  if (f) return { aberta: false, motivo: f };
  const js = lerJanelas(janelasTxt);
  const min = t.hora * 60 + t.min;
  if (!js.length) return { aberta: false, motivo: 'nenhuma faixa de horário válida' };
  return js.some(([a, b]) => min >= a && min < b) ? { aberta: true } : { aberta: false, motivo: 'fora do horário de envio' };
}

// Parada por sinal de problema, olhando os envios de verdade (não os de teste):
//  - devolvidos acima de 3% nos últimos 50 enviados (com pelo menos 2 devolvidos), ou 5 devolvidos no mesmo dia;
//  - resposta com reclamação de spam.
export function motivoParada(envios, agora = new Date()) {
  const deVerdade = (e) => !(e.destino_real && String(e.destino_real).toLowerCase() !== String(e.email).toLowerCase()); // teste vai para outra caixa
  const sairam = envios.filter((e) => e.enviado_em && deVerdade(e)).sort((a, b) => new Date(b.enviado_em) - new Date(a.enviado_em));
  const ultimos = sairam.slice(0, 50);
  const dev = ultimos.filter((e) => e.status === 'invalido' && /devolvido/i.test(e.detalhe || '')).length;
  if (dev >= 2 && dev / Math.max(1, ultimos.length) > 0.03) return `${dev} e-mails devolvidos nos últimos ${ultimos.length} enviados (acima de 3%). Confira os endereços antes de continuar.`;
  const hoje = agora.toDateString();
  const devHoje = sairam.filter((e) => e.status === 'invalido' && /devolvido/i.test(e.detalhe || '') && new Date(e.enviado_em).toDateString() === hoje).length;
  if (devHoje >= 5) return `${devHoje} e-mails devolvidos hoje. Confira os endereços antes de continuar.`;
  const reclamou = envios.find((e) => /\b(spam|denunci|lixo eletr[oô]nico|abuse)\b/i.test(String(e.resposta_texto || '').slice(0, 400)) && ['respondeu', 'removido', 'negativo'].includes(e.status) && e.resposta_em && agora - new Date(e.resposta_em) < 7 * 864e5);
  if (reclamou) return `${reclamou.nome} respondeu falando em spam ou denúncia. Leia a resposta e revise o texto antes de continuar.`;
  return '';
}

// Quantas rodadas do relógio (a cada 15 min: :00, :15, :30, :45) ainda cabem hoje nas faixas, contando a atual.
export function rodadasRestantes(agora, janelasTxt) {
  const t = emBrasilia(agora), min = t.hora * 60 + t.min, ini = Math.floor(min / 15) * 15;
  let n = 0;
  for (const [a, b] of lerJanelas(janelasTxt)) for (let m = Math.ceil(a / 15) * 15; m < b; m += 15) if (m >= ini) n++;
  return n;
}
// Quantos e-mails mandar nesta rodada: fixo (1 a 3) ou "auto", que espalha o que falta do dia pelas rodadas que restam.
export function quantosNestaRodada({ config, agora, jaHoje, limite, janelas }) {
  const fixo = Number(config);
  if (fixo >= 1 && fixo <= 3) return Math.min(fixo, Math.max(0, limite - jaHoje));
  const falta = Math.max(0, limite - jaHoje);
  if (!falta) return 0;
  const rodadas = Math.max(1, rodadasRestantes(agora, janelas));
  return Math.max(1, Math.min(3, Math.ceil(falta / rodadas)));
}
