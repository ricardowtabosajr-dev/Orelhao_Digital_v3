# Gerador do Guia de Uso

Monta as 20 páginas do **Guia de Uso** (menu Apoio), que abre no mesmo leitor 3D da Revista digital.
O resultado final fica em `public/guia` (`p01..p20.webp` e as miniaturas `m01..m20.webp`).

## Arquivos

| Arquivo | O que faz |
|---|---|
| `capturar.mjs` | Abre o sistema local e tira as telas reais com os botões marcados (círculo amarelo + número). Salva em `fotos/`. |
| `pdf_paginas.py` | Transforma as páginas do PDF do Ploomes em imagens (`pdf/ploomes-1..4.png`). |
| `gerar-guia.mjs` | Monta as páginas (textos, ordem, recortes das telas) e salva em `saida/`. **É aqui que se mexe no texto.** |
| `folha.mjs` | Folha de contato: junta várias imagens numa só para conferir rápido. |

As pastas `fotos/`, `pdf/` e `saida/` ficam fora do Git (são grandes e podem ser refeitas).

## Pré-requisitos (uma vez só)

```bash
npm i --no-save puppeteer-core     # na raiz do projeto; não altera o package.json
pip install pymupdf                # só se for refazer as imagens do PDF
```

Usa o Google Chrome instalado em `C:/Program Files/Google/Chrome/Application/chrome.exe`.

## Passo a passo

1. **Só mudou texto ou ordem?** Pule para o passo 4.
2. **Telas novas:** suba o site local (`npx next dev -p 3007`) e rode
   `node scripts/guia/capturar.mjs` (ou `node scripts/guia/capturar.mjs 07` para refazer só a cena 07).
3. **PDF do Ploomes mudou:** `python scripts/guia/pdf_paginas.py "<caminho do PDF>" scripts/guia/pdf`
4. **Gerar:** `node scripts/guia/gerar-guia.mjs`
   (para refazer só algumas páginas: `SO=10,12 node scripts/guia/gerar-guia.mjs`; o script avisa se o texto estourar a página).
5. **Conferir:** abra as imagens de `scripts/guia/saida/` (ou `node scripts/guia/folha.mjs scripts/guia/saida folha.png`).
6. **Aprovado:** copie de `saida/` para `public/guia/` e teste no navegador (Apoio → Guia de Uso).

Se o número de páginas mudar, ajuste o total do livro `guia` em `LIVROS` (`components/Revista.jsx`).

## Observação

Na captura automática o mapa de satélite às vezes não carrega no zoom do município (quadrados pretos ou marrons).
Por isso as páginas dos passos 4 e 5 usam só o recorte do painel da direita.
