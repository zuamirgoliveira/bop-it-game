import { useState } from 'react';
import { Motion, Settings, Theme, getSettings, saveSettings } from '../engine/storage';
import { runner } from '../engine/runner';
import { applyLook, isCalm, reducedMotion, themeOf } from '../look';
import { Dialog } from './Dialog';
import { Choice, Opt } from './TuneParts';
import { Icon } from './Icon';

const THEME_OPTS: Opt<Theme>[] = [
  { value: 'padrao', label: 'Padrão' },
  { value: 'contraste', label: 'Alto contraste', icon: 'contraste' },
  { value: 'calmo', label: 'Calmo', icon: 'folha' },
  { value: 'claro', label: 'Claro', icon: 'sol' },
];
/** O que cada tema faz, embaixo da escolha. */
const THEME_TEXT: Record<Theme, string> = {
  padrao: 'Roxo-noite, cores vivas e brilhos.',
  contraste: 'Fundo preto, contornos brancos e letras maiores, para quem enxerga pouco.',
  calmo: 'Cores calmas, sem brilho, som suave e animações reduzidas, para quem se incomoda com muito estímulo.',
  claro: 'Fundo creme e contornos escuros, para quem prefere a tela clara (por exemplo, ao sol).',
};
const MOTION_OPTS: Opt<Motion>[] = [
  { value: 'normais', label: 'Normais' },
  { value: 'reduzidas', label: 'Reduzidas' },
];

/**
 * Tema e animações (proposta, 8.7 e 8.8). Fica nos Ajustes, fora da Área dos adultos: quem
 * enxerga pouco precisa achar o Alto contraste sozinho. Cada escolha vale na hora (o próprio
 * diálogo já muda); Pronto só fecha.
 */
export function LookDialog({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState(getSettings);
  const set = (p: Partial<Settings>) => {
    saveSettings(p);
    setS(getSettings());
    applyLook();
    runner.applySound(); // o Calmo traz o som suave
  };
  const theme = themeOf(s);
  const calm = isCalm(s);

  return (
    <Dialog className="look-card" labelledBy="look-title">
      <h2 id="look-title">
        <Icon name="paleta" /> Tema e animações
      </h2>
      <Choice id="look-theme" label="Tema" value={theme} options={THEME_OPTS} onChange={(t) => set({ theme: t })} hint={THEME_TEXT[theme]} />
      <Choice
        id="look-motion"
        label="Animações"
        value={reducedMotion(s) ? 'reduzidas' : 'normais'}
        options={MOTION_OPTS}
        onChange={(motion) => set({ motion })}
        locked={calm}
        hint={
          calm
            ? 'No tema Calmo, as animações ficam sempre reduzidas.'
            : 'Reduzidas: as peças e a mão que ensina param de balançar. O que é preciso ver continua aparecendo.'
        }
      />
      <div className="editor-foot">
        <button className="big" data-autofocus onClick={onClose}>
          Pronto
        </button>
      </div>
    </Dialog>
  );
}
