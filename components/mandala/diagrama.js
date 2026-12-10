// Desenho "feito a mao" (SVG) que explica o caminho de uma ligacao na telefonia em nuvem.
// Tracos tremidos com semente fixa (o desenho sai sempre igual). Fonte: Patrick Hand (/portfolio/assets/fonts, licenca OFL).
const INK = "#16324a", TEAL = "#2f9190", AMBER = "#e8940c";

export function diagramaNuvem() {
  let s = 11;
  const r = (a = 1.6) => { s = (s * 16807) % 2147483647; return (s / 2147483647 - 0.5) * 2 * a; };
  const P = (x, y) => `${(x + r()).toFixed(1)} ${(y + r()).toFixed(1)}`;
  // linha tremida: cada segmento vira uma curva levemente torta
  const wob = (pts, close) => {
    const all = close ? [...pts, pts[0]] : pts;
    let d = `M${P(...all[0])}`;
    for (let i = 1; i < all.length; i++) {
      const [ax, ay] = all[i - 1], [bx, by] = all[i];
      d += ` Q${((ax + bx) / 2 + r(3)).toFixed(1)} ${((ay + by) / 2 + r(3)).toFixed(1)} ${P(bx, by)}`;
    }
    return d;
  };
  // cada forma e riscada duas vezes, como a caneta passando de novo
  const stroke = (d, c = INK, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const shape = (pts, { fill = "none", c = INK, w = 3, close = true } = {}) =>
    (fill !== "none" ? `<path d="${wob(pts, close)}" fill="${fill}" stroke="none"/>` : "") + stroke(wob(pts, close), c, w) + stroke(wob(pts, close), c, w * 0.45);
  const oval = (cx, cy, rx, ry, o) => shape(Array.from({ length: 14 }, (_, i) => [cx + rx * Math.cos((i / 14) * Math.PI * 2), cy + ry * Math.sin((i / 14) * Math.PI * 2)]), o);
  const text = (x, y, t, size = 22, c = INK) => `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" text-anchor="middle">${t}</text>`;

  const Y = 178;
  // 1) telefone do cliente
  const phone = shape([[40, 205], [58, 165], [122, 165], [140, 205]], { fill: "#bfe6e4" }) +
    shape([[48, 152], [52, 136], [74, 134], [78, 146], [102, 146], [106, 134], [128, 136], [132, 152], [112, 156], [106, 148], [74, 148], [68, 156]], { fill: "#2f9190" }) +
    [0, 1, 2].map((i) => [0, 1].map((j) => oval(74 + i * 16, 178 + j * 14, 3.5, 3.5, { fill: INK, w: 2 })).join("")).join("");
  // 2) roteador / internet
  const router = shape([[212, 178], [300, 178], [300, 208], [212, 208]], { fill: "#ffe1a8" }) +
    stroke(wob([[228, 178], [222, 142]]), INK, 3) + stroke(wob([[284, 178], [290, 142]]), INK, 3) +
    [0, 1, 2].map((i) => oval(230 + i * 17, 193, 3.5, 3.5, { fill: TEAL, w: 2 })).join("") +
    stroke("M238 152 Q256 136 274 152", TEAL, 3) + stroke("M228 140 Q256 116 284 140", TEAL, 3);
  // 3) SBC: escudo com cadeado
  const sbc = shape([[386, 134], [418, 124], [450, 134], [446, 182], [418, 214], [390, 182]], { fill: "#cfe0ff" }) +
    shape([[404, 168], [432, 168], [432, 190], [404, 190]], { fill: "#ffd45a", w: 2.5 }) + stroke("M409 168 Q408 148 418 148 Q429 148 427 168", INK, 3);
  // 4) nuvem com a central virtual
  const cloudPath = "M540 214 C505 214 502 168 536 164 C530 126 578 108 600 134 C612 98 672 104 674 142 C712 136 722 196 686 212 C660 222 566 222 540 214 Z";
  const cloud = `<path d="${cloudPath}" fill="#d9f3ff"/>` + stroke(cloudPath, INK, 3.4) + `<path d="${cloudPath}" fill="none" stroke="${INK}" stroke-width="1.3" transform="translate(2 -2)"/>` +
    text(610, 172, "PABX", 30, TEAL) + text(610, 198, "virtual", 22, TEAL);
  // 5) operadora: torre
  const tower = shape([[762, 214], [784, 134], [806, 214]], { close: false }) + shape([[770, 188], [798, 188]], { close: false, w: 2.5 }) + shape([[776, 164], [792, 164]], { close: false, w: 2.5 }) +
    shape([[770, 188], [792, 164]], { close: false, w: 2 }) + oval(784, 128, 7, 7, { fill: AMBER }) +
    stroke("M766 142 Q756 128 766 114", AMBER, 3) + stroke("M802 142 Q812 128 802 114", AMBER, 3) + stroke("M754 150 Q738 128 754 106", AMBER, 3) + stroke("M814 150 Q830 128 814 106", AMBER, 3);
  // 6) quem recebe: celular
  const mobile = shape([[896, 122], [946, 122], [946, 214], [896, 214]], { fill: "#c9f0d4" }) + shape([[903, 134], [939, 134], [939, 196], [903, 196]], { fill: "#fff", w: 2 }) +
    oval(921, 205, 4, 4, { fill: INK, w: 2 }) + stroke("M910 156 Q908 176 928 178 L933 171 L925 167 L921 170 Q915 166 916 160 L920 157 L917 150 Z", TEAL, 3.5);

  // setas entre as etapas
  const seta = (x1, x2) => stroke(`M${x1} ${Y} Q${(x1 + x2) / 2} ${Y - 22} ${x2} ${Y - 2}`, AMBER, 4) + stroke(`M${x2 - 14} ${Y - 14} L${x2} ${Y - 2} L${x2 - 17} ${Y + 3}`, AMBER, 4);
  const setas = [[148, 204], [310, 378], [458, 508], [716, 750], [836, 884]].map(([a, b]) => seta(a, b)).join("");

  const etapas = [
    [90, "1", "Seu telefone", "ou o app no celular"],
    [256, "2", "Internet", "a voz vira dados"],
    [418, "3", "SBC", "o porteiro seguro"],
    [610, "4", "Central na nuvem", "decide o caminho"],
    [784, "5", "Operadora", "rede telefônica"],
    [921, "6", "Quem recebe", "fixo ou celular"],
  ].map(([x, n, a, b]) => oval(x, 82, 17, 17, { fill: "#ffd45a" }) + text(x, 90, n, 25) + text(x, 254, a, 25) + text(x, 280, b, 20, "#4a6478")).join("");

  // bolinha que percorre o caminho da ligacao
  const rota = `M90 ${Y} Q176 ${Y - 30} 256 ${Y} Q340 ${Y - 30} 418 ${Y} Q500 ${Y - 30} 610 ${Y} Q700 ${Y - 30} 784 ${Y} Q860 ${Y - 30} 921 ${Y}`;
  const voz = `<circle r="9" fill="#ff5d3a" stroke="#fff" stroke-width="3"><animateMotion dur="6s" repeatCount="indefinite" path="${rota}"/></circle>`;

  const volta = stroke("M118 306 Q121 330 160 330 L860 330 Q904 330 908 306", TEAL, 2.5) + stroke("M108 318 L118 304 L130 316", TEAL, 2.5) + stroke("M897 316 L908 304 L919 318", TEAL, 2.5) +
    `<rect x="300" y="316" width="400" height="28" fill="#fffaf0"/>` + text(500, 338, "a resposta volta pelo mesmo caminho", 23, TEAL);

  return `<svg viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Como funciona a telefonia em nuvem: telefone, internet, SBC, central na nuvem, operadora e destino" style="font-family:'Patrick Hand','Segoe Print',cursive">` +
    `<rect x="3" y="3" width="994" height="394" rx="22" fill="#fffaf0"/>` +
    text(500, 42, "Como a sua ligação viaja na telefonia em nuvem", 34) + stroke(wob([[270, 53], [500, 57], [730, 52]]), AMBER, 4) +
    setas + phone + router + sbc + cloud + tower + mobile + etapas + volta +
    text(500, 380, "De ramal para ramal, a ligação é resolvida dentro da própria nuvem.", 23, "#4a6478") +
    voz + `</svg>`;
}
