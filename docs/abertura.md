# Abertura do sistema (satélite)

Desde 11/12/2026 a abertura normal do mapa (`components/AberturaSatelite.jsx`, ligada no `Home.jsx`) é:

1. Espaço com a curva da Terra e o Brasil; um satélite passa em primeiro plano.
2. Cada orelhão do banco acende no ponto real dele, conforme os dados chegam (`fetchOrelhoes` entrega as linhas
   a cada página), nas cores de região do modo "Pontos" do mapa (`REGION_COLOR` em `MapView.jsx`).
3. O enchimento dura no mínimo 5,2 s, mesmo com dados em cache; se o banco demorar, acompanha o carregamento.
4. Mapa cheio: entra a frase da versão TV ("Cada pontinho no mapa é um orelhão conectado ao BRASIL"), que fica 4,5 s.
5. A câmera mergulha no Brasil; a frase some no começo do mergulho e o mapa com os estados entra.

- `?abertura=classica` volta à abertura antiga (anéis e barra). A versão TV (`/tv`) continua com a dela.
- `?abertura_t=<ms>` congela a animação num instante (só para conferir prints).
- A animação é própria (canvas 2D); nenhum vídeo de terceiros é usado.
