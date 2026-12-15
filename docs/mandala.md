# Portfólio de Soluções (Mandala 3D)

Apresentação de vendas em 3D do Grupo Método, aberta pelo menu **Apoio › Portfólio de Soluções**.
Veio do projeto Mandala3D (dez/2026) e agora é mantida **só aqui no sistema**.

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Tela do sistema (topo, Esc, tela cheia, sessão) | `components/Portfolio.jsx` |
| Textos, números e listas de cada serviço | `components/mandala/data.js` (procure o `id` do item) |
| Roda 3D, painéis, satélites, evento da Oi, narração | `components/mandala/motor.js` |
| Música de fundo (faixa por área, troca suave) | `components/mandala/musica.js` |
| Desenho da telefonia em nuvem (painel STFC) | `components/mandala/diagrama.js` |
| Visual (cores, letras, espaçamentos) | `components/mandala/mandala.css` (tudo preso dentro de `.mandala`) |
| Esqueleto HTML da tela | `components/mandala/esqueleto.js` |
| Fotos, ícones 3D, narrações, músicas, logos de parceiros | `public/portfolio/assets/` |
| Narração gravada ("Ouvir"): gerador e textos | `scripts/mandala/` (passo a passo no README de lá) |
| Vídeos oficiais de cada painel | Painel de Gestão › **Vídeos da Mandala** (`components/VideosMandala.jsx`, migrações 021 e 022, bucket `mandala-videos`) |

Créditos: ícones 3D Microsoft Fluent Emoji 3D (MIT); fotos em `public/portfolio/assets/CREDITOS_FOTOS.txt`;
músicas em `public/portfolio/assets/music/CREDITOS.txt` (a gravação do Boléro ainda precisa de confirmação de direitos:
fica por enquanto, para apresentação, e será trocada).

## Regras aprovadas (diretoria e marketing) — não mudam sem decisão registrada

**Conteúdo da roda**
1. Só entra na roda o que a Método presta como serviço. Informação de apoio (benefícios, parcerias, números) vai dentro do painel do serviço.
2. As 5 áreas seguem a revista "Cidades Conectadas": Comunicação, Conectividade, Segurança Eletrônica, Distribuidora TIC, Locação de Veículos Pesados.
3. Colaboração não é item da roda: fica dentro de STFC e de Comunicação Unificada e Colaboração.
4. Números e fatos: a fonte oficial é a revista Cidades Conectadas (V8 ou mais nova). Dado fora da revista só entra com confirmação do dono do dado. **Só entra o que está confirmado.**
5. Satélites (órbita de fora) são projetos e parcerias: hoje só QR Code e TP-Link. Desde 11/12/2026 Vivo, Fibra óptica e Parceiros saíram da órbita (Parceiros virou aba do painel do Grupo) (dados mantidos em `data.js`, lista `FORA_DA_ORBITA` em `motor.js`), e Starlink e COLR estão na roda. Giram no mesmo plano da roda, por fora, e nunca passam por cima dos ícones. Clicar numa foto de painel amplia; clicar de novo volta.

**Painéis**
6. Texto grande e legível, sem barra de rolagem no computador; o conteúdo se ajusta ao painel.
7. Modelo de referência: Centrais Telefônicas (fotos em cima, depois texto e listas).
8. A foto sempre preenche o quadro dela.
9. Painel do Grupo Método: 5 abas (O Grupo · Soluções · Resultados · Parceiros · Como contratar) e rodapé de contato sempre visível. A aba Parceiros (11/12/2026) é a nº 4 no código (narração `metodo.t4.mp3`, cópia de `parceiros.mp3`).
10. Ícones 3D no mesmo estilo: desde 11/12/2026, maquetes isométricas (dioramas) geradas por IA, limpas (sem sombra, brilho nem anel).

**Identidade**
11. Verde do cabeçalho `#2f9190`. Logo branca da Método só sobre fundo verde.
12. "OI" e "MÉTODO" em maiúsculo nos destaques do painel da Oi.

**Evento da Oi** (desligado desde 11/12/2026: `COM_OI = false` em `motor.js`; o código fica para voltar se for pedido)
13. Acontece uma vez por abertura e só quando alguém clica na logo da Oi. Antes disso, só a Oi responde a clique.
14. A Oi entra no globo, a placa verde da Método surge (só balança para os lados), a Oi fica embaixo do nome. Depois: parte da Oi abre o painel da Oi; parte da Método abre o painel do Grupo.
15. Roteiro do COLR (depois da Oi): ícone nasce → satélite se ilumina → traço dourado → voa até o ícone → entra com clarão. Vale para qualquer satélite que virar ícone da roda.
16. Cada apresentação é uma sessão nova: fechar e abrir de novo (ou ficar mais de 10 min fora) recomeça do início. Nada é gravado entre sessões.

**Telas estreitas**
17. Até 800 px de largura (ou em pé): painel vira gaveta embaixo, roda em cima, satélites mais próximos.

## Narração e vídeos
- **Narração:** todos os painéis, abas e cases têm áudio gravado com voz neural (Francisca/Antonio). Texto mudou? Regrave
  pelo `scripts/mandala` (o texto é lido da própria tela, então o áudio fala o que o painel mostra).
- **Vídeos:** até 6 vídeos oficiais por painel (migração 022), com título e ordem, enviados no Painel de Gestão
  (senha de gestão geral), MP4 ou WebM até 50 MB cada. O painel só mostra "Assistir vídeo" (ou "Assistir vídeos (N)")
  quando tem vídeo; sem vídeo fica só a foto. Com mais de um, aparece a faixa "◀ 2 de 3 · título ▶" enquanto toca, e
  "Ampliar" mostra a lista de títulos. **O vídeo seguinte nunca começa sozinho** (decisão do usuário): no fim, o vídeo
  para e espera um clique. Fechar ou trocar de painel para o vídeo. O COLR da roda usa os vídeos do COLR do satélite
  (`videoDe`), por isso aparece uma vez só na tela de gestão. Não existe "Adicionar vídeo" na apresentação.

## Peso e velocidade (Fase 2)
- **Música só quando liga:** nada da pasta `music/` é baixado com a música desligada; ao ligar, baixa só a faixa
  do menu atual, e ao trocar de menu, só a nova. Faixas em MP3 96 kbps (31 MB no total; eram 52 MB a 160 kbps).
  Para regravar uma faixa nova no mesmo padrão: `ffmpeg -i entrada.mp3 -codec:a libmp3lame -b:a 96k -ar 44100 saida.mp3`.
- **Ícones 3D em WebP** (`assets/icons3d/*.webp`, qualidade 88): 0,8 MB no total; eram 2,7 MB em PNG.
  Os PNG originais estão no projeto antigo (`Downloads\Mandala3D\Mandala3D\assets\icons3d`).
- **Resolução adaptativa** (`medirQualidade` no motor): a cada 2 s mede os quadros por segundo; abaixo de 40 em duas
  medições seguidas, desce um degrau (2 → 1,5 → 1,25 → 1 → 0,85). Se descer não melhorou pelo menos 12%, volta ao
  degrau anterior e para. Nunca sobe. Fica de fora enquanto um vídeo toca (o 3D já é limitado de propósito).
  `__mandala.state().qualidade` mostra as medições.
- **Celular em pé** (tela com largura/altura < 0,8; `retrato` no motor e media query no fim do `mandala.css`):
  Oi pequena no canto de cima com o texto à esquerda; roda maior e mais baixa; órbita dos satélites estreita na
  largura e comprida na altura (passam acima e abaixo da roda); nome em destaque menor; Oi some com painel aberto.
  Computador e celular deitado não mudam.

## Padrão dos painéis (Fase 3, 09/12/2026)
- Todos os painéis de serviço seguem o padrão novo: duas imagens no alto (foto + cartão com a frase de destaque,
  `tagline`), texto principal, números, etiquetas, cartões de lista e o contato. COLR, QR Code e Vivo Emergência
  passaram para ele; as fotos verticais usam `fotoGrande` (quadro mais alto) e os folhetos aparecem inteiros
  (`contain` no `FOCUS`).
- **Exceção de propósito:** Parceiros Método é uma vitrine de logos, não um painel de serviço, e fica no formato próprio.
- Ícones: COLR = orelhão (`m_orelhao`), Vivo = telefone vermelho (`centrais`), QR Code = barras de sinal (`wifi`).
- Celular: o conteúdo do painel começa abaixo dos botões Ouvir / setas / fechar (títulos longos ficavam por baixo deles).

## Ligações com o sistema (Fase 4, 09/12/2026)

- **COLR e QR Code** (no futuro e o COLR da roda): bloco "Na nossa base hoje" com os números ao vivo da base
  carregada no mapa (orelhões, municípios e estados) e dois botões: "Ver os orelhões no mapa" (fecha a Mandala e
  mostra o mapa) e "Gerar proposta para a Prefeitura" (abre o gerador de propostas; o "‹ Portfólio" volta para a
  Mandala, numa sessão nova). Sem dados carregados, os números não aparecem.
- **Grupo Método**: "Ver na revista", abaixo dos números da aba "O Grupo". A Revista digital abre por cima da Mandala,
  que fica montada (mesma sessão, mesmo painel); fechar a revista (X ou Esc) volta para onde estava. Enquanto a revista
  está aberta a Mandala não ouve teclas. Se estiver em tela cheia, a tela cheia sai antes de abrir a revista.
- Ligação: `Home.jsx` passa `numeros`, `onVerMapa`, `onGerarProposta`, `onAbrirRevista` e `revistaAberta` ao
  `Portfolio.jsx`, que entrega ao motor como `opcoes.numeros/verMapa/gerarProposta/abrirRevista/pausado`.

## Visual da roda (Fase 5, 10/12/2026; refeito em 11/12/2026)

- Ícones da roda: maquetes isométricas 3D (`public/portfolio/assets/icons3d/<id>.webp`, 512 px), uma por produto.
  Os prompts usados ficam fora do repositório (pasta `icones-mandala` do autor). Os de traço neon (`m_*`) saíram.
- Ícone limpo (`ICONE_LIMPO`): sem sombra, sem brilho e sem anel. O nome do ícone só aparece ao passar o mouse;
  as etiquetas fixas e os nomes dos satélites saíram.
- Roda maior, menos inclinada (mais redonda) e mais perto do alto da tela.
- Clicar num ícone mostra a maquete grande no lugar da roda (`#foco`), com o painel ao lado; fechar volta à roda.
  Nas abas de Soluções Inteligentes, a maquete acompanha a aba (Monitoramento mostra o shopping).
- Logo da Método gira em volta do globo, no plano da roda (`LOGO_GIRA`; false volta para baixo do globo); atrás do globo fica apagada.
  Clicar nela abre o painel do Grupo MÉTODO.
- Satélites (`SAT_IMAGEM`): a mesma imagem de satélite (tirada da maquete da Starlink, `assets/satelite.webp`), com o nome
  do produto embaixo. Encolhem perto do alto e de baixo da tela e crescem nas laterais (no celular em pé, o contrário:
  a órbita é estreita e comprida, e por dentro da roda ficam pequenos e sem nome).
- Ícones da roda: `ICONE_ESC` 2.25. Ao abrir, a maquete aparece sozinha (sem halo) e o painel ocupa metade da tela.

## Plaquinhas, navegação e voz (14/12/2026)

- Plaquinha do nome **na própria arte** dos 20 ícones da roda: placa azul-marinho, borda dourada, letra branca
  (`icons3d/<id>_placa.webp`; On-Premises é `onprem_v4.webp`). Lista em `COM_PLACA` (`icons3d.js`); para esses o
  motor não desenha plaquinha (`desenhaPlaca` só vale para ícone fora da lista). Os originais sem placa continuam
  em `icons3d/<id>.webp`.
- Imagens geradas no Gemini com fundo azul liso (#0B1B2F), recortadas (núcleo por GrabCut + brilho pela diferença
  para o fundo) e padronizadas: 512 px, cabem em 497×470, base apoiada em y 482. Prompts e originais ficam fora do
  repositório (pasta `icones-mandala` do autor: `PROMPTS-PLAQUINHA-V4.txt`, `Imagem - Mandala - Placa`).
- Ao abrir o ícone, a etiqueta com o nome embaixo saiu (`#foco b` escondido): o nome já está na placa.
- Navegação: setas e PageUp/PageDown passam de serviço; no toque, deslizar o dedo para os lados; ao trocar, um
  brilho varre a maquete (`.fc-box.varre`).
- Voz em **modo apresentação**: botão Voz ou tecla V liga a escuta contínua (fica ligada na aba); ao ouvir uma
  palavra-chave de um serviço (ex.: "wi-fi", "starlink", "PABX"), abre esse serviço. Palavras comuns são ignoradas,
  espera 3 s entre aberturas, não reabre o que já está aberto e não escuta enquanto a narração toca.
  Ainda não validado com microfone real.

## Aba "A Oi" no painel do Grupo MÉTODO (14/12/2026)

- Abas: O Grupo · **A Oi** · Soluções · Resultados · Parceiros · Como contratar. A aba nº 5 traz o conteúdo do
  antigo painel da Oi (`OI` em `data.js`): destaque MÉTODO + OI, imagem realista `oi_infra.webp` (gerada no Gemini em 14/12, com as 8 etiquetas; clique amplia; o slide antigo `oi_servicos.webp` continua na pasta), texto e
  as três listas. Narração `audio/metodo.t5.mp3` (cópia da antiga `oi.mp3`).
- Tela larga (≥ 1000 px): slide à esquerda, texto e listas à direita; celular e tablet em pé: um embaixo do outro.
- Voz: "telefonia da Oi", "aquisição" ou "compra da Oi" abrem a aba ("oi" sozinho é cumprimento e não abre).

## Vídeos: abrem parados (15/12/2026)

- "Assistir vídeo(s)" abre o vídeo **parado**, com um botão grande de play no meio; só toca quando o apresentador
  aperta (para dar tempo de apresentar antes). Trocar para o anterior/próximo também abre parado.
- "Ampliar" continua tocando se o vídeo já estava tocando; se estava parado, abre parado.
- Vale para todos os vídeos da Mandala (COLR/Orelhão e qualquer outro painel com vídeo).

## Orelhão: três painéis (15/12/2026)

- As 6 funções viraram dois painéis ("Funções 1 a 3" e "Funções 4 a 6") e a parceria com a Prefeitura é o terceiro.
  Tela larga (≥ 1000 px): lado a lado (1fr 1fr 1.5fr), letra base 22 px; celular: um embaixo do outro.
- Letra efetiva no computador: 9,1 → 11,5 px (1440) e 7,4 → 9,4 px (1366). O limite é o painel caber sem rolagem.

## Celular, tablet e computador (11/12/2026)

- Mouse: passar mostra o nome do ícone, clicar abre. Toque: 1º toque mostra o nome (a roda para), 2º toque abre.
- Nome do ícone: 14 px no celular, 18 px no tablet; nunca sai pela lateral; no alto da roda vai para baixo do ícone.
- Em tela de toque o painel não encolhe a letra abaixo de um mínimo (0,62 celular, 0,78 tablet): rola com o dedo.
- Testar sempre nos três (celular 390×844, tablet 820×1180 e 1180×820, computador 1366×768 e 1920×1080).
- COLR: foto do painel é a página 6 da revista (`foto_colr_revista.webp`, com "Clique para ampliar") e o destaque
  diz "5 funções" (a lista continua com 6 itens, por decisão de 11/12/2026).

## Fora do sistema (ficou no projeto antigo)
Papel de parede do Windows (Lively/instalador .exe), botão de download, ferramentas de geração de imagens e backups.

## Pendências de conteúdo (aguardando confirmação)
- Satélite "Fornecedores" aguarda logos e nomes (vai no formato do painel de Parceiros).
- As 9 perguntas para técnicos e diretoria estão num documento compartilhável (Claude Docs, "Portfólio de Soluções: perguntas em aberto", 09/12/2026).
- Respostas recebidas em 09/12/2026 (técnicos e diretoria) e aplicadas: Starlink recebe chamada com o celular
  bloqueado, liga para 190/192/193 (cai na central da cidade) e funciona em movimento; velocidade e latência,
  desenho do STFC e serviços de Fibra confirmados; Grupo Método com "+300 colaboradores" e "+80 mil equipamentos vendidos".
- Sistema de telefonia: **UC4X** (confirmado em 09/12/2026), citado na Starlink (O pacote e Como funciona).
- Falta: o QR Code real do telefone (existe; falta o arquivo da imagem e o que ele abre).
- Ficam fora, salvo autorização: preços, quantidades, propostas a clientes, fichas técnicas, faturamento e patrimônio.

## Manual da marca: cores dos painéis, da faixa e do menu Apoio (16/12/2026)

Base: Manual de Aplicação da Marca – Método (paleta #2a8a8e, #929497, #e8e8e8, #89ccd0; logo branco em fundo colorido).
- Painéis da Mandala: a cor de destaque (`--c`) é a mesma em todos, `COR_MARCA.destaque` (#89ccd0) no `openPanel`
  (motor.js); a categoria continua escrita no selo. Verde-menta (#6fe6da) e verde-limão da Oi (#8dff6a) viraram #89ccd0;
  botão do logo e aba ativa do Grupo em #2a8a8e; áreas da aba Soluções nas cores do manual (data.js).
- A roda, os ícones, a plaquinha e a cena 3D NÃO mudaram (pedido do usuário).
- Faixa do sistema (globals.css): fundo #2a8a8e, botões brancos com letra #2a8a8e, detalhes #89ccd0/#e8e8e8; o mesmo
  na barra da Revista digital e nos botões Buscar/Início. Menu Apoio: os 5 cartões em #89ccd0 → #2a8a8e, ícones redesenhados
  só com as cores do manual.
- No Portfólio, a faixa mostra "Soluções Método" (sem a linha "Mapa nacional de TUPs · v2").

## Cidade inteligente viva (16/12/2026)

No painel **Soluções Inteligentes**, o botão "Ver a cidade inteligente" abre a cidade animada (`components/mandala/cidadeViva.js`)
em vez da imagem parada. Arquivos em `public/portfolio/assets/cidade/`: `base.webp` (a ilustração sem os carros e pessoas que se
mexem), os recortes (`car1`, `carF`, `h1`, `h2`, `totem` para ficar na frente do carro) e `efeitos.png` (máscaras de luz:
R = linhas ciano, G = fase do pulso, B = 255 vermelho / 128 rio). Carros em 3 ruas (com cores variadas), 2 pessoas andando,
pulsos de dados (fracos perto da nuvem), rio, estrelas, farol, satélites, ondas de Wi-Fi e a logo MÉTODO (#2a8a8e) pulsando no
meio da nuvem. Ao fechar, a animação para. Se algo não carregar, mostra a imagem antiga (`tira_cidade.webp`, não alterada).
