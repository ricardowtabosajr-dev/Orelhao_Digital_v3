// Projeto de Conectividade: envia os e-mails da fila (status "pendente") pela caixa institucional.
// Só com a senha de gestão. Em modo de teste, TUDO vai para o e-mail de teste, com o assunto marcado.
import { NextResponse } from 'next/server';
import { criarCorreio } from '../../../../lib/satelital/correio';
import { entrar, rpc, semCache } from '../../../../lib/satelital/conectServidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PORCALL = 30;
const ER = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const semTags = (h) => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function POST(req) {
  const a = await entrar(req);
  if (a.resposta) return a.resposta;
  const { senha, dados } = a, cfg = dados.config || {}, correio = criarCorreio();
  const teste = cfg.modo_teste !== false, emailTeste = String(cfg.email_teste || '').trim();
  const limite = Math.max(1, Math.min(200, Number(cfg.limite_diario) || 25));
  if (teste && !ER.test(emailTeste)) return NextResponse.json({ erro: 'Modo de teste ligado, mas falta o e-mail de teste nas configurações.' }, { status: 400, headers: semCache });

  const envios = dados.envios || [];
  const hoje = new Date().toDateString();
  const jaHoje = envios.filter((e) => e.enviado_em && new Date(e.enviado_em).toDateString() === hoje && ['enviado', 'respondeu', 'positivo', 'negativo', 'sem_resposta', 'removido'].includes(e.status)).length;
  const vagas = Math.max(0, limite - jaHoje);
  const fila = envios.filter((e) => e.status === 'pendente').slice(0, Math.min(PORCALL, vagas));
  if (!fila.length) return NextResponse.json({ ok: true, enviados: 0, modo: correio.modo, aviso: vagas ? 'Não há e-mails na fila.' : `Limite de ${limite} envios por dia atingido.` }, { headers: semCache });

  const saidas = new Set((dados.saidas || []).map((s) => String(s.email).toLowerCase()));
  let ok = 0, falhas = 0; const resultado = [];
  for (const e of fila) {
    let status = 'enviado', extra = {};
    try {
      if (saidas.has(String(e.email).toLowerCase())) { status = 'cancelado'; extra = { detalhe: 'Endereço na lista de saída.' }; }
      else if (!ER.test(e.email || '')) { status = 'invalido'; extra = { detalhe: 'Endereço inválido.' }; }
      else if (/\[[^\]\n<>]{2,80}\]/.test(`${e.assunto}\n${semTags(e.corpo)}`) || /\{[a-z_]+\}/.test(`${e.assunto}\n${e.corpo}`)) { status = 'erro'; extra = { detalhe: 'Texto ainda tem campos por preencher.' }; }
      else {
        const para = teste ? emailTeste : e.email;
        const assunto = (teste ? '[TESTE] ' : '') + e.assunto;
        const html = (teste ? `<p style="background:#fff3cd;padding:6px 10px;font:12px Arial">TESTE: este e-mail iria para ${e.email}</p>` : '') + e.corpo;
        const r = await correio.enviar({ para, assunto, html, texto: semTags(html) });
        extra = { conversa_id: r.conversaId, mensagem_id: r.mensagemId, destino_real: para };
      }
    } catch (err) { status = 'erro'; extra = { detalhe: String(err.message || err).slice(0, 400) }; }
    try { await rpc('conectividade_marcar', { p_senha: senha, p_id: e.id, p_status: status, p_dados: extra, p_por: 'Sistema' }); } catch { /* o próximo ciclo mostra */ }
    status === 'enviado' ? ok++ : falhas++;
    resultado.push({ id: e.id, status });
    if (status === 'enviado') await espera(1200);
  }
  return NextResponse.json({ ok: true, enviados: ok, falhas, modo: correio.modo, teste, resultado }, { headers: semCache });
}
