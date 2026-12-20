import type { Action } from '../engine/actions';
import { type StickerId, stickerById } from '../engine/album';
import { Icon, type IconName } from './Icon';
import { PieceIcon } from './PieceIcon';
import { Emoji } from './a11y';

/**
 * Desenho de cada figurinha: um ícone da interface (ou a miniatura de uma peça), às vezes um
 * número, e a cor, sempre um token (o tema troca). Cores claras o bastante para o desenho em
 * `--ink` por cima.
 */
const ART: Record<StickerId, { icon?: IconName; piece?: Action; num?: string; color: string }> = {
  primeiro: { piece: 'bop', color: 'var(--c-flick)' },
  estrela: { icon: 'estrela', color: 'var(--c-pull)' },
  desafio: { icon: 'desafio', color: 'var(--c-answer)' },
  seguidos10: { icon: 'chama', num: '10', color: 'var(--c-drink)' },
  recorde: { icon: 'festa', color: 'var(--c-selfie)' },
  velocidade5: { icon: 'rapido', num: '5', color: 'var(--c-scrub)' },
  pecaNova: { icon: 'novidade', color: 'var(--c-cradle)' },
  seguidos25: { icon: 'chama', num: '25', color: 'var(--c-saw)' },
  sabeTodas: { icon: 'aprender', num: '15', color: 'var(--c-pop)' },
  todasPecas: { icon: 'acao', color: 'var(--mode-acao)' },
  turma: { icon: 'grupo', color: 'var(--mode-passa)' },
  campeao: { icon: 'trofeu', color: 'var(--c-shout)' },
};

/**
 * Uma figurinha: um adesivo redondo, na cor dela, com a borda branca do recorte. Com
 * `got = false`, o lugar vazio do álbum, com o desenho apagado (para a pessoa saber o que vem).
 * Decorativa: o nome vai em texto ao lado. O tamanho é o `--sk` do CSS.
 */
export function StickerArt({ id, got = true }: { id: StickerId; got?: boolean }) {
  const a = ART[id];
  return (
    <span
      className={`sticker ${got ? 'got' : 'missing'} ${a.num ? 'numbered' : ''}`}
      style={{ ['--sk-c' as string]: a.color }}
      aria-hidden="true"
    >
      {a.piece ? <PieceIcon action={a.piece} /> : <Icon name={a.icon!} />}
      {a.num && <b className="sticker-num">{a.num}</b>}
    </span>
  );
}

/** Mais figurinhas novas que isto: deitado, na coluna do cartão, só os desenhos (o nome fica para o leitor de tela). */
const MANY = 4;

/**
 * "Figurinha nova!": as que a pessoa (ou o grupo, no Passa! e no Revezamento) ganhou agora, com o
 * nome de cada uma; nos modos de grupo, com o bicho de quem ganhou (`people`). Vai nos cartões do fim, entre o
 * resultado e os botões; deitado, numa coluna à direita (CSS). `id`: para o `aria-describedby`
 * do cartão.
 */
export function NewStickers({
  id,
  gains,
  people,
}: {
  id?: string;
  gains: { who: string; id: StickerId }[];
  /** Nos modos de grupo: quem é cada id (o bicho aparece; o nome vai para o leitor de tela). */
  people?: (id: string) => { name: string; avatar: string };
}) {
  if (!gains.length) return null;
  // uma entrada por figurinha, com todos que a ganharam (a "Turma de 4" vai para os 4)
  const byId = new Map<StickerId, string[]>();
  for (const g of gains) byId.set(g.id, [...(byId.get(g.id) ?? []), g.who]);
  const items = [...byId.entries()];
  return (
    <div id={id} className={`new-stickers ${items.length > MANY ? 'many' : ''}`}>
      <p className="new-stickers-title">{items.length === 1 ? 'Figurinha nova!' : 'Figurinhas novas!'}</p>
      <ul>
        {items.map(([sid, who]) => (
          <li key={sid}>
            <StickerArt id={sid} />
            <span className="new-sticker-name">
              {stickerById(sid).name}
              {people && (
                <span className="new-sticker-who">
                  {who.map((w) => {
                    const p = people(w);
                    return (
                      <span key={w}>
                        <Emoji>{p.avatar}</Emoji>
                        <span className="sr-only"> {p.name}</span>
                      </span>
                    );
                  })}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
