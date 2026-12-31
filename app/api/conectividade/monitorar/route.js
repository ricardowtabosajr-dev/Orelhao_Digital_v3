// Projeto de Conectividade: olha a caixa institucional, classifica as respostas e avisa a equipe.
//  - resposta normal -> status "respondeu" (uma pessoa marca positivo/negativo no Painel)
//  - "REMOVER" -> status "removido" e o endereço entra na lista de saída
//  - resposta automática -> ignorada; e-mail devolvido -> "invalido"
//  - positivo ainda sem confirmação -> e-mail aos responsáveis
//  - sem resposta há N dias úteis -> e-mail ao SDR
// A lógica fica no núcleo (lib/satelital/conectNucleo.js), o mesmo usado pelo piloto automático.
import { NextResponse } from 'next/server';
import { criarCorreio } from '../../../../lib/satelital/correio';
import { entrar, semCache } from '../../../../lib/satelital/conectServidor';
import { conferirCaixa } from '../../../../lib/satelital/conectNucleo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const a = await entrar(req);
  if (a.resposta) return a.resposta;
  const correio = criarCorreio();
  const resumo = await conferirCaixa({ senha: a.senha, dados: a.dados, correio });
  return NextResponse.json({ ok: true, modo: correio.modo, ...resumo }, { headers: semCache });
}
