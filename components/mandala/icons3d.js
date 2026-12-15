// ícones 3D (Microsoft Fluent Emoji 3D, licença MIT) — arquivos em public/portfolio/assets/icons3d
const nomes = ["acesso","analitica","audiovideo","c_gov","c_law","c_ship","c_shop","c_uni","callcenter","cases","centrais","colab","facial","fibra","firewall","inteligentes","iot","monit","nuvem","omni","onprem","orelhao","perim","qr","redes","starlink","stfc","suporte","teams","tplink","unificada","veiculos","webex","wifi"];
// 14/12: os 20 ícones da roda com a plaquinha do nome já na arte (placa azul-marinho, letra branca): <id>_placa.webp
// (ícone em COM_PLACA: o motor não desenha outra plaquinha por cima)
const NOVAS = ["veiculos","stfc","centrais","unificada","nuvem","callcenter","omni","orelhao","firewall","redes","wifi","starlink","audiovideo","suporte","iot","inteligentes","facial","acesso","cases"];
export const COM_PLACA = { ...Object.fromEntries(NOVAS.map((n) => [n, `${n}_placa`])), onprem: "onprem_v4" };
export default Object.fromEntries(nomes.map((n) => [n, `/portfolio/assets/icons3d/${COM_PLACA[n] || n}.webp`]));
