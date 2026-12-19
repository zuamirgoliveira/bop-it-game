import { Dialog } from './Dialog';
import { Icon } from './Icon';

/**
 * Pré-permissão do microfone (proposta, 7.12): antes do pedido do Android, para que serve
 * (o Grita!) e o que tocar. Quem prefere não usar joga do mesmo jeito: o Grita! vira botão.
 */
export function MicIntro({ onGo, onSkip }: { onGo: () => void; onSkip: () => void }) {
  return (
    <Dialog className="confirm-card mic-intro" labelledBy="mic-title" describedBy="mic-desc">
      <h2 id="mic-title">
        <Icon name="microfone" /> O jogo vai pedir o microfone
      </h2>
      <p id="mic-desc">É para o Grita!: o jogo só escuta enquanto pede para gritar. Nada é gravado nem sai do tablet.</p>
      <p>
        Quando o Android perguntar, toque em <strong>Permitir</strong>. Se preferir não usar, toque em{' '}
        <strong>Não permitir</strong>: o Grita! vira um botão de tocar.
      </p>
      <div className="row">
        <button className="btn2" onClick={onSkip}>
          Jogar sem microfone
        </button>
        <button className="big" data-autofocus onClick={onGo}>
          Continuar
        </button>
      </div>
    </Dialog>
  );
}
