# Logo do Bate!: a original, melhorada

**Situação:** aprovada pelo dono em 20/12/2026 e aplicada no app (item 3.8): a palavra no menu e nas boas-vindas e o ícone do app, na versão `v3`.

O quadro [Logo do Bate!: a original, melhorada](https://claude.ai/artifact/Qjr6js1eCGQGp3UCqCJEMa) é privado do dono. Ele mostra a original ao lado da proposta, o ícone nos tamanhos de uso e a palavra nos temas.

![A original e a proposta, o ícone nos tamanhos de uso e a palavra nos temas](logo/melhorada.png)

## A essência, nas palavras do dono

- **"BA" e "TE!" em duas cores:** são as sílabas, e ficam fáceis de ler para crianças que estão sendo alfabetizadas.
- **O botão batido, com o amarelo explodindo:** dá a impressão de batida.

A melhoria não podia perder nenhuma das duas.

## Avaliação da original

**O que ficou:**
- a letra bastão (maiúscula), que a criança aprende primeiro;
- as sílabas em duas cores. O amarelo é bem mais claro que o vermelho, então elas continuam diferentes sem cor e no daltonismo verde-vermelho (o quadro tem as duas simulações);
- a fonte arredondada e pesada (Fredoka);
- o botão vermelho na explosão amarela, sobre o roxo do jogo.

**O que melhorou:**
- **Letras separadas.** Antes, com −0,03em de espaço, as letras se sobrepunham (o B no A, o A no T) e as da mesma cor viravam uma forma só. Agora elas usam o espaço normal da fonte, e o contorno separa uma letra da outra.
- **Letras de brinquedo, como as peças.** Antes, a sombra era chapada e não tinha contorno, e o tema Claro precisava de um remendo. Agora cada letra tem contorno, uma base que afunda e o alto mais claro, e o mesmo desenho vale nos quatro temas.
- **Vermelho com mais contraste.** O TE! usa o vermelho da peça Bate! (`--c-bop`): 4,8:1 no roxo, contra 4,3:1 do `--red` de antes.
- **O botão do jogo no ícone.** O círculo vermelho com "!" branco é o símbolo de erro e de alerta, e o disco chapado parecia uma placa. Agora o ícone mostra a peça Bate! que a criança toca, afundada. O "!" ficou só no nome.

## A palavra

- **Onde:** o componente `Logo` ([src/components/Logo.tsx](../src/components/Logo.tsx)) desenha um SVG dentro do `<h1 class="logo">`, com o nome acessível "Bate!". Ele aparece no Menu e nas boas-vindas. A fonte é a Fredoka 700, já empacotada.
- **O desenho:** num corpo de 200, são três camadas da mesma palavra:
  - a base, 22 abaixo, com contorno;
  - o lado, 11 abaixo, sem contorno;
  - a face, com contorno.

  O contorno é o `--outline`, com 18 de espessura (9 aparecem fora da letra). A base usa a cor da sílaba a 65%, como o `--c-shade` das peças. A face clareia no alto: o amarelo misturado a 60% com branco e o vermelho a 78%, chegando à cor da sílaba a 38% da altura.
- **Cores:** BA usa `--yellow` e TE! usa `--c-bop`. Elas mudam com o tema:
  - no Alto contraste, o contorno fica branco;
  - no Calmo, as cores ficam menos saturadas;
  - no Claro, o contorno escuro separa as letras do creme.
- **Tamanho:** o corpo é o de antes, `clamp(4rem, 14vmin, 9rem)`. A palavra ficou um pouco mais larga e mais baixa que a antiga.
- **Cuidados:**
  - `text-rendering: geometricPrecision`: sem ele, o Chrome desenha o texto uns 7% mais largo quando o SVG encolhe, e o "!" saía do quadro;
  - o `viewBox` (`3 44 549 198`) é a tinta da palavra na Fredoka, medida no Chrome, com folga de 8 em cima e embaixo e de 12 dos lados;
  - `overflow: visible` evita que uma fonte de reserva, mais larga, corte o "!".

  O cenário `menu` das capturas confere a fonte carregada e o fim do "!" dentro do quadro: na Fredoka, ele acaba em 537, e o quadro, em 552.

## O ícone

- **O desenho:**
  - **O botão:** é a peça Bate! (`BOP_ART`, em Pieces.tsx), 3 vezes maior, com contorno, base escura, reflexo e brilho. Ele aparece batido, 4 unidades acima do centro da base (solto, ficaria 10 acima).
  - **A explosão:** fica atrás do botão. Tem 12 pontas de tamanhos e ângulos diferentes, em amarelo (`#ffc41a`), com um miolo laranja (`#ff8a1f`).
  - **O fundo:** é o roxo do jogo, `#1b1033`.
- **Arquivos:**
  - [scripts/make-icons.mjs](../scripts/make-icons.mjs) desenha os PNGs e o SVG a partir das mesmas formas (círculos, um arco e polígonos), sem dependências;
  - os PNGs de 192 e 512 levam o desenho a 95%, e o maskable leva a 75%, para caber na área segura (um círculo de 80%);
  - o SVG da aba (`public/icon-v3.svg`) tem o quadrado de cantos redondos.

  Conferido: o PNG e o SVG desenhado pelo Chrome só diferem no antisserrilhado das bordas.
- **Versão `v3`:** o Android só troca o ícone do app instalado quando o manifest muda. Depois do deploy, é preciso reabrir o app duas vezes.

## O estudo anterior (recusado)

Em 19/12/2026, um estudo propôs três direções novas:
- **A:** o botão no "!";
- **B:** o primeiro comando;
- **C:** três peças.

Elas escreviam "Bate!" em maiúsculas e minúsculas e tiravam a explosão. Em 20/12/2026, o dono recusou as três, porque elas perdiam a essência da original. Os desenhos ficaram em [logo/estudo.cjs](logo/estudo.cjs) e [logo/estudo.png](logo/estudo.png).

## Desenhos

[logo/melhorada.mjs](logo/melhorada.mjs) desenha a página de comparação. Na raiz do projeto, `node docs/logo/melhorada.mjs` escreve `docs/logo/melhorada.html`, que fica fora do git. A imagem acima saiu dessa página, fotografada pelo Chrome sem cabeça.
