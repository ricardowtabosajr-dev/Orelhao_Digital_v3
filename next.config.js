// Cabeçalhos de segurança (18/12/2026, fase 1 da proteção anti-robô, parte B).
// Valem para todas as páginas e arquivos do site.
//   * nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy: valendo.
//   * Content-Security-Policy: em modo "só registrar" (Report-Only). Não bloqueia nada; o navegador só avisa no
//     console o que seria barrado. Quando os testes mostrarem que nada legítimo cai, troca para o cabeçalho
//     'Content-Security-Policy' (sem -Report-Only) para passar a bloquear.
//   * X-Robots-Tag: o sistema é de uso interno; pede para os buscadores não indexarem.

// de onde o site pode carregar cada tipo de coisa
const CSP = [
  "default-src 'self'",
  // Next.js usa scripts embutidos na página; Google Maps (Street View próprio) carrega scripts do Google
  "script-src 'self' 'unsafe-inline' https://maps.googleapis.com https://maps.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  // imagens, mapas, vídeos e dados vêm de vários serviços (Supabase, mapas, Wikipedia, governo…)
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  // wss: o telefone fala com o servidor de voz por websocket (endereço fica na Vercel)
  "connect-src 'self' data: blob: https: wss:",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "frame-src 'self' blob: https:",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const CABECALHOS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // ninguém pode exibir o sistema dentro de outro site (confirmado em 18/12: só se compartilha o link)
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  // microfone (telefone), câmera, localização (botão "onde estou") e tela cheia só para o próprio site
  { key: 'Permissions-Policy', value: 'microphone=(self), camera=(self), geolocation=(self), fullscreen=(self), payment=(), usb=(), serial=(), bluetooth=(), midi=()' },
  { key: 'Content-Security-Policy-Report-Only', value: CSP },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

/** @type {import('next').NextConfig} */
module.exports = {
  // pasta da versão de produção: dá para gerar uma cópia de teste sem atrapalhar o servidor local (NEXT_PASTA=.next-prod)
  distDir: process.env.NEXT_PASTA || '.next',
  async headers() {
    return [{ source: '/:path*', headers: CABECALHOS }];
  },
};
