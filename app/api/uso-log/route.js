// Recebe o registro de uso do mapa (lib/usoLog.js) e grava no Supabase (migração 014).
// O IP é gravado mascarado (só o começo); estado e cidade de onde a pessoa acessa vêm dos
// cabeçalhos da Vercel (aproximados pela rede).
// Só no modo de teste local: ?geo=UF|Cidade simula a localização (a Vercel não está na frente).

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 32 * 1024;

function mascararIp(ip) {
  if (!ip) return null;
  if (ip.includes('.')) { const p = ip.split('.'); return p.length === 4 ? `${p[0]}.${p[1]}.x.x` : null; }
  return ip.split(':').slice(0, 3).join(':') + ':…';
}

function decodificar(v) { try { return v ? decodeURIComponent(v) : ''; } catch { return v || ''; } }

export async function POST(req) {
  try {
    const txt = await req.text();
    if (!txt || txt.length > MAX_BYTES) return new NextResponse(null, { status: 413 });
    const corpo = JSON.parse(txt);
    if (!Array.isArray(corpo?.eventos) || !corpo.eventos.length) return new NextResponse(null, { status: 400 });

    const ip = mascararIp((req.headers.get('x-forwarded-for') || '').split(',')[0].trim());
    let cidade = decodificar(req.headers.get('x-vercel-ip-city'));
    let uf = req.headers.get('x-vercel-ip-country') === 'BR' || !req.headers.get('x-vercel-ip-country')
      ? (req.headers.get('x-vercel-ip-country-region') || '') : '';
    if (process.env.NODE_ENV !== 'production') {
      const geo = new URL(req.url).searchParams.get('geo');
      if (geo) { const [u, c] = geo.split('|'); uf = u || ''; cidade = c || ''; }
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !chave) return new NextResponse(null, { status: 500 });

    const r = await fetch(`${url}/rest/v1/rpc/uso_gravar`, {
      method: 'POST',
      headers: { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_aparelho: String(corpo.aparelho || ''), p_sessao: String(corpo.sessao || ''), p_eventos: corpo.eventos.slice(0, 50),
        p_ip: ip, p_ip_uf: uf || null, p_ip_cidade: cidade || null,
      }),
      cache: 'no-store',
    });
    return new NextResponse(null, { status: r.ok ? 204 : 502, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new NextResponse(null, { status: 400 });
  }
}
