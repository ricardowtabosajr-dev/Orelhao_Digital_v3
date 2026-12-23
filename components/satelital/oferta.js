/* Método Satelital (trazido do projeto Starlink-Vendas em 20/12/2026): Tabela de precos (6, 12, 24 e 36 meses) e simulador "O Chefe Pirou!!!" (17/12/2026).
   Uso: criarOferta({ palco, armazem, venda }) -> { abrir, fechar, orcamento, ..., destruir }
   palco = elemento da tela do Satelital (as janelas abrem dentro dele); armazem = { get(chave), set(chave, valor) } (banco, migracao 023);
   venda = () => API do modulo de venda. O orcamento em andamento fica so neste navegador (localStorage).
   Sao duas coisas separadas: a tabela e o preco normal; o Chefe Pirou e a promocao (so contratos de 24 meses ou mais, ate junho/2027).
   Preencha tab[12], tab[24] e tab[36] quando a diretoria passar os valores (null = "A definir"). */
export function criarOferta(opc) {
  var palco = opc.palco, ARM = opc.armazem, VENDA = opc.venda;
  var PRAZOS = [6, 12, 24, 36];
  var GRUPOS = [
    { n: 1, nome: "VEICULAR", inc: "Incluso ventosa + cabo de alimentação veicular" },
    { n: 2, nome: "PORTÁTIL", inc: "" },
    { n: 3, nome: "FIXA", inc: "Incluso suporte de instalação de parede" }
  ];
  function pl(id, g, nome, nivel, gb, v12, p6) { return { id: id, g: g, nome: nome, nivel: nivel, gb: gb, tab: { 6: p6, 12: v12, 24: null, 36: null }, v12: v12 }; }
  var PLANOS = [
    pl("vl", 1, "Veicular", "LIGHT", 20, 624.03, 406), pl("vp", 1, "Veicular", "PREMIUM", 50, 772.37, 505),
    pl("pl", 2, "Portátil", "LIGHT", 50, 755.59, 495), pl("pp", 2, "Portátil", "PREMIUM", 100, 1002.83, 656),
    pl("fl", 3, "Fixa", "LIGHT", 50, 788.43, 512), pl("fp", 3, "Fixa", "PREMIUM", 500, 2160.63, 1413), pl("fu", 3, "Fixa", "ULTRA", 1000, 3345.58, 2190)
  ];
  // Fim da promoção "O Chefe Pirou": gravado no banco junto dos preços (chave oferta_promo); depois da data a promoção some sozinha
  var PROMO_FIM = "2027-06-30";
  try { var spf = ARM.get("oferta_promo"); if (spf && /^\d{4}-\d{2}-\d{2}$/.test(spf.fim || "")) PROMO_FIM = spf.fim; } catch (e) { /* ignora */ }
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], MESES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function hojeIso() { var d = new Date(), z = function (n) { return String(n).padStart(2, "0"); }; return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); }
  function promoAtiva() { return hojeIso() <= PROMO_FIM; }
  function fimCurto() { var p = PROMO_FIM.split("-"); return MESES[+p[1] - 1] + "/" + p[0]; }
  function fimLongo() { var p = PROMO_FIM.split("-"); return MESES_L[+p[1] - 1] + " / " + p[0].slice(2); }
  function fimBr() { return PROMO_FIM.split("-").reverse().join("/"); }
  var BENEFICIOS_BASE = [
    ["Frete grátis", "Entrega por conta da Método."],
    ["Instalação pelo cliente", "Acompanha manual de instalação, passo a passo."],
    ["Internet em qualquer lugar", "24 h por dia, 7 dias por semana."],
    ["Acessórios inclusos", "Conforme a antena, todos os acessórios vão inclusos no kit."],
    ["Telefone pelo celular", "Ligue para todo o Brasil através da sua antena satelital com um número exclusivo."],
    ["Webex", "Reuniões por vídeo com a antena satelital."],
    ["Apoio da Método", "Suporte 24 horas por dia."]
  ];
  var BENEFICIOS = [];
  function montaBeneficios() { BENEFICIOS = BENEFICIOS_BASE.concat(promoAtiva() ? [["Preço promocional", "Oferta válida nos 6 primeiros meses, até " + fimCurto() + "."]] : []); }
  montaBeneficios();
  // 12 meses = tabela cheia (o "De"; depois da promoção o cliente volta a pagar este valor). 6 meses = preço promocional do Chefe Pirou.
  var CH = "svOfertaTabela3";
  try { var sv = ARM.get("oferta_tabela") || {}; PLANOS.forEach(function (p) { if (sv[p.id]) PRAZOS.forEach(function (z) { if (sv[p.id][z] !== undefined) p.tab[z] = sv[p.id][z]; }); }); } catch (e) { /* ignora */ }
  // 6: desconto da promoção "O Chefe Pirou" (%) sobre o valor de 12 meses, igual para todos os planos (Regras da venda, na Composição)
  var DESC = { 6: 35, 12: 0, 24: 0, 36: 0 }; // 12: ajuste sobre a tabela cheia (negativo = aumento); 24 e 36: desconto proporcional (%) sobre o valor de 12 meses
  try { var sd = ARM.get("oferta_desc") || {}; [6, 12, 24, 36].forEach(function (z) { if (sd[z] != null && Math.abs(sd[z]) < 100) DESC[z] = sd[z]; }); } catch (e) { /* ignora */ }
  function recalc() { PLANOS.forEach(function (p) { if (!p.tab[12]) return; [6, 24, 36].forEach(function (z) { p.tab[z] = Math.round(dep(p) * (1 - (DESC[z] || 0) / 100) * 100) / 100; }); }); }
  recalc();
  // Composicao de precos: valor de cada item + franquia de cada plano => preco de 12 meses (tabela cheia)
  var ITENS = [
    { id: "mini", nome: "Antena satelital Mini X" }, { id: "std", nome: "Antena satelital Standard" },
    { id: "cabom", nome: "Cabo da antena Mini X" }, { id: "cabos", nome: "Cabo da antena Standard" }, { id: "vent", nome: "Ventosa (fixação no carro)" },
    { id: "e12", nome: "Cabo de energia 12 V" }, { id: "e220", nome: "Cabo de energia 110/220 V" },
    { id: "susp", nome: "Suporte de instalação de parede" }, { id: "tel", nome: "Telefone (software no celular)" }, { id: "web", nome: "Webex" }
  ];
  var CC = "svComposicao2";
  var COMP = { itens: {}, fr: {}, kit: { 1: ["mini", "cabom", "vent", "e12"], 2: ["mini", "cabom", "e12"], 3: ["std", "cabos", "e220", "susp"] } };
  // Valores iniciais: precos dos itens da tabela antiga (exemplo) e a franquia de cada plano = valor fixo de 12 meses - soma do kit.
  // Suporte de parede (R$ 30) e o kit do Portatil sao estimativas minhas; telefone e Webex ficam em branco.
  COMP.itens = { mini: 300, std: 450, cabom: 20, cabos: 25, vent: 15, e12: 15, e220: 20, susp: 30 };
  function kitSoma(g) { return (COMP.kit[g] || []).reduce(function (t, id) { return t + (+COMP.itens[id] || 0); }, 0); }
  PLANOS.forEach(function (p) { COMP.fr[p.id] = Math.round((p.v12 - kitSoma(p.g)) * 100) / 100; });
  // Itens padrão de cada kit: sempre fazem parte do kit e não podem ser desmarcados (só se acrescentam outros)
  var PADRAO = { 1: ["mini", "cabom", "vent", "e12"], 2: ["mini", "cabom", "e12"], 3: ["std", "cabos", "e220", "susp"] };
  function ehPadrao(g, id) { return (PADRAO[g] || []).indexOf(id) > -1; }
  try { var sc = ARM.get("composicao") || {}; if (sc.itens) COMP.itens = sc.itens; if (sc.fr) COMP.fr = sc.fr; if (sc.kit) COMP.kit = sc.kit; } catch (e) { /* ignora */ }
  GRUPOS.forEach(function (g) { var kt = COMP.kit[g.n] || (COMP.kit[g.n] = []); PADRAO[g.n].forEach(function (id) { if (kt.indexOf(id) < 0) kt.push(id); }); });
  // Na tela, os itens do kit começam desmarcados; o botão "Kit ..." marca o padrão (1) e, se a pessoa quiser, libera os demais itens (2)
  var KITV = {}, kitPerg = 0;
  function totalComp(p) { return Math.round((kitSoma(p.g) + (+COMP.fr[p.id] || 0)) * 100) / 100; }
  function recalcComp() { PLANOS.forEach(function (p) { var t = totalComp(p); p.fromComp = t > 0; if (t > 0) p.tab[12] = t; }); }
  function guardarComp() { ARM.set("composicao", COMP); }
  recalcComp(); recalc();
  function guardar() { HIST.pedido = false; setTimeout(function () { if (aba === "val" || aba === "comp") carregaHist(); }, 2500); ARM.set("oferta_desc", DESC); var o = {}; PLANOS.forEach(function (p) { o[p.id] = p.tab; }); ARM.set("oferta_tabela", o); }
  function num(t) { t = String(t).replace(/[^\d,.-]/g, ""); if (!t) return null; if (t.indexOf(",") > -1) t = t.replace(/\./g, "").replace(",", "."); var v = parseFloat(t); return isNaN(v) ? null : v; }
  var PROMO = promoAtiva() ? 6 : 0; // meses de preço promocional (0 = promoção encerrada)
  var kitAberto = 0, edit = false, aba = "tab", PZ = PROMO ? 6 : 12, q = {}, T = 100, raiz;
  function revePromo() { PROMO = promoAtiva() ? 6 : 0; montaBeneficios(); if (!PROMO && PZ === 6) PZ = 12; }
  function brl(v) { return "R$ " + (Math.round(v * 100) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function p1(v) { return v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function dep(p) { var b = p.tab[12]; return b ? Math.round(b * (1 - (DESC[12] || 0) / 100) * 100) / 100 : (p.tab[6] || 0); }
  function vz(p, z) { return z === 12 ? (p.tab[12] ? dep(p) : null) : p.tab[z]; }
  function regua(p, rot) { return '<div class="ofe-rg"><b class="ofe-gb">' + p.gb.toLocaleString("pt-BR") + ' GB</b><i class="ofe-rl"></i><span class="ofe-rp">' + rot + "</span></div>"; }
  function pm(p) { return PROMO ? (p.tab[6] || dep(p)) : dep(p); }
  function pr(p) { var d = dep(p); return Math.round((d - (d - pm(p)) * T / 100) * 100) / 100; }
  function pcv(p) { return p1((1 - pr(p) / dep(p)) * 100); }
  function maxPct() { return Math.max.apply(null, PLANOS.map(function (p) { return (1 - pr(p) / dep(p)) * 100; })); }
  var EX = {}, exAberto = false; // itens extras do orcamento: { idDoItem: quantidade }
  var PRZ = 12; // prazo do contrato do orcamento (12, 24 ou 36)
  var GR = {}, grId = ""; // itens extras de graca: { id: 0 (sempre) | n (primeiros n meses) }
  var KORC = "svOrcamento1";
  // DONO = cliente para quem o orçamento foi montado ({ cnpj, nome }); vazio enquanto nenhum cliente foi consultado
  var DONO = { cnpj: "", nome: "" };
  try { var svo = JSON.parse(localStorage.getItem(KORC) || "null"); if (svo) { q = svo.q || {}; EX = svo.EX || {}; GR = svo.GR || {}; if (svo.PRZ) PRZ = svo.PRZ; if (svo.DONO) DONO = svo.DONO; } } catch (e) { }
  function salvaOrc() { try { localStorage.setItem(KORC, JSON.stringify({ q: q, EX: EX, GR: GR, PRZ: PRZ, DONO: DONO })); } catch (e) { } }
  function setPrazo(z) { if (z === 12 || z === 24 || z === 36) { PRZ = z; salvaOrc(); if (palco.classList.contains("ofe-on")) montar(); } }
  function cheioOrc(p) { return vz(p, PRZ) || dep(p); }
  function limpar() { q = {}; EX = {}; GR = {}; PRZ = 12; grId = ""; DONO = { cnpj: "", nome: "" }; salvaOrc(); if (palco.classList.contains("ofe-on")) montar(); }
  function temOrc() { return Object.keys(q).some(function (k) { return q[k] > 0; }) || Object.keys(EX).some(function (k) { return EX[k] > 0; }); }
  // o orçamento montado sem cliente fica do primeiro cliente consultado
  function clienteAtual() { var v = VENDA && VENDA(), c = v && v.estado().cliente; return c && c.ok ? { cnpj: c.cnpj, nome: c.razao } : null; }
  function marcaDono() { if (DONO.cnpj || !temOrc()) return; var c = clienteAtual(); if (c) { DONO = c; salvaOrc(); } }
  function itemPreco(id) { return +COMP.itens[id] || 0; }
  // desconto geral: o do pacote de planos escolhido; sem planos, a media dos planos
  function pctGeral() {
    var d = 0, p6 = 0, n = 0;
    PLANOS.forEach(function (p) { var k = q[p.id] || 0; d += dep(p) * k; p6 += pr(p) * k; n += k; });
    if (n && d) return 1 - p6 / d;
    return PLANOS.reduce(function (t, p) { return t + (1 - pr(p) / dep(p)); }, 0) / PLANOS.length;
  }
  function nAntenas() { return PLANOS.reduce(function (t, p) { return t + (q[p.id] || 0); }, 0); }
  function limProj() { return VENDA() ? +VENDA().config().limiteProjeto || 0 : 99; }
  function extrasLista() { return ITENS.filter(function (it) { return EX[it.id] > 0; }); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function gratisMes(id, k) { var g = GR[id]; return g !== undefined && (g === 0 || k <= g); }
  // total mensal no mes k (1 = primeiro mes): planos e extras, com a promocao nos 6 primeiros meses e os itens gratis
  function mesTotal(k) {
    var pg = pctGeral(), t = 0;
    PLANOS.forEach(function (p) { t += (k <= PROMO ? pr(p) : cheioOrc(p)) * (q[p.id] || 0); });
    extrasLista().forEach(function (it) { if (gratisMes(it.id, k)) return; var c = itemPreco(it.id); t += (k <= PROMO ? c * (1 - pg) : c) * EX[it.id]; });
    return r2(t);
  }
  // fases de cobranca: [{ de, ate (null = sem fim), total }]
  function cronograma() {
    var bp = [1, PROMO + 1];
    extrasLista().forEach(function (it) { if (GR[it.id] > 0) bp.push(GR[it.id] + 1); });
    bp = bp.filter(function (x, i) { return bp.indexOf(x) === i; }).sort(function (a, b) { return a - b; });
    var f = bp.map(function (s0, i) { return { de: s0, ate: i + 1 < bp.length ? bp[i + 1] - 1 : null, total: mesTotal(s0) }; }), o = [];
    f.forEach(function (x) { var u = o[o.length - 1]; if (u && Math.abs(u.total - x.total) < 0.005) u.ate = x.ate; else o.push(x); });
    return o;
  }
  function calc() {
    var de = 0, n = 0;
    PLANOS.forEach(function (p) { var k = q[p.id] || 0; de += cheioOrc(p) * k; n += k; });
    extrasLista().forEach(function (it) { var k = EX[it.id]; if (GR[it.id] !== 0) de += itemPreco(it.id) * k; n += k; });
    return { de: de, por: mesTotal(1), n: n };
  }
  // dados do orcamento, para a proposta usar depois
  function orcamento() {
    var pg = pctGeral(), t = calc();
    return {
      prazo: PRZ, desconto: pg, totalPromo: t.por, totalCheio: mesTotal(PROMO + 1), mesesPromo: PROMO, cron: cronograma(),
      planos: PLANOS.filter(function (p) { return q[p.id] > 0; }).map(function (p) { return { id: p.id, g: p.g, nome: p.nome, nivel: p.nivel, gb: p.gb, qtd: q[p.id], unitPromo: PROMO ? pr(p) : cheioOrc(p), unitCheio: cheioOrc(p) }; }),
      extras: extrasLista().map(function (it) { var c = itemPreco(it.id); return { id: it.id, nome: it.nome, qtd: EX[it.id], unitPromo: r2(c * (1 - pg)), unitCheio: c, gratis: GR[it.id] === undefined ? null : GR[it.id] }; })
    };
  }
  function lista() {
    var h = "";
    PLANOS.forEach(function (p) { var k = q[p.id] || 0, u = PROMO ? pr(p) : cheioOrc(p); if (k) h += '<div class="ofe-ln" title="' + k + " × " + brl(u) + '"><span>' + k + "× " + p.nome + " " + p.nivel + "</span><em>" + brl(u * k) + "</em></div>"; });
    var pg = pctGeral();
    extrasLista().forEach(function (it) { var k = EX[it.id], u = itemPreco(it.id) * (1 - pg), g = GR[it.id]; h += '<div class="ofe-ln ex' + (g !== undefined ? " gr" : "") + '" title="' + k + " × " + brl(u) + '"><span>+ ' + k + "× " + it.nome.replace(/ \(.*\)/, "") + "</span><em>" + (g === undefined ? brl(u * k) : g === 0 ? "GRÁTIS" : "GRÁTIS " + g + " m") + "</em></div>"; });
    return h || '<div class="ofe-vz">Toque em + nos planos para montar o orçamento do cliente.</div>';
  }
  function fasesHtml() {
    if (!extrasLista().some(function (it) { return GR[it.id] !== undefined; })) return "";
    return '<div class="ofe-fs"><b>Cobrança mês a mês</b>' + cronograma().map(function (f) { return "<div><span>" + (f.ate ? (f.de === f.ate ? "Mês " + f.de : "Meses " + f.de + " a " + f.ate) : "A partir do mês " + f.de) + "</span><em>" + brl(f.total) + "</em></div>"; }).join("") + "</div>";
  }
  function lado() {
    var t = calc(), eco = t.de - t.por;
    if (!PROMO) return lista() + (t.n ? '<div class="ofe-tot"><div class="de">Total mensal · ' + PRZ + ' meses</div><div class="por">' + brl(t.por) + "<small> /mês</small></div></div>" + fasesHtml() : "");
    var seta = '<svg class="ofe-seta" viewBox="0 0 48 24" aria-hidden="true"><path d="M2 12h38M28 3l12 9-12 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return lista() + (t.n ? '<div class="ofe-tot"><div class="de">De <s>' + brl(t.de) + '</s> por mês</div><div class="por">' + brl(t.por) + "<small> /mês</small></div></div>" +
      '<div class="ofe-ks"><div class="ofe-k a"><span>Você economiza por mês</span><b>' + brl(eco) + '</b><em>−' + p1((1 - t.por / t.de) * 100) + '% no pacote</em></div>' +
      '<div class="ofe-k b"><span>Economia nos ' + PROMO + ' primeiros meses</span><b>' + brl(eco * PROMO) + '</b></div>' +
      '<div class="ofe-k c"><span>No 7º mês volta a</span><div class="x"><s>' + brl(t.por) + "</s>" + seta + "<b>" + brl(mesTotal(PROMO + 1)) + '<small>/mês</small></b></div></div></div>' + fasesHtml() +
      '' : "");
  }
  function maxPct6() { return Math.max.apply(null, [0].concat(PLANOS.filter(function (p) { return p.tab[6] && p.tab[12]; }).map(function (p) { return (1 - p.tab[6] / dep(p)) * 100; }))); }
  function atualizar() {
    raiz.querySelectorAll(".ofe-pl").forEach(function (el) {
      var p = PLANOS.filter(function (x) { return x.id === el.dataset.p; })[0], po = el.querySelector(".ofe-por"), pc = el.querySelector(".ofe-pct");
      if (po) po.firstChild.nodeValue = brl(PROMO ? pr(p) : cheioOrc(p)); if (pc) pc.textContent = "−" + pcv(p) + "%";
    });
    document.getElementById("ofeRes").innerHTML = lado();
    var sv2 = document.getElementById("ofeSlv"); if (sv2) sv2.textContent = "−" + p1(maxPct()) + "%";
    var m = raiz.querySelector(".ofe-sel b"); if (m) m.textContent = Math.round(maxPct()) + "%";
  }
  function colunas(corpo) {
    var h = '<div class="ofe-cols">';
    GRUPOS.forEach(function (g) {
      h += '<div class="ofe-col"><h2><i>' + g.n + "</i>" + g.nome + "</h2>";
      PLANOS.filter(function (p) { return p.g === g.n; }).forEach(function (p) { h += corpo(p); });
      if (g.inc) h += '<div class="ofe-inc">' + g.inc + "</div>";
      h += "</div>";
    });
    return h + "</div>";
  }
  var ICONES = {
    1: '<svg viewBox="0 0 24 24"><path d="M3.5 14.5l1.8-5.2A2 2 0 0 1 7.2 8h9.6a2 2 0 0 1 1.9 1.3l1.8 5.2V19h-2.2v-1.6H5.7V19H3.5z"/><circle cx="7.6" cy="14" r="1.3" fill="#2a8a8e"/><circle cx="16.4" cy="14" r="1.3" fill="#2a8a8e"/></svg>',
    2: '<svg viewBox="0 0 24 24"><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7h3.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9A1.5 1.5 0 0 1 5.5 7zm1.8 0h2.4V5.8h-2.4z"/></svg>',
    3: '<svg viewBox="0 0 24 24"><path d="M12 3.5l9 7.3-1.3 1.5L18 11v8.5h-4.5V14h-3v5.5H6V11l-1.7 1.3L3 10.8z"/></svg>'
  };
  function telaTabela() {
    var promo = PROMO && PZ === 6;
    var h = '<div class="ofe-pz t3"><div class="ofe-seg">' + PRAZOS.filter(function (z) { return PROMO || z !== 6; }).map(function (z) { return '<button data-z="' + z + '" class="' + (z === PZ ? "on" : "") + '"><b>' + z + '</b> meses' + (z === 6 ? "<small>PROMOÇÃO</small>" : "") + "</button>"; }).join("") +
      '</div>' + ledHtml() + '</div>';
    if (promo) h += '<div class="ofe-promo"><span class="ofe-tag">Promoção</span><b>O CHEFE PIROU!!! Preço promocional nos 6 primeiros meses</b><em>ATÉ ' + Math.round(maxPct6()) + '% OFF</em></div>';
    h += '<div class="ofe-t3g">';
    GRUPOS.forEach(function (g) {
      h += '<div class="ofe-t3c"><div class="ofe-t3h"><span class="ic">' + ICONES[g.n] + '</span><b>' + g.nome + "</b>" + (g.inc ? "<small>" + g.inc.replace("Incluso ", "") + " inclusos</small>" : "<small>sem acessórios extras</small>") + "</div>";
      PLANOS.filter(function (p) { return p.g === g.n; }).forEach(function (p) {
        var v = vz(p, PZ), gb = p.gb.toLocaleString("pt-BR"), tem = promo && v != null && p.tab[12];
        h += '<div class="ofe-t3p' + (tem ? " pr" : "") + '"><div class="gb"><b>' + gb + "</b><span>GB</span></div><div class=\"it\">" +
          '<div class="nv"><span>' + p.nivel + "</span>" + (tem ? '<em>−' + p1((1 - v / dep(p)) * 100) + "%</em>" : "") + "</div>" +
          (tem ? '<div class="de">de <s>' + brl(dep(p)) + "</s></div>" : "") +
          '<div class="pv">' + (v == null ? "A definir" : brl(v)) + (v == null ? "" : "<small> /mês</small>") + "</div>" +
          '<div class="rd">Acompanha manual de instalação' + (tem ? " · 7º mês: " + brl(dep(p)) : "") + "</div></div></div>";
      });
      h += "</div>";
    });
    return h + "</div>";
  }
  var FOTOS = { 1: "veicular", 2: "portatil", 3: "fixa" };
  function limHtml() {
    var cf = VENDA() ? VENDA().config() : null; if (!cf) return "";
    return '<div class="ofe-lim"><b>Regras da venda</b><label>Limite de antenas <small>(acima = projeto)</small><input data-lim="p" inputmode="numeric" value="' + (+cf.limiteProjeto || 0) + '"></label><label>Desconto máx. do consultor <small>(0 = sem)</small><input data-lim="d" inputmode="decimal" value="' + String(+cf.limiteDesconto || 0).replace(".", ",") + '"> %</label><label>Desconto da promoção <small>(6 meses)</small><input data-d="6" inputmode="decimal" value="' + String(DESC[6] || 0).replace(".", ",") + '"> %</label></div>';
  }
  function telaComp() {
    var h = '<div class="ofe-hbar">' + botaoHist() + '</div><div class="ofe-cq"><div class="ofe-ci"><h2><i>1</i>Valor de cada item <small>(por mês)</small></h2>';
    ITENS.forEach(function (it) { h += '<label class="ofe-cl"><span>' + it.nome + '</span><input data-c="i.' + it.id + '" inputmode="decimal" placeholder="R$ 0,00" value="' + (COMP.itens[it.id] ? brl(COMP.itens[it.id]) : "") + '"></label>'; });
    h += '</div><div class="ofe-cg"><h2 class="ofe-ch"><i>2</i>Composição de cada plano <small>= itens do kit + franquia</small>' + limHtml() + '</h2>';
    GRUPOS.forEach(function (g) {
      var kv = KITV[g.n] || 0;
      h += '<div class="ofe-cgr"><div class="ofe-cgt"><button class="kb' + (kv ? " on" : "") + '" data-kitb="' + g.n + '" title="Marcar os itens padrão do kit e escolher se acrescenta outros">Kit ' + g.nome.toLowerCase() + '</button><button class="ks" data-kit="' + g.n + '" title="Ver o que tem no kit">Kit: ' + brl(kitSoma(g.n)) + ' ▸</button></div><div class="ofe-chips">' +
        ITENS.map(function (it) { var on = kv && (COMP.kit[g.n] || []).indexOf(it.id) > -1, pd = ehPadrao(g.n, it.id), livre = kv === 2 && !pd; return '<button class="' + (on ? "on" : "") + (kv && pd ? " pd" : "") + '" data-chip="' + g.n + "." + it.id + '"' + (livre ? "" : " disabled") + (kv && pd ? ' title="Item padrão do kit: não pode ser desmarcado"' : "") + '>' + it.nome.replace(" (software no celular)", "").replace(" (fixação no carro)", "").replace("Suporte de instalação de parede", "Suporte de parede").replace("Antena satelital ", "Antena ") + "</button>"; }).join("") + "</div>";
      h += '<div class="ofe-cbody"><div class="ofe-crows">';
      PLANOS.filter(function (p) { return p.g === g.n; }).forEach(function (p) {
        var t = totalComp(p);
        h += '<div class="ofe-cp"><span class="n"><b>' + p.nome + "</b> " + p.nivel + '</span><span class="gb">' + p.gb.toLocaleString("pt-BR") + ' GB</span><label>Franquia <input data-c="f.' + p.id + '" inputmode="decimal" placeholder="R$ 0,00" value="' + (COMP.fr[p.id] ? brl(COMP.fr[p.id]) : "") + '"></label>' +
          '<span class="pl">+ kit ' + brl(kitSoma(g.n)) + '</span><span class="tt' + (t > 0 ? "" : " v") + '">' + (t > 0 ? brl(t) : "não composto") + "</span></div>";
      });
      h += '</div><div class="ph"><img src="/satelital/produtos/' + FOTOS[g.n] + '.webp" alt="" onerror="this.style.display=\'none\'"></div></div></div>';
    });
    return h + '<div class="ofe-cn">O total de cada plano vira o preço de <b>12 meses</b> na Tabela de preços, nos Valores e no Chefe Pirou. Plano com total zerado continua com o valor digitado em Valores.</div></div></div>';
  }
  function telaValores() {
    var cab = function (z, tit, sub, cls) { return '<div class="ofe-vh ' + cls + '"><b>' + tit + "</b><small>" + sub + "</small>" + ((z === 12 || z === 24 || z === 36) ? '<label>desconto <input data-d="' + z + '" inputmode="decimal" placeholder="0" value="' + String(DESC[z] || 0).replace(".", ",") + '"> %</label>' : "") + "</div>"; };
    var h = '<div class="ofe-hbar">' + campoPromo() + botaoHist() + '</div><div class="ofe-vq"><div class="ofe-vr cab"><div class="ofe-vh pl"><b>Plano</b><small>franquia</small></div>' +
      cab(6, "6 meses", "★ PROMOÇÃO · " + p1(DESC[6] || 0).replace(",0", "") + "% sobre o de 12", "promo") + cab(12, "12 meses", "Tabela cheia · valor do 7º mês (com o ajuste)", "") + cab(24, "24 meses", "desconto sobre o de 12", "") + cab(36, "36 meses", "desconto sobre o de 12", "") +
      '<div class="ofe-vh"><b>Promoção</b><small>6 meses × 12</small></div></div>';
    GRUPOS.forEach(function (g) {
      var ps = PLANOS.filter(function (p) { return p.g === g.n; });
      h += '<div class="ofe-vg" style="flex:' + ps.length + '"><div class="ofe-vgt"><i>' + g.n + "</i>" + g.nome + (g.inc ? "<small>" + g.inc + "</small>" : "") + "</div>";
      ps.forEach(function (p) {
        h += '<div class="ofe-vr"><div class="ofe-vn2"><b>' + p.nome + " <span>" + p.nivel + "</span></b><em>" + p.gb.toLocaleString("pt-BR") + " GB</em></div>" +
          PRAZOS.map(function (z) { var x = p.tab[z]; return '<div class="ofe-vc' + (z === 6 ? " promo" : "") + '"><input data-e="' + p.id + "." + z + '"' + (z === 12 && p.fromComp ? ' readonly title="Calculado na Composição de preços"' : z === 6 && p.tab[12] ? ' readonly title="Calculado pelo Desconto da promoção (Composição › Regras da venda)"' : "") + ' value="' + (x == null ? "" : brl(x)) + '" inputmode="decimal" placeholder="R$ 0,00"></div>'; }).join("") +
          '<div class="ofe-vc pc">' + (p.tab[6] && p.tab[12] ? "<span>−" + p1((1 - p.tab[6] / dep(p)) * 100) + "%</span>" : "—") + "</div></div>";
      });
      h += "</div>";
    });
    h += '<div class="ofe-vrod">' + (DESC[36] <= DESC[24] && DESC[24] > 0 ? "Atenção: o desconto de 36 meses deveria ser maior que o de 24." : "Digite o % de desconto de 24 e 36 meses e os valores são calculados a partir dos 12 meses. Quanto maior o prazo, maior o desconto. O preço da promoção (6 meses) sai do Desconto da promoção, nas Regras da venda da Composição.") + "</div></div>";
    return h;
  }
  function telaChefe() {
    // promoção encerrada: a mesma tela monta o orçamento com o preço normal do prazo escolhido
    var hero = PROMO ? '<div class="ofe-hero"><div><span class="ofe-tag">Ofertas internet satélite · até ' + fimLongo() + '</span><h1>O CHEFE PIROU!!!</h1><p>Oferta válida nos 6 primeiros meses! No 7º mês volta ao valor de 12 meses.</p></div>' +
      ledHtml() + '<div class="ofe-sel"><small>ECONOMIZE ATÉ</small><b>' + Math.round(maxPct()) + '%</b><span>nos 6 primeiros meses</span></div></div>'
      : '<div class="ofe-hero fim"><div><span class="ofe-tag">Promoção encerrada em ' + fimBr() + '</span><h1>ORÇAMENTO</h1><p>Preço normal do prazo escolhido no orçamento.</p></div>' + ledHtml() + "</div>";
    return hero +
      '<div class="ofe-main chefe">' + colunas(function (p) {
        var k = q[p.id] || 0;
        var precos = PROMO ? '<div class="ofe-r2"><div class="ofe-dv"><small>12 meses</small><div class="ofe-de">' + brl(dep(p)) + '</div></div><svg class="ofe-seta" viewBox="0 0 48 24" aria-hidden="true"><path d="M2 12h38M28 3l12 9-12 9" fill="none" stroke="#2a8a8e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><div class="ofe-dv"><small>6 primeiros meses</small><div class="ofe-por">' + brl(pr(p)) + '<small> /mês</small></div></div></div>'
          : '<div class="ofe-r2"><div class="ofe-dv"><small>' + PRZ + ' meses</small><div class="ofe-por">' + brl(cheioOrc(p)) + '<small> /mês</small></div></div></div>';
        return '<div class="ofe-pl' + (k ? " on" : "") + '" data-p="' + p.id + '">' + (PROMO ? '<span class="ofe-pct">−' + pcv(p) + "%</span>" : "") + '<div class="ofe-r1"><h3>' + p.nome.toUpperCase() + " <span>" + p.nivel + '</span></h3><div class="ofe-fr">' + p.gb.toLocaleString("pt-BR") + " GB</div></div>" + precos +
          '<div class="ofe-st"><button data-m="' + p.id + '" aria-label="Menos">−</button><b>' + k + '</b><button class="mais" data-a="' + p.id + '" aria-label="Mais">+</button><span class="ofe-inst"><b>Acompanha manual de instalação</b></span></div></div>';
      }) +
      '<aside class="ofe-side"><h2 class="ofe-orc">ORÇAMENTO</h2><button class="ofe-exb" data-ex="1">+ Itens extras' + (extrasLista().length ? " (" + extrasLista().length + ")" : "") + '</button>' + '<div class="ofe-pzc"><span>Prazo do contrato</span>' + [12, 24, 36].map(function (z) { return '<button data-prz="' + z + '" class="' + (z === PRZ ? "on" : "") + '">' + z + "</button>"; }).join("") + "<span>meses</span></div>" + (calc().n ? (nAntenas() > limProj() ? '<div class="ofe-pj">Acima de ' + limProj() + ' antenas: esta venda é tratada como projeto dentro da empresa. A proposta não é gerada aqui.</div>' : '<button class="ofe-go" data-prop="1">Orçamento pronto: elaborar proposta ›</button>') + '<button class="ofe-zr top" data-l="1">Limpar orçamento</button>' : "") + '<div id="ofeRes">' + lado() + "</div></aside></div>";
  }
  function origem() {
    if (palco.classList.contains("svf-on")) return "à proposta";
    if (palco.classList.contains("svp-on")) return "à apresentação";
    var p = palco.querySelector(".sat-painel"), f = p && p.getAttribute("data-fase");
    return f && f !== "busca" ? "ao cliente" : "ao mapa";
  }
  var vi = 0, vanAberto = false;
  // letreiro: "Por que a Metodo?" fixo e as vantagens passando em pontinhos, como painel de LED
  function ledHtml() {
    return '<div class="ofe-led"><button class="pq" data-van="1" title="Ver todas as vantagens">Por que a Método?</button><div class="ofe-ledp"><div class="faixa"><b class="t"></b><span class="d"></span></div></div></div>';
  }
  // Letreiro: entra, para, pisca 5 vezes em vermelho, volta ao verde e sai; depois vem o proximo.
  var ledI = -1, ledFase = 0, ledT = 0;
  function ledPasso() {
    var fx = palco.querySelectorAll(".ofe-ledp .faixa");
    if (vivo === false) return; if (!fx.length || !palco.classList.contains("ofe-on") || vanAberto) { ledT = setTimeout(ledPasso, 700); return; }
    var esp = 600;
    if (ledFase === 0) {
      ledI = (ledI + 1) % BENEFICIOS.length; var b = BENEFICIOS[ledI];
      fx.forEach(function (f) { f.className = "faixa"; f.firstChild.textContent = (ledI + 1) + " · " + b[0].toUpperCase(); f.lastChild.textContent = b[1]; void f.offsetWidth; f.classList.add("entra"); });
      ledFase = 1; esp = 900;
    } else if (ledFase === 1) {
      fx.forEach(function (f) { f.classList.remove("entra"); f.classList.add("para", "pisca"); }); ledFase = 2; esp = 3300;
    } else if (ledFase === 2) {
      fx.forEach(function (f) { f.classList.remove("pisca"); f.classList.add("sai"); }); ledFase = 3; esp = 800;
    } else { ledFase = 0; esp = 150; }
    ledT = setTimeout(ledPasso, esp);
  }
  function vantagem(i) { var b = BENEFICIOS[i]; return '<i>' + (i + 1) + "</i><span><b>" + b[0] + "</b> " + b[1] + "</span>"; }
  function pontos(i) { return BENEFICIOS.map(function (b, k) { return '<u class="' + (k === i ? "on" : "") + '"></u>'; }).join(""); }
  function janelaVantagens() {
    return '<div class="ofe-mk" data-vanx="1"><div class="ofe-mkc ex van"><button class="ofe-mkx" data-vanx="1" aria-label="Fechar">✕</button><h3>Tudo isso junto, em uma só oferta</h3><div class="ofe-bg">' +
      BENEFICIOS.map(function (b, i) { return "<div><i>" + (i + 1) + "</i><span><b>" + b[0] + "</b>" + b[1] + "</span></div>"; }).join("") + '</div><button class="ofe-ok" data-vanx="1">Fechar</button></div></div>';
  }
  function janelaKit() {
    var g = GRUPOS.filter(function (x) { return x.n === kitAberto; })[0]; if (!g) return "";
    var ids = COMP.kit[g.n] || [], h = '<div class="ofe-mk" data-kitx="1"><div class="ofe-mkc"><button class="ofe-mkx" data-kitx="1" aria-label="Fechar">✕</button><h3>Kit ' + g.nome[0] + g.nome.slice(1).toLowerCase() + '</h3><p>O que vem no kit:</p><ul>';
    ITENS.filter(function (it) { return ids.indexOf(it.id) > -1; }).forEach(function (it) { h += "<li><span>" + it.nome + "</span><b>" + brl(+COMP.itens[it.id] || 0) + "</b></li>"; });
    if (!ids.length) h += "<li><span>Nenhum item selecionado</span></li>";
    h += '</ul><div class="tt"><span>Total do kit</span><b>' + brl(kitSoma(g.n)) + '</b></div>' + (g.inc ? "<small>" + g.inc + "</small>" : "") + "<small>Telefone e Webex não fazem parte do kit.</small></div></div>";
    return h;
  }
  function janelaKitPerg() {
    var g = GRUPOS.filter(function (x) { return x.n === kitPerg; })[0]; if (!g) return "";
    var h = '<div class="ofe-mk" data-kpx="1"><div class="ofe-mkc"><button class="ofe-mkx" data-kpx="1" aria-label="Fechar">✕</button><h3>Kit ' + g.nome.toLowerCase() + '</h3><p>Itens padrão marcados:</p><ul>';
    ITENS.filter(function (it) { return ehPadrao(g.n, it.id); }).forEach(function (it) { h += "<li><span>" + it.nome + "</span><b>" + brl(+COMP.itens[it.id] || 0) + "</b></li>"; });
    h += '</ul><div class="tt"><span>Total do kit</span><b>' + brl(kitSoma(g.n)) + '</b></div><p class="ofe-kq">Deseja acrescentar outro item ao kit?</p><div class="ofe-kqb"><button class="ofe-ok sec" data-kpn="1">Não</button><button class="ofe-ok" data-kps="1">Sim, acrescentar</button></div></div></div>';
    return h;
  }
  function janelaExtras() {
    var pg = pctGeral(), h = '<div class="ofe-mk" data-exx="1"><div class="ofe-mkc ex"><button class="ofe-mkx" data-exx="1" aria-label="Fechar">✕</button><h3>Itens extras</h3><p>Valor por mês, em comodato.' + (PROMO ? ' Desconto geral de <b>' + p1(pg * 100) + '%</b> já aplicado nos ' + PROMO + ' primeiros meses.' : "") + '</p><ul>';
    ITENS.forEach(function (it) {
      var c = itemPreco(it.id), k = EX[it.id] || 0;
      if (!c && !k) return; // item ainda sem preço (ex.: telefone e Webex) não aparece para o cliente
      h += '<li><span class="nm">' + it.nome + '</span><span class="vl">' + (c ? "<s>" + brl(c) + "</s> <b>" + brl(c * (1 - pg)) + "</b>" : "<i>valor a definir</i>") + '</span><span class="st"><button data-xm="' + it.id + '">−</button><b>' + k + '</b><button class="mais" data-xp="' + it.id + '">+</button></span><button class="gb' + (GR[it.id] !== undefined ? " on" : "") + '" data-gr="' + it.id + '" title="Dar este item de graça">' + (GR[it.id] === undefined ? "Grátis?" : GR[it.id] === 0 ? "Grátis sempre" : "Grátis " + GR[it.id] + " m") + "</button></li>" +
        (grId === it.id ? '<li class="gre"><span>Dar de graça:</span><button data-grs="' + it.id + '">Para sempre</button><span class="n">por <input id="ofeGrN" type="number" min="1" max="60" value="' + (GR[it.id] > 0 ? GR[it.id] : PROMO) + '"> meses</span><button class="mais" data-grn="' + it.id + '">Aplicar</button><button data-grc="' + it.id + '">Cobrar normal</button></li>' : "");
    });
    return h + '</ul><button class="ofe-ok" data-exx="1">Concluir</button></div></div>';
  }

  // ---- Histórico das alterações de preço (migração 025): quem tem a senha muda; fica registrado o antes e o depois ----
  var HIST = { aberto: false, lista: null, msg: "", pedido: false };
  function carregaHist(forcar) {
    if (!opc.historico || (HIST.pedido && !forcar)) return; HIST.pedido = true;
    opc.historico().then(function (l) { HIST.lista = l || []; HIST.msg = ""; if (aba === "val" || aba === "comp") montar(); },
      function (e) { HIST.lista = null; HIST.msg = e && e.semBanco ? "Rode a migração 025 para guardar o histórico." : "Não foi possível ler o histórico agora."; if (aba === "val" || aba === "comp") montar(); });
  }
  function dataHora(t) { var d = new Date(t), z = function (n) { return String(n).padStart(2, "0"); }; return z(d.getDate()) + "/" + z(d.getMonth() + 1) + "/" + d.getFullYear() + " " + z(d.getHours()) + ":" + z(d.getMinutes()); }
  function achata(o, pre, out) {
    out = out || {};
    if (o && typeof o === "object" && !Array.isArray(o)) Object.keys(o).forEach(function (k) { achata(o[k], pre ? pre + "." + k : k, out); });
    else out[pre] = o;
    return out;
  }
  function nomePlano(id) { var p = PLANOS.filter(function (x) { return x.id === id; })[0]; return p ? p.nome + " " + p.nivel : id; }
  function nomeItem(id) { var it = ITENS.filter(function (x) { return x.id === id; })[0]; return it ? it.nome : id; }
  // traduz o caminho gravado para o nome que aparece na tela
  function rotulo(chave, cam) {
    var a = cam.split(".");
    if (chave === "oferta_tabela") return { t: nomePlano(a[0]) + " · " + a[1] + " meses", f: "brl" };
    if (chave === "oferta_desc") return { t: a[0] === "12" ? "Ajuste da tabela cheia (12 meses)" : a[0] === "6" ? "Desconto da promoção (6 meses)" : "Desconto de " + a[0] + " meses", f: "pct" };
    if (chave === "oferta_promo") return { t: "Fim da promoção", f: "data" };
    if (chave === "composicao") {
      if (a[0] === "itens") return { t: "Valor do item: " + nomeItem(a[1]), f: "brl" };
      if (a[0] === "fr") return { t: "Franquia " + nomePlano(a[1]), f: "brl" };
      if (a[0] === "kit") { var g = GRUPOS.filter(function (x) { return String(x.n) === a[1]; })[0]; return { t: "Itens do kit " + (g ? g.nome.toLowerCase() : a[1]), f: "kit" }; }
    }
    if (chave === "config") {
      if (cam === "limiteProjeto") return { t: "Limite de antenas (acima = projeto)", f: "n" };
      if (cam === "limiteDesconto") return { t: "Desconto máximo do consultor", f: "pct" };
      return null; // demais regras antigas não aparecem mais na tela
    }
    return { t: chave + " · " + cam, f: "n" };
  }
  function fmt(v, f) {
    if (v == null || v === "") return "vazio";
    if (f === "brl") return typeof v === "number" ? brl(v) : String(v);
    if (f === "pct") return String(v).replace(".", ",") + "%";
    if (f === "data") return String(v).split("-").reverse().join("/");
    if (f === "kit") return Array.isArray(v) ? v.map(nomeItem).join(", ") || "nenhum" : String(v);
    return String(v);
  }
  function mudancas(h) {
    var A = achata(h.antes || {}), D = achata(h.depois || {}), ks = Object.keys(A).concat(Object.keys(D)).filter(function (k, i, l) { return l.indexOf(k) === i; }), r = [];
    ks.forEach(function (k) {
      if (JSON.stringify(A[k]) === JSON.stringify(D[k])) return;
      var rt = rotulo(h.chave, k); if (!rt) return;
      r.push("<li><span>" + rt.t + "</span><s>" + fmt(A[k], rt.f) + "</s><b>" + fmt(D[k], rt.f) + "</b></li>");
    });
    return r;
  }
  function botaoHist() {
    var l = (HIST.lista || []).filter(function (h) { return mudancas(h).length; });
    return '<button class="ofe-hb" data-hist="1" title="Ver o que mudou nos preços e quando">Histórico de alterações' + (l.length ? " · última em " + dataHora(l[0].em) : HIST.msg ? "" : "") + "</button>" + (HIST.msg && !HIST.lista ? '<small class="ofe-hm">' + HIST.msg + "</small>" : "");
  }
  function janelaHist() {
    var h = '<div class="ofe-mk" data-histx="1"><div class="ofe-mkc ex hist"><button class="ofe-mkx" data-histx="1" aria-label="Fechar">✕</button><h3>Histórico de alterações de preço</h3><p>Cada mudança feita na Composição, nos Valores e nas regras, com o valor de antes e o de depois.</p>';
    if (!HIST.lista) return h + "<p>" + (HIST.msg || "Carregando...") + '</p><button class="ofe-ok" data-histx="1">Fechar</button></div></div>';
    var ents = HIST.lista.map(function (x) { return { em: x.em, m: mudancas(x) }; }).filter(function (x) { return x.m.length; });
    if (!ents.length) h += "<p>Nenhuma alteração registrada ainda.</p>";
    ents.slice(0, 40).forEach(function (x) { h += '<div class="ofe-hi"><b>' + dataHora(x.em) + "</b><ul>" + x.m.slice(0, 8).join("") + (x.m.length > 8 ? "<li><span>e mais " + (x.m.length - 8) + " valores recalculados</span></li>" : "") + "</ul></div>"; });
    return h + '<button class="ofe-ok" data-histx="1">Fechar</button></div></div>';
  }
  function campoPromo() {
    return '<div class="ofe-pfim"><b>Promoção O Chefe Pirou</b> válida até <input type="date" data-pf="1" value="' + PROMO_FIM + '"><small>' + (PROMO ? "Depois desta data a promoção some sozinha da tabela e do orçamento." : "Encerrada: a tabela e o orçamento usam o preço normal.") + "</small></div>";
  }
  function montar() {
    marcaDono(); salvaOrc();
    var h = '<div class="ofe-bar"><button class="ab volta" data-f="1" title="Voltar (Esc)">‹ Voltar ' + origem() + '</button><button class="ab' + (aba === "tab" ? " on" : "") + '" data-t="tab">Tabela de preços</button><button class="ab' + (aba === "chefe" ? " on" : "") + '" data-t="chefe">' + (PROMO ? "O Chefe Pirou!" : "Orçamento") + '</button><span class="sp"></span>' +
      '<button class="ic fs" data-fs="1" title="Tela cheia" aria-label="Tela cheia">⛶</button><button class="ic" data-f="1" aria-label="Fechar">✕</button></div>' +
      '<div class="ofe-corpo">' + (aba === "tab" ? telaTabela() : aba === "val" ? telaValores() : aba === "comp" ? telaComp() : telaChefe()) + "</div>" +
      "";
    if (aba === "val" || aba === "comp") carregaHist(); else HIST.aberto = false;
    raiz.dataset.aba = aba; raiz.innerHTML = h + ((aba === "val" || aba === "comp") && HIST.aberto ? janelaHist() : "") + (aba === "comp" ? janelaKit() + janelaKitPerg() : "") + ((aba === "chefe" || aba === "tab") && vanAberto ? janelaVantagens() : "") + (aba === "chefe" && exAberto ? janelaExtras() : "");
  }
  function abrir(a) { if (a) aba = a; montar(); palco.classList.add("ofe-on"); raiz.scrollTop = 0; }
  function fechar() { kitAberto = 0; kitPerg = 0; KITV = {}; exAberto = false; vanAberto = false; var estava = palco.classList.contains("ofe-on"); palco.classList.remove("ofe-on"); if (estava) palco.dispatchEvent(new Event("sv-ofe-fechou")); if (opc.aoMudar) opc.aoMudar(); }
  function telaCheia() { if (document.fullscreenElement) document.exitFullscreen(); else palco.requestFullscreen && palco.requestFullscreen(); }
  function iniciar() {
    raiz = document.createElement("div"); raiz.id = "ofe"; palco.appendChild(raiz);
    raiz.addEventListener("click", function (e) {
      var d = e.target.closest("[data-t],[data-z],[data-l],[data-a],[data-m],[data-f],[data-fs],[data-chip],[data-kit],[data-kitx],[data-kitb],[data-kps],[data-kpn],[data-kpx],[data-ex],[data-exx],[data-xp],[data-xm],[data-prz],[data-prop],[data-gr],[data-grs],[data-grn],[data-grc],[data-van],[data-vanx],[data-hist],[data-histx]"); if (!d) return;
      var s = d.dataset;
      if (s.hist) { HIST.aberto = true; carregaHist(true); return montar(); }
      if (s.histx) { if (e.target === d || d.classList.contains("ofe-ok") || d.classList.contains("ofe-mkx")) { HIST.aberto = false; return montar(); } return; }
      if (s.van) { vanAberto = true; return montar(); }
      if (s.vanx) { if (e.target === d || d.classList.contains("ofe-ok") || d.classList.contains("ofe-mkx")) { vanAberto = false; return montar(); } return; }
      if (s.ex) { exAberto = true; return montar(); }
      if (s.exx) { if (e.target === d || d.classList.contains("ofe-ok") || d.classList.contains("ofe-mkx")) { exAberto = false; grId = ""; return montar(); } return; }
      if (s.prz) return setPrazo(+s.prz);
      if (s.prop) { fechar(); if (VENDA()) VENDA().elaborarProposta(); return; }
      if (s.gr) { grId = grId === s.gr ? "" : s.gr; return montar(); }
      if (s.grs) { GR[s.grs] = 0; grId = ""; return montar(); }
      if (s.grn) { var nm = Math.max(1, Math.min(60, Math.floor(+(document.getElementById("ofeGrN") || {}).value || PROMO))); GR[s.grn] = nm; grId = ""; return montar(); }
      if (s.grc) { delete GR[s.grc]; grId = ""; return montar(); }
      if (s.xp || s.xm) { var xi = s.xp || s.xm; EX[xi] = Math.max(0, Math.min(99, (EX[xi] || 0) + (s.xp ? 1 : -1))); return montar(); }
      if (s.kitb) { var kg = +s.kitb; if (!KITV[kg]) KITV[kg] = 1; kitPerg = kg; return montar(); }
      if (s.kps) { KITV[kitPerg] = 2; kitPerg = 0; return montar(); }
      if (s.kpn) { KITV[kitPerg] = 1; kitPerg = 0; return montar(); }
      if (s.kpx) { if (e.target === d || d.classList.contains("ofe-mkx")) { kitPerg = 0; return montar(); } return; }
      if (s.kit) { kitAberto = +s.kit; return montar(); }
      if (s.kitx) { if (e.target === d) { kitAberto = 0; return montar(); } return; }
      if (s.chip) { var cp = s.chip.split("."); if (KITV[cp[0]] !== 2 || ehPadrao(+cp[0], cp[1])) return; var kt = COMP.kit[cp[0]] || (COMP.kit[cp[0]] = []), ix = kt.indexOf(cp[1]); if (ix > -1) kt.splice(ix, 1); else kt.push(cp[1]); recalcComp(); recalc(); guardarComp(); guardar(); return montar(); }
      if (s.f) return fechar();
      if (s.fs) return telaCheia();
      if (s.ed) { edit = !edit; return montar(); }
      if (edit && e.target.tagName === "INPUT") return;
      if (s.t) { aba = s.t; kitAberto = 0; kitPerg = 0; exAberto = false; vanAberto = false; return montar(); }
      if (s.z) { PZ = +s.z; return montar(); }
      if (s.l) return limpar();
      var id = s.a || s.m; if (!id) return;
      q[id] = Math.max(0, Math.min(99, (q[id] || 0) + (s.a ? 1 : -1)));
      var sc = raiz.scrollTop; montar(); raiz.scrollTop = sc;
    });
    raiz.addEventListener("focusin", function (e) { if (e.target.tagName === "INPUT" && e.target.type !== "range") setTimeout(function () { try { e.target.select(); } catch (x) { /* ignora */ } }, 0); });
    var prox = "";
    function chave(n) { return n && n.dataset ? (n.dataset.e ? '[data-e="' + n.dataset.e + '"]' : n.dataset.d ? '[data-d="' + n.dataset.d + '"]' : n.dataset.c ? '[data-c="' + n.dataset.c + '"]' : "") : ""; }
    raiz.addEventListener("mousedown", function (e) { prox = chave(e.target); });
    raiz.addEventListener("keydown", function (e) {
      if (e.key !== "Tab" && e.key !== "Enter") return; var l = Array.prototype.slice.call(raiz.querySelectorAll("[data-d],[data-e],[data-c]")), i = l.indexOf(e.target);
      if (i < 0) return; var n = l[i + (e.shiftKey && e.key === "Tab" ? -1 : 1)]; prox = chave(n); if (e.key === "Enter") { e.preventDefault(); e.target.blur(); if (n) { var k = prox; setTimeout(function () { var x = raiz.querySelector(k); if (x) { x.focus(); x.select(); } }, 0); } }
    });
    raiz.addEventListener("change", function (e) {
      var ak = prox;
      var refoca = function () { if (!ak) return; var n = raiz.querySelector(ak); if (n) { n.focus(); n.select(); } };
      if (e.target.dataset && e.target.dataset.pf) { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { PROMO_FIM = e.target.value; ARM.set("oferta_promo", { fim: PROMO_FIM }); revePromo(); HIST.pedido = false; } return montar(); }
      if (e.target.dataset && e.target.dataset.lim) { var cf2 = VENDA().config(), vv = Math.max(0, num(e.target.value) || 0); VENDA().setLimites(e.target.dataset.lim === "p" ? Math.floor(vv) : cf2.limiteProjeto, e.target.dataset.lim === "d" ? Math.min(vv, 99) : cf2.limiteDesconto); montar(); return refoca(); }
      if (e.target.dataset && e.target.dataset.d) { var dv = num(e.target.value) || 0, dz = +e.target.dataset.d; if (dz === 6 && (dv < 0 || dv > 90)) { montar(); return refoca(); } DESC[dz] = dz === 6 ? dv : Math.abs(dv) < 100 ? dv : 0; recalc(); guardar(); montar(); return refoca(); }
      if (e.target.dataset && e.target.dataset.c) { var ac = e.target.dataset.c.split("."), cv = num(e.target.value) || 0; if (ac[0] === "i") COMP.itens[ac[1]] = cv; else COMP.fr[ac[1]] = cv; recalcComp(); recalc(); guardarComp(); guardar(); montar(); return refoca(); }
      var k = e.target.dataset && e.target.dataset.e; if (!k) return; var a = k.split("."); PLANOS.forEach(function (p) { if (p.id === a[0]) p.tab[+a[1]] = num(e.target.value); });
      recalc();
      guardar(); montar(); return refoca(); });
    raiz.addEventListener("input", function (e) { if (e.target.id === "ofeSld") { T = +e.target.value; atualizar(); } });
    document.addEventListener("keydown", teclaEsc);
    relogio = setInterval(function () {
      var r = document.getElementById("ofeRot"); if (!r || !palco.classList.contains("ofe-on") || vanAberto) return;
      vi = (vi + 1) % BENEFICIOS.length; r.classList.remove("in"); void r.offsetWidth; r.innerHTML = vantagem(vi); r.classList.add("in");
      var d = document.getElementById("ofeDots"); if (d) d.innerHTML = pontos(vi);
    }, 3500);
    ledT = setTimeout(ledPasso, 500);
  }
  var vivo = true, relogio = 0;
  function teclaEsc(e) { if (e.key === "Escape" && !document.fullscreenElement && palco.classList.contains("ofe-on")) { e.preventDefault(); e.stopPropagation(); fechar(); } }
  // Linhas da tabela de precos por produto (Mini X = veicular e portatil; Standard = fixa), sempre os valores atuais da Tabela de precos.
  function linhasProduto(k) {
    var gs = k === "standard" ? [3] : [1, 2];
    return PLANOS.filter(function (p) { return gs.indexOf(p.g) > -1; }).map(function (p) {
      return { grupo: p.g, nome: p.nome + " " + p.nivel, gb: p.gb, v: { 6: p.tab[6] || null, 12: vz(p, 12), 24: p.tab[24] || null, 36: p.tab[36] || null } };
    });
  }
  function aberta() { return palco.classList.contains("ofe-on"); }
  function destruir() { vivo = false; clearTimeout(ledT); clearInterval(relogio); document.removeEventListener("keydown", teclaEsc); palco.classList.remove("ofe-on"); if (raiz && raiz.parentNode) raiz.parentNode.removeChild(raiz); }
  var abrirOrig = abrir; abrir = function (a) { abrirOrig(a); if (opc.aoMudar) opc.aoMudar(); };
  iniciar();
  return { dono: function () { return temOrc() ? DONO : null; }, setDono: function (cnpj, nome) { DONO = { cnpj: cnpj || "", nome: nome || "" }; salvaOrc(); }, promo: function () { return PROMO; }, setPrazo: setPrazo, limpar: limpar, fechar: fechar, linhas: linhasProduto, abrir: function (a) { abrir(a); }, aberta: aberta, aba: function () { return aba; }, planos: PLANOS, orcamento: orcamento, destruir: destruir };
}
