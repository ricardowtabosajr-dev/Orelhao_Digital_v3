// Método Satelital: dados padrão do sistema de vendas (trazido do projeto Starlink-Vendas em 20/12/2026).
// TODOS OS PREÇOS ABAIXO SÃO FICTÍCIOS (exemplo: true). Preços e regras editados na tela ficam no banco
// (migração 023, tabela satelital_config); os textos e as abas da apresentação vêm sempre daqui.
export const SV_DADOS = {
  exemplo: true,
  // atalhos na tela inicial, so para a fase de teste (apagar na publicacao)
  cnpjsTeste: [
    { nome: "Prefeitura de Planaltina de Goiás", cnpj: "01.740.422/0001-66" },
    { nome: "Comida de Casa (Lago Norte)", cnpj: "10.403.355/0001-85" }
  ],
  prazos: [12, 24, 36],
  limiteProjeto: 5,
  limiteDesconto: 10, // EXEMPLO: % que o consultor pode conceder sozinho (a definir pela empresa)
  numPorAntena: { telefone: 1, webex: 1 },
  faixas: [
    { de: 6, pct: 5 },
    { de: 11, pct: 8 },
    { de: 21, pct: 10 }
  ],
  comps: {
    mini_antena:   { nome: "Antena satelital Mini X" },
    mini_cabo:     { nome: "Cabo da antena" },
    mini_ventosa:  { nome: "Ventosa (fixação no carro)" },
    mini_energia:  { nome: "Cabo de energia 12 V" },
    std_antena:    { nome: "Antena satelital Standard (com o suporte original)" },
    std_cabo:      { nome: "Cabo da antena" },
    std_energia:   { nome: "Cabo de energia (110/220 V)" },
    telefone:      { nome: "Telefone (software no celular, via QR Code)" },
    webex:         { nome: "Webex" }
  },
  produtos: {
    mini: {
      nome: "Antena satelital Mini X", sub: "Viagem e carro", img: "starlink_mini",
      comps: ["mini_antena", "mini_cabo", "mini_ventosa", "mini_energia"],
      inst: { valor: 500 }
    },
    standard: {
      nome: "Antena satelital Standard", sub: "Fixa na parede", img: "starlink_standard",
      comps: ["std_antena", "std_cabo", "std_energia"],
      inst: { valor: 900 }
    }
  },
  // Tabela de precos do KIT COMPLETO: valor MENSAL POR APARELHO, por quantidade (a partir de) e prazo. Editavel na tela (engrenagem).
  faixasQtd: [1, 2, 5],
  tabelaKit: {
    mini:     { 1: { 12: 350, 24: 326, 36: 300 }, 2: { 12: 340, 24: 315, 36: 290 }, 5: { 12: 330, 24: 310, 36: 285 } },
    standard: { 1: { 12: 495, 24: 460, 36: 426 }, 2: { 12: 480, 24: 445, 36: 415 }, 5: { 12: 470, 24: 435, 36: 405 } }
  },
  // precos de itens avulsos / extras, telefone e Webex
  precos: {
    mini_antena:  { 12: 300, 24: 280, 36: 260 },
    mini_cabo:    { 12: 20,  24: 18,  36: 16 },
    mini_ventosa: { 12: 15,  24: 14,  36: 12 },
    mini_energia: { 12: 15,  24: 14,  36: 12 },
    std_antena:   { 12: 450, 24: 420, 36: 390 },
    std_cabo:     { 12: 25,  24: 22,  36: 20 },
    std_energia:  { 12: 20,  24: 18,  36: 16 },
    telefone:     { 12: 60,  24: 55,  36: 50 },
    webex:        { 12: 40,  24: 36,  36: 32 }
  },
  usos: [
    "SAMU e atendimento de emergência fora do alcance da rede móvel",
    "Médicos atendendo escolas, hospitais, postos de saúde e áreas rurais",
    "Aulas online com Webex",
    "Áreas rurais e estradas"
  ],
  condicoes: [
    "O equipamento é cedido em comodato. Ao fim do contrato deve ser devolvido.",
    "O pacote tem um único valor mensal. A manutenção está incluída.",
    "A Método responde por defeito e mau funcionamento do equipamento.",
    "O cliente responde pela guarda do equipamento: roubo, perda, quebra, descarte e mau uso.",
    "Telefone ilimitado para todo o Brasil (DDD), sem DDI, com a antena ligada e visão do céu.",
    "A proteção de dados (LGPD) é responsabilidade do contratante. Se ceder o uso a terceiros, responde o dono da conexão.",
    "Antena Standard: energia 110/220 V. Antena Mini X: 12 V. Equipamento já adaptado.",
    "O plano de dados é o mesmo para todos."
  ],
  consultores: [{ nome: "Consultor de teste", fone: "", email: "" }],
  // Apresentacao ao cliente: mesmo modelo do painel Starlink da Mandala (cena a esquerda, painel com abas a direita). Sem precos.
  apresentacao: {
    cena: "/satelital/cena_fazenda.webp", // fazenda da Mandala, recortada do print do usuario (o original fica no repositorio do desenvolvedor)
    video: "/satelital/cenas/fazenda_viva.mp4", // maquete viva do palco (feita no Blender a partir da cena da Mandala); toca em laço, sem som
    videos: [], // videos da antena satelital: { titulo: "Como funciona", src: "/satelital/videos/arquivo.mp4" } (pode ter 2, 3 ou mais; alternam com a foto)
    // Cada aba abaixo aceita também:  video: "/satelital/videos/01_veicular.mp4"  (troca o palco quando a aba abre)
    //                                  videos: [{ titulo: "Veicular", src: "/satelital/videos/01_veicular.mp4" }]  (botão Assistir da aba)
    chip: "Antena satelital + Telefone + Webex", titulo: "A antena satelital agora tem telefone", sub: "Internet, número no seu celular e reuniões por vídeo num só pacote Método",
    intro: "**Acabou o sinal na estrada? Com a antena satelital, você continua falando.** Um **número exclusivo** para **ligar e receber** no seu celular, com **Webex**. Basta a antena ligada e com céu aberto.",
    contato: { chamada: "Quer levar essa solução para a sua empresa?", sub: "Fale com um especialista da Método.", fone: "0800 010 1100", email: "atendimento@metodotelecom.com.br" },
    tabs: [
      { label: "Mini X", precos: "mini",
        // vitrine: tela de venda (primeira em analise; aprovada, vira o padrao das outras)
        vitrine: { selo: "Antena satelital Mini X · independência para se comunicar", frase: "Onde você estiver,", destaque: "o contato existe.",
          apoio: "**24 horas por dia, 7 dias por semana:** a sua internet e o seu telefone vão com você.",
          // cada botao troca a antena por uma cena; x e y = ponto (em %) onde o feixe do satelite toca a antena. Para usar foto ou imagem 3D, trocar img.
          lugares: [
            { nome: "No carro", img: "/satelital/cenas/carro.webp", x: 47, y: 42, leg: "Antena no teto, satélite conectado" },
            { nome: "No escritório", img: "/satelital/cenas/escritorio.webp", x: 30, y: 23, leg: "Reunião Webex no computador" },
            { nome: "Na escola", img: "/satelital/cenas/escola.webp", x: 30, y: 23, leg: "Alunos estudando e conectados" },
            { nome: "Em qualquer lugar", img: "/satelital/cenas/ambulancia.webp", x: 49, y: 34.5, leg: "Na ambulância, falando com a médica na base" }
          ],
          passos: [["Antena Mini X", "Internet onde estiver", "1,10 kg, cabe na mochila. No carro, usa 12 V."], ["Telefone", "No seu próprio celular", "Ligue e receba para todo o Brasil (DDD)."], ["Webex", "Reunião olho no olho", "Vídeo e colaboração com a equipe e os clientes."]],
          botao: "Ver valores da Mini X", selos: ["Frete grátis", "Mais de 35 anos de Método"], nota: "Com a antena ligada e com visão do céu. Telefone sem chamadas internacionais." }, heading: "Mini X: leve a empresa na mochila", img: "/satelital/starlink_mini.webp",
        stats: [["1,10 kg", "peso da antena"], ["Wi-Fi", "já integrado"], ["128", "aparelhos conectados"], ["IP67", "poeira e água"]],
        lists: [
          { title: "Ideal para", items: ["**Equipes em campo** e unidades móveis", "**Obras**, eventos e atendimentos temporários"] },
          { title: "No carro", items: ["Com **ventosa** e cabo de energia **12 V**", "Antena de **30 x 26 cm**, do tamanho de um notebook"] }
        ] },
      { label: "Standard", precos: "standard", heading: "Standard: a sede conectada", img: "/satelital/foto_antena_standard.webp", foto: true,
        stats: [["235", "aparelhos conectados"], ["297 m²", "de Wi-Fi"], ["Wi-Fi 6", "roteador incluso"], ["IP67", "antena protegida"]],
        lists: [
          { title: "Ideal para", items: ["**Empresas e filiais** longe da fibra", "**Escolas, postos de saúde** e prefeituras rurais"] },
          { title: "Instalação", items: ["Fixa na **parede**, com o **suporte original**, instalada pelo cliente", "Roteador com **2 portas de rede** para cabo"] }
        ] },
      { label: "Telefone", heading: "Seu número, no seu celular, na sua antena satelital",
        frase: "“Não importa se você está sem sinal ou sem chip. Conecte seu celular na antena satelital e faça uma ligação para qualquer lugar do Brasil. **Com a sua antena satelital ligada e conectada, você tem telefone 24 horas por dia, 7 dias por semana.**”", img: "/satelital/starlink_combo.webp", destaque: { x: 43.2, y: 26.7, w: 19.7, h: 60.2 },
        lists: [
          { title: "Como é", items: ["**Software no celular**, ativado por **QR Code**", "**Ilimitado** para todo o Brasil (DDD), sem DDI", "**24 horas** por dia, 7 dias por semana"] },
          { title: "Para funcionar", items: ["Basta a **antena ligada** e com **visão do céu**", "O telefone **vai no seu bolso**, sem aparelho de mesa"] }
        ] },
      { label: "Webex", heading: "Reunião por vídeo de onde estiver", img: "/satelital/starlink_combo.webp", destaque: { x: 71.9, y: 53.2, w: 22.6, h: 24.2 },
        lists: [
          { title: "Para que serve", items: ["**Reuniões** e colaboração por vídeo", "**Aulas online** em locais sem rede de cabo", "**Atendimento a distância**, de médicos a escolas e postos de saúde"] },
          { title: "Com a antena satelital", items: ["Usa a **internet da própria antena**", "Funciona em **obras, fazendas e estradas**"] }
        ] },
      { label: "Kit da antena", heading: "Tudo na caixa, pronto para usar", img: "/satelital/starlink_mini.webp",
        lists: [
          { title: "Antena satelital Mini X", items: ["Antena satelital Mini X", "Cabo da antena", "Ventosa para o carro", "Cabo de energia 12 V"] },
          { title: "Antena satelital Standard", items: ["Antena satelital Standard", "Suporte original", "Cabo da antena", "Cabo de energia 110/220 V"] }
        ] },
      { label: "Como funciona", heading: "Clique no desenho para ampliar", img: "/satelital/como_telefone.webp",
        figs: [{ img: "/satelital/como_telefone.webp", leg: "Telefone" }, { img: "/satelital/como_webex.webp", leg: "Webex" }, { img: "/satelital/como_computador.webp", leg: "Internet: computador, tablet e celular" }],
        lists: [
          { title: "Telefone", items: ["Leia o **QR Code** com o celular", "Conecte no **Wi-Fi da antena satelital** e ligue"] },
          { title: "Webex", items: ["Conecte na **antena satelital**", "Baixe o **app Webex** na loja de aplicativos", "**Entre na sua conta** e faça a reunião"] },
          { title: "Só internet, sem telefone", items: ["**Computador, tablet ou celular** na rede Wi-Fi da antena satelital", "Precisa de **energia** e **céu desobstruído**", "Autorizada no Brasil pela **Anatel**"] }
        ] },
      { label: "Onde usar", heading: "Se o céu aparece, o negócio fala", img: "/satelital/foto_antena_veiculo.webp", foto: true, leg: "Móvel: no veículo", img2: "/satelital/starlink_fixa.webp", leg2: "Fixa: escola, praça e sede (ilustração)",
        lists: [
          { title: "Em lugar fixo", items: ["**Escolas:** internet e telefone para a direção e **aulas online**", "**Praças** e pontos de atendimento à comunidade", "**Postos de saúde**, sedes, filiais e prefeituras rurais", "**Standard** na parede, com o **suporte original** e energia **110/220 V**"] },
          { title: "Saúde e educação", items: ["**SAMU:** atendimento fora do alcance da rede móvel", "**Médicos** atendendo escolas, hospitais e postos de saúde", "**Aulas online** em comunidades e áreas rurais"] },
          { title: "Campo e estrada", items: ["**Rodovias** e trechos sem sinal de celular", "**Agronegócio**, mineração e **obras**"] }
        ] },
      { label: "Pacote de serviços", heading: "Chegou o sinal, tocou o telefone", img: "/satelital/starlink_combo.webp",
        lists: [
          { title: "Vem tudo junto", items: ["**Antena satelital**, Mini X ou Standard", "**Número exclusivo** no seu celular, para **ligar e receber**", "**Webex** para reuniões e colaboração", "**Envio do kit com frete grátis** e suporte da Método"] },
          { title: "Por que fechar com a Método", items: ["**Um só fornecedor** para internet, voz e reunião", "**Um só contato** quando precisar de ajuda", "**Mais de 35 anos** de experiência em telecomunicações", "Entre as **maiores parceiras da Cisco** no Brasil"] }
        ] }
    ]
  }
};
