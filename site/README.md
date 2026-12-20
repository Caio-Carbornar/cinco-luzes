# Cinco Luzes: o site

Versão do painel para a internet. É uma página estática em React: o navegador de cada visitante busca os dados direto na
[OpenF1](https://openf1.org), então não há servidor, banco de dados nem senha para cuidar.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
cd site
npm install
npm run dev
```

## Publicar

O site vai para o GitHub Pages sozinho: cada envio para a `main` roda os testes, gera a `dist` e publica
([`publicar.yml`](../.github/workflows/publicar.yml)). Para publicar em outro lugar:

```bash
npm run build
```

O site pronto fica em `site/dist`. É essa pasta que vai para a hospedagem:

- **Netlify:** arraste a pasta `dist` para <https://app.netlify.com/drop>.
- **Cloudflare Pages:** crie um projeto com envio direto de arquivos e mande a pasta `dist`.
- **GitHub Pages ou Vercel:** ligue o repositório e use `npm run build` como comando, `site` como pasta do projeto e
  `dist` como pasta de saída.

Funciona na raiz de um domínio ou em uma subpasta. Abrir `dist/index.html` com dois cliques não funciona; para ver a
versão final no computador, use `npm run preview`.

## Limites da OpenF1

- **30 consultas por minuto** por conexão. O site espera a vez sozinho, avisa quanto falta e guarda o que já baixou no
  navegador.
- **Sessão ao vivo:** durante a sessão, a OpenF1 só responde a assinantes. O token de assinante não pode ir em um site
  público, porque qualquer visitante conseguiria copiá-lo. Os dados aparecem depois que a sessão termina.

## Estrutura

```
src/lib/api.js         # consultas à OpenF1: fila, limite por minuto, novas tentativas, cache
src/lib/data.js        # cálculos: classificação, posição por volta, distância, diferença de tempo
src/session.js         # sessão aberta e pilotos em destaque
src/route.js           # endereço: guarda página, sessão, pilotos e voltas, para compartilhar, e leva links antigos ao lugar novo
src/lib/track.js       # traçado da pista e avanço de cada carro, para o replay
src/lib/control.js     # mensagens da direção de prova traduzidas para o português
src/lib/curves.js      # curvas, áreas e leitura dos gráficos de linha
src/components/        # torre de pilotos, gráficos, controles e cenas 3D
src/three/             # carro, capacete, vitrine e replay, gerados por código
src/pages/             # as páginas; uma vista pode juntar mais de um assunto
src/theme.jsx          # modo claro ou escuro e o botão do topo (public/theme.js aplica antes da página aparecer)
src/style.css          # cores dos dois modos, tamanhos e animações
```

## 3D

O carro e os capacetes são desenhados por código com [three.js](https://threejs.org), nas cores que a OpenF1 informa para
cada equipe. Não há modelos baixados nem marcas de patrocinadores, e as pinturas são próprias, não cópias das reais.

- **Vitrine:** no topo da visão geral, com os pilotos em destaque.
- **Volta em 3D:** em Telemetria. Usa a posição, a altura e a velocidade medidas na sessão; largura da pista e cenário são
  ilustrativos.

O código 3D (cerca de 150 kB compactados) só é baixado nessas telas. Sem WebGL, o resto da página funciona igual.

## Testes

`npm test` confere os cálculos com um gabarito salvo em `tests/fixture.json`, além do traçado da pista, das curvas dos
gráficos e da tradução das mensagens. O gabarito é fixo: se mudar uma regra de cálculo de propósito, atualize nele os
valores esperados.

## Créditos

- Dados: OpenF1. Projeto independente, sem ligação com a Fórmula 1, a FIA ou as equipes.
- 3D: [three.js](https://threejs.org), licença MIT.
- `CountUp.jsx` e `PillNav.jsx`, em `src/components/react-bits/`: [React Bits](https://reactbits.dev), licença MIT +
  Commons Clause. Podem ser usados no site, mas não vendidos nem redistribuídos como componentes avulsos.
- `src/components/delta/MP3Player.jsx`: adaptado do [MP3 Player](https://www.deltacomponents.dev/docs/mp3-player) da
  Delta Components, licença MIT.
- `src/components/useDropdown.js` e a classe `.drop`: movimento de
  [Menu with nested items](https://transitions.dev/studio.html?id=cpue1TSUPYk), da comunidade do transitions.dev.
- Gráficos: SVG próprio, com padrões de uso inspirados no [MUI X Charts](https://mui.com/x/react-charts/) (legenda
  clicável, realce de série, marcador no eixo e miniatura de zoom). Nenhum código da biblioteca é usado.
- Animações inspiradas em [transitions.dev](https://transitions.dev) e nas
  [orientações de Emil Kowalski](https://github.com/emilkowalski/skills).
