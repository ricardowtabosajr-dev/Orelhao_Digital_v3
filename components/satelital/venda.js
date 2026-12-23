/* Método Satelital: modulo de vendas (trazido do projeto Starlink-Vendas em 20/12/2026).
   Uso: criarVenda(painel, { palco, armazem, oferta, aoMapa, aoMudar, emitirWord, propostas, aprovar }) -> API (com destruir)
   palco = tela do Satelital (apresentacao e formulario abrem dentro dela); armazem = precos e regras no banco (migracao 023);
   emitirWord(dados) registra a proposta no banco, gera o Word no navegador e baixa (lib/satelital/word.js).
   Regra: o que esta na tela e o que vai na proposta. */
import { SV_DADOS } from "./dados";
var LIM_TESTE = 6;
  var PASSOS = ["Cliente", "Apresentar", "Montar", "Especiais", "Condições", "Preço", "Aceite"];
    var IMG = { combo: "assets/starlink_combo.webp", mini: "assets/starlink_mini.webp", standard: "assets/starlink_standard.webp",
    tel: "assets/starlink_telefone.webp", qr: "assets/starlink_qr.webp", passos: "assets/starlink_passos.webp" };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // aceita "R$ 1.234,56", "1234,56", "1.234" ou "350"
  function lerDin(s) { s = String(s).replace(/[^\d.,-]/g, ""); if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); return s === "" ? NaN : +s; }
  function brl(v) { return "R$ " + (Math.round(v * 100) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function cnpjOk(c) {
    c = String(c).replace(/\D/g, ""); if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
    function dv(n) { var s = 0, p = n - 7; for (var i = 0; i < n; i++) { s += +c[i] * p--; if (p < 2) p = 9; } var r = s % 11; return r < 2 ? 0 : 11 - r; }
    return dv(12) === +c[12] && dv(13) === +c[13];
  }
  function cnpjFmt(c) { c = String(c).replace(/\D/g, ""); return c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2}).*/, "$1.$2.$3/$4-$5"); }
  function mesclar(base, sobre) {
    if (!sobre) return base;
    Object.keys(sobre).forEach(function (k) {
      if (sobre[k] && typeof sobre[k] === "object" && !Array.isArray(sobre[k]) && base[k] && typeof base[k] === "object") mesclar(base[k], sobre[k]);
      else base[k] = sobre[k];
    });
    return base;
  }

export function criarVenda(raiz, opc) {
    opc = opc || {};
    var TELA = opc.palco, OFE = opc.oferta || function () { return null; }, limpezas = [];
    var cfg = mesclar(clone(SV_DADOS), opc.armazem.get("config"));
    (function renomear(o) { if (!o || typeof o !== "object") return; Object.keys(o).forEach(function (k) { if (k === "nome" && typeof o[k] === "string") o[k] = o[k].replace("Antena Starlink", "Antena satelital").replace(/^Starlink (Mini X|Standard)/, "Antena satelital $1"); else renomear(o[k]); }); })(cfg);
    cfg.apresentacao = clone(SV_DADOS.apresentacao); // textos e abas sempre os atuais; no navegador ficam so precos e regras
    Object.keys(SV_DADOS.produtos).forEach(function (k) { cfg.produtos[k].nome = SV_DADOS.produtos[k].nome; }); cfg.comps = clone(SV_DADOS.comps); cfg.condicoes = clone(SV_DADOS.condicoes); cfg.cnpjsTeste = clone(SV_DADOS.cnpjsTeste);
    var S = novoEstado();
    var REG = { NNE: "Norte e Nordeste", CO: "Centro-Oeste", SUL_SP: "Sul e São Paulo", MG_ES_RJ: "MG, ES e RJ" };
    S.equipe = null;
    if (opc.consultores) opc.consultores().then(function (l) { S.equipe = (l || []).filter(function (x) { return x && x.nome; }); if (S.fdesenha) S.fdesenha(); }, function () { S.equipe = null; });
    function equipe() {
      var base = cfg.consultores || [];
      if (!S.equipe || !S.equipe.length) return base;
      // telefone e e-mail do Word continuam vindo do cadastro antigo quando o nome bate
      return S.equipe.map(function (x) { var a = base.filter(function (b) { return b.nome && b.nome.toUpperCase() === x.nome.toUpperCase(); })[0] || {}; return { nome: x.nome, regional: x.regional || "", fone: a.fone || "", email: a.email || "" }; });
    }
    function consultor() { var n = S.consNome; return equipe().filter(function (x) { return x.nome === n; })[0] || (equipe().length === 1 ? equipe()[0] : null); }
    function opcoesConsultor() {
      var l = equipe(), h = '<option value=""' + (consultor() ? "" : " selected") + ">Escolha o consultor</option>", atual = consultor(), grupos = {};
      l.forEach(function (x) { var g = REG[x.regional] || ""; (grupos[g] = grupos[g] || []).push(x); });
      Object.keys(grupos).sort().forEach(function (g) {
        var ops = grupos[g].map(function (x) { return '<option value="' + esc(x.nome) + '"' + (atual && atual.nome === x.nome ? " selected" : "") + ">" + esc(x.nome) + "</option>"; }).join("");
        h += g ? '<optgroup label="' + esc(g) + '">' + ops + "</optgroup>" : ops;
      });
      return h;
    }
    function novoEstado() {
      return { passo: 0, slide: 0, mostrar: false, viuValores: false, msg: "", admin: null, adminTab: 0, salvo: null,
        cliente: { cnpj: "", razao: "", fantasia: "", cidade: "", uf: "", logo: "", ok: false, situacao: "", endereco: "", cep: "", cnae: "", abertura: "", porte: "", email: "", site: "", sites: [], logoMsg: "", fone: "", natCod: "", natureza: "", ente: "", rua: "", lat: null, lon: null, prec: "" },
        prazo: cfg.prazos[1] || cfg.prazos[0],
        linhas: { mini: linha(), standard: linha() },
        avulso: { telefone: 0, webex: 0 },
        desc: { tipo: "pct", valor: 0 }, consNome: "", deAcordo: false };
    }
    function linha() { return { qtd: 0, extras: {}, inst: "diluida", tel: false, webex: false }; }
    // so precos e regras vao para o banco; textos, abas e condicoes vem sempre de dados.js
    function salvarCfg() { var o = {}; ["exemplo", "prazos", "limiteProjeto", "limiteDesconto", "numPorAntena", "faixas", "faixasQtd", "tabelaKit", "precos", "produtos", "consultores"].forEach(function (k) { o[k] = cfg[k]; }); opc.armazem.set("config", o); }

    /* ---------- calculo ---------- */
    function preco(c, p) { return +((cfg.precos[c] || {})[p] || 0); }
    // Preco mensal por aparelho do kit, conforme a quantidade (ultima faixa "a partir de" que couber)
    function precoKit(k, qtd, p) { var f = cfg.faixasQtd[0]; cfg.faixasQtd.forEach(function (x) { if (qtd >= x) f = x; }); return +(((cfg.tabelaKit[k] || {})[f] || {})[p] || 0); }
    function rotuloFaixa(i) { var F = cfg.faixasQtd, a = F[i], b = i + 1 < F.length ? F[i + 1] - 1 : Math.max(a, cfg.limiteProjeto); return (b > a ? a + " a " + b : String(a)) + (b === 1 ? " antena" : " antenas"); }
    // Orcamento montado na Tabela de precos / Chefe Pirou: vira a proposta (itens, 6 primeiros meses com promocao, 7o mes volta ao valor de 12 meses)
    function calcOrc(O) {
      var itens = [], disp = 0, qp = { mini: 0, standard: 0 }, sub = 0, r2 = function (x) { return Math.round(x * 100) / 100; };
      O.planos.forEach(function (p) {
        var prod = p.g === 3 ? "standard" : "mini"; disp += p.qtd; qp[prod] += p.qtd;
        var tot = r2(p.unitPromo * p.qtd); sub += tot;
        itens.push({ desc: p.nome + " " + p.nivel + ", " + p.gb.toLocaleString("pt-BR") + " GB", qtd: p.qtd, unit: p.unitPromo, total: tot, unitCheio: p.unitCheio, prod: prod, gr: null });
      });
      O.extras.forEach(function (x) {
        var livre = x.gratis !== null, tot = livre ? 0 : r2(x.unitPromo * x.qtd); sub += tot;
        itens.push({ desc: "Extra: " + x.nome, qtd: x.qtd, unit: livre ? 0 : x.unitPromo, total: tot, unitPromo: x.unitPromo, unitCheio: x.unitCheio, prod: "", gr: x.gratis, gratis: livre });
      });
      sub = r2(sub);
      var cron = O.cron.map(function (f) { return { de: f.de, ate: f.ate, total: f.total }; }); if (cron.length) cron[0].total = sub;
      return { cron: cron, mesesPromo: O.mesesPromo, qp: qp, itens: itens, sub: sub, disp: disp };
    }
    function calcular() {
      var O = OFE() && OFE().orcamento && OFE().orcamento();
      var ORC = O && (O.planos.length || O.extras.length) ? calcOrc(O) : null;
      if (ORC && O.prazo) S.prazo = O.prazo;
      var p = S.prazo, itens = ORC ? ORC.itens : [], unica = [], sub = ORC ? ORC.sub : 0, disp = ORC ? ORC.disp : 0;
      if (!ORC) Object.keys(cfg.produtos).forEach(function (k) {
        var l = S.linhas[k], pr = cfg.produtos[k]; if (!l.qtd) return;
        var n = l.qtd, i0 = itens.length, u0 = unica.length; disp += n;
        var uk = precoKit(k, n, p); itens.push({ desc: "Kit completo, " + pr.comps.length + " itens (" + pr.nome + ")", qtd: n, unit: uk, total: uk * n }); sub += uk * n;
        pr.comps.forEach(function (c) { var e = l.extras[c] || 0; if (!e) return; var ue = preco(c, p); itens.push({ desc: "Extra: " + cfg.comps[c].nome + " (" + pr.nome + ")", qtd: e, unit: ue, total: ue * e }); sub += ue * e; });
        if (l.tel) { var nt = n * (l.nTel || cfg.numPorAntena.telefone), ut = preco("telefone", p); itens.push({ desc: "Telefone (" + pr.nome + ")", qtd: nt, unit: ut, total: ut * nt }); sub += ut * nt; }
        if (l.webex) { var nw = n * (l.nWebex || cfg.numPorAntena.webex), uw = preco("webex", p); itens.push({ desc: "Webex (" + pr.nome + ")", qtd: nw, unit: uw, total: uw * nw }); sub += uw * nw; }
        itens.slice(i0).concat(unica.slice(u0)).forEach(function (x) { x.prod = k; });
      });
      if (!ORC && S.avulso.telefone) { var a = preco("telefone", p) * S.avulso.telefone; itens.push({ desc: "Telefone (cliente já tem antena)", qtd: S.avulso.telefone, unit: preco("telefone", p), total: a }); sub += a; }
      if (!ORC && S.avulso.webex) { var b = preco("webex", p) * S.avulso.webex; itens.push({ desc: "Webex (cliente já tem antena)", qtd: S.avulso.webex, unit: preco("webex", p), total: b }); sub += b; }
      var pct = 0; if (!ORC) cfg.faixas.forEach(function (f) { if (disp >= f.de && f.pct > pct) pct = f.pct; });
      var dFaixa = sub * pct / 100, tabela = sub - dFaixa, pedido = tabela;
      if (S.desc.valor > 0) {
        if (S.desc.tipo === "pct") pedido = tabela * (1 - S.desc.valor / 100);
        else if (S.desc.tipo === "valor") pedido = tabela - S.desc.valor;
        else pedido = S.desc.valor;
      }
      pedido = Math.max(0, pedido);
      var pedPct = tabela > 0 ? (1 - pedido / tabela) * 100 : 0;
      var pedindo = pedido < tabela - 0.005;
      var auto = pedindo && pedPct <= cfg.limiteDesconto + 0.0001;
      var aprovado = S.desc.aprovado != null ? S.desc.aprovado : null;
      var final = !pedindo ? tabela : (auto ? pedido : (aprovado != null ? aprovado : null));
      var pendente = pedindo && !auto && aprovado == null;
      // Desconto concedido: recalcula o valor de cada item na mesma proporcao, fechando exatamente no total combinado
      var recalc = false, cheio = tabela;
      if (final != null && final < tabela - 0.005 && sub > 0) {
        var alvo = Math.round(final * 100), partes = itens.map(function (x) { var y = x.total * 100 * alvo / (sub * 100); return { x: x, c: Math.floor(y), r: y - Math.floor(y) }; });
        var resto = alvo - partes.reduce(function (a, q) { return a + q.c; }, 0);
        partes.slice().sort(function (a, b) { return b.r - a.r; }).forEach(function (q) { if (resto > 0) { q.c++; resto--; } });
        partes.forEach(function (q) { q.x.total = q.c / 100; q.x.unit = Math.round(q.c / q.x.qtd) / 100; });
        recalc = true; sub = final; dFaixa = 0; pct = 0;
      }
      var R = { recalc: recalc, cheio: cheio, itens: itens, unica: unica, sub: sub, disp: disp, faixaPct: pct, dFaixa: dFaixa, tabela: tabela, pedido: pedido, pedindo: pedindo,
        pendente: pendente, final: final, projeto: disp > cfg.limiteProjeto, vazio: itens.length === 0 };
      if (ORC) {
        var fat = tabela > 0 && final != null ? final / tabela : 1, r2 = function (x) { return Math.round(x * 100) / 100; };
        itens.forEach(function (x) { if (x.unitCheio != null) x.unitCheio = r2(x.unitCheio * fat); if (x.unitPromo != null) x.unitPromo = r2(x.unitPromo * fat); });
        R.cron = ORC.cron.map(function (f) { return { de: f.de, ate: f.ate, total: r2(f.total * fat) }; }); if (recalc) R.cron[0].total = final;
        R.orc = true; R.orcCheio = R.cron[R.cron.length - 1].total; R.mesesPromo = ORC.mesesPromo; R.qp = ORC.qp;
      }
      return R;
    }
    function v(x) { return S.mostrar ? brl(x) : "R$ •••"; }

    /* ---------- imagem do palco ---------- */
    function palco() {
      raiz.setAttribute("data-fase", S.passo === 0 ? (S.cliente.ok ? "cliente" : "busca") : "proposta");
      if (opc.aoMapa) { var k0 = S.cliente; opc.aoMapa(k0.lat != null ? { lat: k0.lat, lon: k0.lon, prec: k0.prec, nome: k0.razao, endereco: k0.endereco } : null); }
    }

    /* ---------- telas ---------- */
    // Publico ou privado, a partir da natureza juridica da Receita (codigo 1xxx = administracao publica)
    // Esfera do orgao publico (Receita escreve "Municipio", "Estado ou Distrito Federal", "Orgao Publico do Poder Executivo Federal"...)
    function esfera(c) {
      var n = c.natCod || "", t = (c.natureza || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      if (n === "1244" || /munic/.test(t)) return "Municipal";
      if (/federal|uniao/.test(t) && !/distrito federal/.test(t)) return "Federal";
      if (/estad|distrito federal/.test(t)) return "Estadual";
      return "";
    }
    function tipoCliente(c) {
      var n = c.natCod; if (!n) return null;
      if (n.charAt(0) === "1") { var esf = esfera(c); return { rot: "Órgão público" + (esf ? " · " + esf : ""), cls: "", ico: "<svg class=\"sat-ic so\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M2 10l10-6 10 6\"/></svg>" }; }
      if (n === "2011" || n === "2038") return { rot: "Empresa estatal", cls: "w", ico: "<svg class=\"sat-ic so\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M2 10l10-6 10 6\"/></svg>" };
      if (n.charAt(0) === "3") return { rot: "Entidade privada", cls: "g", ico: "<svg class=\"sat-ic so\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"1\"/><path d=\"M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3\"/></svg>" };
      return { rot: "Empresa privada", cls: "g", ico: "<svg class=\"sat-ic so\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"1\"/><path d=\"M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3\"/></svg>" };
    }
    var REGIAO = { AC: "Norte", AP: "Norte", AM: "Norte", PA: "Norte", RO: "Norte", RR: "Norte", TO: "Norte", AL: "Nordeste", BA: "Nordeste", CE: "Nordeste", MA: "Nordeste", PB: "Nordeste", PE: "Nordeste", PI: "Nordeste", RN: "Nordeste", SE: "Nordeste", DF: "Centro-Oeste", GO: "Centro-Oeste", MT: "Centro-Oeste", MS: "Centro-Oeste", ES: "Sudeste", MG: "Sudeste", RJ: "Sudeste", SP: "Sudeste", PR: "Sul", RS: "Sul", SC: "Sul" };
    function atalho(t) { return '<button data-a="usar" data-cnpj="' + esc(t.cnpj) + '"><span class="tx"><b>' + esc(t.nome) + "</b><small>" + esc(t.cnpj) + '</small></span><i class="tg ' + (t.tipo === "publico" ? "pub" : "priv") + '">' + (t.tipo === "publico" ? "Público" : "Privado") + "</i></button>"; }
    function tile(t, v, larg) { return v ? '<div class="sv-tile' + (larg ? " w2" : "") + '"><span>' + esc(t) + "</span><b>" + esc(v) + "</b></div>" : ""; }
    // Tela do cliente: igual ao painel do Orelhao Digital (sem menu; so o CNPJ no inicio)
    function tCliente() {
      var c = S.cliente;
      if (!c.ok) {
        return '<div class="sv-cnpj0"><label for="svcnpj">CNPJ</label><input id="svcnpj" data-f="cnpj" inputmode="numeric" autocomplete="off" placeholder="00.000.000/0000-00" value="' + esc(c.cnpj) + '">' +
          (S.msg ? '<div class="sv-msg">' + esc(S.msg) + "</div>" : "") +
          (testes().length ? '<div class="sv-atl"><span>Exemplos de demonstração</span>' + testes().map(atalho).join("") + "</div>" : "") +
          (recentes().length ? '<div class="sv-atl rec"><span>Consultas recentes neste aparelho <button class="sv-lp" data-a="limparrec" title="Apagar a lista deste aparelho">Limpar</button></span>' + recentes().map(atalho).join("") + "</div>" : "") + "</div>";
      }
      var tp = tipoCliente(c) || { rot: "Empresa", cls: "g", ico: "<svg class=\"sat-ic so\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"1\"/><path d=\"M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3\"/></svg>" }, publico = c.natCod.charAt(0) === "1", est = c.natCod === "2011" || c.natCod === "2038";
      var titulo = publico ? "Dados do órgão público" : est ? "Dados da empresa estatal" : c.natCod.charAt(0) === "3" ? "Dados da entidade privada" : "Dados da empresa privada";
      var reg = REGIAO[c.uf] || "", ll = c.lat != null ? c.lat.toFixed(6) + ", " + c.lon.toFixed(6) : "";
      var pos = c.lat != null ? c.lat + "," + c.lon : "", q = encodeURIComponent([c.rua, c.cidade, c.uf].filter(Boolean).join(", "));
      function lk(href, txt, off) { return off ? '<span class="sv-lk off">' + txt + "</span>" : '<a class="sv-lk" target="_blank" rel="noopener" href="' + href + '">' + txt + "</a>"; }
      var img = c.logo || (c.muni && c.muni.brasao) || "";
      var h = '<div class="sv-cscroll"><div class="sv-crumb"><button class="sv-chipb" data-a="cvoltar">‹ Voltar</button><div class="sv-bc">Brasil › ' + esc(c.uf) + (reg ? " › Região " + esc(reg) : "") + " › " + esc(c.cidade) + ' › <b>' + esc(c.fantasia && c.fantasia.length > 3 ? c.fantasia : c.razao) + '</b></div><button class="sv-x" data-a="cvoltar" aria-label="Fechar">✕</button></div>';
      h += '<div class="sv-hero"><div class="sv-av' + (img ? " logo " + (c.logo ? c.logoFundo || "" : "") : "") + '">' + (img ? '<img src="' + img + '" alt="Logo">' : "<span>" + tp.ico + "</span>") + '</div><span class="sv-pill">' + esc(tp.rot) + '</span><div class="sv-hn">' + esc(c.razao) + '</div><div class="sv-hs">' + esc(c.cidade) + " · " + esc(c.uf) + ' · CNPJ ' + esc(cnpjFmt(c.cnpj)) + '</div><span class="sv-tag ' + (c.situacao === "ATIVA" ? "g" : "r") + '">' + esc(c.situacao || "") + "</span>" +
        (img ? "" : '<div class="sv-hl">Sem logo informada. O consultor coloca a logo na proposta (Word).</div>') + "</div>";
      if (c.situacao && c.situacao !== "ATIVA") h += '<div class="sv-msg" style="font-weight:800">Este CNPJ está INATIVO na Receita Federal (situação: ' + esc(c.situacao) + "). Não é possível gerar proposta.</div>";
      h += '<div class="sv-2b">' + lk("https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=" + pos, "<svg class=\"sat-ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z\"/><circle cx=\"12\" cy=\"10\" r=\"2.5\"/></svg>Ver na rua (Street View)", c.lat == null) + lk("https://earth.google.com/web/@" + pos + ",0a,500d,35y,0h,60t,0r", "<svg class=\"sat-ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M21 12a9 9 0 1 1-3-6.7L21 8\"/><path d=\"M21 3v5h-5\"/></svg>Girar em 3D", c.lat == null) + "</div>";
      h += avisoOrc() + quadroGestao(c, tp);
      h += '<div class="sv-dados"><div class="sv-dt">' + esc(titulo) + '</div><div class="sv-tiles">' + tile("Razão social", c.razao, 1) + tile("Nome fantasia", c.fantasia) + tile("Situação", c.situacao) + tile("Natureza jurídica", c.natureza, 1) + (c.ente ? tile("Ente responsável", c.ente) : "") +
        tile("Atividade", c.cnae, 1) + tile("Início", c.abertura) + tile("Porte", c.porte) + tile("Endereço", c.endereco, 1) + tile("CEP", c.cep ? String(c.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2") : "") + tile("Telefone", c.fone) + tile("E-mail", c.email, 1) + "</div>" +
        (c.semRua ? '<div class="sv-gs">Rua e número não vieram na consulta. Confira no Comprovante da Receita.</div>' : "") + '<div class="mut" style="font-size:12px">Fonte: Receita Federal (BrasilAPI e CNPJ.ws).</div></div>';
      h += '<div class="sv-dados"><div class="sv-dt">Como chegar</div>' + (c.lat != null ? '<div class="sv-tiles">' + tile("Latitude", String(c.lat.toFixed(6))) + tile("Longitude", String(c.lon.toFixed(6))) + "</div>" : '<div class="mut">' + (S.geo === "busca" ? "Localizando no mapa..." : "Localização não encontrada.") + "</div>") +
        (c.lat != null ? '<div class="mut" style="font-size:13px">' + (c.prec === "cep" ? "Localizado pelo CEP" : c.prec === "endereço" ? "Endereço localizado" : "Localização aproximada (município)") + "</div>" : "") +
        '<div class="sv-2b">' + lk("https://www.google.com/maps/dir/?api=1&destination=" + (c.lat != null ? pos : q), "<svg class=\"sat-ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 13l2-6h14l2 6v4H3z\"/><circle cx=\"7.5\" cy=\"17\" r=\"1.5\"/><circle cx=\"16.5\" cy=\"17\" r=\"1.5\"/></svg>Rota de carro (Google Maps)", false) + lk("https://waze.com/ul?ll=" + pos + "&navigate=yes", "Waze", c.lat == null) + "</div>" +
        '<div class="sv-2b"><button class="sv-lk" data-a="copiar"' + (c.lat == null ? " disabled" : "") + '>Copiar coordenadas</button>' + lk("https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp?cnpj=" + c.cnpj.replace(/\D/g, ""), "Comprovante da Receita", false) + "</div></div></div>" +
        '<div class="sv-cfoot"><button class="sv-btn" data-a="passo" data-i="1">Apresentar o produto ›</button></div>';
      return h;
    }
    var UFNOME = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins" };
    var REDES = [["instagram", "Instagram"], ["facebook", "Facebook"], ["whatsapp", "WhatsApp"], ["linkedin", "LinkedIn"], ["youtube", "YouTube"], ["x", "X (Twitter)"], ["tiktok", "TikTok"]];
    // Quadro "Gestao + Consultas": so mostra o que o site da propria empresa (com o CNPJ dela) comprovou
    function quadroGestao(c, tp) {
      var n = c.natCod || "", titulo = tp.rot;
      if (n.charAt(0) === "1") titulo = esfera(c) ? "Gestão " + esfera(c) : "Órgão público";
      var h = '<div class="sv-gest"><div class="sv-gh"><span class="sv-gi">' + tp.ico + '</span><b>' + esc(titulo) + '</b><span class="sv-uf">' + esc(c.uf) + "</span></div>" +
        '<div class="sv-gl">Município</div><div class="sv-gm">' + esc(c.cidade) + '</div><div class="sv-gs">' + esc(UFNOME[c.uf] || c.uf) + (c.ibge ? " · IBGE " + esc(c.ibge) : "") + "</div>" + blocoPrefeito(c) +
        '<div class="sv-gl">Consultas</div><div class="sv-gc">';
      var itens = "";
      if (c.siteUrl) itens += '<a class="sv-ch" target="_blank" rel="noopener" href="' + esc(c.siteUrl) + '"><svg class="sat-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>Portal / site</a>';
      REDES.forEach(function (r) { if (c.redes && c.redes[r[0]]) itens += '<a class="sv-ch" target="_blank" rel="noopener" href="' + esc(c.redes[r[0]]) + '">' + r[1] + "</a>"; });
      if (c.fone) itens += '<span class="sv-ch off"><svg class="sat-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>' + esc(c.fone) + "</span>";
      h += itens || '<span class="mut">' + (c.logoMsg && /Verificando/.test(c.logoMsg) ? "Verificando o site da empresa..." : "Nenhum portal ou rede social confirmado.") + "</span>";
      h += "</div>" + (c.siteUrl ? '<div class="mut" style="font-size:12px;margin-top:6px">Links publicados no site oficial confirmado.</div>' : "") + "</div>";
      return h;
    }
    function blocoPrefeito(c) {
      var m = c.muni; if (!m) return "";
      if (m.buscando) return '<div class="sv-gs">Buscando prefeito e brasão...</div>';
      if (!m.prefeito && !m.brasao && !m.pop) return "";
      var hab = m.pop ? '<div class="sv-gl">Habitantes do município</div><b>' + m.pop.toLocaleString("pt-BR") + '</b><div class="sv-gs">IBGE · Censo 2022</div>' : "";
      return hab + '<div class="sv-gpref">' + (m.brasao ? '<img src="' + m.brasao + '" alt="Brasão do município">' : "") + "<div>" + (m.prefeito ? '<div class="sv-gl">Prefeito(a) eleito(a)</div><b>' + esc(m.prefeito) + '</b><div class="sv-gs">Wikipédia · mandato até ' + m.fim + " · confira antes de usar</div>" : '<div class="sv-gs">Brasão: Wikipédia</div>') + "</div></div>";
    }
    function orcDeOutro() { var d = OFE() && OFE().dono && OFE().dono(), c = S.cliente; return d && d.cnpj && c.ok && d.cnpj !== c.cnpj ? (d.nome || d.cnpj) : ""; }
    function avisoOrc() { var n = orcDeOutro(); return n ? '<div class="sv-orc"><span>O orçamento guardado foi montado para <b>' + esc(n) + '</b>. Use para este cliente ou comece do zero.</span><div><button data-a="orcmanter" data-fa="orcmanter">Usar para este cliente</button><button data-a="orczerar" data-fa="orczerar">Começar do zero</button></div></div>' : ""; }
    function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); }

    /* ---------- apresentacao em tela cheia (o cliente so ve isto) ---------- */
    function abrirApresentacao() {
      if (S.ov) return;
      var A = cfg.apresentacao, n = A.tabs.length, i = 0, ov = document.createElement("div"); ov.className = "svp"; S.ov = ov; TELA.appendChild(ov); TELA.classList.add("svp-on");
      function lista(l) { return '<div class="svp-lst"><div class="svp-lt">' + esc(l.title) + "</div>" + l.items.map(function (x) { return '<div class="svp-it"><i>✓</i><div>' + md(x) + "</div></div>"; }).join("") + "</div>"; }
      function aba(t) {
        function fig(src, leg, dest) { return '<div class="svp-fig' + (t.foto ? " foto" : "") + '"><div class="svp-wrap" title="Clique para ampliar"><img src="' + src + '" alt="">' + (dest ? '<div class="svp-dest" style="left:' + dest.x + "%;top:" + dest.y + "%;width:" + dest.w + "%;height:" + dest.h + '%"></div>' : "") + "</div>" + (leg ? '<div class="svp-leg">' + esc(leg) + "</div>" : "") + "</div>"; }
        return (t.figs ? '<div class="svp-par tres">' + t.figs.map(function (f) { return fig(f.img, f.leg); }).join("") + "</div>" : t.img2 ? '<div class="svp-par">' + fig(t.img, t.leg) + fig(t.img2, t.leg2) + "</div>" : fig(t.img, t.leg, t.destaque)) +
          '<h3 class="svp-h3">' + esc(t.heading) + "</h3>" + (t.frase ? '<p class="svp-frase">' + md(t.frase) + "</p>" : "") + (t.stats ? '<div class="svp-stats">' + t.stats.map(function (x) { return "<div><b>" + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></div>"; }).join("") + "</div>" : "") +
          '<div class="svp-lsts">' + t.lists.map(lista).join("") + "</div>";
      }
      // Videos e fotos da apresentacao (pasta assets/videos): abrem em tela cheia
      // G2: cada aba pode ter os seus vídeos (tabs[].videos) e o seu vídeo de palco (tabs[].video); sem isso, vale o geral
      function vids() { var t = A.tabs[i]; return t.videos && t.videos.length ? t.videos : (A.videos || []); }
      function quantos() { var v = vids().filter(function (x) { return !x.foto; }).length; return !vids().length ? "▶ Assistir vídeo" : !v ? "<svg class=\"sat-ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><circle cx=\"9\" cy=\"10\" r=\"1.5\"/><path d=\"M21 16l-5-5-8 8\"/></svg>Ver fotos (" + vids().length + ")" : "▶ Assistir vídeos (" + v + ")"; }
      // G1: o palco toca o vídeo em laço (maquete viva); sem vídeo, a imagem parada
      function fonteMidia() { return A.tabs[i].video || A.video || ""; }
      function palco() { var v = fonteMidia(); return (v ? '<video class="svp-cena svp-vid" src="' + esc(v) + '" poster="' + esc(A.cena) + '" autoplay muted loop playsinline aria-hidden="true"></video>' : '<div class="svp-cena" style="background-image:url(' + A.cena + ')"></div>') + (vids().length ? '<div class="svp-mid"><button data-tela="1">' + quantos() + "</button></div>" : ""); }
      var midiaAtual = "";
      var tela = null;
      function fechaTela() { if (!tela) return; var t = tela; tela = null; t.remove(); document.removeEventListener("fullscreenchange", saiuCheia); if (document.fullscreenElement) document.exitFullscreen().catch(function () { }); }
      function saiuCheia() { if (!document.fullscreenElement) fechaTela(); }
      function abreTela(k) {
        if (!tela) {
          tela = document.createElement("div"); tela.className = "svp-tela"; TELA.appendChild(tela);
          tela.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.x) fechaTela(); else abreTela(+b.dataset.k); });
          if (tela.requestFullscreen && !document.fullscreenElement) tela.requestFullscreen().then(function () { document.addEventListener("fullscreenchange", saiuCheia); }).catch(function () { });
        }
        var m = vids()[k];
        tela.innerHTML = (!m ? '<div class="svp-breve"><svg class="sat-ic so" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/></svg><b>Vídeo em preparação</b></div>' : m.foto ? '<img src="' + esc(m.src) + '" alt="">' : '<video src="' + esc(m.src) + '" controls autoplay playsinline></video>') +
          '<div class="svp-tbar">' + (vids().length > 1 ? vids().map(function (v, j) { return '<button data-k="' + j + '"' + (j === k ? ' class="on"' : "") + ">" + (v.foto ? "<svg class=\"sat-ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><circle cx=\"9\" cy=\"10\" r=\"1.5\"/><path d=\"M21 16l-5-5-8 8\"/></svg>" : "▶ ") + esc(v.titulo || "Vídeo " + (j + 1)) + "</button>"; }).join("") : "") + '<button data-x="1">✕ Fechar</button></div>';
      }
      // videos e fotos da apresentacao: lista em dados.js (apresentacao.videos)
      // tudo numa tela so, sem barra de rolagem: primeiro encolhe a figura (clicar amplia), depois o conteudo inteiro
      function ajustar() {
        var pb = ov.querySelector(".svp-pbody"); if (!pb) return;
        if (pb.classList.contains("vt-body")) return; // a vitrine se ajusta sozinha pelo CSS
        var fit = pb.firstElementChild, imgs = fit.querySelectorAll(".svp-wrap img"), z = 1, h;
        function sobra() { return pb.scrollHeight > pb.clientHeight + 1; }
        function figuras(px) { [].forEach.call(imgs, function (im) { im.style.maxHeight = px ? px + "px" : ""; }); }
        fit.style.zoom = ""; figuras(0);
        for (h = imgs.length ? imgs[0].getBoundingClientRect().height - 10 : 0; sobra() && h >= 100; h -= 10) figuras(h);
        while (sobra() && z > .6) { z -= .02; fit.style.zoom = z.toFixed(2); }
      }
      // tela de venda: antena em 3D (camadas em CSS), satelite com feixe e poucos textos grandes
      function vitrine(t) {
        var v = t.vitrine, camadas = "";
        for (var k = 0; k < 12; k++) camadas += '<i style="transform:translateZ(' + k * 1.3 + 'px)"></i>';
        return '<div class="vt"><div class="vt-hero"><div class="vt-txt"><span class="svp-tag">' + esc(v.selo) + "</span><h1>" + esc(v.frase) + "<em>" + esc(v.destaque) + "</em></h1><p>" + md(v.apoio) + "</p>" +
          '<div class="vt-selos">' + v.lugares.map(function (x, k) { return '<button data-lugar="' + k + '">' + esc(x.nome) + "</button>"; }).join("") + "</div></div>" +
          '<div class="vt-palco"><div class="vt-quadro"><img class="vt-lugar" alt=""><p class="vt-leg"></p></div><img class="vt-sat" src="/satelital/satelite.webp" alt=""><svg class="vt-feixe" viewBox="0 0 100 100" preserveAspectRatio="none"><path class="luz" d="M76 20 L52 62"/><path class="pulso" d="M76 20 L52 62"/></svg>' +
          '<div class="vt-ondas"><b></b><b></b><b></b></div><div class="vt-cena"><div class="vt-ant"><u></u>' + camadas + "<s></s></div></div></div></div>" +
          '<div class="vt-passos">' + v.passos.map(function (c, k) { return (k ? "<em>+</em>" : "") + "<div><b>" + esc(c[0]) + "</b><strong>" + esc(c[1]) + "</strong><span>" + esc(c[2]) + "</span></div>"; }).join("") + "</div>" +
          '<div class="vt-oferta">' + v.selos.map(function (x) { return "<span>✓ " + esc(x) + "</span>"; }).join("") + '</div><p class="vt-nota">' + esc(v.nota) + "</p></div>";
      }
      // botao de lugar: troca a antena pela cena; clicar de novo volta para a antena
      function mostrarLugar(b) {
        var vt = b.closest(".vt"), hero = vt.querySelector(".vt-hero"), ja = b.classList.contains("on");
        [].forEach.call(vt.querySelectorAll("[data-lugar]"), function (x) { x.classList.remove("on"); });
        hero.classList.toggle("lugar", !ja);
        var feixe = vt.querySelectorAll(".vt-feixe path"), l = A.tabs[i].vitrine.lugares[+b.dataset.lugar];
        if (!ja) { b.classList.add("on"); vt.querySelector(".vt-lugar").src = l.img; vt.querySelector(".vt-leg").textContent = l.leg; }
        // o quadro 5:4 fica centrado no palco: converte o ponto da antena para as medidas do palco
        var pl = vt.querySelector(".vt-palco"), q = vt.querySelector(".vt-quadro"), d = "M76 20 L52 62";
        if (!ja) d = "M76 16 L" + ((q.offsetLeft + q.offsetWidth * l.x / 100) / pl.clientWidth * 100).toFixed(1) + " " + ((q.offsetTop + q.offsetHeight * l.y / 100) / pl.clientHeight * 100).toFixed(1);
        [].forEach.call(feixe, function (p) { p.setAttribute("d", d); });
      }
      function direita() {
        var c = A.contato;
        var abas = '<div class="svp-tabs">' + A.tabs.map(function (t, k) { return '<button data-g="' + k + '"' + (k === i ? ' class="on"' : "") + ">" + esc(t.label) + "</button>"; }).join("") + "</div>";
        var rodape = '<div class="svp-cta"><div><b>' + esc(c.chamada) + "</b><span>" + esc(c.sub) + '</span></div><i>' + esc(c.fone) + "</i><i>" + esc(c.email) + "</i></div>";
        if (A.tabs[i].vitrine) return '<div class="svp-pbody vt-body"><div class="svp-fit vt-fit">' + abas + '<div class="svp-tc">' + vitrine(A.tabs[i]) + "</div></div></div>" + rodape;
        return '<div class="svp-pbody"><div class="svp-fit"><span class="svp-tag">' + esc(A.chip) + '</span><div class="svp-hd"><div class="svp-th" style="background-image:url(' + A.cena + ')"></div><div><h1>' + esc(A.titulo) + '</h1><p class="svp-sub">' + esc(A.sub) + '</p></div></div><p class="svp-intro">' + md(A.intro) + "</p>" +
          abas + '<div class="svp-tc">' + aba(A.tabs[i]) + "</div></div></div>" + rodape;
      }
      function fechaPreco() { var z = ov.querySelector(".svp-preco"); if (z) z.remove(); return !!z; }
      function desenhar() {
        midiaAtual = fonteMidia() + vids().length;
        ov.innerHTML = '<div class="svp-stars"></div><div class="svp-stage">' + palco() + '</div><div class="svp-pn">' + direita() + '</div><div class="svp-nav"><button data-sair="0">‹ Voltar ao cliente</button></div>';
        ajustar();
      }
      function trocarAba() { ov.querySelector(".svp-pn").innerHTML = direita(); ajustar(); if (fonteMidia() + vids().length !== midiaAtual) trocarMidia(); }
      function trocarMidia() { midiaAtual = fonteMidia() + vids().length; ov.querySelector(".svp-stage").innerHTML = palco(); }
      function sair(destino) { fechaTela(); document.removeEventListener("keydown", tecla); window.removeEventListener("resize", ajustar); ov.remove(); S.ov = null; S.api = null; TELA.classList.remove("svp-on"); if (destino === "fim") return; S.passo = 0; S.msg = ""; render(); if (destino === 3) abrirForm(); mudou(); }
      function tecla(e) { if (e.defaultPrevented || TELA.classList.contains("ofe-on")) return; /* Esc ja usado para fechar a Tabela de precos */ if (tela) { if (e.key === "Escape") fechaTela(); return; } if (e.key === "ArrowRight" || e.key === "PageDown") { i = Math.min(n - 1, i + 1); trocarAba(); e.preventDefault(); } else if (e.key === "ArrowLeft" || e.key === "PageUp") { i = Math.max(0, i - 1); trocarAba(); } else if (e.key === "Escape") { var z = ov.querySelector(".svp-zoom"); if (z) z.remove(); else if (!fechaPreco()) sair(); e.stopPropagation(); } }
      ov.addEventListener("click", function (e) {
        var im = e.target.closest(".svp-wrap img"); if (im && !e.target.closest(".svp-dest")) { var z = document.createElement("div"); z.className = "svp-zoom"; z.innerHTML = '<img src="' + im.getAttribute("src") + '" alt="">'; z.addEventListener("click", function () { z.remove(); }); ov.appendChild(z); return; }
        if (e.target.classList.contains("svp-preco")) { fechaPreco(); return; }
        var b = e.target.closest("button"); if (!b) return;
        if (b.dataset.fechapreco) { fechaPreco(); return; }
        if (b.dataset.lugar) { mostrarLugar(b); return; }
        if (b.dataset.sair) sair(+b.dataset.sair); else if (b.dataset.g) { i = +b.dataset.g; trocarAba(); } else if (b.dataset.tela) abreTela(0);
      });
      // a antena acompanha o mouse
      ov.addEventListener("mousemove", function (e) { var h = e.target.closest(".vt-hero"); if (!h) return; var r = h.getBoundingClientRect(); h.style.setProperty("--mx", ((e.clientX - r.left) / r.width - .5).toFixed(3)); h.style.setProperty("--my", ((e.clientY - r.top) / r.height - .5).toFixed(3)); });
      ov.addEventListener("load", ajustar, true); window.addEventListener("resize", ajustar); if (document.fonts) document.fonts.ready.then(ajustar);
      document.addEventListener("keydown", tecla); S.api = { ir: function (k) { i = k; trocarAba(); }, indice: function () { return i; }, sair: sair, total: n }; desenhar(); mudou();
    }
    /* ---------- render ---------- */
    function render() {
      // uma tela só no painel: o cliente (a apresentação e a proposta abrem por cima, em tela própria)
      if (S.passo > 1) S.passo = 0;
      raiz.innerHTML = '<div class="sv sv-cli">' + tCliente() + "</div>"; palco();
      var inp = raiz.querySelector("#svcnpj"); if (inp && S.focar !== false && S.passo === 0) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }

    function geocodar() {
      var c = S.cliente; S.geo = "busca"; c.lat = c.lon = null;
      function norm(x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
      function porCep() {
        var cep = String(c.cep).replace(/\D/g, ""); if (cep.length !== 8) return Promise.resolve(null);
        return fetch("https://cep.awesomeapi.com.br/json/" + cep).then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { return d && d.lat && d.lng && norm(d.city) === norm(c.cidade) ? { lat: +d.lat, lon: +d.lng, prec: "cep" } : null; }).catch(function () { return null; });
      }
      function texto(txt, prec) {
        return fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=" + encodeURIComponent(txt)).then(function (r) { return r.json(); })
          .then(function (a) { return a && a[0] ? { lat: +a[0].lat, lon: +a[0].lon, prec: prec } : null; }).catch(function () { return null; });
      }
      porCep().then(function (r) { return r || texto([c.rua, c.cidade, c.uf].filter(Boolean).join(", "), "endereço"); })
        .then(function (r) { return r || texto(c.cidade + ", " + c.uf, "município"); })
        .then(function (r) { if (r) { c.lat = r.lat; c.lon = r.lon; c.prec = r.prec; S.geo = "ok"; } else S.geo = "falha"; render(); });
    }

    // Monta os dados do Word a partir da proposta salva
    function dadosWord(p) {
      var c = S.cliente, q = p.qp || { mini: S.linhas.mini.qtd, standard: S.linhas.standard.qtd }, tel = 0, web = 0, itens = [];
      p.itens.forEach(function (i) { if (/^(Extra: )?Telefone/.test(i.desc)) tel += i.qtd; if (/^(Extra: )?Webex/.test(i.desc)) web += i.qtd; });
      var notas = [];
      var comPromo = p.orcCheio != null && p.mesesPromo > 0; // promoção encerrada: proposta com o preço normal, sem fases
      if (comPromo) {
        var mp = p.mesesPromo;
        p.itens.forEach(function (i) {
          var d = i.desc;
          if (i.gr == null) d += " (" + brl(i.unit) + " cada nos " + mp + " primeiros meses; " + brl(i.unitCheio) + " a partir do " + (mp + 1) + "º mês)";
          else if (i.gr === 0) { d += " (GRÁTIS durante todo o contrato)"; notas.push(i.desc.replace("Extra: ", "").replace(/ \(.*\)/, "") + " (" + i.qtd + "): grátis durante todo o contrato."); }
          else {
            d += " (GRÁTIS nos " + i.gr + " primeiros meses; " + (i.gr < mp ? "do mês " + (i.gr + 1) + " ao " + mp + ": " + brl(i.unitPromo) + " cada; a partir do " + (mp + 1) + "º mês: " : "a partir do mês " + (i.gr + 1) + ": ") + brl(i.unitCheio) + " cada)";
            notas.push(i.desc.replace("Extra: ", "").replace(/ \(.*\)/, "") + " (" + i.qtd + "): grátis nos " + i.gr + " primeiros meses; a cobrança começa no mês " + (i.gr + 1) + ", a " + brl(i.gr < mp ? i.unitPromo : i.unitCheio) + " por mês cada" + (i.gr < mp ? " (e " + brl(i.unitCheio) + " a partir do " + (mp + 1) + "º mês)" : "") + ".");
          }
          itens.push({ desc: d, qtd: i.qtd, total: i.total > 0 ? brl(i.total) : "Grátis" });
        });
        notas.unshift("Preço promocional dos planos válido nos " + mp + " primeiros meses; a partir do " + (mp + 1) + "º mês vale o preço de 12 meses.");
      }
      else p.itens.forEach(function (i) { var gr = i.gratis || (i.gr != null && !(i.total > 0)); itens.push({ desc: i.desc.replace(/^Kit completo, \d+ itens \((.*)\)$/, "Kit $1") + (gr ? " (GRÁTIS" + (i.gr > 0 ? " nos " + i.gr + " primeiros meses" : " durante todo o contrato") + ")" : " (" + brl(i.unit) + " cada)"), qtd: i.qtd, total: gr ? "Grátis" : brl(i.total) }); });
      if (p.dFaixa > 0) itens.push({ desc: "Desconto por quantidade (" + p.faixaPct + "%)", qtd: "", total: "- " + brl(p.dFaixa) });
      var total = p.final != null ? p.final : p.tabela;
      if (!p.recalc && p.final != null && p.final < p.tabela - 0.005) itens.push({ desc: "Desconto aprovado", qtd: "", total: "- " + brl(p.tabela - p.final) });
      if (p.cron && p.cron.length > 1) p.cron.forEach(function (f) { itens.push({ n: "", desc: "TOTAL MENSAL (" + (f.ate ? (f.de === f.ate ? "MÊS " + f.de : "MESES " + f.de + " A " + f.ate) : "A PARTIR DO MÊS " + f.de) + ")", qtd: "", total: brl(f.total) }); });
      else itens.push({ n: "", desc: "TOTAL MENSAL", qtd: "", total: brl(total) });
      p.unica.forEach(function (i) { itens.push({ n: "", desc: i.desc + " (pagamento único)", qtd: i.qtd, total: i.gratis ? "Grátis" : brl(i.total) }); });
      var min = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 };
      var cidade = String(c.cidade || "").toLowerCase().split(" ").map(function (w, i) { return i && min[w] ? w : w.charAt(0).toUpperCase() + w.slice(1); }).join(" ");
      var hoje = new Date(p.data), dd = function (n) { return String(n).padStart(2, "0"); };
      return { numero: p.numero, data: dd(hoje.getDate()) + "/" + dd(hoje.getMonth() + 1) + "/" + hoje.getFullYear(), prazo: p.prazo, exemplo: !!cfg.exemplo, total: total,
        cliente: { razao: c.razao, cidadeNome: cidade, uf: c.uf, natCod: c.natCod, logo: c.logo }, consultor: consultor() || {}, qtd: q, linhas_tel: tel, linhas_webex: web, itens: itens, promo: comPromo && p.cron ? { meses: p.mesesPromo, fases: p.cron.map(function (f) { return { de: f.de, ate: f.ate, total: f.total, texto: brl(f.total) }; }), notas: notas } : null };
    }
    /* ---------- formulario "Gerar proposta Word" (mesmo modelo de tela usado nos TUPs) ---------- */
    var TRAT = ["EXMO. SR.", "EXMA. SRA.", "ILMO. SR.", "ILMA. SRA.", "SR.", "SRA.", "DR.", "DRA.", "SR(A)."];
    var DESC_PADRAO = "Kits de antena satelital completos, cedidos em comodato, com internet via satélite; telefone no celular via QR Code, com ligações ilimitadas para todo o Brasil (DDD, sem DDI), com a antena ligada e com visão do céu; Webex para reuniões e aulas on-line; envio do kit por Correios ou empresa de entrega com frete grátis, com instalação por conta da contratante; assistência técnica e manutenção pela Método.";
    function nomeCidade(t) { var min = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 }; return String(t || "").toLowerCase().split(" ").map(function (w, i) { return i && min[w] ? w : w.charAt(0).toUpperCase() + w.slice(1); }).join(" "); }
    function hojeBR() { var d = new Date(), z = function (n) { return String(n).padStart(2, "0"); }; return z(d.getDate()) + "/" + z(d.getMonth() + 1) + "/" + d.getFullYear(); }
    // Dados do municipio para a prefeitura: nome oficial (IBGE) e prefeito/brasao (Wikipedia, conferidos pelo codigo IBGE)
    function municipio(c, depois) {
      if (c.natCod !== "1244" || !c.ibge) return;
      if (c.muni) { if (c.muni.buscando && depois) c.muni.espera.push(depois); return; }
      var m = c.muni = { buscando: true, espera: depois ? [depois] : [] };
      var W = "https://pt.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&action=query";
      function fonte(titulo) { return fetch(W + "&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=" + encodeURIComponent(titulo)).then(function (r) { return r.json(); }).then(function (j) { var p = j.query.pages[0]; return p.revisions ? p.revisions[0].slots.main.content : ""; }); }
      function limpo(t) { return String(t || "").replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, "").replace(/\{\{[^{}]*\}\}/g, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "").trim(); }
      function campo(w, nome) { var r = new RegExp("\\|\\s*" + nome + "\\s*(?:<!--[\\s\\S]*?-->)?\\s*=([^\\n]*)", "i").exec(w); return r ? limpo(r[1]) : ""; }
      var pop = fetch("https://servicodados.ibge.gov.br/api/v3/agregados/4714/periodos/2022/variaveis/93?localidades=N6%5B" + c.ibge + "%5D").then(function (r) { return r.json(); }).then(function (j) { m.pop = +j[0].resultados[0].series[0].serie["2022"] || 0; }).catch(function () { });
      fetch("https://servicodados.ibge.gov.br/api/v1/localidades/municipios/" + c.ibge).then(function (r) { return r.json(); }).then(function (j) {
        m.nome = j.nome; var uf = j.microrregiao ? j.microrregiao.mesorregiao.UF : j["regiao-imediata"]["regiao-intermediaria"].UF;
        var base = "Predefinição:Info/Município do Brasil/", ts = [base + m.nome + " (" + uf.nome + ")", base + m.nome, m.nome + " (" + uf.nome + ")", m.nome];
        return ts.reduce(function (antes, t) { return antes.then(function (w) { return w || fonte(t).then(function (x) { return x.indexOf(c.ibge) >= 0 && /\|\s*prefeito/i.test(x) ? x : ""; }); }); }, Promise.resolve(""));
      }).then(function (w) {
        if (!w) return;
        var fim = +(campo(w, "fim_mandato").match(/\d{4}/) || [0])[0];
        if (fim >= new Date().getFullYear()) { m.prefeito = campo(w, "prefeito").replace(/\s+/g, " "); m.fim = fim; }
        var arq = campo(w, "brasão"); if (!arq) return;
        return fetch(W + "&prop=imageinfo&iiprop=url&iiurlwidth=360&titles=" + encodeURIComponent("File:" + arq)).then(function (r) { return r.json(); }).then(function (j) {
          return fetch(j.query.pages[0].imageinfo[0].thumburl).then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (ok) { var f = new FileReader(); f.onload = function () { m.brasao = f.result; ok(); }; f.readAsDataURL(b); }); });
        });
      }).catch(function () { }).then(function () { return pop; }).then(function () { m.buscando = false; m.espera.forEach(function (f) { f(); }); });
    }
    function logoProposta() { var c = S.cliente, F = S.form; return F.upload || (F.buscar ? (c.muni && c.muni.brasao) || c.logo : ""); }
    function extenso(v) {
      var U = "zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split(" "), D = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"], C = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
      function ate(n) { if (n === 100) return "cem"; var p = []; if (n >= 100) { p.push(C[Math.floor(n / 100)]); n %= 100; } if (n >= 20) { p.push(D[Math.floor(n / 10)]); n %= 10; } if (n) p.push(U[n]); return p.join(" e "); }
      var t = Math.round(v * 100), r = Math.floor(t / 100), ct = t % 100, mil = Math.floor(r / 1000), rs = r % 1000, x = "";
      if (mil) x = mil === 1 ? "mil" : ate(mil) + " mil";
      if (rs) x += (x ? (rs < 100 || rs % 100 === 0 ? " e " : ", ") : "") + ate(rs);
      x = (x || "zero") + (r === 1 ? " real" : " reais");
      return x + (ct ? " e " + ate(ct) + (ct === 1 ? " centavo" : " centavos") : "");
    }
    function abrirForm() {
      var c = S.cliente; if (!c.ok || S.fv) return;
      if (!S.form || S.form.cnpj !== c.cnpj) { var pref = c.natCod === "1244"; S.form = { cnpj: c.cnpj, cliente: pref ? "Prefeitura Municipal de " + nomeCidade(c.cidade) : c.razao, auto: pref, municipio: nomeCidade(c.cidade), uf: c.uf, trat: c.natCod.charAt(0) === "1" ? "EXMO. SR." : "SR.", nome: "", cargo: pref ? "PREFEITO" : "", numero: "", data: hojeBR(), desc: DESC_PADRAO, msg: "", buscar: true, upload: "", confirmar: false, manual: S.desc.tipo === "total" && S.desc.valor ? String(S.desc.valor).replace(".", ",") : "", aberto: false }; }
      var F = S.form, ov = document.createElement("div"); ov.className = "svf"; S.fv = ov; TELA.appendChild(ov); TELA.classList.add("svf-on");
      function campo(rot, f, extra, ph) { return '<label class="' + (extra || "") + '"><span>' + rot + '</span><input data-ff="' + f + '" value="' + esc(F[f]) + '" placeholder="' + esc(ph || "") + '"></label>'; }
      function preencheMunicipio() {
        var m = c.muni; if (!m || m.buscando) return;
        if (m.nome && F.municipio === nomeCidade(c.cidade)) { F.municipio = m.nome; if (F.auto) F.cliente = "Prefeitura Municipal de " + m.nome; }
        if (m.prefeito && !F.nome) F.nome = m.prefeito.toUpperCase();
      }
      function valores() { var k = calcular(), n = S.linhas.mini.qtd + S.linhas.standard.qtd, t = k.final != null ? k.final : k.tabela; return { k: k, n: n, t: t }; }
      // Valor real de cada antena, item a item, para o consultor conferir
      function detalhe(k) {
        function ln(x, mes) { var nome = x.desc.replace(/ \((Mini X|Standard|Antena satelital Mini X|Antena satelital Standard|Starlink Mini X|Starlink Standard)\)/, "").replace(/^Kit completo.*$/, "Kit completo"); return '<div class="svf-it"><span>' + esc(nome) + "<small>" + x.qtd + " × " + (x.gratis ? "grátis" : brl(x.unit) + (mes ? "/mês" : "")) + "</small></span><b>" + brl(x.total) + "</b></div>"; }
        function soma(l) { return l.reduce(function (a, x) { return a + x.total; }, 0); }
        var h = "";
        Object.keys(cfg.produtos).concat([""]).forEach(function (p) {
          var mes = k.itens.filter(function (x) { return (x.prod || "") === p; }), un = k.unica.filter(function (x) { return (x.prod || "") === p; });
          if (!mes.length && !un.length) return;
          h += '<div class="svf-bloco"><h4><span>' + esc(p ? cfg.produtos[p].nome : "Itens avulsos") + (p ? " (" + (k.qp ? k.qp[p] : S.linhas[p].qtd) + ")" : "") + "</span><b>" + brl(soma(mes)) + "/mês</b></h4>" + mes.map(function (x) { return ln(x, true); }).join("") + (un.length ? '<div class="svf-un">Cobrança única</div>' + un.map(function (x) { return ln(x, false); }).join("") : "") + "</div>";
        });
        if (k.sub - (k.final != null ? k.final : k.tabela) > 0.005) h += '<div class="svf-it"><span>Desconto</span><b>- ' + brl(k.sub - (k.final != null ? k.final : k.tabela)) + "</b></div>";
        if (k.orc) k.cron.slice(1).forEach(function (f) { h += '<div class="svf-it"><span>' + (f.ate ? (f.de === f.ate ? "Mês " + f.de : "Meses " + f.de + " a " + f.ate) : "A partir do mês " + f.de) + "<small>cobrança mensal</small></span><b>" + brl(f.total) + "/mês</b></div>"; });
        return h;
      }
      // próxima versão: conta as propostas já gravadas com o mesmo número, cidade, UF e data
      function versaoProxima() { var n = F.numero.trim(); return 1 + (S.lista || []).filter(function (p) { return String(p.numero).trim() === n && (p.municipio || "") === F.municipio.trim() && (p.uf || "") === F.uf.trim() && (p.data || "") === F.data; }).length; }
      function arquivo() { return (F.numero || "—") + " - " + F.municipio + " - " + F.uf + " - " + F.data.replace(/\//g, "-") + " - v" + versaoProxima() + " - Método Satelital.docx"; }
      // Número do Ploomes já usado em proposta de outro cliente (lista das propostas gravadas)
      function repetido() {
        var n = F.numero.trim(), l = S.lista || [];
        var x = n && l.filter(function (p) { return String(p.numero).trim() === n && (p.cnpj || "") !== (c.cnpj || ""); })[0];
        return x ? '<div class="svf-espera">O número ' + esc(n) + " já foi usado na proposta de <b>" + esc(x.cliente || "outro cliente") + "</b>" + (x.municipio ? " (" + esc(x.municipio) + (x.uf ? "/" + esc(x.uf) : "") + ")" : "") + ". Confira o número no Ploomes.</div>" : "";
      }
      function destinatario() { var p = c.natCod === "1244"; return "À " + F.cliente.toUpperCase() + (p ? " - " + F.uf : "") + (F.nome ? "<br>A/C " + (/^(EXMA|ILMA|SRA|DRA)/.test(F.trat) ? "DA " : F.trat === "SR(A)." ? "DO(A) " : "DO ") + F.trat + " " + esc(F.nome.toUpperCase()) + (F.cargo ? " (" + esc(F.cargo.toUpperCase()) + ")" : "") : ""); }
      function modal() {
        if (!F.confirmar) return "";
        var v = valores(); function ln(r, x) { return '<div class="svf-ln"><span>' + r + "</span><b>" + x + "</b></div>"; }
        return '<div class="svf-modal"><div><h3>Confirmar e gerar o Word</h3>' + ln("Cidade", esc(F.municipio + " — " + F.uf)) + ln("Destinatário", F.nome ? esc(F.trat + " " + F.nome.toUpperCase() + (F.cargo ? " (" + F.cargo.toUpperCase() + ")" : "")) : esc(F.cliente)) + ln("Proposta", "Nº " + esc(F.numero) + " · " + esc(F.data)) + repetido() + ln("Consultor", esc((consultor() || {}).nome || "—")) + ln("Total mensal", brl(v.t) + (cfg.exemplo ? " (exemplo)" : "")) + '<div class="svf-det">' + detalhe(v.k) + "</div>" + ln("Arquivo", esc(arquivo())) +
          '<p><button data-fa="cancelar">Cancelar</button><button class="prin" data-fa="confirmar">Confirmar e baixar</button></p></div></div>';
      }
      // Total mensal combinado na negociacao (dentro do limite de desconto do consultor)
      function aplicaManual(v) {
        var txt = v.replace(/[^\d.,]/g, ""), num = +(txt.indexOf(",") >= 0 ? txt.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(txt) ? txt.replace(/\./g, "") : txt) || 0;
        F.manual = num ? txt : ""; F.aberto = true; S.desc = { tipo: num ? "total" : "pct", valor: num, aprovado: null };
      }
      // situação do pedido de desconto deste número e deste cliente na lista gravada (a mais recente primeiro)
      function pedidoDesc() {
        var n = F.numero.trim(); if (!n) return null;
        return (S.lista || []).filter(function (p) { return String(p.numero).trim() === n && (p.cnpj || "") === (c.cnpj || "") && /desconto/i.test(p.status || ""); })[0] || null;
      }
      function sincronizaAprovacao() {
        var p = pedidoDesc();
        if (p && p.aprovado != null && !p.pendente && /aprovado/i.test(p.status || "") && S.desc.valor > 0) S.desc.aprovado = +p.aprovado;
      }
      function estourou() {
        var p = pedidoDesc(), d = function (t) { return t ? new Date(t).toLocaleDateString("pt-BR") : ""; };
        if (p && p.pendente) return '<div class="svf-espera">Pedido de desconto enviado em ' + d(p.criado_em) + ": aguardando a diretoria. Quando aprovar, o valor aparece aqui e a proposta é liberada.</div>";
        var rec = p && /recusado/i.test(p.status || "") ? '<div class="svf-bloq">A diretoria recusou o desconto pedido em ' + d(p.criado_em) + ". Ajuste o valor ou peça de novo.</div>" : "";
        return rec + '<div class="svf-bloq">O valor passa do seu limite de desconto (' + String(cfg.limiteDesconto).replace(".", ",") + "%). Peça a aprovação da diretoria.</div>" +
          (F.numero.trim() ? '<button class="svf-gerar sec" data-fa="pedir">Pedir aprovação à diretoria</button>' : '<div class="svf-nota">Preencha o número da proposta (Ploomes) para pedir a aprovação.</div>');
      }
      function aprovadoMsg(k) { return S.desc.aprovado != null && k.final != null && S.desc.valor > 0 ? '<div class="svf-ok">✔ Desconto aprovado pela diretoria: ' + brl(k.final) + "/mês.</div>" : ""; }
      function avisoManual(k) { return !k.vazio && k.pendente ? estourou() : aprovadoMsg(k); }
      function avisoProjeto() { return '<div class="svf-bloq">Esta quantidade de antenas será tratada como projeto dentro da empresa. A proposta não é gerada aqui.</div>'; }
      function manual() {
        var k = calcular();
        if (k.projeto) return avisoProjeto();
        if (!cfg.limiteDesconto && !F.aberto && !F.manual) return '<div class="svf-man"><button data-fa="manualab">▶ Pedir valor mensal diferente da tabela (precisa da diretoria)</button></div>'; // limite 0: todo desconto passa pela diretoria
        var aberto = F.aberto || F.manual || k.pendente, h = '<div class="svf-man"><button data-fa="manualab">' + (aberto ? "▼" : "▶") + " Valor mensal diferente da tabela (uso raro)</button>";
        if (aberto) {
          h += '<label><span>Total mensal manual (R$)</span><input type="text" inputmode="decimal" data-ff="manual" value="' + esc(F.manual) + '" placeholder="R$ 0,00"></label>';
          h += '<div id="svfAviso">' + avisoManual(k) + "</div>";
        }
        return h + "</div>";
      }
      function faltas() {
        var x = []; if (c.situacao !== "ATIVA") x.push("empresa ATIVA na Receita"); if (!F.municipio.trim() || !F.uf.trim()) x.push("cidade e UF"); if (!F.cliente.trim()) x.push("órgão ou empresa"); if (!F.numero.trim()) x.push("número da proposta");
        if (!/^\d{2}\/\d{2}\/\d{4}$/.test(F.data)) x.push("data (dd/mm/aaaa)"); if (!consultor()) x.push("consultor responsável"); if (orcDeOutro()) x.push("confirmar o orçamento deste cliente"); if (calcular().vazio || !calcular().orc) x.push("orçamento"); else { if (calcular().projeto) x.push("projeto"); if (calcular().pendente) x.push("limite de desconto"); }
        return x;
      }
      function resumo() {
        var val = valores(), k = val.k, falta = faltas();
        function ln(r, v) { return "<div class=\"svf-ln\"><span>" + r + "</span><b>" + v + "</b></div>"; }
        var valoresLado = '<div class="svf-tt">Total mensal' + (k.orc ? " (" + k.mesesPromo + " primeiros meses)" : "") + '</div><div class="svf-total">' + (k.vazio ? "—" : brl(val.t)) + "</div>" + (k.vazio ? "" : '<div class="svf-sub"><i>' + extenso(val.t) + "</i></div>" + detalhe(k) + '<div class="svf-ok">✔ Frete grátis (envio incluso no valor)</div>' + (k.orc ? '<button data-fa="limparorc" class="svf-lo">Limpar orçamento e começar do zero</button>' : "")) + (cfg.exemplo ? '<div class="svf-ex">Valores de exemplo</div>' : "");
        return (k.projeto ? '<div class="svf-tt">Projeto</div>' + avisoProjeto() : valoresLado) +
          ln("Destinatário", destinatario()) + ln("Proposta", "Nº " + esc(F.numero || "—") + " · " + esc(F.data)) + ln("Consultor", esc((consultor() || {}).nome || "—")) + repetido() +
          ln("Antenas", (k.qp ? k.qp.mini : S.linhas.mini.qtd) + " Mini X + " + (k.qp ? k.qp.standard : S.linhas.standard.qtd) + " Standard") + ln(c.natCod === "1244" ? "Brasão" : "Logo", logoProposta() ? "✔ na capa" : "em branco (colocar no Word)") + ln("Modelo", "Proposta padrão Método") +
          (function (f) { return f.length ? '<div class="svf-falta">Falta: ' + f.join(", ") + ".</div>" : ""; })(falta.filter(function (x) { return !/limite de desconto|^projeto$/.test(x); })) + (F.msg ? '<div class="svf-msg">' + esc(F.msg) + "</div>" : "") + '<div class="svf-arq"><svg class="sat-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>' + esc(arquivo()) + "</div>" +
          '<button class="svf-gerar" data-fa="gerar"' + (falta.length ? " disabled" : "") + ">Gerar proposta Word</button><p>Textos jurídicos ficam no modelo Word. Cada nova geração do mesmo número, município e data vira v2, v3...</p>";
      }
      function desenhar() {
        // tira o foco do campo antes de redesenhar: o "change" do campo roda agora, e não no meio da troca da tela
        var foco = document.activeElement; if (foco && ov.contains(foco) && foco.blur) foco.blur();
        preencheMunicipio(); sincronizaAprovacao();
        var rol = ov.querySelector(".svf-corpo"), y = rol ? rol.scrollTop : 0, lp = logoProposta(), pref = c.natCod === "1244", m = c.muni || {};
        ov.innerHTML = '<div class="svf-box"><div class="svf-cab"><button data-fa="apres">‹ Apresentação</button><button data-fa="orc">‹ Orçamento</button><div><em>Proposta</em><h2>Gerar proposta Word</h2><p>Modelo de proposta. Preencha os campos e baixe o .docx.</p></div><button class="svf-x" data-fa="fechar" aria-label="Fechar">✕</button></div>' +
          '<div class="svf-corpo"><div class="svf-col">' +
          '<section><h3>1 · Cliente e destinatário</h3><div class="svf-g g0">' + campo("Órgão ou empresa", "cliente") + '</div><div class="svf-g g1">' + campo("Cidade", "municipio") + campo("UF", "uf") + "</div>" + (m.nome ? '<div class="svf-ok">✔ Município confirmado: ' + esc(m.nome + " — " + c.uf) + " <small>IBGE " + esc(c.ibge) + "</small></div>" : "") + '<div class="svf-g g2"><label><span>Tratamento</span><select data-ff="trat">' + TRAT.map(function (t) { return "<option" + (t === F.trat ? " selected" : "") + ">" + t + "</option>"; }).join("") + "</select></label>" + campo("Nome do destinatário", "nome", "", c.natCod === "1244" ? "Nome do prefeito(a)" : "Nome de quem recebe") + campo("Cargo", "cargo") + "</div>" + (m.buscando ? '<div class="svf-nota">Buscando prefeito e brasão...</div>' : m.prefeito ? '<div class="svf-nota"><svg class="sat-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>Prefeito(a) eleito(a): <b>' + esc(m.prefeito) + "</b> <small>Wikipédia · mandato até " + m.fim + " · confira antes de enviar</small></div>" : pref ? '<div class="svf-nota">Nome do prefeito não confirmado. Preencha à mão.</div>' : "") +
          '<div class="svf-logo"><div class="svf-img' + (lp && lp === c.logo ? " " + (c.logoFundo || "") : "") + '">' + (lp ? '<img src="' + lp + '" alt="">' : "?") + "</div><div><b>" + (pref ? "Brasão do município" : "Logo do cliente") + "</b><span>" + esc(F.upload ? "Imagem enviada por você." : !F.buscar ? "Busca desligada." : m.brasao ? "Brasão de " + m.nome + " (Wikipédia)" : c.logo ? "Logo confirmada no site oficial." : c.logoMsg || "Sem logo informada.") + '</span>' + (pref && lp ? "" : '<div>' + (pref ? "" : '<label class="svf-ck2"><input type="checkbox" data-ff="buscar"' + (F.buscar ? " checked" : "") + '>Buscar na internet</label>') + '<label class="svf-up">' + (pref ? "Enviar brasão" : "Enviar logo") + ' (.jpg/.png)<input type="file" accept="image/png,image/jpeg" data-ff="arquivo"></label></div>') + '</div></div></section>' +
          '<section><h3>2 · Proposta</h3><div class="svf-g g3">' + campo("Número da proposta", "numero", "", "Obrigatório: número do Ploomes") + campo("Data", "data") + '<label><span>Prazo do contrato' + (calcular().orc ? " <small>(vem do orçamento)</small>" : "") + '</span><select data-ff="prazo">' + cfg.prazos.map(function (p) { return '<option value="' + p + '"' + (p === S.prazo ? " selected" : "") + ">" + p + " meses</option>"; }).join("") + "</select></label></div>" +
          '<div class="svf-g g0"><label><span>Consultor responsável</span><select data-ff="consultor">' + opcoesConsultor() + "</select></label></div>" +
          (calcular().orc ? '<div class="svf-g g4 orc">' + Object.keys(cfg.produtos).map(function (k) { var kc = calcular(); return '<label><span>' + esc(cfg.produtos[k].nome) + '</span><input readonly value="' + (kc.qp[k] || 0) + '"></label>'; }).join("") + "</div>" +
            '<p class="svf-nota">Quantidades, itens extras e valores vêm do orçamento. Para alterar, use <b>‹ Orçamento</b>.</p>' + manual()
            : '<div class="svf-semorc"><b>Falta montar o orçamento.</b><span>Escolha os planos e os itens extras no orçamento; a proposta usa exatamente aqueles valores.</span><button class="svf-gerar" data-fa="orc">Montar o orçamento ›</button></div>') +
          avisoOrc() + "</section>" +
          '<section><h3>3 · Item de investimento</h3><label><span>Descrição do serviço (padrão da proposta, editável)</span><textarea data-ff="desc" rows="4">' + esc(F.desc) + "</textarea></label></section></div>" +
          '<aside class="svf-res">' + resumo() + "</aside></div></div>" + modal();
        ov.querySelector(".svf-corpo").scrollTop = y;
      }
      function so_resumo() { sincronizaAprovacao(); ov.querySelector(".svf-res").innerHTML = resumo(); var av = ov.querySelector("#svfAviso"); if (av) av.innerHTML = avisoManual(calcular()); }
      function pedirAprovacao() {
        if (!opc.pedirAprovacao || !F.numero.trim()) return;
        var fo = document.activeElement; if (fo && ov.contains(fo) && fo.blur) fo.blur(); // aplica o valor digitado antes de enviar
        var p = montarProposta(F.numero.trim()), k = calcular();
        p.status = "Desconto aguardando diretoria";
        F.msg = "Enviando o pedido à diretoria..."; so_resumo();
        opc.pedirAprovacao({ numero: F.numero.trim(), municipio: F.municipio.trim(), uf: F.uf.trim(), data: F.data, cliente: F.cliente.trim(), cnpj: c.cnpj, prazo: S.prazo, total: k.pedido, status: p.status, pendente: true, proposta: p })
          .then(function () { F.msg = "Pedido enviado. A diretoria vê no Painel da diretoria; quando aprovar, a proposta é liberada aqui."; return opc.propostas ? opc.propostas().then(function (l) { S.lista = l || []; }) : null; },
            function (e) { F.msg = "Não foi possível enviar o pedido: " + (e && e.message || e) + "."; })
          .then(function () { if (S.fv === ov) desenhar(); });
      }
      S.fdesenha = desenhar;
      function fechar() { ov.remove(); S.fv = null; S.fdesenha = null; TELA.classList.remove("svf-on"); mudou(); }
      ov.addEventListener("input", function (e) { var t = e.target, f = t.dataset.ff; if (!f || t.type === "file" || t.type === "checkbox" || t.tagName === "SELECT" || f === "qtd") return;
        if (f === "manual") { clearTimeout(F.espera); var v = t.value; F.espera = setTimeout(function () { if (!ov.isConnected) return; aplicaManual(v); so_resumo(); var av = ov.querySelector("#svfAviso"); if (av) av.innerHTML = avisoManual(calcular()); }, 500); return; }
        F[f] = f === "uf" ? t.value.toUpperCase().slice(0, 2) : t.value; F.msg = "";
        if (f === "cliente") F.auto = false; else if (f === "municipio" && F.auto) { F.cliente = "Prefeitura Municipal de " + F.municipio; ov.querySelector('[data-ff="cliente"]').value = F.cliente; } so_resumo(); });
      ov.addEventListener("change", function (e) {
        var t = e.target, f = t.dataset.ff, k = t.dataset.k; if (!f) return; F.msg = "";
        if (f === "arquivo") { var fr = new FileReader(); fr.onload = function () { F.upload = fr.result; desenhar(); }; if (t.files[0]) fr.readAsDataURL(t.files[0]); return; }
        if (f === "qtd") { var l = S.linhas[k], n = Math.max(0, Math.floor(+t.value || 0)); if (n && !l.qtd) { l.tel = true; l.webex = true; } l.qtd = n; S.desc.aprovado = null; }
        else if (f === "tel" || f === "webex") S.linhas[k][f] = t.checked;
        else if (f === "inst") S.linhas[k].inst = t.value;
        else if (f === "prazo") { S.prazo = +t.value; S.desc.aprovado = null; if (OFE()) OFE().setPrazo(S.prazo); }
        else if (f === "manual") aplicaManual(t.value);
        else if (f === "trat") F.trat = t.value;
        else if (f === "consultor") S.consNome = t.value;
        else if (f === "buscar") F.buscar = t.checked;
        else return;
        desenhar();
      });
      ov.addEventListener("click", function (e) {
        var b = e.target.closest("[data-fa]"); if (!b) return; var a = b.dataset.fa;
        if (a === "fechar") { fechar(); render(); }
        else if (a === "apres") { fechar(); ir(1); }
        else if (a === "orc") { if (OFE()) OFE().abrir("chefe"); }
        else if (a === "orcmanter") { if (OFE()) OFE().setDono(c.cnpj, c.razao); desenhar(); render(); }
        else if (a === "orczerar") { if (OFE()) { OFE().limpar(); OFE().setDono("", ""); } S.desc = { tipo: "pct", valor: 0, aprovado: null }; desenhar(); render(); }
        else if (a === "pedir") pedirAprovacao();
        else if (a === "manualab") { F.aberto = !(F.aberto || F.manual || calcular().pendente); if (!F.aberto) { F.manual = ""; S.desc = { tipo: "pct", valor: 0, aprovado: null }; } desenhar(); }
        else if (a === "gerar" && !faltas().length) { F.confirmar = true; desenhar(); }
        else if (a === "cancelar") { F.confirmar = false; desenhar(); }
        else if (a === "limparorc") { if (OFE()) OFE().limpar(); S.desc = { tipo: "pct", valor: 0, aprovado: null }; desenhar(); }
        else if (a === "confirmar") { F.confirmar = false; desenhar(); emitir(desenhar); }
      });
      municipio(c, function () { if (S.fv === ov) desenhar(); });
      if (opc.propostas) opc.propostas().then(function (l) { S.lista = l || []; if (S.fv === ov) so_resumo(); }, function () { /* sem lista: sem aviso */ });
      desenhar(); mudou();
    }
    function emitir(atualizar) {
      var F = S.form, p = montarProposta(F.numero.trim()), d = dadosWord(p);
      d.data = F.data; d.cliente.razao = F.cliente.trim(); d.cliente.cidadeNome = F.municipio.trim(); d.cliente.uf = F.uf.trim(); d.destinatario = { trat: F.trat, nome: F.nome.trim(), cargo: F.cargo.trim() }; d.descricao = F.desc.trim(); d.cliente.logo = logoProposta();
      F.msg = "Gerando o Word..."; atualizar();
      enviarWord(d, p, function (nome, aviso) { S.salvo = p; S.dadosWord = d; if (opc.propostas) opc.propostas().then(function (l) { S.lista = l || []; if (S.fdesenha) S.fdesenha(); }, function () { /* segue sem lista */ }); F.msg = "Word gerado: " + nome + (aviso ? " " + aviso : " (registrado nas propostas do Método Satelital)."); atualizar(); }, function (m) { F.msg = m; atualizar(); });
    }
    function enviarWord(dados, proposta, ok, erro) {
      opc.emitirWord(dados, proposta).then(function (r) { ok(r.nome, r.aviso); }, function (e) { erro("Não foi possível gerar o Word: " + (e.message || e) + "."); });
    }
    function montarProposta(numero) {
      var c = calcular(), k = S.cliente;
      var status = cfg.exemplo ? "Rascunho (preços de exemplo)" : (c.pendente ? "Rascunho interno (desconto aguardando diretoria)" : "Pronta para envio");
      var p = { numero: numero, data: new Date().toISOString(), cliente: k.razao, cnpj: k.cnpj, logo: k.logo, endereco: k.endereco, lat: k.lat, lon: k.lon, uf: k.uf, prazo: S.prazo, consultor: (consultor() || {}).nome || "",
        itens: c.itens, unica: c.unica, faixaPct: c.faixaPct, dFaixa: c.dFaixa, tabela: c.tabela, pedido: c.pedido, pedindo: c.pedindo, pendente: c.pendente, final: c.final, recalc: c.recalc, orcCheio: c.orc ? c.orcCheio : null, cron: c.orc ? c.cron : null, mesesPromo: c.orc ? c.mesesPromo : null, qp: c.qp || null, status: status, condicoes: cfg.condicoes.slice() };
      p.status = "Proposta emitida · " + p.status; return p;
    }

    /* ---------- eventos ---------- */
    function aoFecharOferta() { if (S.fv && S.fv.isConnected && S.fdesenha) S.fdesenha(); }
    TELA.addEventListener("sv-ofe-fechou", aoFecharOferta); limpezas.push(function () { TELA.removeEventListener("sv-ofe-fechou", aoFecharOferta); });
    function mudou() { if (opc.aoMudar) opc.aoMudar(); }
    function ir(i) { S.msg = ""; if (i >= 2) { S.passo = 0; render(); abrirForm(); return; } S.passo = Math.max(0, i); render(); if (S.passo === 1) abrirApresentacao(); }
    raiz.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b || b.tagName === "SELECT" || b.type === "checkbox" || b.type === "file") return;
      var a = b.dataset.a;
      if (a === "usar") { if (!S.consultando) { S.cliente.cnpj = b.dataset.cnpj; S.consultando = true; buscar(); } }
      else if (a === "passo") ir(+b.dataset.i);
      else if (a === "cvoltar") { S.cliente = novoEstado().cliente; S.msg = ""; S.geo = ""; S.consultando = false; S.orcAviso = ""; render(); }
      else if (a === "copiar") { var cc = S.cliente; if (cc.lat != null && navigator.clipboard) navigator.clipboard.writeText(cc.lat.toFixed(6) + ", " + cc.lon.toFixed(6)); b.textContent = "Copiado"; }
      else if (a === "orcmanter") { if (OFE()) OFE().setDono(S.cliente.cnpj, S.cliente.razao); S.orcAviso = ""; render(); if (S.fdesenha) S.fdesenha(); }
      else if (a === "orczerar") { if (OFE()) { OFE().limpar(); OFE().setDono("", ""); } S.orcAviso = ""; S.desc = { tipo: "pct", valor: 0, aprovado: null }; render(); if (S.fdesenha) S.fdesenha(); }
      else if (a === "limparrec") { try { localStorage.removeItem(K_RECENTES); } catch (x) { /* ignora */ } render(); }
    });

    // CNPJs consultados ficam gravados neste navegador (so para testes, ate LIM_TESTE); seus nomes aparecem abaixo do campo
    var K_RECENTES = "svCnpjsRecentes";
    function testes() { return (cfg.cnpjsTeste || []).map(function (t) { return { nome: t.nome, cnpj: t.cnpj, tipo: /prefeitura/i.test(t.nome) ? "publico" : "privado" }; }); }
    function recentes() { try { var l = JSON.parse(localStorage.getItem(K_RECENTES) || "null"); if (Array.isArray(l)) return l; } catch (e) { /* ignora */ } return []; }
    function gravaTeste(c) {
      var fc = cnpjFmt(String(c.cnpj).replace(/\D/g, "")); if (testes().some(function (t) { return t.cnpj === fc; })) return "";
      var l = recentes().filter(function (t) { return t.cnpj !== fc; });
      l.unshift({ nome: c.razao || c.fantasia || c.cnpj, cnpj: fc, tipo: String(c.natCod || "").charAt(0) === "1" ? "publico" : "privado" });
      try { localStorage.setItem(K_RECENTES, JSON.stringify(l.slice(0, LIM_TESTE))); } catch (e) { /* ignora */ } return "";
    }
    // Consulta a Receita pela BrasilAPI; se falhar (fora do ar, limite de consultas, internet lenta), tenta a Minha Receita
    function consultaReceita(d) {
      function um(url) { var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 12000); return fetch(url, { signal: ctl.signal }).then(function (r) { clearTimeout(t); if (r.status === 404) throw new Error("nf"); if (!r.ok) throw new Error("http" + r.status); return r.json(); }, function (e) { clearTimeout(t); throw e; }); }
      return um("https://brasilapi.com.br/api/cnpj/v1/" + d).catch(function (e) { if (e.message === "nf") throw e; return um("https://minhareceita.org/" + d).catch(function (e2) { if (e2.message === "nf") throw e2; throw e; }); });
    }
    // Algumas empresas vem sem a rua na BrasilAPI: completa pela base publica CNPJ.ws (ate 3 consultas por minuto)
    function completaEndereco(j) {
      if (j.logradouro) return j;
      return fetch("https://publica.cnpj.ws/cnpj/" + String(j.cnpj).replace(/\D/g, "")).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
        var e = x && x.estabelecimento; if (!e || !e.logradouro) return j;
        j.descricao_tipo_de_logradouro = e.tipo_logradouro || ""; j.logradouro = e.logradouro; j.numero = e.numero === "SN" ? "S/N" : e.numero || ""; j.complemento = e.complemento || ""; j.bairro = e.bairro || j.bairro; j.cep = e.cep || j.cep;
        return j;
      }).catch(function () { return j; });
    }
    function buscar() {
      var d = S.cliente.cnpj.replace(/\D/g, "");
      if (!cnpjOk(d)) { S.msg = "CNPJ inválido. Confira os números."; S.consultando = false; render(); return; }
      S.cliente.cnpj = cnpjFmt(d); S.msg = "Consultando a Receita Federal..."; S.consultando = true; render();
      consultaReceita(d).then(completaEndereco).then(function (j) {
        var c = S.cliente;
        c.semRua = !j.logradouro;
        c.razao = j.razao_social || ""; c.fantasia = j.nome_fantasia || ""; c.cidade = j.municipio || ""; c.uf = j.uf || ""; c.ok = true;
        c.situacao = j.descricao_situacao_cadastral || "";
        c.endereco = [[j.descricao_tipo_de_logradouro, j.logradouro].filter(Boolean).join(" "), j.numero, j.complemento, j.bairro].filter(Boolean).join(", ") + " - " + c.cidade + "/" + c.uf;
        c.rua = [j.descricao_tipo_de_logradouro, j.logradouro].filter(Boolean).join(" ") + (j.numero && j.numero !== "S/N" && j.numero !== "SN" ? ", " + j.numero : ""); c.fone = j.ddd_telefone_1 ? "(" + String(j.ddd_telefone_1).slice(0, 2) + ") " + String(j.ddd_telefone_1).slice(2) : ""; c.natCod = String(j.codigo_natureza_juridica || ""); c.natureza = j.natureza_juridica || ""; c.ente = j.ente_federativo_responsavel || ""; c.cep = j.cep || ""; c.cnae = j.cnae_fiscal_descricao || ""; c.ibge = String(j.codigo_municipio_ibge || ""); c.muni = null; c.abertura = (j.data_inicio_atividade || "").split("-").reverse().join("/"); c.porte = j.porte || ""; c.email = j.email || "";
        S.msg = (c.situacao === "ATIVA" ? "Dados da Receita Federal." : "Este CNPJ está INATIVO na Receita Federal (situação: " + c.situacao + ").") + gravaTeste(c);
        if (OFE() && OFE().dono) { var dn = OFE().dono(); if (dn && !dn.cnpj) OFE().setDono(c.cnpj, c.razao); }
        render(); logoAuto(); geocodar(); municipio(c, render);
      }).catch(function (e) { S.consultando = false; S.msg = e.message === "nf" ? "CNPJ não encontrado na Receita Federal." : "Não foi possível consultar agora (" + (e.name === "AbortError" ? "sem resposta em 12 s" : e.message) + "). Tente de novo ou preencha à mão."; render(); });
    }
    // Escolhe fundo escuro para logos de texto claro (e claro para as demais), olhando os pixels visiveis
    function fundoLogo(c, depois) {
      var im = new Image();
      im.onload = function () {
        try {
          var cv = document.createElement("canvas"), w = cv.width = Math.min(im.width, 120), h = cv.height = Math.max(1, Math.round(im.height * w / im.width)), x = cv.getContext("2d");
          x.drawImage(im, 0, 0, w, h); var d = x.getImageData(0, 0, w, h).data, soma = 0, n = 0;
          for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { soma += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
          c.logoFundo = n && soma / n > 170 ? "esc" : "";
        } catch (e) { c.logoFundo = ""; }
        depois();
      };
      im.src = c.logo;
    }
    function logoAuto(depois) {
      var c = S.cliente; c.logo = ""; c.logoMsg = ""; c.siteUrl = ""; c.redes = {};
      c.logoMsg = "Verificando o site da empresa..."; render();
      var q = "cnpj=" + c.cnpj.replace(/\D/g, "") + "&nome=" + encodeURIComponent(c.fantasia && c.fantasia.length > 3 ? c.fantasia : c.razao) + "&cidade=" + encodeURIComponent(c.cidade) + "&email=" + encodeURIComponent(c.email) + "&uf=" + encodeURIComponent(c.uf) + "&nat=" + encodeURIComponent(c.natCod);
      (opc.buscarLogo ? opc.buscarLogo(q) : fetch("/api/satelital/logo?" + q).then(function (r) { return r.json(); })).then(function (j) {
        if (j.confirmado) { c.siteUrl = j.siteUrl || ""; c.redes = j.redes || {}; }
        if (j.ok) { c.logo = j.dataUrl; c.logoMsg = "Logo confirmada: " + j.prova + "."; fundoLogo(c, function () { render(); if (depois) depois(); }); } else c.logoMsg = j.motivo || "";
        render(); if (depois) depois();
      }).catch(function () { c.logoMsg = "Não foi possível verificar o site da empresa agora."; render(); });
    }
    raiz.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.dataset && e.target.dataset.f === "cnpj" && !S.consultando) { S.consultando = true; buscar(); } });
    raiz.addEventListener("input", function (e) {
      var t = e.target; if (t.dataset.f !== "cnpj") return; S.cliente.cnpj = t.value;
      var d = t.value.replace(/\D/g, ""); if (d.length === 14 && !S.consultando) { S.consultando = true; buscar(); }
    });

    render();
    function destruir() {
      if (S.api) S.api.sair("fim");
      if (S.fv) { S.fv.remove(); S.fv = null; }
      TELA.classList.remove("svp-on", "svf-on");
      limpezas.forEach(function (f) { f(); }); raiz.innerHTML = "";
    }
    return { setLimites: function (a, b) { cfg.limiteProjeto = a; cfg.limiteDesconto = b; salvarCfg(); }, elaborarProposta: function () { if (S.api && S.ov) S.api.sair(3); else { S.passo = 0; S.msg = S.cliente.ok ? "" : "Informe o CNPJ do cliente para elaborar a proposta. O orçamento fica guardado."; render(); abrirForm(); } }, estado: function () { return S; }, calcular: calcular, config: function () { return cfg; }, ir: ir, apresentar: function () { ir(1); }, destruir: destruir };
}
