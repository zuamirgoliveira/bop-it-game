import type { ReactNode } from 'react';
import type { Action } from '../engine/actions';
import { BOP_ART, PULL_MINI, TwistArt } from './Pieces';
import { BALLOON_ART, SCRUB_MINI } from './PopScrub';
import { FlickArt, GolfArt, HammerArt, MOTION_ART, SING_ART, SelfieArt } from './TouchExtras';

/** O desenho de cada peça, parado: o mesmo das peças do tabuleiro (Puxa! e Limpa!, que lá
 *  são feitas de camadas, ganham uma versão num desenho só). */
const ART: Record<Action, ReactNode> = {
  bop: BOP_ART,
  twist: <TwistArt />,
  pull: PULL_MINI,
  selfie: <SelfieArt />,
  pop: BALLOON_ART,
  flick: <FlickArt />,
  hammer: <HammerArt />,
  sing: SING_ART,
  golf: <GolfArt />,
  scrub: SCRUB_MINI,
  drink: MOTION_ART.drink,
  cradle: MOTION_ART.cradle,
  answer: MOTION_ART.answer,
  saw: MOTION_ART.saw,
  shout: MOTION_ART.shout,
};

/**
 * Miniatura da peça (proposta, 8.4): o ícone de cada ação é a própria peça, parada e sem o
 * encaixe. Aparece no comando, no Aprender, na gravação de vozes e nas listas de peças, ao lado
 * da palavra: quem não lê liga o que aparece no alto ao que se toca embaixo. É decorativa (o
 * leitor de tela lê a palavra). O tamanho vem do texto em volta (em `em`), e as animações das
 * peças não rodam nela.
 */
export function PieceIcon({ action }: { action: Action }) {
  const sensor = action in MOTION_ART;
  return (
    <span className={`mini cmd-${action}${sensor ? ` motion-${action}` : ''}`} aria-hidden="true">
      <svg className="toy" viewBox="0 0 100 100">
        {ART[action]}
      </svg>
    </span>
  );
}
