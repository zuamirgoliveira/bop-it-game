import { HELP, HELP_ORDER, Help } from '../engine/players';
import { Glyph, Icon } from './Icon';

/** Marca da opção escolhida: além da cor, um ✓ (quem não distingue cores também vê). */
export function Check() {
  return (
    <span className="check" aria-hidden="true">
      <Icon name="certo" />
    </span>
  );
}

/** "Tempo extra" do jogador: 🐢 Bastante · 🐇 Um pouco · Nenhum, sempre nessa ordem e com rótulo escrito. */
export function TempoExtra({ value, onChange, who }: { value: Help; onChange: (h: Help) => void; who?: string }) {
  return (
    <div className="tempo" role="group" aria-label={who ? `Tempo extra de ${who}` : 'Tempo extra'}>
      <span className="tempo-label" aria-hidden="true">
        Tempo extra
      </span>
      <div className="tempo-opts">
        {HELP_ORDER.map((h) => (
          <button key={h} className={value === h ? 'on' : ''} aria-pressed={value === h} onClick={() => onChange(h)}>
            {value === h && <Check />}
            {HELP[h].icon && <Glyph icon={HELP[h].icon} />} {HELP[h].label}
          </button>
        ))}
      </div>
    </div>
  );
}
