import { useState } from 'react'
import { useData } from '../lib/data.jsx'
import { perspective } from '../lib/stats.js'
import { shortDate, relativeDay } from '../lib/format.js'
import { Link } from '../lib/router.jsx'
import { PageHead, Segmented, TeamTag, ResultChip, Empty } from '../components/ui.jsx'
import { Icon } from '../components/Icon.jsx'

function GameRow({ data, g }) {
  const us = data.us.id
  const ours = g.homeId === us || g.awayId === us
  const p = ours ? perspective(g, us) : null
  const played = g.status === 'final'

  if (g.status === 'bye') {
    return (
      <li className="game-row is-bye">
        <span className="game-meta subtle">Descansa</span>
        <span className="game-teams">
          <TeamTag data={data} id={g.homeId} name={g.home} size={24} />
        </span>
      </li>
    )
  }

  return (
    <li className={`game-row${ours ? ' is-ours' : ''}`}>
      <Link to={`/partido/${g.id}`} className="game-link">
        <span className="game-meta">
          <span>{shortDate(g.date)}</span>
          {g.time && <span className="subtle">{g.time}h</span>}
          {g.venue && <span className="subtle">{g.venue}</span>}
        </span>
        <span className="game-teams">
          <span className={`gt-side${played && g.homeScore > g.awayScore ? ' is-winner' : ''}`}>
            <TeamTag data={data} id={g.homeId} name={g.home} size={24} link={false} />
            {played && <b className="num">{g.homeScore}</b>}
          </span>
          <span className={`gt-side${played && g.awayScore > g.homeScore ? ' is-winner' : ''}`}>
            <TeamTag data={data} id={g.awayId} name={g.away} size={24} link={false} />
            {played && <b className="num">{g.awayScore}</b>}
          </span>
        </span>
        <span className="game-tags">
          {p && played && <ResultChip won={p.won} />}
          {g.status === 'postponed' && <span className="badge badge-warn">Aplazado</span>}
          {g.intergroup && <span className="badge">Intergrupos</span>}
          {!played && g.status !== 'postponed' && g.date && <span className="subtle">{relativeDay(g.date)}</span>}
          <Icon name="chevron" size={16} className="row-chevron" />
        </span>
      </Link>
    </li>
  )
}

export default function Calendar() {
  const data = useData()
  const [scope, setScope] = useState('ours')
  const us = data.us.id
  const games = data.games.filter((g) => g.source === 'calendar' && g.jornada >= 1)
  const visible = scope === 'ours' ? games.filter((g) => g.homeId === us || g.awayId === us) : games
  const jornadas = [...new Set(visible.map((g) => g.jornada))].sort((a, b) => a - b)
  const pending = (j) => visible.some((g) => g.jornada === j && g.status !== 'final' && g.status !== 'bye')
  const nextJ = jornadas.find(pending)
  const ordered = [...jornadas.filter((j) => j >= (nextJ ?? Infinity)), ...jornadas.filter((j) => j < (nextJ ?? Infinity)).reverse()]

  return (
    <div className="stack">
      <PageHead kicker={`Grupo ${data.meta.group}`} title="Calendario">
        <Segmented
          label="Partidos a mostrar"
          value={scope}
          onChange={setScope}
          options={[
            { value: 'ours', label: data.us.name },
            { value: 'all', label: 'Todo el grupo' },
          ]}
        />
      </PageHead>
      {!ordered.length && <Empty>No hay partidos en el calendario.</Empty>}
      {ordered.map((j) => {
        const list = visible.filter((g) => g.jornada === j).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9') || (a.time ?? '').localeCompare(b.time ?? ''))
        const range = list[0]?.jornadaRange
        return (
          <section key={j} className={`jornada${j === nextJ ? ' is-next' : ''}`}>
            <header className="jornada-head">
              <h2>Jornada {j}</h2>
              {j === nextJ && <span className="badge badge-accent">Siguiente</span>}
              {range && <span className="subtle">{range}</span>}
            </header>
            <ul className="game-list">
              {list.map((g) => (
                <GameRow key={g.id} data={data} g={g} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
