import { useEffect, useRef, useState } from 'react';
import { ACTIONS, ALL_ACTIONS, isMotion } from '../engine/actions';
import { Icon } from '../components/Icon';

/** Rótulos dos traços: as ações de movimento do catálogo ("bebe", "nina"…) e "parado". */
const TRACE_LABELS = [
  ...ALL_ACTIONS.filter(isMotion).map((a) => ACTIONS[a].word.replace('!', '').toLowerCase()),
  'parado',
];

interface Sample {
  t: number;
  a: [number, number, number] | null; // aceleração sem gravidade
  g: [number, number, number] | null; // aceleração com gravidade
  r: [number, number, number] | null; // rotationRate (giroscópio)
}

const v3 = (o: { x: number | null; y: number | null; z: number | null } | null): Sample['a'] =>
  o && o.x !== null ? [o.x ?? 0, o.y ?? 0, o.z ?? 0] : null;
const r3 = (o: DeviceMotionEventRotationRate | null): Sample['r'] =>
  o && o.alpha !== null ? [o.alpha ?? 0, o.beta ?? 0, o.gamma ?? 0] : null;
const fmt = (v: number[] | null) => (v ? v.map((n) => n.toFixed(1).padStart(6)).join(' ') : '— indisponível');

/**
 * Diagnóstico: mostra o que o aparelho realmente mede e permite gravar
 * traços de 5 s em JSON para calibrar os reconhecedores de gesto.
 */
export function SensorsScreen({ onExit }: { onExit: () => void }) {
  const [last, setLast] = useState<Sample | null>(null);
  const [orient, setOrient] = useState<[number, number, number] | null>(null);
  const [hz, setHz] = useState(0);
  const [peak, setPeak] = useState(0);
  const [rec, setRec] = useState<string | null>(null);
  const [label, setLabel] = useState(TRACE_LABELS[0]);
  const recording = useRef<Sample[] | null>(null);

  useEffect(() => {
    let count = 0;
    let lastUi = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const s: Sample = { t: e.timeStamp, a: v3(e.acceleration), g: v3(e.accelerationIncludingGravity), r: r3(e.rotationRate) };
      count++;
      recording.current?.push(s);
      if (s.a) setPeak((p) => Math.max(p, Math.hypot(...s.a!)));
      if (e.timeStamp - lastUi > 100) {
        lastUi = e.timeStamp;
        setLast(s);
      }
    };
    const onOrient = (e: DeviceOrientationEvent) =>
      e.alpha !== null || e.beta !== null ? setOrient([e.alpha ?? 0, e.beta ?? 0, e.gamma ?? 0]) : null;
    const hzTimer = setInterval(() => {
      setHz(count);
      count = 0;
    }, 1000);
    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('deviceorientation', onOrient);
    return () => {
      clearInterval(hzTimer);
      window.removeEventListener('devicemotion', onMotion);
      window.removeEventListener('deviceorientation', onOrient);
    };
  }, []);

  const record = () => {
    recording.current = [];
    setRec('Gravando… faça o gesto');
    setTimeout(() => {
      const data = { label, device: navigator.userAgent, screen: screen.orientation?.type, samples: recording.current };
      recording.current = null;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      a.download = `traco-${label}-${Date.now()}.json`;
      a.click();
      setRec(`Salvo: ${data.samples!.length} amostras`);
    }, 5000);
  };

  // inclinação estimada só pelo acelerômetro (funciona sem giroscópio)
  const tilt = last?.g
    ? {
        pitch: (Math.atan2(last.g[1], Math.hypot(last.g[0], last.g[2])) * 180) / Math.PI,
        roll: (Math.atan2(last.g[0], last.g[2]) * 180) / Math.PI,
      }
    : null;

  return (
    <main className="sensors">
      <header className="hud">
        <button className="chip" onClick={onExit}>
          <Icon name="voltar" /> Voltar
        </button>
        <h2>Diagnóstico de sensores</h2>
      </header>
      <pre>
        {`Frequência:           ${hz} Hz
Acelerômetro (s/ grav): ${fmt(last?.a ?? null)}  m/s²
Acelerômetro (c/ grav): ${fmt(last?.g ?? null)}  m/s²
Giroscópio:             ${fmt(last?.r ?? null)}  °/s
Orientação (α β γ):     ${fmt(orient)}  °
Inclinação estimada:    ${tilt ? `frente/trás ${tilt.pitch.toFixed(0)}°  lado ${tilt.roll.toFixed(0)}°` : '—'}
Pico de aceleração:     ${peak.toFixed(1)} m/s²`}
      </pre>
      <div className="row">
        <button className="chip" onClick={() => setPeak(0)}>
          Zerar pico
        </button>
        <select className="chip" value={label} onChange={(e) => setLabel(e.target.value)}>
          {TRACE_LABELS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <button className="chip" onClick={record} disabled={!!recording.current}>
          <Icon name="gravar" filled /> Gravar traço (5 s)
        </button>
      </div>
      {rec && <p>{rec}</p>}
      {!last && <p>Nenhum dado de movimento recebido. O site precisa estar em HTTPS.</p>}
    </main>
  );
}
