// Só no computador de desenvolvimento e só com o simulador: injeta uma resposta e/ou "envelhece" um envio
// para testar a campanha sem enviar e-mail de verdade. Em produção devolve 404.
import { NextResponse } from 'next/server';
import { correioSimulador, modoCorreio } from '../../../../lib/satelital/correio';
import { entrar, semCache } from '../../../../lib/satelital/conectServidor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  if (process.env.NODE_ENV === 'production' || modoCorreio() !== 'simulador') return new NextResponse(null, { status: 404 });
  const a = await entrar(req);
  if (a.resposta) return a.resposta;
  const b = await req.json().catch(() => ({}));
  const r = correioSimulador.injetar({ conversaId: String(b.conversaId || ''), de: String(b.de || ''), assunto: String(b.assunto || ''), texto: String(b.texto || ''), cabecalhos: b.cabecalhos || {} });
  return NextResponse.json({ ok: true, r }, { headers: semCache });
}
