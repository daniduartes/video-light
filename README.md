# video-light

O video-light usa o monitor como iluminador de vídeo. A janela inteira é a fonte: a cor pedida ocupa a tela e o painel de controlo sobrepõe-se só enquanto se ajusta a luz. Em tela cheia, ou com o painel escondido, a câmara vê apenas a emissão.

Cada janela do navegador é uma luz independente. Outro monitor aberto na mesma URL guarda as próprias definições e os próprios looks. Não há grupo, master nem DMX.

A interface começa em português. O seletor PT / EN fica no topo do painel.

## O que a luz faz

**Cor.** CCT de 1800 K a 20 000 K, verde/magenta, HSI, diagrama xy, RGB e fontes nomeadas (vela, tungsténio, sódio, HMI, fluorescente, luz do dia, nublado, sombra, blue hour e outras). 6500 K com verde/magenta a zero é o branco nativo do painel, o ponto mais brilhante. Qualquer outro comando reduz pelo menos um canal.

**Correção.** CTO, CTB e plus/minus green, em força total, ½, ¼ e ⅛, com um controlo de intensidade do gel. São desvios de mired e de verde/magenta. Não é um livro de gelatinas comerciais.

**Dimmer.** Intensidade de 0% a 100% em passos de 0,1%, com curvas linear, logarítmica, exponencial e em S. O dimming suave desliza cerca de 150 ms e depois assenta num quadro estático. Looks e fontes podem transitar em 0, 0,5, 1, 2 ou 4 segundos. O blackout apaga a emissão e deixa a intensidade guardada.

**Modificadores.** A forma é a área que acende: face aberta, softbox, lantern, dome, Fresnel, snoot, grid, barn doors, beauty dish e flags/cutters, mais difusão e silk em qualquer um deles. Uma tela é plana. O modificador muda o tamanho e o recorte da fonte, não produz um feixe óptico real.

**Efeitos.** Fogo, vela, relâmpago, polícia, TV, paparazzi, strobe, lâmpada a falhar, solda, explosão, club e um flash de fotografia. Com o efeito desligado, a animação para e o estado fica **Estável**. Efeitos, flash e fades mudam a luz de propósito e o estado deixa de ser estável enquanto duram.

**Looks.** Dez looks de fábrica, mais looks gravados neste navegador, com exportação e importação em JSON.

**Câmara.** No estado estável a app desenha a cor uma vez e não anima, por isso não introduz flicker próprio. O brilho do sistema deve ficar a 100%: muitos painéis usam PWM abaixo disso. Desligue Night Shift, True Tone e luz noturna. Alinhe o obturador com a taxa do painel (1/60 num ecrã a 60 Hz; em rede de 50 Hz, teste 1/50). Se restar uma faixa, use clear scan ou synchro scan.

Kelvin, verde/magenta, HSI, xy e RGB comandam a cor dentro do gamut sRGB do monitor. O navegador não lê o espectro nem a luminância do painel, por isso a interface não apresenta lux, CRI, TLCI nem TM-30.

## Atalhos

| Tecla | Efeito |
| --- | --- |
| `F` | Tela cheia. O painel some. |
| `H` | Mostra ou esconde o painel. |
| `B` | Blackout. |
| `↑` `↓` | Intensidade, 0,1%. |
| `Shift` + `↑` `↓` | Intensidade, 1%. |
| `Alt` (`⌥`) + `↑` `↓` | Intensidade, 10%. |
| `Esc` | Traz o painel e deixa-o fixo. |

Um clique na luz também mostra ou esconde o painel, conforme ele esteja solto. Com o painel escondido, a faixa esquerda da tela o traz de volta. O botão `?`, ao lado do idioma, abre a mesma lista dentro da aplicação.

## Requisitos

- Node.js 22
- Um navegador atual, de preferência em tela cheia, com o brilho do sistema no máximo

As definições ficam em `localStorage` (`video-light:v1`) e não saem do computador. O build de produção regista um service worker e pode ser instalado como PWA. Em desenvolvimento o service worker não é registado.

## Desenvolvimento

```bash
npm install
npm run dev
```

Abre [http://127.0.0.1:5173/](http://127.0.0.1:5173/). A porta é fixa.

## Build

```bash
npm run build
npm run preview
```

`npm run build` faz a verificação de tipos e gera `dist/`. O preview serve essa pasta em `http://127.0.0.1:4173/` (o Vite escolhe outra porta se 4173 estiver ocupada). O preview escuta em todas as interfaces.

## Docker

`dist/` não vai no Git. No host, a partir do repositório, o Compose compila dentro da imagem (Node 22) e o nginx serve o resultado. Não é preciso ter a pasta `dist/` no servidor.

```bash
docker compose up -d --build
```

A aplicação fica em [http://127.0.0.1:8080/](http://127.0.0.1:8080/). O mesmo build pode ser feito sem o Compose:

```bash
docker build -t video-light .
docker run --rm -p 8080:80 video-light
```

## Licença

MIT. O texto está em [LICENSE](LICENSE).
