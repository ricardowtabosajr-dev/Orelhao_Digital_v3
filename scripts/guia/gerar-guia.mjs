// Monta as páginas do Guia de Uso (1400x1964 + miniaturas 220x309) a partir das capturas e do PDF do Ploomes.
// node gerar-guia.mjs <pasta-saida>
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import { fileURLToPath } from 'url';
process.chdir(fileURLToPath(new URL('.', import.meta.url))); // roda sempre a partir de scripts/guia
import path from 'path';

const SAIDA = process.argv[2] || 'saida';
fs.mkdirSync(SAIDA, { recursive: true });
const PROJ = path.resolve('../..').split(path.sep).join('/'); // raiz do projeto
const arq = (f) => 'file:///' + path.resolve(f).split(path.sep).join('/');
const FOTO = (n) => arq(`fotos/${n}.png`);
const PDF = (n) => arq(`pdf/ploomes-${n}.png`);
const LOGO = 'file:///' + PROJ + '/public/logo-metodo.png';

// recorte de uma captura 1440x900 (coordenadas em px da tela)
const recorte = (nome, c = { x: 0, y: 0, w: 1440, h: 900 }, extra = '') =>
  `<div class="foto ${extra}" style="aspect-ratio:${c.w}/${c.h}"><img src="${FOTO(nome)}" style="width:${(1440 / c.w) * 100}%;margin-left:-${(c.x / c.w) * 100}%;margin-top:-${(c.y / c.w) * 100}%"></div>`;
const slide = (n, extra = '') => `<div class="foto slide ${extra}"><img src="${PDF(n)}" style="width:100%"></div>`;
const passos = (itens) => `<ol class="passos">${itens.map((t, i) => `<li><i>${i + 1}</i><span>${t}</span></li>`).join('')}</ol>`;
const dica = (t, tipo = 'dica') => `<div class="dica ${tipo}"><b>${tipo === 'atencao' ? 'É importante' : 'Dica'}</b><span>${t}</span></div>`;

const PARTE1 = 'Parte 1 · Usando o mapa', PARTE2 = 'Parte 2 · Lançando no Ploomes';
const pagina = ({ parte, passo, titulo, sub = '', corpo }) => ({ parte, passo, titulo, sub, corpo });

const PAGINAS = [
  // 1 capa
  { capa: true },
  // 2 como usar
  pagina({ parte: 'Antes de começar', titulo: 'O caminho completo', sub: 'Do orelhão no mapa até a oportunidade aberta no Ploomes.', corpo: `
    <div class="trilho-etapas">
      <div><i>1</i><b>Encontrar</b><span>Estado, região, município e orelhão no mapa</span><em>págs. 3 a 9</em></div>
      <div><i>2</i><b>Conferir</b><span>Nome e CNPJ da prefeitura, carteira e ação comercial</span><em>págs. 10 e 11</em></div>
      <div><i>3</i><b>Proposta</b><span>Gerar a proposta e ver o valor mensal</span><em>págs. 13 e 14</em></div>
      <div><i>4</i><b>Ploomes</b><span>Abrir a oportunidade no padrão da Ação TUPs</span><em>págs. 15 a 19</em></div>
    </div>
    <div class="caixa">
      <b>Como ler as telas deste guia</b>
      <p>Cada página mostra uma tela real do sistema. O botão que você deve apertar aparece com um <span class="anel">contorno amarelo</span> e um <span class="num">1</span> número, que corresponde à explicação logo abaixo da imagem.</p>
    </div>
    <div class="caixa exemplo">
      <b>Exemplo usado do começo ao fim</b>
      <p><strong>São Raimundo do Doca Bezerra (MA)</strong>, orelhão <strong>Centro do Graça</strong>. É o mesmo exemplo do procedimento do Ploomes, para você ver como o mapa e o CRM se conectam.</p>
    </div>
    <div class="caixa">
      <b>Para folhear</b>
      <p>Arraste a ponta da página ou clique nela. No celular, deslize com o dedo. O botão <strong>Páginas</strong> mostra todas as páginas para pular direto; <strong>Ampliar</strong> abre a página em tamanho grande para ler os detalhes.</p>
    </div>` }),
  // 3
  pagina({ parte: PARTE1, passo: 1, titulo: 'A tela inicial', sub: 'Ao abrir o sistema você vê o mapa do Brasil com a bandeira de cada estado.', corpo: `
    ${recorte('01-inicio')}
    ${passos([
      '<b>Bandeira do estado.</b> O número embaixo é a quantidade de orelhões. Toque na bandeira para entrar no estado.',
      '<b>Buscar.</b> Abre o painel de pesquisa para digitar o município direto (passo 4).',
      '<b>Apoio.</b> Abre o menu com Propostas, Revista digital, Gestão e este Guia de Uso.',
    ])}
    ${dica('Os botões <b>Agrupado / Pontos / Localizados</b> e <b>Satélite / Escuro</b>, no topo, só mudam a forma de ver o mapa. Pode usar à vontade.')}` }),
  // 4
  pagina({ parte: PARTE1, passo: 2, titulo: 'Entrar no estado', sub: 'O mapa se aproxima e mostra as regiões do estado, com o número de orelhões de cada uma.', corpo: `
    ${recorte('02-estado')}
    ${passos([
      '<b>Etiqueta da região.</b> Toque para ver só aquela região. Passando o mouse, aparece a lista de municípios dela.',
      '<b>Trilha.</b> Mostra onde você está (<em>Brasil › Maranhão</em>). O botão <b>‹ Voltar</b> volta um passo.',
      '<b>Início.</b> Volta ao mapa do Brasil, com todos os estados.',
    ])}` }),
  // 5
  pagina({ parte: PARTE1, passo: 3, titulo: 'Escolher a região', sub: 'A região fica em destaque e o painel da direita lista os municípios com seus orelhões.', corpo: `
    ${recorte('03-regiao')}
    ${passos([
      '<b>Lista da região.</b> Cada município aparece com seus orelhões. Toque em um orelhão para abrir a ficha dele.',
      '<b>Trilha.</b> Agora mostra <em>Brasil › Maranhão › Região Centro</em>. Toque em qualquer nome para voltar até ele.',
    ])}
    ${dica('Se você já sabe o nome do município, não precisa passar por estado e região: use a busca (próxima página).')}` }),
  // 6
  pagina({ parte: PARTE1, passo: 4, titulo: 'Pesquisar o município', sub: 'O jeito mais rápido de chegar a um município.', corpo: `
    <div class="duas">${recorte('04-busca', { x: 1030, y: 150, w: 400, h: 470 })}
    <div>${passos([
      '<b>Campo de busca.</b> Digite o nome do município e tecle <b>Enter</b>. O mapa vai direto para ele.',
    ])}
    ${dica('A busca também aceita o <b>nome da localidade</b> (povoado) ou o <b>código</b> do orelhão. No computador, a tecla <b>/</b> leva direto ao campo de busca.')}
    ${dica('Não precisa de acento nem de letra maiúscula: <em>sao raimundo do doca</em> encontra do mesmo jeito.')}</div></div>` }),
  // 7
  pagina({ parte: PARTE1, passo: 5, titulo: 'Os orelhões do município', sub: 'Depois do Enter, o painel mostra só os orelhões daquele município.', corpo: `
    <div class="duas">${recorte('05-municipio', { x: 1030, y: 150, w: 400, h: 420 })}
    <div>${passos([
      '<b>Orelhão.</b> Toque no nome para voar até ele no mapa e abrir a ficha completa.',
      '<b>Trilha.</b> Agora termina no município. Para voltar à região ou ao estado, toque no nome na trilha.',
    ])}
    ${dica('No mapa, cada orelhão aparece com o ícone da antena. Tocar no ícone também abre a ficha.')}</div></div>` }),
  // 8
  pagina({ parte: PARTE1, passo: 6, titulo: 'A ficha do orelhão', sub: 'Tudo sobre o orelhão escolhido fica no painel da direita.', corpo: `
    <div class="duas">${recorte('06-orelhao', { x: 990, y: 145, w: 450, h: 520 })}
    <div>${passos([
      '<b>Ver na rua.</b> Abre o Street View no ponto do orelhão.',
      '<b>Girar em 3D.</b> O mapa gira em volta do orelhão. Aperte de novo para parar.',
      '<b>‹ Voltar.</b> Volta para a lista de orelhões do município.',
      '<b>×</b> Fecha a ficha e deixa só o mapa.',
    ])}
    ${dica('Rolando a ficha para baixo aparecem os <b>Dados da localidade</b>: habitantes, distância da sede, prefeito e como se chega até lá.')}</div></div>` }),
  // 9
  pagina({ parte: PARTE1, passo: 7, titulo: 'Como chegar ao orelhão', sub: 'Mais abaixo na ficha ficam os botões de rota.', corpo: `
    <div class="duas">${recorte('07-chegar', { x: 1010, y: 300, w: 430, h: 560 })}
    <div>${passos([
      '<b>Rota Google Maps.</b> Abre o caminho até o orelhão no Google Maps.',
      '<b>Waze.</b> Abre a mesma rota no Waze.',
      '<b>Copiar coords.</b> Copia a latitude e a longitude para colar onde precisar.',
    ])}
    ${dica('Logo abaixo ficam os <b>Orelhões vizinhos</b>, com a distância de cada um. Toque em um para ir até ele.')}</div></div>` }),
  // 10
  pagina({ parte: PARTE1, passo: 8, titulo: 'Nome e CNPJ da prefeitura', sub: 'Na parte <b>Gestão Municipal</b> da ficha estão os dados do cliente que vão para o Ploomes.', corpo: `
    <div class="empilha">
      <figure>${recorte('08-municipio-gestao', { x: 1030, y: 150, w: 410, h: 165 })}<figcaption>Antes: aperte <b>Busca CNPJ</b></figcaption></figure>
      <figure>${recorte('09-cnpj', { x: 1030, y: 150, w: 410, h: 165 })}<figcaption>Depois: nome completo e CNPJ</figcaption></figure>
    </div>
    ${passos([
      '<b>Busca CNPJ.</b> Traz o nome oficial e o CNPJ da prefeitura. Os botões <b>Portal Oficial</b>, <b>Gabinete</b> e <b>TSE</b> abrem os canais oficiais do município.',
    ])}
    ${dica('Guarde o nome do município: ele vai no título da oportunidade no Ploomes como <b>PREFEITURA MUNICIPAL DE SAO RAIMUNDO DO DOCA BEZERRA</b>.', 'atencao')}` }),
  // 11
  pagina({ parte: PARTE1, passo: 9, titulo: 'Carteira e ação comercial', sub: 'Mostra quem cuida do município e em que fase está a negociação.', corpo: `
    <div class="duas">${recorte('10-carteira', { x: 1010, y: 520, w: 430, h: 240 })}
    <div>${passos([
      '<b>Carteira e ação comercial.</b> Consultor responsável, UF, estágio da negociação e situação da proposta, conforme a planilha da Ação TUPs.',
    ])}
    ${dica('Confira aqui <b>antes</b> de abrir a oportunidade: se o município já tem consultor e estágio, ele já está em andamento.', 'atencao')}</div></div>
    ${dica('Na mesma ficha ainda aparecem os <b>Orelhões Públicos (TUP)</b> do município, a <b>Auditoria da Anatel</b> e a <b>Cobertura 4G</b>, que ajudam na conversa com a prefeitura.')}` }),
  // 12
  pagina({ parte: PARTE1, passo: 10, titulo: 'Como voltar', sub: 'Em qualquer tela, três caminhos levam você de volta.', corpo: `
    <div class="foto grande"><img src="${FOTO('11-voltar')}" style="width:100%"></div>
    ${passos([
      '<b>‹ Voltar.</b> Volta <b>um passo</b>: do orelhão para o município, do município para a região, e assim por diante.',
      '<b>Trilha.</b> Toque em qualquer nome sublinhado para pular direto até ele. <em>Brasil</em> volta ao mapa inteiro.',
    ])}
    <div class="caixa">
      <b>E ainda</b>
      <p><strong>Início</strong> (o botão com a casinha, ao lado do painel) leva ao mapa do Brasil de qualquer lugar. O <strong>×</strong> no canto da ficha fecha a ficha e mantém o mapa onde está.</p>
    </div>` }),
  // 13
  pagina({ parte: PARTE1, passo: 11, titulo: 'Abrir as Propostas', sub: 'Com o município escolhido, gere a proposta pelo menu <b>Apoio</b>.', corpo: `
    <div class="empilha">
      <figure>${recorte('12-apoio', { x: 840, y: 140, w: 600, h: 250 })}<figcaption>Apoio › <b>Propostas</b></figcaption></figure>
      <figure>${recorte('13-propostas', { x: 20, y: 140, w: 1400, h: 300 })}<figcaption>Escolha <b>Gerar proposta Word</b></figcaption></figure>
    </div>
    ${passos([
      '<b>Propostas</b> abre a tela de proposta comercial. Lá você pode <b>Gerar proposta Word</b> ou baixar os <b>Materiais para download</b>.',
    ])}
    ${dica('Se você abriu a proposta com o município selecionado no mapa, o nome dele já vem preenchido.')}` }),
  // 14
  pagina({ parte: PARTE1, passo: 12, titulo: 'O valor mensal', sub: 'Na proposta, informe os TUPs e veja o total mensal calculado pela tabela comercial.', corpo: `
    ${recorte('14-proposta', { x: 20, y: 130, w: 1400, h: 720 })}
    ${passos([
      '<b>Tabela comercial.</b> 1, 2 ou 3 TUPs, ou 4 ou mais (valor por ponto). A faixa da proposta fica destacada.',
      '<b>Total mensal.</b> Este é o <b>valor mensal</b> que entra no título da oportunidade no Ploomes.',
    ])}
    ${dica('O aviso <b>📍 No mapa…</b> mostra quantos orelhões o município tem. Use <b>usar como TUPs adaptados</b> para preencher sozinho.')}` }),
  // 15 ponte
  pagina({ parte: 'Do mapa para o Ploomes', titulo: 'O que levar para o Ploomes', sub: 'Cada parte do título da oportunidade sai de uma página deste guia.', corpo: `
    <div class="formula">
      <div class="peca c1"><b>MA</b><span>Estado</span><em>passo 2</em></div>
      <div class="peca c2"><b>AÇÃO TUPs</b><span>sempre igual</span><em>fixo</em></div>
      <div class="peca c3"><b>PREFEITURA MUNICIPAL DE SAO RAIMUNDO DO DOCA BEZERRA</b><span>Nome do cliente</span><em>passo 8</em></div>
      <div class="peca c4"><b>COLR</b><span>Solução</span><em>fixo</em></div>
      <div class="peca c5"><b>5.400,00</b><span>Valor mensal</span><em>passo 12</em></div>
    </div>
    <div class="titulo-final"><small>Título montado</small>MA - AÇÃO TUPs - PREFEITURA MUNICIPAL DE SAO RAIMUNDO DO DOCA BEZERRA - COLR - 5.400,00</div>
    <div class="caixa">
      <b>Leve também</b>
      <ul class="lista">
        <li><b>CNPJ</b> da prefeitura (passo 8), para achar o cliente certo no Ploomes.</li>
        <li><b>Consultor e estágio</b> da carteira (passo 9), para não abrir uma oportunidade repetida.</li>
        <li>A <b>proposta Word</b> gerada (passo 12).</li>
      </ul>
    </div>` }),
  // 16
  pagina({ parte: PARTE2, titulo: 'Objetivo', sub: 'Orientar o lançamento, no Ploomes, das oportunidades da <b>Ação TUPs x Ativo Social</b>.', corpo: `
    ${slide(1)}
    <div class="quatro">
      <div><i>1</i><b>Pipeline</b><span>Abrir em VENDAS</span></div>
      <div><i>2</i><b>Título</b><span>Padrão de nomenclatura</span></div>
      <div><i>3</i><b>Origem</b><span>Ação TUPs x Ativo Social</span></div>
      <div><i>4</i><b>Solução</b><span>COLR + WiFi</span></div>
    </div>` }),
  // 17
  pagina({ parte: PARTE2, passo: '1 e 2', titulo: 'Pipeline e título', sub: 'Abra a oportunidade no Pipeline <b>VENDAS</b> e use o título no padrão.', corpo: `
    ${slide(2)}
    ${passos([
      'Abrir no Pipeline: <b>VENDAS</b>.',
      'Título: <b>ESTADO - AÇÃO TUPs - NOME DO CLIENTE - SOLUÇÃO - VALOR MENSAL</b>.',
    ])}
    ${dica('As partes do título vêm do mapa: veja a página 15. No exemplo do Ploomes o valor aparece como 00,00; use o <b>total mensal</b> da proposta.')}` }),
  // 18
  pagina({ parte: PARTE2, passo: 3, titulo: 'Origem da oportunidade', sub: 'Preencha a origem sempre do mesmo jeito.', corpo: `
    ${slide(3)}
    ${passos(['Origem da Oportunidade: <b>Ação TUPs x Ativo Social</b>.'])}
    ${dica('Em caso de dúvida, acione a <b>Backoffice</b>, que já está orientada sobre o processo, e inclua-a como <b>Usuária Colaboradora</b> para acompanhar a oportunidade.', 'atencao')}` }),
  // 19
  pagina({ parte: PARTE2, passo: 4, titulo: 'Solução de interesse', sub: 'Na parte <b>Negociação</b>, selecione a solução.', corpo: `
    ${slide(4)}
    ${passos(['Solução de interesse: <b>COLR + WiFi</b>.'])}
    ${dica('Em caso de dúvida, acione a <b>Backoffice</b> e inclua-a como <b>Usuária Colaboradora</b> na oportunidade.', 'atencao')}` }),
  // 20 contracapa
  { contra: true },
];

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:700px;height:982px;overflow:hidden}
body{font-family:'Segoe UI',system-ui,sans-serif;color:#0f2e36;background:#f6fbfb;position:relative}
.pag{position:absolute;inset:0;display:flex;flex-direction:column;padding:0 0 0}
.cab{background:linear-gradient(90deg,#1f7476,#2a8a8c 55%,#2f9496);color:#fff;padding:18px 34px 16px;position:relative}
.cab::after{content:'';position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,#fbbf24,#5cc3c5)}
.cab .parte{font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;opacity:.9}
.cab h1{display:flex;align-items:center;gap:12px;font-size:31px;font-weight:800;margin-top:6px;line-height:1.1}
.cab h1 .n{flex:none;min-width:44px;height:44px;padding:0 8px;border-radius:22px;background:#0d3b3c;border:3px solid #fbbf24;display:grid;place-items:center;font-size:19px}
.cab h1 .n small{font-size:9px;font-weight:700;letter-spacing:.08em;display:block;line-height:1;margin-bottom:-2px;opacity:.85}
.cab .sub{margin-top:8px;font-size:16.5px;opacity:.95;line-height:1.35}
.corpo{flex:1;padding:22px 32px 0;display:flex;flex-direction:column;gap:18px;overflow:hidden}
.rod{display:flex;justify-content:space-between;align-items:center;padding:10px 32px 16px;font-size:12.5px;color:#5b7a80;letter-spacing:.04em}
.rod b{color:#1f7476}
.foto{position:relative;overflow:hidden;border-radius:12px;border:2px solid #cfe7e7;box-shadow:0 6px 18px rgba(13,59,60,.18);background:#0b1620;flex:none}
.foto img{display:block}
.foto.slide{background:#fff;border-color:#d6e6ea}
.foto.grande{border-width:3px}
.duas{display:grid;grid-template-columns:1.08fr 1fr;gap:20px;align-items:start}
.duas>div{display:flex;flex-direction:column;gap:12px}
.empilha{display:grid;grid-template-columns:1fr;gap:12px}
.empilha figure .foto{width:100%}
.lado-a-lado{display:grid;grid-template-columns:1fr 1fr;gap:14px}
figure{display:flex;flex-direction:column;gap:6px}
figcaption{font-size:15px;color:#36575d;text-align:center}
.passos{list-style:none;display:flex;flex-direction:column;gap:9px}
.passos li{display:flex;gap:12px;align-items:flex-start;font-size:17px;line-height:1.42}
.passos li>i{flex:none;width:31px;height:31px;border-radius:50%;background:#0d3b3c;border:2.5px solid #fbbf24;color:#fff;font-style:normal;font-weight:800;font-size:15px;display:grid;place-items:center;margin-top:-2px}
.passos b{color:#0d3b3c}
.dica{display:flex;flex-direction:column;gap:3px;background:#e8f8f8;border-left:5px solid #2f9496;border-radius:9px;padding:12px 16px;font-size:16px;line-height:1.45}
.dica b:first-child{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#1f7476}
.dica.atencao{background:#fff7e0;border-left-color:#f59e0b}
.dica.atencao b:first-child{color:#b45309}
.caixa{background:#fff;border:1.5px solid #d4eaea;border-radius:12px;padding:15px 18px;font-size:16.5px;line-height:1.5}
.caixa>b{display:block;color:#1f7476;font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:5px}
.caixa.exemplo{background:#0d3b3c;color:#e6f6f6;border-color:#0d3b3c}
.caixa.exemplo>b{color:#fbbf24}
.anel{display:inline-block;border:3px solid #fbbf24;border-radius:7px;padding:0 6px;box-shadow:0 0 0 2px #0d3b3c}
.num{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#0d3b3c;color:#fff;border:2px solid #fbbf24;font-size:12px;font-weight:800;vertical-align:middle}
.trilho-etapas{display:grid;grid-template-columns:1fr;gap:9px}
.trilho-etapas div{display:grid;grid-template-columns:44px 118px 1fr auto;align-items:center;gap:10px;background:#fff;border:1.5px solid #d4eaea;border-radius:12px;padding:12px 14px;font-size:15px;line-height:1.35}
.trilho-etapas div>i{width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#2f9496,#1f7476);color:#fff;font-style:normal;font-weight:800;font-size:18px;display:grid;place-items:center}
.trilho-etapas b{font-size:18px;color:#0d3b3c}
.trilho-etapas em{font-style:normal;font-size:12.5px;color:#1f7476;font-weight:700;background:#e8f8f8;border-radius:99px;padding:3px 9px}
.quatro{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.quatro div{display:grid;grid-template-columns:34px 1fr;grid-template-rows:auto auto;column-gap:10px;background:#fff;border:1.5px solid #d6e6ea;border-radius:10px;padding:12px}
.quatro div>i{grid-row:span 2;width:32px;height:32px;border-radius:50%;background:#0b3a4a;color:#fff;font-style:normal;font-weight:800;display:grid;place-items:center}
.quatro b{font-size:18px;color:#0b3a4a}
.quatro span{font-size:15px;color:#5b6b70}
.formula{display:flex;flex-direction:column;gap:8px}
.peca{display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;column-gap:12px;border-radius:12px;padding:13px 16px;color:#fff}
.peca b{font-size:18px;line-height:1.25}
.peca span{grid-column:1;font-size:14px;opacity:.9}
.peca em{grid-row:1/3;grid-column:2;align-self:center;font-style:normal;font-size:12px;font-weight:800;background:rgba(255,255,255,.2);border-radius:99px;padding:4px 10px}
.c1{background:#2f9496}.c2{background:#64748b}.c3{background:#1d4ed8}.c4{background:#7c3aed}.c5{background:#d97706}
.titulo-final{background:#0b1620;color:#fbbf24;font:700 16px/1.45 Consolas,monospace;border-radius:10px;padding:12px 14px}
.titulo-final small{display:block;font:700 10.5px 'Segoe UI';letter-spacing:.14em;text-transform:uppercase;color:#8fb3b8;margin-bottom:4px}
.lista{padding-left:18px;display:flex;flex-direction:column;gap:4px}
/* capa e contracapa */
.capa{position:absolute;inset:0;background:radial-gradient(circle at 80% 10%,#3aa7a9 0,#1f7476 35%,#0d3b3c 80%);color:#fff;display:flex;flex-direction:column;padding:46px 44px}
.capa .logo{height:46px;align-self:flex-start}
.capa .selo{margin-top:52px;font-size:13px;letter-spacing:.22em;text-transform:uppercase;font-weight:700;color:#fbbf24}
.capa h1{font-size:68px;font-weight:900;line-height:1;margin-top:10px}
.capa .lema{font-size:21px;margin-top:14px;line-height:1.35;opacity:.95;max-width:520px}
.capa .tela{margin-top:auto;border-radius:16px;overflow:hidden;border:3px solid rgba(255,255,255,.35);box-shadow:0 20px 50px rgba(0,0,0,.45);transform:rotate(-2deg)}
.capa .tela img{display:block;width:100%}
.capa .base{display:flex;justify-content:space-between;margin-top:auto;padding-top:24px;font-size:14px;opacity:.85}
.contra .resumo{margin-top:26px;display:flex;flex-direction:column;gap:9px}
.contra .resumo div{display:grid;grid-template-columns:34px 1fr;gap:12px;align-items:center;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:12px 16px;font-size:16.5px;line-height:1.4}
.contra .resumo div>i{width:32px;height:32px;border-radius:50%;background:#fbbf24;color:#0d3b3c;font-style:normal;font-weight:900;display:grid;place-items:center}
.contra .resumo b{color:#fff}
.contra h1{font-size:40px}
`;

function html(pg, n, total) {
  if (pg.capa) return `<div class="capa"><img class="logo" src="${LOGO}"><div class="selo">Orelhão Digital · Manual do consultor</div><h1>Guia de Uso</h1>
    <div class="lema">Do orelhão no mapa à oportunidade no Ploomes, passo a passo.</div>
    <div class="tela"><img src="${FOTO('01-inicio')}"></div>
    <div class="base"><span>Grupo Método · Ação TUPs x Ativo Social</span><span>2026</span></div></div>`;
  if (pg.contra) return `<div class="capa contra"><img class="logo" src="${LOGO}"><div class="selo">Cola rápida</div><h1>O caminho em 8 passos</h1>
    <div class="resumo">
      <div><i>1</i><span><b>Buscar</b> → digite o município e tecle Enter.</span></div>
      <div><i>2</i><span>Toque no <b>orelhão</b> na lista para abrir a ficha.</span></div>
      <div><i>3</i><span>Na ficha, <b>Busca CNPJ</b>: nome e CNPJ da prefeitura.</span></div>
      <div><i>4</i><span>Confira <b>Carteira e ação comercial</b>: consultor e estágio.</span></div>
      <div><i>5</i><span><b>Apoio › Propostas › Gerar proposta Word</b>: anote o total mensal.</span></div>
      <div><i>6</i><span>No Ploomes, abra no Pipeline <b>VENDAS</b>.</span></div>
      <div><i>7</i><span>Título: <b>ESTADO - AÇÃO TUPs - NOME DO CLIENTE - SOLUÇÃO - VALOR MENSAL</b>.</span></div>
      <div><i>8</i><span>Origem <b>Ação TUPs x Ativo Social</b> · Solução <b>COLR + WiFi</b>. Dúvida? <b>Backoffice</b> como Usuária Colaboradora.</span></div>
    </div>
    <div class="base"><span>Perdeu o caminho? <b>‹ Voltar</b> volta um passo; <b>Início</b> volta ao Brasil.</span><span>Guia de Uso</span></div></div>`;
  const num = pg.passo != null ? `<span class="n">${typeof pg.passo === 'number' || String(pg.passo).length < 3 ? pg.passo : `<span><small>PASSOS</small>${pg.passo}</span>`}</span>` : '';
  return `<div class="pag"><div class="cab"><div class="parte">${pg.parte}</div><h1>${num}${pg.titulo}</h1>${pg.sub ? `<div class="sub">${pg.sub}</div>` : ''}</div>
    <div class="corpo">${pg.corpo}</div>
    <div class="rod"><span><b>Guia de Uso</b> · Orelhão Digital</span><span>${n} / ${total}</span></div></div>`;
}

const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files'] });
const p = await b.newPage();
const so = process.env.SO ? process.env.SO.split(',').map(Number) : null;
const total = PAGINAS.length;
for (let i = 0; i < total; i++) {
  const n = i + 1; if (so && !so.includes(n)) continue;
  const doc = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${html(PAGINAS[i], n, total)}</body></html>`;
  fs.writeFileSync('pagina.html', doc);
  const nn = String(n).padStart(2, '0');
  await p.setViewport({ width: 700, height: 982, deviceScaleFactor: 2 });
  await p.goto(arq('pagina.html'), { waitUntil: 'load' });
  await p.evaluate(() => Promise.all([...document.images].map((im) => im.decode().catch(() => {}))));
  const estouro = await p.evaluate(() => { const c = document.querySelector('.corpo'); return c ? c.scrollHeight - c.clientHeight : 0; });
  if (estouro > 2) console.log(`AVISO página ${n}: conteúdo passa ${estouro}px`);
  await p.screenshot({ path: `${SAIDA}/p${nn}.webp`, type: 'webp', quality: 86 });
  await p.setViewport({ width: 700, height: 982, deviceScaleFactor: 220 / 700 });
  await p.screenshot({ path: `${SAIDA}/m${nn}.webp`, type: 'webp', quality: 80 });
  console.log('página', n);
}
await b.close();
