# Narração da Mandala (botão "Ouvir")

Cada painel do Portfólio de Soluções tem a narração gravada em `public/portfolio/assets/audio/<chave>.mp3`:
`<id>` para o painel, `<id>.t<n>` para cada aba e `<id>.c<n>` para cada case. Ao clicar em "Ouvir", a Mandala toca o
áudio do painel e depois o da aba ou case aberto. A voz do navegador só entra se um áudio faltar.

| Arquivo | O que faz |
|---|---|
| `textos-narracao.mjs` | Abre a Mandala no site local e lê o texto de cada painel, aba e case **direto da tela**. Salva em `narracao.json`. |
| `narracao.json` | O texto falado de cada chave (gerado pelo script acima; dá para conferir aqui o que cada áudio diz). |
| `gerar-narracao.py` | Grava os MP3 com voz neural (Francisca e Antonio, pt-BR) e corrige a pronúncia de siglas e unidades (lista `TROCAS`). |

## Pré-requisitos (uma vez só)

```bash
npm i --no-save puppeteer-core     # na raiz do projeto; não altera o package.json
pip install edge-tts
```

## Quando um texto da Mandala mudar

1. Suba o site local: `npx next dev -p 3007`
2. `node scripts/mandala/textos-narracao.mjs` (atualiza o `narracao.json`)
3. Regrave só o que mudou: `python scripts/mandala/gerar-narracao.py stfc wifi.t1`
   - sem nomes, grava só os áudios que **faltam** (painel novo);
   - `--todos` regrava tudo.
4. Teste o "Ouvir" no painel e confira a pronúncia. Sigla lida errado: acrescente em `TROCAS` e regrave.

A voz de cada painel fica no dicionário `VOZES` (M = masculina, F = feminina). Aba ou case sem voz própria usa a do painel.
