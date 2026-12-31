// Projeto de Conectividade: envia os e-mails da fila (status "pendente") pela caixa institucional.
// Só com a senha de gestão. Em modo de teste, TUDO vai para o e-mail de teste, com o assunto marcado.
// A lógica fica no núcleo (lib/satelital/conectNucleo.js), o mesmo usado pelo piloto automático.
import { NextResponse } from 'next/server';
import { criarCorreio } from '../../../../lib/satelital/correio';
import { entrar, semCache } from '../../../../lib/satelital/conectServidor';
import { enviarFila } from '../../../../lib/satelital/conectNucleo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const a = await entrar(req);
  if (a.resposta) return a.resposta;
  const correio = criarCorreio();
  const r = await enviarFila({ senha: a.senha, dados: a.dados, correio, max: 30 });
  if (r.erro) return NextResponse.json({ erro: r.erro }, { status: 400, headers: semCache });
  return NextResponse.json({ ok: true, modo: correio.modo, ...r }, { headers: semCache });
}
