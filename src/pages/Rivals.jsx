import { useMemo, useState } from 'react'
import { useData, key } from '../lib/data.jsx'
import { upcoming, teamSummary, playerStats, standingRow, results } from '../lib/stats.js'
import { shortDate, relativeDay, one, signed, title } from '../lib/format.js'
import { Link } from '../lib/router.jsx'
import { PageHead, TeamLogo, FormStrip, ResultChip, Empty } from '../components/ui.jsx'
import { Icon } from '../components/Icon.jsx'

function RivalCard({ data, game }) {
  const team = data.teamById.get(game.oppId)
  const s = teamSummary(data, game.oppId)
  const row = standingRow(data, game.oppId)
  const star = playerStats(data, game.oppId).find((p) => p.gp >= 2)
  const prev = results(data, data.us.id).filter((x) => x.oppId === game.oppId)
  return (
    <Link to={team ? `/equipo/${game.oppId}` : `/partido/${game.id}`} className="rival-card">
      <div className="rival-card-top">
        <TeamLogo team={team} name={game.oppName} size={48} />
        <div>
          <span className="kicker">
            J{game.jornada} · {shortDate(game.date)}
            {game.date && ` · ${relativeDay(game.date)}`}
          </span>
          <h2>{game.oppName}</h2>
          <span className="subtle">
            {row ? `${row.pos}º Grupo ${row.group}` : ''} {game.game.intergroup ? '· Intergrupos' : ''}
          </span>
        </div>
      </div>
      <dl className="rival-facts">
        <div>
          <dt>Balance</dt>
          <dd className="num">
            {s.w}-{s.l}
          </dd>
        </div>
        <div>
          <dt>Anotan</dt>
          <dd className="num">{one(s.ppg)}</dd>
        </div>
        <div>
          <dt>Reciben</dt>
          <dd className="num">{one(s.oppg)}</dd>
        </div>
        <div>
          <dt>Dif.</dt>
          <dd className={`num ${s.margin >= 0 ? 'pos-diff' : 'neg-diff'}`}>{signed(s.margin)}</dd>
        </div>
      </dl>
      <div className="rival-card-foot">
        <FormStrip results={s.last5} linked={false} />
        {star && (
          <span className="subtle">
            Referencia: <b>{title(star.name)}</b> ({one(star.ppg)} pts/p)
          </span>
        )}
        {prev.length > 0 && (
          <span className="subtle">
            Ya jugamos: {prev.map((x) => (
              <span key={x.id}>
                <ResultChip won={x.won} size="sm" /> {x.pf}-{x.pa}{' '}
              </span>
            ))}
          </span>
        )}
      </div>
      <span className="rival-cta">
        Ver informe <Icon name="arrow" size={16} />
      </span>
    </Link>
  )
}

export default function Rivals() {
  const data = useData()
  const [q, setQ] = useState('')
  const next = upcoming(data, data.us.id)
  const groups = useMemo(() => {
    const out = new Map()
    for (const t of data.teams) {
      if (t.id === data.us.id) continue
      const g = t.group ?? 0
      if (!out.has(g)) out.set(g, [])
      out.get(g).push({ team: t, s: teamSummary(data, t.id) })
    }
    for (const list of out.values()) list.sort((a, b) => b.s.w - a.s.w || b.s.margin - a.s.margin)
    return [...out.entries()].sort((a, b) => (a[0] === data.meta.group ? -1 : b[0] === data.meta.group ? 1 : a[0] - b[0]))
  }, [data])
  const filter = key(q)

  return (
    <div className="stack">
      <PageHead kicker="Scouting" title="Rivales" />
      <section className="stack-sm">
        <h2 className="section-title">Próximos rivales</h2>
        {next.length ? (
          <div className="rival-grid">
            {next.map((g) => (
              <RivalCard key={g.id} data={data} game={g} />
            ))}
          </div>
        ) : (
          <Empty>No quedan partidos programados.</Empty>
        )}
      </section>

      <section className="stack-sm">
        <div className="section-bar">
          <h2 className="section-title">Todos los equipos</h2>
          <label className="search">
            <Icon name="search" size={16} />
            <input type="search" placeholder="Buscar equipo" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar equipo" />
          </label>
        </div>
        {groups.map(([group, list]) => {
          const shown = list.filter((x) => !filter || key(x.team.name).includes(filter))
          if (!shown.length) return null
          return (
            <div key={group} className="card team-group">
              <h3>{group ? `Grupo ${group}` : 'Sin grupo'}{group === data.meta.group ? ' · el nuestro' : ''}</h3>
              <ul className="team-list">
                {shown.map(({ team, s }) => (
                  <li key={team.id}>
                    <Link to={`/equipo/${team.id}`}>
                      <TeamLogo team={team} size={28} />
                      <span className="team-list-name">{team.name}</span>
                      <span className="num">
                        {s.w}-{s.l}
                      </span>
                      <span className={`num ${s.margin >= 0 ? 'pos-diff' : 'neg-diff'}`}>{s.gp ? signed(s.margin) : '—'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </section>
    </div>
  )
}
