import { useState } from 'react';
import { ACTIONS, ALL_ACTIONS } from '../engine/actions';
import { getActiveId, loadProfiles } from '../engine/players';
import { HELP_USES, clearStats, loadStats, summarize } from '../engine/stats';
import { Dialog } from './Dialog';
import { HoldButton } from './HoldButton';
import { Choice } from './TuneParts';
import { PieceIcon } from './PieceIcon';
import { Icon } from './Icon';

const GUEST = '';
const date = (iso: string) => iso.split('-').reverse().join('/');
const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * Relatório local (Área dos adultos): o que cada pessoa acerta e erra em cada peça, as
 * ajudas usadas e as lições deixadas antes da ⭐. Nada sai do aparelho; "Exportar" baixa
 * tudo em JSON, como os traços dos sensores.
 */
export function ReportDialog({ onClose }: { onClose: () => void }) {
  const [stats, setStats] = useState(() => loadStats());
  const [profiles] = useState(loadProfiles);
  const people = [
    ...profiles.map((p) => ({ value: p.id, label: p.name, icon: p.avatar })),
    ...(stats[GUEST] ? [{ value: GUEST, label: 'Sem perfil', icon: 'pessoa' }] : []),
  ];
  const [who, setWho] = useState(() => {
    const active = getActiveId();
    if (people.some((p) => p.value === active)) return active;
    return people.find((p) => stats[p.value])?.value ?? people[0]?.value ?? GUEST;
  });
  const name = people.find((p) => p.value === who)?.label;
  const s = stats[who];
  const sum = s && summarize(s);
  const rows = s ? ALL_ACTIONS.filter((a) => {
    const p = s.pieces[a];
    return p && p.hits + p.early + p.wrong + p.timeout > 0;
  }) : [];
  const helps = s ? HELP_USES.filter((h) => s.helps[h.id]) : [];

  const exportAll = () => {
    const data = {
      app: 'bate',
      exportedAt: new Date().toISOString(),
      profiles: profiles.map(({ id, name }) => ({ id, name })),
      stats,
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `bate-relatorio-${data.exportedAt.slice(0, 10)}.json`;
    a.click();
  };

  return (
    <Dialog className="report-card" labelledBy="report-title">
      <header className="settings-head">
        <h2 id="report-title">
          <Icon name="relatorio" /> Relatório
        </h2>
        <button className="chip" onClick={onClose} aria-label="Fechar">
          <Icon name="fechar" />
        </button>
      </header>
      <p className="report-note">Fica só neste aparelho: o que cada pessoa acerta e erra em cada peça.</p>

      {people.length > 1 && <Choice id="report-who" label="De quem" value={who} options={people} onChange={setWho} />}

      {!sum ? (
        <p className="report-empty">Ainda não há nada registrado{name ? ` de ${name}` : ''}.</p>
      ) : (
        <>
          <p className="report-summary">
            <strong>{sum.games}</strong> {plural(sum.games, 'partida', 'partidas')} desde {date(s.since)} ·{' '}
            <strong>{sum.hits}</strong> {plural(sum.hits, 'acerto', 'acertos')} · <strong>{sum.errors}</strong>{' '}
            {plural(sum.errors, 'erro', 'erros')}
            {sum.reactMs !== null && (
              <>
                {' '}
                · reação média <strong>{secs(sum.reactMs)}</strong>
              </>
            )}
          </p>
          {sum.highlights.length ? (
            <ul className="report-highlights">
              {sum.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          ) : (
            <p className="report-note">Ainda é pouco para tirar conclusões.</p>
          )}
          {rows.length > 0 && (
            <table className="report-table">
              <caption className="sr-only">Acertos e erros por peça</caption>
              <thead>
                <tr>
                  <th scope="col">Peça</th>
                  <th scope="col">Acertos</th>
                  <th scope="col">Antes da hora</th>
                  <th scope="col">Peça errada</th>
                  <th scope="col">Tempo</th>
                  <th scope="col">Reação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const p = s.pieces[a]!;
                  return (
                    <tr key={a}>
                      <th scope="row" className={`cmd-${a}`}>
                        <PieceIcon action={a} /> {ACTIONS[a].word}
                      </th>
                      <td>{p.hits}</td>
                      <td>{p.early || '–'}</td>
                      <td>{p.wrong || '–'}</td>
                      <td>{p.timeout || '–'}</td>
                      <td>{p.reactN ? secs(p.reactMs / p.reactN) : '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <p className="report-note">
            Ajudas nas partidas:{' '}
            {helps.length ? helps.map((h) => `${h.label} (${s.helps[h.id]})`).join(' · ') : 'nenhuma'}
          </p>
        </>
      )}

      <div className="editor-foot">
        {s && (
          <HoldButton className="btn-danger editor-delete" onDone={() => { clearStats(who); setStats(loadStats()); }}>
            <Icon name="apagar" /> Zerar
          </HoldButton>
        )}
        <button className="btn2" disabled={!Object.keys(stats).length} onClick={exportAll}>
          <Icon name="exportar" /> Exportar
        </button>
        <button className="big" data-autofocus onClick={onClose}>
          Pronto
        </button>
      </div>
    </Dialog>
  );
}
