import { useEffect, useState } from 'react';
import { WIPE_PARTS, type WipePart, wipe } from '../engine/wipe';
import { runner } from '../engine/runner';
import { Dialog } from './Dialog';
import { HoldButton } from './HoldButton';
import { Check } from './TempoExtra';
import { Icon, type IconName } from './Icon';

/** `desc`: na escolha, curto; `what`: na confirmação, tudo o que sai. */
const PARTS: Record<WipePart, { icon: IconName; label: string; desc: string; what: string }> = {
  vozes: {
    icon: 'microfone',
    label: 'Vozes gravadas',
    desc: 'Comandos, “Passa!” e nomes gravados.',
    what: 'os comandos, o “Passa!” e os nomes gravados (o jogo volta a usar a voz do tablet).',
  },
  perfis: {
    icon: 'pessoa',
    label: 'Perfis',
    desc: 'Todos, com os ajustes e as conquistas de cada um.',
    what: 'todos, com os ajustes, os recordes, as figurinhas, o nome gravado e o relatório de cada um.',
  },
  pontuacao: {
    icon: 'trofeu',
    label: 'Pontuação e figurinhas',
    desc: 'Recordes, figurinhas, estrelas e relatório. Os perfis ficam.',
    what: 'os recordes (também os do grupo), as figurinhas, as estrelas, as peças aprendidas e o relatório, de todo mundo.',
  },
};

type Step = 'escolher' | 'confirmar' | 'pronto';

/**
 * Apagar dados (Área dos adultos), com dupla checagem: escolher o que apagar (uma, duas ou as
 * três partes), confirmar segurando 3 s e, no fim, o aviso do que saiu. As regras são as de
 * wipe.ts. `onDone` avisa quem abriu, para reler os perfis.
 */
export function WipeDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState<Step>('escolher');
  const [chosen, setChosen] = useState<WipePart[]>([]);
  const [busy, setBusy] = useState(false);
  const list = WIPE_PARTS.filter((p) => chosen.includes(p));

  // a cada passo, o foco vai para o botão seguro (o Dialog só faz isso ao abrir)
  useEffect(() => {
    document.querySelector<HTMLElement>('.wipe-card [data-autofocus]')?.focus({ preventScroll: true });
  }, [step]);

  const toggle = (p: WipePart) => setChosen((c) => (c.includes(p) ? c.filter((x) => x !== p) : [...c, p]));
  const run = async () => {
    setBusy(true);
    await wipe(list);
    if (list.includes('vozes')) runner.forgetVoices();
    setBusy(false);
    setStep('pronto');
    onDone();
  };

  return (
    <Dialog className="confirm-card wipe-card" labelledBy="wipe-title" describedBy="wipe-desc">
      {step === 'escolher' && (
        <>
          <h2 id="wipe-title">
            <Icon name="apagar" /> Apagar dados
          </h2>
          <p id="wipe-desc">Escolha o que apagar deste tablet: uma, duas ou as três opções.</p>
          <div className="wipe-opts" role="group" aria-labelledby="wipe-title">
            {WIPE_PARTS.map((p) => {
              const on = chosen.includes(p);
              return (
                <button key={p} role="checkbox" aria-checked={on} className={on ? 'on' : ''} onClick={() => toggle(p)}>
                  {on && <Check />}
                  <Icon name={PARTS[p].icon} />
                  <span>
                    <strong>{PARTS[p].label}</strong>
                    <small>{PARTS[p].desc}</small>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="row">
            <button className="btn2" data-autofocus onClick={onClose}>
              Cancelar
            </button>
            <button className="btn-danger" disabled={!list.length} onClick={() => setStep('confirmar')}>
              Continuar
            </button>
          </div>
        </>
      )}
      {step === 'confirmar' && (
        <>
          <h2 id="wipe-title">
            <Icon name="aviso" /> Tem certeza?
          </h2>
          <div id="wipe-desc">
            <p>Vai sair deste tablet:</p>
            <ul className="wipe-list">
              {list.map((p) => (
                <li key={p}>
                  <strong>{PARTS[p].label}</strong>: {PARTS[p].what}
                </li>
              ))}
            </ul>
            <p className="wipe-warn">Não dá para desfazer.</p>
          </div>
          <div className="row">
            <button className="btn2" data-autofocus disabled={busy} onClick={() => setStep('escolher')}>
              <Icon name="voltar" /> Voltar
            </button>
            <HoldButton ms={3000} className="btn-danger" onDone={() => void run()}>
              <Icon name="apagar" /> Apagar
            </HoldButton>
          </div>
        </>
      )}
      {step === 'pronto' && (
        <>
          <h2 id="wipe-title">
            <Icon name="certo" /> Pronto
          </h2>
          <p id="wipe-desc">Apagado: {list.map((p) => PARTS[p].label).join(', ')}.</p>
          <div className="row">
            <button className="big" data-autofocus onClick={onClose}>
              OK
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
