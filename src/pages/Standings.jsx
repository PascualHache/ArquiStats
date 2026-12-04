import { useState } from 'react'
import { useData, key } from '../lib/data.jsx'
import { groupProgress, upcoming } from '../lib/stats.js'
import { signed } from '../lib/format.js'
import { PageHead, Card, TeamTag, ResultChip, DataTable } from '../components/ui.jsx'
import { PositionChart, Legend } from '../components/charts.jsx'

function StandingsTable({ data, rows }) {
  const idOf = (r) => data.teamByName.get(key(r.team))?.id
  return (
    <DataTable
      caption="Clasificación"
      rows={rows}
      rowKey={(r) => r.team}
      rowClass={(r) => (idOf(r) === data.us.id ? 'is-us' : '')}
      columns={[
        { key: 'pos', label: '#', render: (r) => <span className="pos num">{r.pos}</span> },
        { key: 'team', label: 'Equipo', align: 'left', render: (r) => <TeamTag data={data} id={idOf(r)} name={r.team} size={26} /> },
        { key: 'played', label: 'PJ' },
        { key: 'w', label: 'V', render: (r) => `${r.w}` },
        { key: 'l', label: 'D' },
        { key: 'pts', label: 'Pts', render: (r) => <b className="num">{r.pts}</b> },
        { key: 'pf', label: 'PF', className: 'hide-sm' },
        { key: 'pa', label: 'PC', className: 'hide-sm' },
        {
          key: 'diff',
          label: 'Dif',
          render: (r) => <span className={r.diff > 0 ? 'pos-diff' : r.diff < 0 ? 'neg-diff' : ''}>{signed(r.diff, 0)}</span>,
        },
        {
          key: 'last5',
          label: 'Últimos 5',
          sortable: false,
          className: 'hide-sm',
          render: (r) => (
            <span className="form-strip">
              {r.last5.map((x, i) => (
                <ResultChip key={i} won={x === 'W'} size="sm" />
              ))}
            </span>
          ),
        },
      ]}
    />
  )
}

export default function Standings() {
  const data = useData()
  const own = data.standings.find((s) => s.group === data.meta.group)
  const others = data.standings.filter((s) => s.group !== data.meta.group)
  const progress = groupProgress(data, data.meta.group)
  const nextOpp = upcoming(data, data.us.id)[0]?.oppId
  const defaultFocus = progress.ids.includes(nextOpp) ? nextOpp : progress.ids.find((id) => id !== data.us.id)
  const [focus, setFocus] = useState(defaultFocus)

  const lines = progress.ids.map((id) => ({
    id,
    name: data.teamById.get(id)?.name,
    points: progress.series.get(id),
    color: id === data.us.id ? 'var(--us)' : id === focus ? 'var(--rival)' : null,
  }))

  return (
    <div className="stack">
      <PageHead kicker="Lliga 2+1" title="Clasificación" />
      <Card title={`Grupo ${data.meta.group}`} pad={false}>
        <StandingsTable data={data} rows={own?.rows ?? []} />
        <p className="subtle table-note">Victoria 2 puntos, derrota 1. PF y PC: puntos a favor y en contra.</p>
      </Card>

      <Card title="Evolución de la posición">
        <div className="chart-toolbar">
          <label className="select">
            <span>Comparar con</span>
            <select value={focus} onChange={(e) => setFocus(Number(e.target.value))}>
              {progress.ids
                .filter((id) => id !== data.us.id)
                .map((id) => (
                  <option key={id} value={id}>
                    {data.teamById.get(id)?.name}
                  </option>
                ))}
            </select>
          </label>
          <Legend
            items={[
              { name: data.us.name, color: 'var(--us)' },
              { name: data.teamById.get(focus)?.name ?? '', color: 'var(--rival)' },
              { name: 'Resto del grupo', color: 'var(--neutral-mark)' },
            ]}
          />
        </div>
        <PositionChart lines={lines} teams={progress.ids.length} maxJ={progress.maxJ} />
        <p className="subtle">Calculada con los resultados de cada jornada; los desempates pueden variar ligeramente respecto a la oficial.</p>
      </Card>

      <section className="stack-sm">
        <h2 className="section-title">Otros grupos</h2>
        {others.map((s) => (
          <details key={s.group} className="card details">
            <summary>
              <span>Grupo {s.group}</span>
              <span className="subtle">
                Líder: {s.rows[0]?.team} ({s.rows[0]?.w}-{s.rows[0]?.l})
              </span>
            </summary>
            <StandingsTable data={data} rows={s.rows} />
          </details>
        ))}
      </section>
    </div>
  )
}
