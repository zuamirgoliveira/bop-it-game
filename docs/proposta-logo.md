# Proposta de logo do Bate! (estudo pausado)

**Situação:** estudo pausado em 19/12/2026, a pedido do dono. A logo nova fica para o fim da reforma da interface ou para quando ele pedir de novo. Nada foi aplicado no app: o menu, as boas-vindas e o ícone continuam os de hoje.

O quadro [Proposta de logo do Bate!](https://claude.ai/artifact/6wQ1wbuayuUsNVRVKbj6SJ), privado do dono, mostra a logo de hoje, as três direções e a direção A nos quatro temas.

![A logo de hoje, as três direções e a direção A nos quatro temas](logo/estudo.png)

## A logo de hoje

- **Onde está:** o `<h1 className="logo">BA<span>TE!</span></h1>` do Menu e das boas-vindas (`.logo` no `styles.css`). O ícone do app está em `public/icon-v2.svg`, e os PNGs saem de `scripts/make-icons.mjs`.
- **O que não combina mais com o jogo:**
  - a sombra é chapada e não tem o contorno das peças novas;
  - "BATE!" está em maiúsculas, mas o comando e a peça dizem "Bate!" (proposta da interface, 8.3: a palavra tem a mesma forma em todo lugar);
  - as letras se sobrepõem, e a sombra de uma aparece dentro da outra (no miolo do B);
  - as cores dividem a palavra sem motivo: "BA" amarelo e "TE!" vermelho;
  - o ícone tem uma estrela de explosão, que não existe no jogo.

## As três direções

As três usam a Fredoka 700, a fonte do comando, e letras de brinquedo como as peças: contorno e uma base que afunda. As cores vêm dos tokens, então a logo muda junto com o tema.

| Direção | Palavra | Ícone do app | A favor | Contra |
|---|---|---|---|---|
| **A · Botão no !** (recomendada) | "Bate" em amarelo; o ponto do "!" é o botão Bate!, com a base, o reflexo e o brilho da peça | "B!" com o botão | mantém o amarelo e o vermelho de hoje, e quem já joga reconhece; junta o nome e a peça principal; o ícone é próprio e se lê bem até em 32 px | o ícone tem uma letra, o que dá mais trabalho no gerador de PNG |
| **B · Primeiro comando** | o botão no encaixe e "Bate!" em vermelho, como o comando aparece na partida | o botão no encaixe | é a mais direta para quem ainda não lê | o vermelho sobre o roxo tem menos contraste (4,8:1, contra 11:1 do amarelo); um botão vermelho é comum em outros apps |
| **C · Três peças** | cada letra na cor de uma peça clássica (Bate!, Gira!, Puxa!) | as três peças | é a mais colorida | o ícone fica carregado no tamanho pequeno; é a mais infantil |

## A direção A em detalhe

- **Palavra:** "Bate" em maiúsculas e minúsculas, como no comando. As letras são amarelas (`--yellow`, #ffc41a) com a base #a67f11. O contorno usa a cor `--outline`, com 16 unidades num corpo de 200.
- **O "!":** a haste é afilada (larga em cima) para ler como exclamação. O ponto é o botão vermelho (`--c-bop`). Com uma haste curta, o "!" parecia um bonequinho; foi por isso que ela ficou longa.
- **Nos temas:**
  - Alto contraste: o contorno fica branco e tudo cresce 25%;
  - Calmo: as cores ficam menos saturadas (#e9ca86 e #c96d63);
  - Claro: o contorno escuro separa as letras do creme.
- **Ícone:** "B!" sobre o roxo #1b1033. No ícone maskable, a área segura (um círculo de 80%) pede o desenho a 75%, como hoje.
- **No app, quando for aprovada:**
  - um componente `<Logo />` em SVG com a Fredoka, que já está empacotada, dentro do `<h1>` e com o nome acessível "Bate!";
  - a versão do ícone passa de v2 para v3 (seção "Trocar o ícone" do `CLAUDE.md`);
  - o gerador de PNG, que não tem dependências, precisa desenhar o B: com o contorno da letra em polígonos ou com formas simples.

## Para o dono decidir

- A direção: A, B ou C. Dá também para misturar, por exemplo a palavra de uma com o ícone de outra.
- "Bate!", igual ao comando, ou "BATE!", em letra bastão, que muitas crianças leem primeiro.
- Se o botão do "!" afunda uma vez ao abrir o menu. No tema Calmo e com as animações reduzidas, ele ficaria parado.

## Como retomar

- **O que falta no quadro:** a prancheta "A no tablet", com o menu deitado já com a logo nova, o ícone na tela inicial do Android e a abertura do app instalado.
- **Desenhos:** [logo/estudo.cjs](logo/estudo.cjs) desenha as três direções e os ícones em SVG. Ele foi medido na Fredoka pelo Chrome. Ao rodar `node docs/logo/estudo.cjs`, ele escreve a página `docs/logo/estudo.html`, de onde saiu a imagem acima.
