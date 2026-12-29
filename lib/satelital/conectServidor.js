// Projeto de Conectividade: apoio das rotas do servidor (senha de gestão e chamadas ao banco).
import { NextResponse } from 'next/server';

export const semCache = { 'Cache-Control': 'no-store' };

export function mesmaOrigem(req) {
  const origem = req.headers.get('origin') || req.headers.get('referer') || '', host = req.headers.get('host') || '';
  try { return !origem || new URL(origem).host === host; } catch { return false; }
}

// chama uma função do banco com a senha de gestão (a função confere a senha e aplica o freio de tentativas)
export async function rpc(nome, args) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) throw new Error('Banco não configurado.');
  const r = await fetch(`${url}/rest/v1/rpc/${nome}`, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000),
    headers: { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error(j?.message || 'Erro no banco.'); e.status = r.status; throw e; }
  return j;
}

// devolve { dados } (resultado de conectividade_ler) ou { resposta } com o erro pronto
export async function entrar(req) {
  if (!mesmaOrigem(req)) return { resposta: new NextResponse(null, { status: 403 }) };
  const senha = req.headers.get('x-gestao-senha') || '';
  if (!senha || senha.length > 200) return { resposta: NextResponse.json({ erro: 'Acesso negado.' }, { status: 401, headers: semCache }) };
  try {
    const dados = await rpc('conectividade_ler', { p_senha: senha });
    if (dados?.erro === 'senha') return { resposta: NextResponse.json({ erro: 'Acesso negado.' }, { status: 401, headers: semCache }) };
    return { senha, dados };
  } catch (e) {
    return { resposta: NextResponse.json({ erro: 'Banco da campanha indisponível (migração 028?): ' + e.message }, { status: 503, headers: semCache }) };
  }
}
