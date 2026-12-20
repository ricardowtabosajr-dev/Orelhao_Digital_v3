// robots.txt (18/12/2026): o Orelhão Digital é de uso interno; pede para buscadores e robôs de IA não lerem o site.
// Robôs mal-intencionados ignoram este arquivo: quem barra esses é o Firewall da Vercel (fase 1, parte A).
export default function robots() {
  return { rules: [{ userAgent: '*', disallow: '/' }] };
}
