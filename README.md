# 🏎️ Cinco Luzes

O nome vem das cinco luzes que se apagam na largada de uma corrida de F1.

**No ar:** <https://caio-carbornar.github.io/cinco-luzes/>

Site com as estatísticas de cada sessão de F1 desde 2023 (treino, quali, sprint ou corrida), com foco nos pilotos que
você escolher. Os dados vêm da [API OpenF1](https://openf1.org), direto no navegador, sem servidor.

| Página | Conteúdo |
|---|---|
| **Visão geral** | Pilotos em destaque em 3D, resultado e situação da sessão |
| **Corrida** | Posições e ultrapassagens, diferença para o líder, pneus e paradas, áudios de rádio e mensagens da direção de prova em português |
| **Voltas** | Ritmo, consistência, velocidade máxima e melhores setores (com "volta ideal") |
| **Telemetria** | Até 4 pilotos, qualquer volta: velocidade, pedais, marcha e motor, mapa da pista e volta em 3D |
| **Temporada** | Calendário da temporada em vigor (próxima corrida com contagem, etapas disputadas com pódio) e da próxima, quando publicado, em lista animada com os detalhes da etapa ao lado, e campeonato de pilotos e construtores |

## Como rodar

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
cd site
npm install
npm run dev
```

Como publicar, estrutura do código, testes e créditos: [`site/README.md`](site/README.md).

## Pastas

```
site/     # o site (React)
logo/     # arquivos originais da marca, em SVG e PNG
```
