import { useMemo } from 'react'
import { useData, key } from '../lib/data.jsx'
import { playerStats } from '../lib/stats.js'
import { one, title } from '../lib/format.js'
import { Link } from '../lib/router.jsx'
import { Card, Stat, TeamTag, ResultChip, DataTable, Empty } from '../components/ui.jsx'
import { GameBars } from '../components/charts.jsx'
import { Icon } from '../components/Icon.jsx'

export default function Player({ teamId, name }) {
  const data = useData()
  const id = Number(teamId)
  const players = useMemo(() => playerStats(data, id), [data, id])
  const p = players.find((x) => key(x.name) === key(name))
  if (!p) return <Empty>Jugador no encontrado.</Empty>
  const isUs = id === data.us.id
  const color = isUs ? 'var(--us)' : 'var(--rival)'
  const rank = players.filter((x) => x.gp > 0).findIndex((x) => x.name === p.name) + 1
  const mvps = data.games.filter((g) => g.jornada >= 1 && g.status === 'final' && g.mvp && key(g.mvp.name) === key(p.name) && (g.homeId === id || g.awayId === id)).length

  return (
    <div className="stack">
      <button className="back" onClick={() => history.back()}>
        <Icon name="back" size={16} /> Volver
      </button>
      <header className="player-head">
        <span className={`dorsal dorsal-xl${isUs ? ' is-us' : ''}`}>{p.n ?? '–'}</span>
        <div>
          <h1>{title(p.name)}</h1>
          <TeamTag data={data} id={id} size={24} />
        </div>
      </header>

      <div className="stats-row">
        <Stat label="Puntos/partido" value={one(p.ppg)} hint={rank ? `${rank}º del equipo` : ''} />
        <Stat label="Partidos" value={p.gp} hint={`${p.pts} puntos en total`} />
        <Stat label="Triples/partido" value={one(p.t3pg)} hint={`${p.t3} en total`} />
        <Stat label="Faltas/partido" value={one(p.pfpg)} hint={`${p.pf} en total`} />
        <Stat label="Máximo" value={p.high} hint={mvps ? `${mvps} veces MVP` : 'puntos en un partido'} />
      </div>

      {p.log.length > 0 ? (
        <>
          <Card title="Puntos por partido">
            <GameBars
              color={color}
              average={p.ppg}
              items={p.log.map((l) => ({
                key: l.id,
                label: `J${l.jornada}`,
                value: l.pts,
                tip: (
                  <>
                    <strong>
                      J{l.jornada} vs {l.oppName}
                    </strong>
                    <span>
                      {l.pts} pts · {l.t3} triples · {l.pf} faltas
                    </span>
                  </>
                ),
              }))}
            />
          </Card>
          <Card title="Partido a partido" pad={false}>
            <DataTable
              compact
              caption="Partidos del jugador"
              rows={[...p.log].reverse()}
              rowKey={(l) => l.id}
              columns={[
                { key: 'jornada', label: 'J' },
                {
                  key: 'oppName',
                  label: 'Rival',
                  align: 'left',
                  render: (l) => (
                    <Link to={`/partido/${l.id}`} className="player-link">
                      {l.oppName}
                    </Link>
                  ),
                },
                { key: 'won', label: 'Res.', render: (l) => <ResultChip won={l.won} size="sm" />, value: (l) => (l.won ? 1 : 0) },
                { key: 'pts', label: 'Pts', render: (l) => <b className="num">{l.pts}</b> },
                { key: 't3', label: 'Triples' },
                { key: 'pf', label: 'Faltas' },
              ]}
            />
          </Card>
        </>
      ) : (
        <Empty>Todavía no ha jugado ningún partido de liga.</Empty>
      )}
    </div>
  )
}
