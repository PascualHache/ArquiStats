import { useEffect, useState } from 'react'
import { useData, loadPlayByPlay } from '../lib/data.jsx'
import { analysePlayByPlay, eventPoints, teamSummary, playerStats, headToHead } from '../lib/stats.js'
import { shortDate, relativeDay, one, signed, title } from '../lib/format.js'
import { Link } from '../lib/router.jsx'
import { Card, TeamLogo, DataTable, Segmented, Empty, FormStrip, ResultChip, MoreLink } from '../components/ui.jsx'
import { ScoreFlow, Legend } from '../components/charts.jsx'
import { Icon } from '../components/Icon.jsx'

const EVENT = { FT: 'Tiro libre anotado', '2P': 'Canasta de 2', '3P': 'Triple', PF: 'Falta personal' }

// Orange is reserved for ArquiXXL; other teams get blue / grey.
function sideColors(data, g) {
  const us = data.us.id
  if (g.homeId === us) return ['var(--us)', 'var(--rival)']
  if (g.awayId === us) return ['var(--rival)', 'var(--us)']
  return ['var(--rival)', 'var(--ink-3)']
}

function Box({ lines, teamId }) {
  return (
    <DataTable
      compact
      caption="Estadísticas individuales"
      rows={lines}
      rowKey={(p) => p.name}
      initialSort={{ key: 'pts', dir: 'desc' }}
      columns={[
        { key: 'n', label: '#', render: (p) => <span className="dorsal">{p.n ?? '–'}</span> },
        {
          key: 'name',
          label: 'Jugador',
          align: 'left',
          render: (p) =>
            teamId != null ? (
              <Link to={`/jugador/${teamId}/${encodeURIComponent(p.name)}`} className="player-link">
                {title(p.name)}
              </Link>
            ) : (
              title(p.name)
            ),
        },
        { key: 'pts', label: 'Pts', render: (p) => <b className="num">{p.pts}</b> },
        { key: 't3', label: 'Triples' },
        { key: 'pf', label: 'Faltas', render: (p) => <span className={p.pf >= 5 ? 'warn-text' : ''}>{p.pf}{p.pf >= 5 ? ' (elim.)' : ''}</span> },
      ]}
    />
  )
}

function PlayByPlay({ g, colors }) {
  const [events, setEvents] = useState(null)
  const [quarter, setQuarter] = useState('all')
  const [onlyPoints, setOnlyPoints] = useState(false)
  useEffect(() => {
    let alive = true
    loadPlayByPlay(g.id).then(
      (ev) => alive && setEvents(ev),
      () => alive && setEvents([]),
    )
    return () => {
      alive = false
    }
  }, [g.id])
  if (!events) return <Card title="Jugada a jugada"><p className="subtle">Cargando…</p></Card>
  if (!events.length) return null

  const a = analysePlayByPlay(events)
  const names = [g.home, g.away]
  const list = events
    .filter((e) => (quarter === 'all' || e[0] === quarter) && (!onlyPoints || eventPoints(e[5])))
    .slice()
    .reverse()
  const quarters = [...new Set(events.map((e) => e[0]))]

  return (
    <>
      <Card title="Evolución del marcador">
        <Legend
          items={[
            { name: `${g.home} por delante`, color: colors[0] },
            { name: `${g.away} por delante`, color: colors[1] },
          ]}
        />
        <ScoreFlow events={events} home={{ name: g.home, color: colors[0] }} away={{ name: g.away, color: colors[1] }} />
        <div className="flow-facts">
          {[1, 2].map((s) => (
            <div key={s}>
              <span className="subtle">Máxima ventaja {names[s - 1]}</span>
              <b className="num">{a.maxLead[s] > 0 ? `+${a.maxLead[s]}` : '—'}</b>
            </div>
          ))}
          {[1, 2].map((s) => (
            <div key={`r${s}`}>
              <span className="subtle">Mayor parcial {names[s - 1]}</span>
              <b className="num">{a.bestRun[s].pts ? `${a.bestRun[s].pts}-0` : '—'}</b>
              {a.bestRun[s].from && (
                <span className="subtle">
                  {a.bestRun[s].from[0]} · del {a.bestRun[s].from[2]}-{a.bestRun[s].from[3]} al {a.bestRun[s].to[2]}-{a.bestRun[s].to[3]}
                </span>
              )}
            </div>
          ))}
          <div>
            <span className="subtle">Cambios de líder</span>
            <b className="num">{a.leadChanges}</b>
          </div>
        </div>
      </Card>

      <Card title="Jugada a jugada">
        <div className="chart-toolbar">
          <Segmented
            label="Cuarto"
            value={quarter}
            onChange={setQuarter}
            options={[{ value: 'all', label: 'Todo' }, ...quarters.map((q) => ({ value: q, label: q }))]}
          />
          <label className="check">
            <input type="checkbox" checked={onlyPoints} onChange={(e) => setOnlyPoints(e.target.checked)} /> Solo canastas
          </label>
        </div>
        <ol className="pbp">
          {list.map((e, i) => (
            <li key={i} className={`pbp-row side-${e[2]}${e[5] === 'PF' ? ' is-foul' : ''}`}>
              <span className="pbp-time subtle">
                {e[0]} {e[1]}
              </span>
              <span className="pbp-mark" style={{ background: colors[e[2] - 1] }} aria-hidden="true" />
              <span className="pbp-desc">
                <b>{e[3] != null ? title(e[4]) : 'Equipo'}</b>{' '}
                <span className="subtle">
                  {e[3] != null && `#${e[3]} · `}
                  {names[e[2] - 1]}
                </span>
                <br />
                {EVENT[e[5]] ?? e[5]}
              </span>
              <span className="pbp-score num">
                {eventPoints(e[5]) ? <em>+{eventPoints(e[5])}</em> : e[5] === 'PF' ? <em className="foul">F</em> : null}
                {e[6]}–{e[7]}
              </span>
            </li>
          ))}
        </ol>
      </Card>
    </>
  )
}

function Preview({ data, g }) {
  const sides = [
    { id: g.homeId, name: g.home },
    { id: g.awayId, name: g.away },
  ].map((s) => ({ ...s, summary: s.id != null ? teamSummary(data, s.id) : null, players: s.id != null ? playerStats(data, s.id).filter((p) => p.gp >= 2).slice(0, 3) : [] }))
  const h2h = g.homeId != null && g.awayId != null ? headToHead(data, g.homeId, g.awayId) : []
  const rival = [g.homeId, g.awayId].find((id) => id !== data.us.id && data.teamById.get(id))
  const ours = g.homeId === data.us.id || g.awayId === data.us.id

  return (
    <div className="stack">
      <div className="grid-2">
        {sides.map((s) => (
          <Card key={s.name} title={s.name}>
            {s.summary ? (
              <>
                <p className="muted">
                  {s.summary.w}-{s.summary.l} · {one(s.summary.ppg)} anotados · {one(s.summary.oppg)} recibidos · {signed(s.summary.margin)}
                </p>
                <FormStrip results={s.summary.last5} />
                <h3 className="mt">Máximos anotadores</h3>
                <ul className="top-lines">
                  {s.players.map((p) => (
                    <li key={p.name}>
                      <span>{title(p.name)}</span>
                      <span className="num">{one(p.ppg)}</span>
                      <span className="subtle">pts/p</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <Empty>Sin datos</Empty>
            )}
          </Card>
        ))}
      </div>
      {h2h.length > 0 && (
        <Card title="Precedentes">
          <ul className="result-list">
            {h2h.map((x) => (
              <li key={x.id}>
                <Link to={`/partido/${x.id}`}>
                  <ResultChip won={x.won} /> <span className="num">{x.pf}–{x.pa}</span> <span>{g.home}</span>
                  <span className="subtle">J{x.jornada}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {ours && rival && (
        <Link to={`/equipo/${rival}`} className="btn btn-primary">
          Informe completo de {data.teamById.get(rival).name} <Icon name="arrow" size={16} />
        </Link>
      )}
    </div>
  )
}

export default function Game({ id }) {
  const data = useData()
  const g = data.gameById.get(Number(id))
  if (!g) return <Empty>Partido no encontrado.</Empty>
  const final = g.status === 'final'
  const colors = sideColors(data, g)
  const teams = [
    { id: g.homeId, name: g.home, score: g.homeScore, q: g.quarters?.home },
    { id: g.awayId, name: g.away, score: g.awayScore, q: g.quarters?.away },
  ]

  return (
    <div className="stack">
      <button className="back" onClick={() => history.back()}>
        <Icon name="back" size={16} /> Volver
      </button>
      <section className="scoreboard">
        <p className="kicker">
          {g.jornada === 0 ? 'Pretemporada' : `Jornada ${g.jornada}`}
          {g.intergroup ? ' · Intergrupos' : ''}
          {g.status === 'postponed' ? ' · Aplazado' : ''}
        </p>
        <div className="sb-teams">
          {teams.map((t, i) => (
            <Link key={i} to={t.id === data.us.id ? '/plantilla' : `/equipo/${t.id}`} className={`sb-team${final && t.score > teams[1 - i].score ? ' is-winner' : ''}`}>
              <TeamLogo team={data.teamById.get(t.id)} name={t.name} size={56} us={t.id === data.us.id} />
              <span className="sb-name">{t.name}</span>
              {final && <span className="sb-score num">{t.score}</span>}
            </Link>
          ))}
        </div>
        <p className="sb-meta">
          {g.date ? `${shortDate(g.date)}${g.time ? ` · ${g.time}h` : ''}` : 'Fecha no disponible'}
          {g.venue && ` · ${g.venue}`}
          {!final && g.date && ` · ${relativeDay(g.date)}`}
        </p>
        {final && g.quarters && (
          <table className="quarters">
            <thead>
              <tr>
                <th />
                {g.quarters.labels.map((l) => (
                  <th key={l}>{l}</th>
                ))}
                <th>Final</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((t, i) => (
                <tr key={i}>
                  <th scope="row">{t.name}</th>
                  {t.q.map((v, qi) => (
                    <td key={qi} className={v > teams[1 - i].q[qi] ? 'q-won' : ''}>
                      {v}
                    </td>
                  ))}
                  <td className="q-final">{t.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {g.mvp && (
          <p className="mvp">
            <Icon name="trophy" size={16} /> MVP: <b>{title(g.mvp.name)}</b> (#{g.mvp.n}, {g.mvp.team})
          </p>
        )}
      </section>

      {final ? (
        <>
          <div className="grid-2">
            {teams.map((t, i) => (
              <Card key={i} title={t.name} pad={false}>
                <Box lines={i === 0 ? g.box.home : g.box.away} teamId={t.id} />
              </Card>
            ))}
          </div>
          {g.pbp ? (
            <PlayByPlay g={g} colors={colors} />
          ) : (
            <p className="subtle">El jugada a jugada solo se guarda para partidos de equipos de nuestro grupo y de nuestros rivales.</p>
          )}
        </>
      ) : (
        <Preview data={data} g={g} />
      )}
      {final && (g.homeId === data.us.id || g.awayId === data.us.id) && <MoreLink to="/calendario">Volver al calendario</MoreLink>}
    </div>
  )
}
