import { Dialog } from './Dialog';
import { Icon } from './Icon';

/** Os modos do "Jogar junto" (o Passa! tem cartão próprio no menu). */
export type TogetherKind = 'revez' | 'coop';

/**
 * "Jogar junto" (modo-jogo.md, "Entrada no menu"): a escolha entre os modos de grupo, cada um com
 * uma frase do que é e de quantas pessoas joga.
 */
export function TogetherDialog({ onPick, onClose }: { onPick: (k: TogetherKind) => void; onClose: () => void }) {
  return (
    <Dialog className="settings-card together-card" labelledBy="together-title" onBackdrop={onClose}>
      <header className="settings-head">
        <h2 id="together-title">
          <Icon name="grupo" /> Jogar junto
        </h2>
        <button className="chip" onClick={onClose} aria-label="Fechar">
          <Icon name="fechar" />
        </button>
      </header>
      <button className="settings-item together-item" data-autofocus onClick={() => onPick('revez')}>
        <span className="together-text">
          <strong>
            <Icon name="pessoa" /> Revezamento
          </strong>
          <small>Cada um joga uma partida, na sua vez. De 2 a 4 pessoas.</small>
        </span>
        <Icon name="abrir" />
      </button>
      <button className="settings-item together-item" onClick={() => onPick('coop')}>
        <span className="together-text">
          <strong>
            <Icon name="grupo" /> Cooperativo
          </strong>
          <small>O tablet deitado na mesa: os dois jogam juntos, cada um com as suas peças. 2 pessoas.</small>
        </span>
        <Icon name="abrir" />
      </button>
    </Dialog>
  );
}
