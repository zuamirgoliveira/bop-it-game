import { useState } from 'react';
import { STICKERS, loadStickers } from '../engine/album';
import { activeProfile } from '../engine/players';
import { Icon } from '../components/Icon';
import { Emoji } from '../components/a11y';
import { StickerArt } from '../components/Sticker';

/**
 * Álbum de figurinhas de quem joga (ou de quem joga sem perfil, que tem o seu): as que já tem,
 * coloridas, e o lugar das que faltam, com o desenho apagado e como ganhar. É uma coleção sem
 * punição: nada se perde, e não há prazo (proposta, 7.11).
 */
export function AlbumScreen({ onExit }: { onExit: () => void }) {
  const [me] = useState(activeProfile);
  const [have] = useState(() => new Set(loadStickers(me?.id ?? '')));
  return (
    <main className="album">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Icon name="voltar" /> Voltar
        </button>
        <h2>
          <Icon name="figurinha" /> Figurinhas
          {me && (
            <>
              {' '}
              de <Emoji>{me.avatar}</Emoji> {me.name}
            </>
          )}
        </h2>
        <span className="album-count">
          {have.size} de {STICKERS.length}
        </span>
      </header>
      <ul className="album-grid">
        {STICKERS.map((s) => {
          const got = have.has(s.id);
          return (
            <li key={s.id} className={`album-slot ${got ? 'got' : 'missing'}`}>
              <StickerArt id={s.id} got={got} />
              <span className="album-name">
                {s.name}
                <span className="sr-only">{got ? ': já tem.' : ': ainda falta.'}</span>
              </span>
              {!got && <span className="album-how">{s.how}</span>}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
