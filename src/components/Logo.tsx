import { useId } from 'react';

/**
 * O nome do jogo (menu e boas-vindas): BATE!, em letra bastão, com as sílabas em duas cores
 * (BA amarelo, TE! no vermelho da peça Bate!), para quem está se alfabetizando. As letras são
 * de brinquedo, como as peças: contorno (`--outline`), uma base que afunda (a mesma letra, mais
 * escura, um pouco abaixo) e o alto da letra mais claro. As cores vêm dos tokens, então a
 * palavra muda com o tema (estilos em `.logo`, no styles.css).
 *
 * O viewBox é a tinta da palavra na Fredoka empacotada, medida no Chrome (docs/proposta-logo.md),
 * com folga: 8 unidades em cima e embaixo, 12 dos lados, num corpo de 200.
 */
export function Logo() {
  const id = useId().replace(/:/g, ''); // o id vai num url(#…): sem os dois-pontos do useId
  const palavra = (cls: string, y: number, ba?: string, te?: string) => (
    <text className={cls} x="18" y={y}>
      <tspan className="ba" fill={ba}>
        BA
      </tspan>
      <tspan className="te" fill={te}>
        TE!
      </tspan>
    </text>
  );
  return (
    <h1 className="logo">
      <svg viewBox="3 44 549 198" role="img" aria-label="Bate!">
        <defs>
          {/* o alto da letra mais claro, como o brilho das peças */}
          <linearGradient id={`${id}ba`} gradientUnits="userSpaceOnUse" x1="0" y1="62" x2="0" y2="200">
            <stop offset="0" className="ba-top" />
            <stop offset=".38" className="ba-c" />
          </linearGradient>
          <linearGradient id={`${id}te`} gradientUnits="userSpaceOnUse" x1="0" y1="62" x2="0" y2="200">
            <stop offset="0" className="te-top" />
            <stop offset=".38" className="te-c" />
          </linearGradient>
        </defs>
        {/* a base que afunda: com contorno embaixo, sem contorno no meio (o lado da letra) */}
        {palavra('base', 222)}
        {palavra('lado', 211)}
        {palavra('face', 200, `url(#${id}ba)`, `url(#${id}te)`)}
      </svg>
    </h1>
  );
}
