// Conteudo extraido do PDF "Portfolio de Solucoes - Metodo Telecom (Mandala)".
// Texto entre **dois asteriscos** vira negrito no painel.

export const GROUPS = {
  com: { name: "Comunicação", color: "#33c4ae", ink: "#ffffff" },
  seg: { name: "Segurança Eletrônica", color: "#5cc8f5", ink: "#04283e" },
  col: { name: "Soluções em Colaboração", color: "#3b82f0", ink: "#ffffff" },
  cases: { name: "Cases de Sucesso", color: "#e6f4f2", ink: "#04283e" },
  // areas do material institucional "Cidades Conectadas" (mesma divisao da roda)
  con: { name: "Conectividade", color: "#4aa0ff", ink: "#04283e" },
  tic: { name: "Distribuidora TIC", color: "#b79cff", ink: "#04283e" },
  loc: { name: "Locação de Veículos Pesados", color: "#d0d0dc", ink: "#04283e" },
};

export const NODES = [
  {
    id: "stfc", group: "com", icon: "stfc", img: "/portfolio/assets/stfc.webp", diagrama: true,
    title: "STFC", subtitle: "Telefonia Fixa Inteligente",
    tagline: "Telefonia fixa robusta, confiável e sem interrupções",
    intro: [
      "A base da sua comunicação precisa ser sólida. **O STFC da Método é sinônimo de estabilidade, clareza e segurança** para chamadas corporativas, com tecnologia robusta e suporte especializado.",
    ],
    lists: [
      { title: "Tipos de STFC", items: ["**Convencional:** linha fixa confiável e estável", "**Empresarial:** várias linhas e funções avançadas, alta disponibilidade", "**Híbrido:** estabilidade da linha fixa + flexibilidade do VoIP"] },
      { title: "Funcionalidades", items: ["**DDR:** discagem direta a ramal", "**Identificação** de chamadas", "**Bloqueio** de chamadas indesejadas", "**Atendimento automático**"] },
      { title: "Benefícios", items: ["**Confiabilidade:** comunicação estável e de alta qualidade", "**Custo-benefício:** planos adaptáveis e economia em tarifas", "**Segurança:** proteção contra fraudes e chamadas indesejadas", "**Suporte especializado** sempre que necessário"] },
      { title: "Colaboração junto com o STFC", items: ["**Voice Manager:** telefonia e colaboração em uma só plataforma", "Em nuvem, com **Webex** ou integrada ao **Microsoft Teams**", "Voz, chats, reuniões e transferência de arquivos"] },
    ],
  },
  {
    id: "centrais", group: "com", icon: "centrais", img: "/portfolio/assets/centrais.webp",
    title: "Centrais Telefônicas", subtitle: "PABX sem Complicação",
    tagline: "O PABX certo para o tamanho da sua empresa",
    intro: [
      "Seu sistema de comunicação precisa acompanhar o ritmo da sua empresa. Com as centrais da Método, **você ganha escalabilidade, integração com CRM e mobilidade completa.**",
    ],
    lists: [
      { title: "Tipos de PABX", items: ["**PABX em nuvem:** ideal para trabalho remoto, escalável, multidispositivo", "**Central híbrida:** integra terminais analógicos, digitais e IP", "**Central IP:** comunicação moderna com qualidade premium"] },
      { title: "Funcionalidades", items: ["Redirecionamento inteligente de chamadas", "Gravação e armazenamento seguro", "Integração com CRM e helpdesk", "Configuração flexível de linhas e ramais"] },
      { title: "Benefícios", items: ["**Atendimento otimizado:** menos tempo de espera", "**Segurança de dados:** chamadas gravadas e protegidas", "**Inteligência de negócios:** insights com outras ferramentas", "**Escalabilidade:** cresce junto com a empresa"] },
    ],
  },
  {
    id: "onprem", group: "com", icon: "onprem", img: "/portfolio/assets/onprem.webp",
    title: "Comunicação On-Premises", subtitle: "Controle Total",
    tagline: "Autonomia e poder local: domine sua comunicação interna",
    intro: [
      "Para empresas que não abrem mão do domínio total da sua estrutura de comunicação, **a solução On-Premises da Método garante autonomia e desempenho local.**",
    ],
    lists: [
      { title: "Funcionalidades", items: ["Backup automático e recuperação de desastres", "Ferramentas de colaboração integradas", "Atualizações e patches de segurança regulares", "Monitoramento e relatórios em tempo real"] },
      { title: "Benefícios", items: ["**Controle absoluto:** gerencie a infraestrutura como precisar", "**Máxima segurança:** menos vulnerável a ameaças externas", "**Integração simplificada:** use as ferramentas que você já tem", "**Performance garantida:** sistemas otimizados para o seu ambiente"] },
    ],
  },
  {
    id: "unificada", group: "com", icon: "unificada", img: "/portfolio/assets/unificada.webp",
    title: "Comunicação Unificada", subtitle: "Tudo em um Só Lugar",
    tagline: "Converse. Conecte-se. Colabore.",
    intro: [
      "**Unifique chamadas, mensagens e reuniões em uma só plataforma.** A solução da Método conecta equipes, agiliza fluxos e aumenta a produtividade em qualquer ambiente.",
    ],
  },
  {
    id: "nuvem", group: "com", icon: "nuvem", img: "/portfolio/assets/nuvem.webp",
    title: "Comunicação em Nuvem", subtitle: "Mobilidade e Escala",
    tagline: "O futuro da comunicação está aqui",
    intro: [
      "O futuro é agora. Com a comunicação em nuvem da Método, **sua empresa ganha mobilidade total, qualidade** premium e redução de custos com estrutura física.",
    ],
    lists: [
      { title: "O que a nuvem entrega", items: ["**Voz:** seu número e ramal acompanham você", "**Vídeo:** reuniões com até 1.000* participantes", "**Colaboração:** chats e transferência de arquivos", "**Integração com Teams** nas chamadas"] },
      { title: "Benefícios", items: ["**Fácil gerenciamento:** painel para administrar licenças", "**Otimização de custos:** sem grandes investimentos em ativos", "**Fornecedores consolidados:** unifique seus contratos", "**Flexibilidade:** ramal em qualquer dispositivo, em qualquer lugar"] },
    ],
  },
  {
    id: "callcenter", group: "com", icon: "callcenter", img: "/portfolio/assets/callcenter.webp",
    title: "Call Center", subtitle: "Atendimento que Constrói Valor",
    tagline: "A voz do seu negócio",
    intro: [
      "Seu atendimento é a voz da sua empresa. Com o Call Center da Método, **você transforma cada interação em uma oportunidade de encantar e fidelizar.**",
    ],
    lists: [
      { title: "Funcionalidades", items: ["**Configuração flexível** de horários e filas", "**Monitoramento completo:** gravação, análise e feedback em tempo real", "**API e URA:** integrações e atendimento automático", "**Relatórios avançados** de desempenho e satisfação"] },
      { title: "Benefícios", items: ["**Otimização de recursos:** mais eficiência e menos custo", "**Cliente mais satisfeito:** atendimento rápido e personalizado", "**Gestão aperfeiçoada:** decisões com base em dados", "**Escalabilidade:** amplie ou reduza conforme a demanda"] },
    ],
  },
  {
    id: "omni", group: "com", icon: "omni", img: "/portfolio/assets/omni.webp",
    title: "Contact Center Omnichannel", subtitle: "Atendimento sem Barreiras",
    tagline: "Conectando vozes, construindo soluções",
    intro: [
      "O cliente quer ser atendido onde estiver — e sua empresa pode oferecer isso com qualidade. Com a solução Omnichannel da Método, **você centraliza canais e potencializa o relacionamento.**",
    ],
    tabs: [
      {
        label: "Voice Manager with WhatsApp", img: "/portfolio/assets/foto_omni_wapp.webp",
        heading: "Contact Center Omnichannel com WhatsApp, Bots e IA",
        intro: [
          "Simplifique o atendimento ao cliente e **ofereça uma experiência contínua** com o poder do omnichannel no Voice Manager with WhatsApp.",
          "Maximize o atendimento ao cliente **integrando voz e mensagens em uma única plataforma.**",
        ],
        lists: [
          { title: "Principais funcionalidades", items: ["Integração Omnichannel", "API Oficial do WhatsApp Business", "Plataforma unificada para voz e mensagens", "Histórico completo de interações", "Segurança e confiabilidade", "Flexibilidade e escalabilidade"] },
          { title: "Benefícios para empresas e órgãos públicos", items: ["Melhoria na experiência do cliente", "Eficiência operacional", "Personalização e engajamento", "Segurança e conformidade", "Adaptação e crescimento"] },
          { title: "Licenciamento flexível — uma licença para cada necessidade", items: ["Voz", "Digital", "Call Center", "Discador", "Voz + Digital", "Omnichannel"] },
        ],
        note: "Algumas integrações: Pipedrive, Octadesk, HubSpot, Zendesk, Salesforce, Freshsales, Movidesk, Zoho.",
      },
      {
        label: "CXone", img: "/portfolio/assets/foto_omni_cx.webp",
        heading: "CXone — Transforme a Experiência do seu Cliente",
        intro: ["**Atendimento automático para WhatsApp!** Canais, automação, CRM e estatísticas em uma só plataforma."],
        lists: [
          { title: "Canais e recursos", items: ["Inbound Voice Channel", "Outbound Voice Dialers", "Email, SMS, Webchat", "Social Media Channel", "Chat Bot", "Estatísticas, CRM e Automação"] },
          { title: "Principais características", items: ["Visão 360°", "Dashboards customizáveis", "Arquitetura flexível", "Dados em tempo real", "Solução global", "Pay as You Go"] },
          { title: "Principais benefícios", items: ["Gestão simplificada de canais", "Roteamento inteligente e eficiente", "Flexibilidade para qualquer demanda", "Conexões mais eficientes com clientes", "Controle total das operações", "Insights preciosos para o sucesso"] },
        ],
        note: "Integração com os principais CRMs e sistemas de mercado: Microsoft Dynamics, Salesforce, ServiceNow, Oracle Service Cloud, RingCentral, Zendesk, Microsoft Teams, Zoom, LogMeIn, Kustomer.",
      },
    ],
  },
  {
    id: "colab", group: "col", icon: "colab", img: "/portfolio/assets/foto_colab.webp",
    title: "Colaboração", subtitle: "Voice Manager",
    intro: [
      "Telefonia e colaboração em uma só plataforma, com a **plataforma Voice Manager** — em nuvem, com Webex ou integrada ao Microsoft Teams.",
    ],
    tabs: [
      {
        label: "Voice Manager (Webex)", icon: "webex", img: "/portfolio/assets/foto_webex.webp",
        heading: "Segurança, desempenho e escalabilidade",
        intro: ["**Serviços de telefonia em nuvem UCCaS.** Tudo em um único aplicativo: voz, mensagens e reuniões. Voice Manager, uma escolha inteligente para sua comunicação."],
        lists: [
          { title: "Principais características", items: ["Distribuição automática de chamadas (ACD)", "Filas virtuais", "Relatórios", "URA / Atendedor automático", "Gravação", "Controle de disponibilidade", "API para integração de terceiros"] },
          { title: "Vantagens", items: ["Comunicação unificada", "Flexibilidade e mobilidade", "Redução de custos", "Escalabilidade", "Segurança", "Integração com outras ferramentas"] },
        ],
        stats: [["39 mi", "usuários"], ["8 bi", "ligações por mês"], ["+80", "países"]],
        note: "Números da plataforma Cisco BroadWorks. Clientes: Oi, Algar Telecom, Sherwin-Williams, Unimed, Copel, Açomix, ANATEL, Polícia Militar de Minas Gerais, SEBRAE.",
      },
      {
        label: "Voice Manager with Teams", icon: "teams", img: "/portfolio/assets/foto_teams.webp",
        heading: "Sua telefonia no Teams. Simples, segura e eficiente.",
        intro: ["**Integre a telefonia empresarial (PABX) ao Microsoft Teams.** Transforme o Teams no seu sistema de telefonia empresarial, sem complicações. Telefonia + colaboração em uma só plataforma, baseada em SaaS."],
        lists: [
          { title: "Vantagens", items: ["Redução de custos", "Aumento da produtividade", "Qualidade e confiabilidade", "Fácil implementação", "Controle total"] },
          { title: "Principais características", items: ["100% nativo no Microsoft Teams", "Telefonia empresarial sem complicações", "Recursos avançados de PABX", "Segurança e compliance", "Implantação simplificada e escalável"] },
          { title: "Diferenciais competitivos", items: ["Menos licença, mais economia", "Conectividade universal", "Foco na experiência do usuário"] },
        ],
      },
    ],
  },
  {
    id: "facial", group: "seg", icon: "facial", img: "/portfolio/assets/facial.webp",
    title: "Reconhecimento Facial",
    tagline: "O rosto é a sua chave",
    intro: ["No mundo em que a identificação precisa se tornou crucial, a Método leva o reconhecimento facial a novos patamares. **Tornamos cada rosto uma chave digital única,** combinando segurança com conveniência de ponta."],
    lists: [
      { title: "Funcionalidades", items: ["Monitoramento em tempo real", "Relatórios detalhados de acessos", "Substituição de chaves e biometrias", "Monitoramento de multidões"] },
      { title: "Benefícios e vantagens", items: ["**Autenticação única:** evita fraudes com uma autenticação personalizada", "**Menos equipamentos:** reduz a necessidade de chaves físicas e cartões", "**Integração com outros sistemas:** trabalha em conjunto com outras tecnologias", "**Economia de tempo:** elimina atrasos comuns em sistemas tradicionais"] },
    ],
  },
  {
    id: "monit", group: "seg", icon: "monit", img: "/portfolio/assets/monit.webp",
    title: "Monitoramento por Câmeras",
    tagline: "Visão sem fronteiras",
    intro: ["A vigilância é fundamental em um mundo em constante mudança. Com a Método System, **garantimos que cada canto do seu negócio esteja sob observação,** proporcionando paz de espírito e segurança impecável."],
    lists: [
      { title: "Funcionalidades", items: ["Imagens 4K Ultra HD", "Alta performance em ambientes escuros", "Estabilização e equalização avançada", "Monitoramento em tempo real"] },
      { title: "Benefícios e vantagens", items: ["**Redução de ocorrências:** vigilância contínua dissuade atitudes suspeitas", "**Economia com segurança:** menor necessidade de contratar seguranças físicos", "**Evidências claras:** resolução alta para identificação precisa", "**Acesso remoto:** monitore sua propriedade de qualquer lugar"] },
    ],
  },
  {
    id: "perim", group: "seg", icon: "perim", img: "/portfolio/assets/perim.webp",
    title: "Segurança Perimetral",
    tagline: "Barreiras além do visível",
    intro: ["A segurança vai além de portas e paredes. Com a Método System, **seu perímetro se torna uma linha de defesa dinâmica,** pronta para enfrentar qualquer ameaça."],
    lists: [
      { title: "Funcionalidades", items: ["Cercas elétricas, concertinas e outros mecanismos robustos", "Sensores de última geração", "Sistemas de alerta inteligentes", "Monitoramento contínuo do perímetro"] },
      { title: "Benefícios e vantagens", items: ["**Defesa ativa:** resposta rápida a possíveis intrusos", "**Redução de vandalismo:** barreiras visíveis desencorajam ações", "**Adaptável a ambientes:** personalização de acordo com a estrutura", "**Integração com alarmes:** conectividade com sistemas de alarme"] },
    ],
  },
  {
    id: "analitica", group: "seg", icon: "analitica", img: "/portfolio/assets/analitica.webp",
    title: "Segurança Analítica",
    tagline: "Decisões guiadas por dados",
    intro: ["Na era do Big Data, a análise e interpretação das informações se tornaram fundamentais. A Método System utiliza a segurança analítica para **identificar padrões, prever ameaças** e garantir que seu negócio esteja sempre um passo à frente dos potenciais riscos."],
    lists: [
      { title: "Funcionalidades", items: ["Análise em tempo real de dados de segurança", "Identificação de padrões suspeitos", "Alertas proativos baseados em análises", "Integração com outros sistemas de segurança"] },
      { title: "Benefícios e vantagens", items: ["**Prevenção ativa:** detecta ameaças antes que se tornem problemas", "**Decisão baseada em dados:** estratégias com informações concretas", "**Menos falsos alarmes:** filtragem inteligente das notificações", "**Integração fluida:** compatível com outros sistemas de segurança"] },
    ],
  },
  {
    id: "acesso", group: "seg", icon: "acesso", img: "/portfolio/assets/acesso.webp",
    title: "Controle de Acesso",
    tagline: "Sua entrada, nosso controle",
    intro: ["Com a Método System, você tem controle total, **garantindo que apenas indivíduos autorizados circulem em suas instalações.**"],
    lists: [
      { title: "Funcionalidades", items: ["Relatórios detalhados de entrada e saída", "Restrições personalizadas para áreas e portas", "Biometria, senha ou cartão: você decide", "Registro e histórico de acessos"] },
      { title: "Benefícios e vantagens", items: ["**Prevenção de intrusões:** apenas pessoas autorizadas entram", "**Gestão centralizada:** gerencie todos os pontos de acesso", "**Flexibilidade de uso:** opções variadas de autenticação", "**Históricos detalhados:** acompanhe movimentações com registros"] },
    ],
  },
  {
    id: "suporte", group: "seg", icon: "suporte", img: "/portfolio/assets/suporte.webp",
    title: "Suporte e Manutenção",
    tagline: "Estamos aqui, sempre",
    intro: ["Não se trata apenas de instalar sistemas de ponta; **é sobre garantir que eles funcionem perfeitamente ao longo do tempo.** A Método oferece serviços de suporte e manutenção para que sua infraestrutura continue operando em máxima eficiência, enquanto você foca no que realmente importa."],
    lists: [
      { title: "Funcionalidades", items: ["Suporte técnico especializado disponível 24/7", "Programas regulares de manutenção preventiva", "Atualizações constantes de software e hardware", "Relatórios detalhados de performance e manutenções"] },
      { title: "Serviços", items: ["Implantação", "Manutenção **preventiva e corretiva**", "**Técnico residente**", "Suporte técnico **presencial e remoto**", "**Global Command and Control** (comando e controle)"] },
      { title: "Benefícios e vantagens", items: ["**Disponibilidade garantida:** sistemas sempre funcionando", "**Economia de longo prazo:** previna custos inesperados", "**Paz de espírito:** equipe especializada cuidando da sua infraestrutura", "**Desempenho otimizado:** sistemas sempre atualizados"] },
    ],
  },
  {
    id: "wifi", group: "con", icon: "wifi", img: "/portfolio/assets/wifi.webp",
    title: "Wi-Fi", subtitle: "Conexões que Elevam a sua Experiência",
    tagline: "Conexões que elevam",
    intro: ["Com a Método System, sua empresa conta com uma rede **Wi-Fi rápida, estável e segura,** pronta para os desafios do mundo digital — com gestão em nuvem, proteção avançada e alta performance."],
    lists: [
      { title: "Diferenciais", items: ["Rede sob medida com site survey preditivo", "Alta disponibilidade com gerenciamento em nuvem", "Escalabilidade para acompanhar seu crescimento", "Implantação rápida e eficiente", "Gerenciamento centralizado de dispositivos", "Segurança contra ameaças online", "Análises de uso e comportamento dos usuários"] },
      { title: "Benefícios", items: ["Conexão estável e contínua", "Proteção avançada de dados", "Controle e visibilidade total da rede", "Melhor experiência para usuários e equipes"] },
    ],
  },
  {
    id: "cases", group: "cases", icon: "cases", img: "/portfolio/assets/foto_cases.webp",
    title: "Cases de Sucesso", subtitle: "Quem já confia na Método",
    intro: ["Projetos reais entregues pela Método. Escolha um case para ver o problema, a solução e os resultados."],
    cases: [
      {
        name: "Nelson Wilians Advogados", icon: "c_law", img: "/portfolio/assets/foto_c_law.webp",
        blocks: [
          { title: "Problema a ser solucionado", items: ["Escritórios distribuídos por todo o Brasil sem telefonia padronizada", "Diversas localidades com PABX físico obsoleto e linhas analógicas", "Algumas regiões adotaram soluções VoIP sem eficácia", "Falta de comunicação via ramal entre diferentes localidades", "Equipe de TI centralizada em São Paulo enfrentando desafios de manutenção", "Gestão complicada com múltiplos fornecedores, incluindo operadoras e empresas de PABX"] },
          { title: "Solução aplicada", items: ["Implementação do Voice Manager com a operadora Método", "Softphone Webex, agora presente em 24 localidades da NW Advogados e NW Group"] },
          { title: "Resultados obtidos", items: ["Qualidade do serviço de telefonia aprimorada", "Redução do tempo de gestão de telefonia pela equipe de TI", "Agilidade na implantação em novas filiais", "Melhor comunicação e integração entre as diversas filiais"] },
        ],
      },
      {
        name: "Inter Aduaneira", icon: "c_ship", img: "/portfolio/assets/foto_c_ship.webp",
        blocks: [
          { title: "Problema a ser solucionado", items: ["Adaptação ao trabalho remoto devido à pandemia", "Cerca de 110 funcionários migrando para home office", "Desafio de manter comunicação profissional interna e externa", "Solução inicial considerada: celulares para todos, com alto custo"] },
          { title: "Solução aplicada", items: ["Demonstração da solução por 60 dias, facilitando uma decisão informada", "Contratação de 110 licenças do Voice Manager Cloud with Webex", "Gateways instalados em todas as unidades pela Método", "Chamadas internas e externas via nuvem, sem mudanças com a operadora"] },
          { title: "Resultados obtidos", items: ["Aprimoramento da comunicação interna e rápida adoção pelos funcionários", "Objetividade, interface intuitiva e facilidade de uso", "Aumento da produtividade e maior satisfação no ambiente de trabalho"] },
        ],
      },
      {
        name: "Del Rey Shopping", icon: "c_shop", img: "/portfolio/assets/case_delrey.webp", foto2: "/portfolio/assets/tira_delrey.webp",
        headline: "Primeiro shopping do Brasil a utilizar reconhecimento facial (2017)",
        blocks: [
          { title: "Solução aplicada", items: ["+300 câmeras instaladas", "Central de monitoramento", "Rede independente"] },
          { title: "Tecnologia aplicada", items: ["LPR", "Reconhecimento facial", "Mapa de calor", "Termografia (medição automática de temperatura)", "Cerca virtual", "Integrado com a PMMG (LPR)"] },
        ],
      },
      {
        name: "UFU", icon: "c_uni", img: "/portfolio/assets/case_ufu.webp", foto2: "/portfolio/assets/tira_ufu.webp",
        headline: "Economia anual de mais de R$ 3 milhões com a substituição de rondas por sistema eletrônico",
        blocks: [
          { title: "Solução aplicada", items: ["Mais de 200 câmeras instaladas", "Central de monitoramento", "Videowall de 400\"", "Rede independente (mais de 15 km de fibra)"] },
          { title: "Tecnologia aplicada", items: ["LPR", "Câmeras multisensor", "Cerca virtual", "Integrado com a PMMG (LPR)"] },
        ],
      },
      {
        name: "Prefeitura de Uberlândia", icon: "c_gov", img: "/portfolio/assets/case_uberlandia.webp", foto2: "/portfolio/assets/tira_uberlandia.webp",
        headline: "Vencedora do Prêmio Nacional Cidades Tecnológicas · Segurança Pública Inteligente",
        blocks: [
          { title: "Em números", items: ["**3.500+ câmeras** integradas em uma única central", "**+60 milhões de placas** enviadas às forças de segurança (Helios/PMMG e Córtex)", "Central de monitoramento com videowall de 8 monitores de 55\""] },
          { title: "Diferenciais", items: ["**Maior cerco rural do país**, com postes autônomos, energia solar e internet", "**Reconhecimento facial** integrado ao Projeto CyberPM MG", "Proteção que vai além das ruas: escolas, parques, praças e zona rural", "Cada placa lida e cada face reconhecida é compartilhada com as forças de segurança"] },
          { title: "Analíticos implantados", items: ["LPR / OCR", "Cerca virtual", "Área de interesse", "Alarmes"] },
        ],
      },
      {
        name: "Prefeitura de Santa Luzia", icon: "c_gov", img: "/portfolio/assets/case_santaluzia.webp", foto2: "/portfolio/assets/tira_santaluzia.webp",
        headline: "Mais de 1.200 câmeras com central integrada às forças de segurança",
        blocks: [
          { title: "Solução aplicada", items: ["+1.200 câmeras instaladas", "Central de monitoramento com videowall de 8 monitores de 55\""] },
          { title: "Tecnologia aplicada", items: ["LPR / OCR", "Cerca virtual", "Alarmes"] },
          { title: "Diferenciais", items: ["Atende o conceito de Olho Vivo e também **escolas e postos de saúde**", "Todas as câmeras interligadas por **fibra óptica**"] },
        ],
      },
      {
        name: "Ministério Público de MG", icon: "c_law", img: "/portfolio/assets/case_mpmg.webp", foto2: "/portfolio/assets/tira_mpmg.webp",
        headline: "+5.000 dispositivos de segurança em mais de 150 localidades",
        blocks: [
          { title: "Solução aplicada", items: ["Central de monitoramento com videowall de 4 monitores de 55\""] },
          { title: "Diferenciais", items: ["Todas as **comarcas interligadas** à central de monitoramento (+150 localidades)"] },
          { title: "Analíticos implantados", items: ["Cerca virtual", "Área de interesse", "Reconhecimento facial"] },
        ],
      },
      {
        name: "BH Shopping", icon: "c_shop", img: "/portfolio/assets/case_bhshopping.webp", foto2: "/portfolio/assets/tira_bhshopping.webp",
        headline: "Mais de 300 câmeras com central de monitoramento e rede independente",
        blocks: [
          { title: "Solução aplicada", items: ["+300 câmeras instaladas", "Central de monitoramento", "Rede independente"] },
          { title: "Tecnologia aplicada", items: ["LPR", "Reconhecimento facial", "Sinalização visual", "Proteção de perímetro"] },
        ],
      },
    ],
  },
];

export const CONTACT = {
  tagline: "Conectamos você ao futuro da comunicação.",
  phone: "0800 010 1100",
  email: "atendimento@metodotelecom.com.br",
  site: "www.metodotelecom.com.br",
};

// projeto futuro (satelite "COLR · Orelhao" na mandala): abre o painel ao clicar no satelite
GROUPS.fut = { name: "Projeto em parceria com Prefeituras", color: "#ffc247", ink: "#04283e" };
export const COLR = {
  id: "colr", group: "fut", icon: "orelhao", img: "/portfolio/assets/foto_colr_revista.webp", fotoGrande: true, side: true, // 11/12: imagem vertical da revista ao lado do texto (inteira, sem ficar espremida)
  tagline: "Orelhão inteligente: 5 funções em um só ponto",
  title: "COLR · Orelhão", subtitle: "Orelhão conectado: telefone e internet para quem mais precisa",
  intro: ["Uma parceria com a Prefeitura para levar às comunidades mais carentes o **orelhão disponível 24 horas por dia, 7 dias por semana**, para ligar para os serviços de emergência, e **Wi-Fi gratuito para toda a população ao redor**."],
  stats: [["24 h", "7 dias por semana"], ["5", "funções em um só poste"], ["190 · 192 · 193", "Polícia · SAMU · Bombeiros"]],
  tags: ["Internet via satélite", "Wi-Fi gratuito", "Câmera com IA", "Rack antivandalismo", "Base e aterramento"],
  lists: [
    // 15/12: as 6 funções viram dois painéis (1 a 3 e 4 a 6) + a parceria: três painéis lado a lado, letra maior
    { title: "Funções 1 a 3", items: ["**1 · Internet via satélite:** conexão onde não há cabo nem fibra", "**2 · Wi-Fi para a população:** sinal gratuito para quem está ao redor", "**3 · Rack antivandalismo:** roteador, injetor PoE e energia protegidos"] },
    { title: "Funções 4 a 6", items: ["**4 · Orelhão VoIP:** ligação gratuita para **190**, **192** e **193**", "**5 · Base e aterramento:** concreto, eletroduto e aterramento", "**6 · Câmera com IA:** integrada à central de monitoramento"] },
    { title: "Como funciona a parceria com a Prefeitura", items: ["A Método instala e opera o orelhão, a antena, o Wi-Fi e a caixa de equipamentos, tudo fixado na parede", "A Prefeitura só informa o local (parede de alvenaria) e o ponto elétrico", "Equipamento protegido contra vandalismo: gabinete com fechadura, abraçadeiras e eletroduto, sem cabos expostos", "A Prefeitura ganha um canal direto com o cidadão (saúde, educação, assistência, ouvidoria) e relatórios de acesso, conforme a LGPD"] },
  ],
};

export const QR = {
  id: "qr", group: "fut", icon: "qr", img: "/portfolio/assets/foto_qr.webp", fotoGrande: true, tagline: "O orelhão evoluiu: agora conecta uma comunidade inteira", qrBig: "/portfolio/assets/qr_projeto.png", chip: "Projeto COLR · Método",
  title: "Projeto QR CODE", subtitle: "Seu orelhão agora é digital",
  intro: ["O orelhão evoluiu: com o **Projeto QR CODE**, ele deixa de ser só um telefone na rua e passa a **conectar uma comunidade inteira**. No mesmo ponto, a população encontra **Wi-Fi público** e um **telefone virtual acessado por QR Code**, direto no próprio celular."],
  stats: [["QR Code", "telefone virtual no celular"], ["Wi-Fi", "hot spot público"], ["COLR", "conectividade e inclusão digital"]],
  tags: ["Hot Spot Wi-Fi público", "Telefone virtual por QR Code", "Inclusão digital"],
  lists: [
    { title: "Hot Spot Wi-Fi público", items: ["Totem com **Wi-Fi público** para a comunidade", "Conecta moradores e visitantes no mesmo ponto", "**Conectividade e inclusão digital** (COLR)"] },
    { title: "Telefone virtual por QR Code", items: ["Acesso pelo **QR Code**, direto no celular", "**Wi-Fi público + telefone virtual** no mesmo local", "O orelhão evoluiu: agora **conecta uma comunidade inteira**"] },
  ],
};

// ---- novos servicos da mandala (painel estilo TV/totem: tela para video ou, sem video, informacoes em destaque) ----
// Video do painel: enviado em Gestao > Videos da Mandala (migracao 021); o painel mostra "Assistir video" so quando tem um.
NODES.push(
  {
    id: "veiculos", group: "loc", icon: "veiculos", chip: "Total Flex Locadora · Grupo Método", img: "/portfolio/assets/veiculos.webp", img2: "/portfolio/assets/veiculos2.webp",
    title: "Veículos Pesados", subtitle: "Soluções em Locações de Frotas",
    tagline: "Frota pesada para grandes operações",
    screen: { kicker: "Total Flex Locadora", headline: "Frota pesada para grandes operações", points: ["Munck", "Pipa", "Prancha", "Comboio", "Roll On Roll Off", "Limpa Fossa", "Abastecedor"] },
    intro: ["Empresa do Grupo Método, a **Total Flex Locadora** é especializada na **locação de veículos pesados, máquinas e equipamentos** para operações corporativas em todo o Brasil.", "Soluções personalizadas para grandes projetos, com **alto desempenho, segurança e suporte estratégico**."],
    lists: [
      { title: "Nossa frota", items: ["**Munck**, **Pipa** e **Prancha**", "**Comboio** e **Abastecedor**", "**Roll On Roll Off** e **Limpa Fossa**", "Máquinas e equipamentos para operações de diferentes portes"] },
      { title: "Onde atuamos", items: ["**Mineração**", "**Infraestrutura** e **facilities**", "**Linhas de transmissão**", "**Terraplanagem**"] },
    ],
  },
  {
    id: "firewall", group: "con", icon: "firewall", chip: "Soluções de Conectividade", img: "/portfolio/assets/firewall.webp",
    title: "Firewall", subtitle: "Proteção robusta contra ameaças virtuais",
    tagline: "Sua rede protegida em tempo real",
    screen: { kicker: "Conectividade · Rede e Segurança", headline: "Sua rede protegida em tempo real", points: ["Blindagem contra invasões e vazamentos", "Monitoramento do tráfego e dos dispositivos", "Infraestrutura pronta para crescer"] },
    intro: ["Sua empresa precisa de uma infraestrutura corporativa **completa, robusta e protegida**. A Método entrega **proteção avançada por Firewall**, integrada a redes cabeadas e sem fio de alta performance."],
    lists: [
      { title: "Benefícios e vantagens", items: ["**Proteção de dados avançada:** blindagem contra invasões, vazamentos e ameaças online em tempo real", "**Visibilidade e controle total:** monitoramento centralizado do tráfego, dispositivos e comportamento de rede", "**Alta escalabilidade:** infraestrutura pronta para acompanhar o crescimento da empresa"] },
    ],
  },
  {
    id: "redes", group: "con", icon: "redes", chip: "Soluções de Conectividade", img: "/portfolio/assets/redes.webp",
    title: "Redes e Periféricos", subtitle: "Infraestrutura física de alta velocidade",
    tagline: "Infraestrutura robusta e estável",
    screen: { kicker: "Conectividade · Redes Cabeadas", headline: "Infraestrutura robusta e estável", points: ["Projetos sob medida de alta velocidade", "Cabeamento estruturado", "Gerenciamento centralizado de ativos de rede"] },
    intro: ["Projetos de **infraestrutura física de alta velocidade, sob medida**, com fornecimento e **gerenciamento centralizado de ativos de rede**, do cabeamento estruturado aos periféricos."],
    lists: [
      { title: "Funcionalidades", items: ["**Redes cabeadas** de alta performance", "**Fornecimento** e gestão de ativos de rede", "**Periféricos** integrados à sua operação"] },
      { title: "Benefícios", items: ["**Conexão estável e rápida:** menos gargalos e quedas na comunicação corporativa", "**Visibilidade e controle** do tráfego e dos dispositivos", "**Escalabilidade** para o crescimento da empresa"] },
    ],
  },
  {
    id: "audiovideo", group: "tic", icon: "audiovideo", chip: "SigmaOne · Distribuidora TIC", img: "/portfolio/assets/audiovideo.webp",
    title: "Áudio e Vídeo", subtitle: "Videowall, automação e sala multimídia",
    tagline: "Áudio, videoconferência e sinalização digital",
    screen: { kicker: "SigmaOne · Distribuidora nacional de TIC", headline: "Áudio, videoconferência e sinalização digital", points: ["Salas de reunião e videoconferência", "Painéis de LED e videowall", "Áudio profissional"] },
    intro: ["Como parte da estrutura do Grupo Método, a **SigmaOne** é uma **distribuidora nacional de soluções integradas de TIC (Tecnologia da Informação e Comunicação)**, especializada em **áudio, videoconferência e sinalização digital**.", "Atuamos ao lado de integradores e revendas em todo o Brasil, com suporte técnico, curadoria comercial e tecnologia de ponta."],
    lists: [
      { title: "Distribuição dos produtos", items: ["**Barco** (ClickShare) e **Biamp** (áudio profissional)", "**Hikvision** e **LG** (painéis de LED e monitores)", "**Jabra** e **Logitech** (headsets e videoconferência)", "**Lenovo** (Smart Collaboration) e **Shure**", "**Televic** (sistemas de discussão e conferência)"] },
      { title: "O que montamos", items: ["Automação de ambiente", "**Videowall** e sinalização digital (digital signage)", "Auditórios e estúdios", "Sala multimídia", "Sonorização"] },
    ],
  },
  {
    id: "iot", group: "seg", icon: "iot", chip: "Soluções em Segurança Eletrônica", img: "/portfolio/assets/iot.webp",
    title: "IoT", subtitle: "Internet das Coisas aplicada à segurança",
    tagline: "Sensores e dispositivos conectados",
    screen: { kicker: "Método System", headline: "Sensores e dispositivos conectados", points: ["Prevenção de desastres e falhas", "Alertas automáticos em tempo real", "Monitoramento ambiental", "Controle do consumo de energia"] },
    intro: ["O IoT conecta **sensores e dispositivos inteligentes** à internet, permitindo coletar, transmitir e analisar dados em tempo real. Aplicado à segurança eletrônica, **amplia as possibilidades do CFTV tradicional**."],
    lists: [
      { title: "O que monitoramos", items: ["Temperatura e umidade", "Velocidade do vento e nível de rios", "Detecção de abalos sísmicos"] },
      { title: "Onde aplicamos", items: ["**Cidades** e **saúde**", "**Agronegócio** e **indústrias**", "**Mineração**", "Prevenção a **enchentes e incêndios**"] },
      { title: "Benefícios", items: ["**Prevenção de desastres e falhas:** acompanhamento contínuo antecipa situações de perigo", "**Alertas automáticos** em casos de risco, falha ou alteração de padrão", "**Controle de consumo de energia** em tempo real, com economia e sustentabilidade"] },
    ],
  },
  {
    id: "inteligentes", group: "seg", icon: "inteligentes", chip: "Soluções em Segurança Eletrônica", img: "/portfolio/assets/inteligentes.webp",
    title: "Soluções Inteligentes", subtitle: "em Segurança Eletrônica",
    tagline: "Tecnologia integrada para cada setor",
    mapa: "/portfolio/assets/tira_cidade.webp",
    screen: { kicker: "Método System", headline: "Tecnologia integrada para cada setor", points: ["Cidades Inteligentes", "Defesa Civil e Trânsito", "Segurança Corporativa", "Educação e Saúde", "Indústria e Shopping"] },
    intro: ["Integramos diferentes tecnologias em **uma única estratégia** para melhorar a **segurança, a mobilidade, a gestão e a qualidade de vida**, com soluções sob medida para cada vertical."],
    lists: [
      { title: "Verticais de atuação", items: ["**Cidades** Inteligentes", "**Defesa Civil** Inteligente", "**Trânsito** Inteligente", "**Segurança Corporativa** Inteligente", "**Educação**, **Saúde**, **Indústria** e **Shopping** Inteligentes"] },
      { title: "O que integramos", items: ["Videomonitoramento e câmeras com IA", "Reconhecimento facial e leitura de placas", "Centros de comando e controle", "Sensoriamento IoT, Wi-Fi público e conectividade", "Gestão de incidentes e de identidades com inteligência artificial"] },
    ],
  }
);
// ordem em que as esferas giram na mandala (sentido horario, como no slide "Portfolio de Solucoes")
const ORDEM = ["veiculos", "stfc", "centrais", "onprem", "unificada", "nuvem", "callcenter", "omni", "firewall", "redes", "wifi", "audiovideo", "suporte", "iot", "inteligentes", "facial", "acesso", "cases"];
NODES.sort((a, b) => { const i = ORDEM.indexOf(a.id), j = ORDEM.indexOf(b.id); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
// itens que ficam DENTRO de outro servico (aparecem ao abrir o menu do grupo, nao na roda geral)
export const INTERNOS = ["colab", "monit", "perim", "analitica"];
// Colaboracao vira abas dentro de "Comunicacao Unificada e Colaboracao"; Monitoramento, Perimetro e Analitica viram abas dentro de "Solucoes Inteligentes"
{
  const by = (id) => NODES.find((n) => n.id === id);
  by("unificada").tabs = by("colab").tabs;
  by("inteligentes").tabs = ["monit", "perim", "analitica"].map((id) => { const n = by(id); return { tagline: n.tagline, label: n.title.replace("Monitoramento por Câmeras", "Monitoramento"), heading: n.title, icon: n.icon, img: n.img, intro: n.intro, lists: n.lists, stats: n.stats, note: n.note }; });
}

GROUPS.parc = { name: "Parceiros Método", color: "#ff9a5c", ink: "#2a1300" };
export const PARCEIROS = {
  id: "parceiros", group: "parc", icon: "cases", wide: true, partners: { pub: 36, priv: 13 },
  title: "Parceiros Método", subtitle: "Quem confia na Método, no setor público e no privado",
  intro: ["Há mais de 35 anos a Método conecta **órgãos públicos e empresas de todo o Brasil**. Estes são alguns dos parceiros que atendemos hoje.", "Também estão na carteira da Método System: **Matozinhos, Lavras, Ijaci, Carbonita**, **TRT da 3ª Região**, Condomínio Morro do Chapéu, Blue Tree Hotels e ESAB."],
  stats: [["+ 4.100", "clientes ativos"], ["+ 1.200", "cidades atendidas"], ["+ 800", "prestadores de serviços"]],
};

export const VIVO = {
  id: "vivo", group: "fut", icon: "stfc", img: "/portfolio/assets/foto_vivo.webp", fotoGrande: true, tagline: "Tecnologia e conectividade a serviço da vida", chip: "Vivo + Método + Starlink",
  title: "Vivo Emergência Brasil", subtitle: "Emergência sempre acessível, mesmo sem cobertura móvel",
  intro: ["Agora, clientes Vivo podem acionar os números de emergência **190, 192 e 193** diretamente pelo celular, via **satélite Starlink**, em qualquer lugar do Brasil."],
  stats: [["190", "Polícia"], ["192", "SAMU"], ["193", "Bombeiros"]],
  tags: ["Via satélite Starlink", "Sem antena terrestre", "Em todo o Brasil"],
  lists: [
    { title: "Como funciona", items: ["**Conexão direta via satélite Starlink**, sem antena terrestre", "**Acesso imediato** aos números 190, 192 e 193", "**Mais segurança** para o cidadão, onde ele estiver"] },
    { title: "Uma parceria", items: ["**Vivo + Método + Starlink**", "Emergência sempre acessível, **mesmo sem cobertura móvel**", "Tecnologia e conectividade a serviço da vida"] },
  ],
};

// satelite "TP-Link" na mandala: parceiro de equipamentos (modems, roteadores e Wi-Fi)
GROUPS.tp = { name: "Parceiro de equipamentos", color: "#4acbd6", ink: "#04283e" };
export const TPLINK = {
  id: "tplink", group: "tp", icon: "tplink", img: "/portfolio/assets/tp_modem.webp", img2: "/portfolio/assets/tp_router.webp",
  title: "TP-Link", subtitle: "Modems, roteadores e Wi-Fi de última geração",
  tagline: "Da internet de entrada ao Wi-Fi 7: tudo na mesma rede",
  intro: ["A **TP-Link** é uma das maiores fabricantes de redes do mundo e **parceira de equipamentos da Método**. Do **modem que traz a internet** ao **roteador Wi-Fi 7 que a distribui**, entregamos a rede completa, instalada, configurada e com suporte."],
  lists: [
    { title: "Modem · Archer MR600 (4G+)", items: ["**Internet 4G+ Cat6** com chip (SIM): até **300 Mbps**", "Ideal para **backup de link** e locais sem fibra", "**Wi-Fi dual band** AC1200 e portas **Gigabit Ethernet**", "Instalação simples: coloque o chip e conecte"] },
    { title: "Roteador · Archer BE800 (Wi-Fi 7)", items: ["**Wi-Fi 7 tri-band BE19000:** até **19 Gbps**", "Duas portas **10G**, com suporte a fibra (SFP+) e cobre", "Menos latência e mais dispositivos conectados ao mesmo tempo", "Rede **mesh** para cobrir toda a empresa"] },
    { title: "Por que Wi-Fi com a Método", items: ["**Projeto sob medida** com site survey", "**Gestão centralizada** de toda a rede (Omada)", "**Segurança** contra ameaças e controle de acesso", "**Suporte especializado** da instalação à manutenção"] },
  ],
};

// satelite "Starlink" na mandala: oferta comercial Starlink (antenas Mini e Standard) + telefone virtual por QR Code (projeto QR Code) + Webex. Sem ligacao com a caixa do COLR.
// Fontes: fichas oficiais starlink.com (specification_sheet_mini / standard, pt-BR), Anatel (autorizacao de 2022). Imagens proprias: tools/gerar_starlink.mjs
// Sem precos: planos e valores sob consulta.
GROUPS.sl = { name: "Internet por satélite", color: "#8fb8ff", ink: "#04182e" };
export const STARLINK = {
  id: "starlink", group: "sl", icon: "starlink", img: "/portfolio/assets/starlink_combo.webp", chip: "Starlink + Telefone + Webex", fotoGrande: true,
  title: "A Starlink agora tem telefone", subtitle: "Internet, número no seu celular e reuniões por vídeo num só pacote Método",
  intro: ["**Acabou o sinal na estrada? Com a antena Starlink, você continua falando.** Um **número exclusivo** para **ligar e receber** no seu celular, com **Webex**. Basta a antena ligada e com céu aberto. Planos e valores sob consulta."],
  tabs: [
    { label: "O pacote", heading: "Chegou o sinal, tocou o telefone", img: "/portfolio/assets/starlink_telefone.webp",
      intro: [],
      lists: [
        { title: "Vem tudo junto", items: ["**Antena Starlink**, Mini ou Standard", "**Número exclusivo** no seu celular, na plataforma de telefonia **UC4X**, para **ligar e receber**, mesmo com a **tela bloqueada**", "**Webex** para reuniões e colaboração", "**Instalação e suporte** da Método"] },
        { title: "Por que fechar com a Método", items: ["**Um só fornecedor** para internet, voz e reunião", "**Um só contato** quando precisar de ajuda", "**Mais de 35 anos** de experiência em telecomunicações", "Há muitos anos entre as **maiores parceiras da Cisco** no Brasil"] },
      ] },
    { label: "QR Code", heading: "Apontou a câmera, o telefone abriu", img: "/portfolio/assets/starlink_qr.webp",
      intro: [],
      lists: [
        { title: "É só isso", items: ["**1 · Aponte a câmera** para o QR Code, na antena ou numa placa", "**2 · O teclado aparece** na tela do celular", "**3 · Digite e ligue:** o seu número é aquele"] },
        { title: "A vantagem", items: ["O telefone **vai no seu bolso**", "**Sem aparelho de mesa** para comprar ou instalar", "**Tem internet no celular?** O telefone usa a do próprio aparelho", "**Sem sinal?** Conecte na antena e fale pela **Starlink**", "**Emergência:** liga para **190, 192 e 193**, e a chamada cai na central da cidade onde você está"] },
      ] },
    { label: "Mini", heading: "Mini: leve a empresa na mochila", img: "/portfolio/assets/starlink_mini.webp",
      intro: [], stats: [["1,10 kg", "peso da antena"], ["Wi-Fi", "já integrado"], ["128", "aparelhos conectados"], ["25 a 40 W", "consumo médio"]],
      lists: [
        { title: "Ideal para", items: ["**Equipes em campo** e unidades móveis", "**Obras**, eventos e atendimentos temporários", "**Fazendas** e frentes de trabalho"] },
        { title: "Destaques", items: ["Antena de **30 x 26 cm**, do tamanho de um notebook", "**IP67:** resiste a poeira e água", "Wi-Fi em até **112 m²**"] },
      ] },
    { label: "Standard", heading: "Standard: a sede conectada", img: "/portfolio/assets/starlink_standard.webp",
      intro: [], stats: [["235", "aparelhos conectados"], ["297 m²", "de Wi-Fi"], ["Wi-Fi 6", "roteador incluso"], ["IP67", "antena protegida"]],
      lists: [
        { title: "Ideal para", items: ["**Empresas e filiais** longe da fibra", "**Escolas, postos de saúde** e prefeituras rurais", "**Pousadas, fazendas** e indústrias"] },
        { title: "Destaques", items: ["**Mais alcance** e mais gente conectada que a Mini", "Roteador com **2 portas de rede** para cabo", "Instalação **fixa**, no telhado ou em mastro"] },
      ] },
    { label: "Como funciona", heading: "Do espaço até o seu bolso", img: "/portfolio/assets/starlink_passos.webp",
      intro: [],
      lists: [
        { title: "Em 3 passos", items: ["**1 · Satélite** em órbita baixa (abaixo de 600 km) envia o sinal", "**2 · Antena** recebe e distribui a internet por **Wi-Fi**", "**3 · No celular**, o telefone **UC4X** (por QR Code) e o Webex usam essa internet"] },
        { title: "Bom saber", items: ["Latência de cerca de **25 a 50 ms**, adequada para voz e vídeo", "Velocidade típica de **50 a 220 Mbps**, conforme plano e local", "Autorizada no Brasil pela **Anatel** desde 2022", "Precisa de **energia elétrica** e **céu desobstruído**"] },
      ] },
    { label: "Onde usar", heading: "Se o céu aparece, o negócio fala", img: "/portfolio/assets/starlink_mini.webp",
      intro: [],
      lists: [
        { title: "No Brasil que o cabo não alcança", items: ["**Rodovias** e trechos sem sinal de celular, **com o carro andando**", "**Agronegócio**, mineração e **obras**", "**Comunidades isoladas** e áreas rurais", "**Reserva** para quando a internet principal cai"] },
        { title: "Starlink + Método", items: ["**Antena Starlink no COLR:** internet no orelhão, onde não há cabo nem fibra", "Parceria **Vivo + Método + Starlink** para emergência via satélite"] },
      ] },
  ],
  // planos e valores: citados na abertura do painel
};

// satelite "Fibra optica" na mandala: painel informativo (o que e, como funciona, onde a Metodo usa). Ilustracoes proprias (tools/gerar_fibra.py).
GROUPS.fb = { name: "Infraestrutura de rede", color: "#4d84ff", ink: "#04283e" };
export const FIBRA = {
  id: "fibra", group: "fb", icon: "fibra", img: "/portfolio/assets/fibra_feixe.webp", img2: "/portfolio/assets/fibra_corte.webp",
  title: "Fibra óptica", subtitle: "A infraestrutura que leva a internet na velocidade da luz",
  tagline: "Dados viajando como pulsos de luz",
  intro: ["A **fibra óptica** é um filamento finíssimo de vidro que transporta informação em forma de **luz**. É a base das redes modernas: de **cidades inteligentes** e **câmeras de monitoramento** aos **backbones** da telefonia fixa, tudo que precisa de **velocidade, estabilidade e segurança** passa por ela."],
  lists: [
    { title: "Como funciona", items: ["O sinal vira **pulsos de luz** que correm dentro do **núcleo** de vidro", "A luz **reflete nas paredes** da fibra e segue adiante, sem escapar", "Na outra ponta, a luz volta a ser **dado**: internet, voz e vídeo", "Cada cabo reúne **várias fibras**, cada uma com enorme capacidade"] },
    { title: "Por que fibra", items: ["**Mais velocidade** e capacidade que o cabo de cobre", "**Sem interferência** elétrica ou eletromagnética", "**Longas distâncias** com pouca perda de sinal", "**Cabo leve e fino:** dois fios de fibra equivalem a centenas de pares de cobre", "**Mais seguro:** difícil de interceptar"] },
    { title: "Fibra + Método", items: ["**Rede independente de fibra** nos projetos de cidades inteligentes (ex.: Uberlândia, **mais de 15 km de fibra**)", "**Backbones e interconexões** que sustentam a telefonia fixa que chega à Método", "Base para **câmeras, Wi-Fi público e monitoramento** em toda a cidade", "**Projeto, instalação e suporte** da Método, do cabo ao equipamento"] },
  ],
};

// logo da Oi na mandala: aquisicao da telefonia fixa (clicar na logo abre este painel). Foto: salvar o slide em /portfolio/assets/oi_servicos.webp e trocar "img" abaixo
GROUPS.oi = { name: "Aquisição · Telefonia fixa da Oi", color: "#5be34f", ink: "#04283e" };
export const OI = {
  id: "oi", group: "oi", icon: "stfc", slide: true, img: "/portfolio/assets/oi_infra.webp", tagLabel: "MÉTODO + OI", tagline: "A expertise da MÉTODO traz uma nova força à telefonia da OI", chip: "Aquisição · Telefonia fixa da OI",
  title: "OI Serviços Telefônicos S.A.", subtitle: "A telefonia fixa da {oi} chega à {metodo}",
  intro: ["A MÉTODO comprou a **telefonia fixa da OI**. Para o mercado, é só telefonia fixa; por trás dela vêm **orelhões, imóveis e antenas**, além de toda a infraestrutura que os sustenta."],
  lists: [
    { title: "O que o mercado vê", items: ["**Telefonia fixa**"] },
    { title: "Ativos que chegam à MÉTODO", items: ["**Orelhões (COLRs)**", "**Imóveis**", "**Torres e antenas**"] },
    { title: "A estrutura por trás", items: ["**Backbones** e **interconexões**", "**Base de clientes**", "**Numeração especial** (tridígitos / 0800)"] },
  ],
};

// painel do Grupo Metodo (abre ao clicar na placa da Metodo, depois que a Oi entrou). Dados: material institucional "Cidades Conectadas · Grupo Metodo"
GROUPS.mt = { name: "O Grupo Método", color: "#2f9190", ink: "#04283e" };
export const METODO = {
  id: "metodo", group: "mt", icon: "", wide: true, // 11/12: sem ícone no topo (o do STFC confundia; o logo da Método já aparece grande no painel)
  title: "Grupo MÉTODO", subtitle: "Múltiplas soluções, um só parceiro",
  grupo: {
    label: "O Grupo Método",
    tagline: "Nascido em Minas. Presente em todo o Brasil.",
    mission: "Transformando cidades e corporações por meio da tecnologia.",
    intro: "Há mais de **35 anos** o Grupo Método leva comunicação e tecnologia a **empresas e governos**. Hoje reúne telecomunicações, segurança eletrônica, cidades inteligentes, telefonia em nuvem, frota e distribuição. Agora, está assumindo a **telefonia fixa da Oi***, com orelhões, infraestrutura e as ligações de emergência 190, 192 e 193.",
    stats: [["+35 anos", "de Grupo Método"], ["+300", "colaboradores"], ["+4.100", "clientes ativos"], ["+1.200", "cidades atendidas no Brasil"], ["+30 mil", "câmeras implantadas"], ["+80 mil", "equipamentos vendidos"], ["+6 mil", "localidades com telefonia fixa"], ["190 · 192 · 193", "ligações de emergência operadas"]],
    cats: [
      { n: "Comunicação", c: "#1fa59d", items: ["STFC", "Centrais Telefônicas", "Comunicação On-premises", "Comunicação Unificada e Colaboração", "Comunicação em Nuvem", "Call Center", "Contact Center Omnichannel"] },
      { n: "Conectividade", c: "#2f6fd6", items: ["Firewall", "Redes e Periféricos", "Wi-Fi"] },
      { n: "Segurança Eletrônica", c: "#8c969f", items: ["Controle de acesso", "Reconhecimento Facial e Leitura de Placas", "Soluções Inteligentes em Segurança Eletrônica", "IoT", "Suporte e Manutenção"] },
      { n: "Distribuidora TIC", c: "#b39ddb", items: ["Áudio e vídeo, videowall, automação, sala multimídia"] },
      { n: "Locação de Veículos Pesados", c: "#5b6168", items: ["Locação, gestão e manutenção de frota"] },
    ],
    empresas: [
      ["Método Telecom", "Telefonia fixa, comunicação em nuvem e contact center omnichannel."],
      ["Método System", "Videomonitoramento com IA, centrais integradas e IoT."],
      ["Total Flex", "Locação, gestão e manutenção de frota."],
      ["SigmaOne", "Distribuidora de produtos de áudio e vídeo e telecom."],
    ],
    provas: {
      cases: ["Prefeituras que já operam com a gente", "Mais de 30 municípios com videomonitoramento em Minas Gerais", [["3.500+", "Uberlândia", "IA, maior cerco rural do país · Prêmio Nacional Cidades Tecnológicas"], ["1.200+", "Santa Luzia", "central integrada às forças de segurança"], ["800+", "Pedro Leopoldo", "videowall, leitura de placas e cerca virtual"], ["100+", "Muriaé", "Olho Vivo com central e videowall"]], "Ministério Público de MG: +5.000 dispositivos de segurança em +150 localidades"],
      pion: ["Pioneirismo", [["1º", "shopping com reconhecimento facial do Brasil"], ["Maior", "cerco rural do Brasil"], ["Mais eficiente", "reconhecimento facial do Brasil (PMMG)"], ["Maior", "integração de muralha digital de Minas Gerais"]]],
      taas: ["Tecnologia como serviço", [["Locação", "equipamentos, licenças e central em mensalidade"], ["Manutenção inclusa", "preventiva e corretiva, com reposição"], ["SLA em contrato", "prazos por gravidade e portal de chamados"], ["Operação assistida", "técnico residente e treinamento"]], "O sistema passa a ser uma ferramenta de gestão, e não uma preocupação para o município. Múltiplas soluções, um contrato.", ["Conversa", "Visita técnica", "Proposta integrada"]],
    },
    matriz: "Matriz: Av. Barão Homem de Melo, 3382, 1º andar · Estoril · Belo Horizonte/MG",
    filiais: ["São Paulo/SP", "Rio de Janeiro/RJ", "Recife/PE", "Florianópolis/SC", "Salvador/BA", "Campinas/SP", "Curitiba/PR", "Brasília/DF", "Macapá/AP", "Parauapebas/PA", "Uberlândia/MG"],
    cta: ["Vamos conversar sobre a sua cidade?", "Fale com um dos nossos consultores.", ["0800 010 1100", "(31) 2102-1132", "metodotelecom.com.br", "metodosystem.com.br"]],
    nota: "*A transação de compra e venda da Oi Serviços Telefônicos S/A encontra-se nos trâmites finais e está nas últimas etapas de conclusão.",
  },
};

// COLR entra na roda (grupo Comunicacao) quando a Oi entra no globo: no inicio fica oculto (so existe o satelite)
export const COLR_NODE = { ...COLR, audio: ["colr"], videoDe: "colr", id: "orelhao", group: "com", icon: "orelhao", chip: "COLR · Projeto com Prefeituras" };
NODES.splice(NODES.findIndex((n) => n.id === "omni") + 1, 0, COLR_NODE);

// 11/12: a Starlink saiu da órbita dos satélites e entrou na roda, na área de Conectividade (logo depois do Wi-Fi)
export const STARLINK_NODE = { ...STARLINK, group: "con" };
NODES.splice(NODES.findIndex((n) => n.id === "wifi") + 1, 0, STARLINK_NODE);
