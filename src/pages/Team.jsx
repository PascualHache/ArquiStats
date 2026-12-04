import { useEffect, useMemo, useState } from 'react'
import { useData, assetUrl, loadPlayByPlay, key } from '../lib/data.jsx'
import {
  teamSummary,
  playerStats,
  leagueRanks,
  headToHead,
  commonOpponents,
  standingRow,
  upcoming,
  playerQuarterSplits,
  analysePlayByPlay,
} from '../lib/stats.js'
import { one, signed, pct, title, shortDate } from '../lib/format.js'
import { Link } from '../lib/router.jsx'
import { Card, Stat, TeamLogo, TeamTag, FormStrip, ResultChip, DataTable, Empty, MoreLink } from '../components/ui.jsx'
import { QuarterChart, Legend, MarginChart } from '../components/charts.jsx'
import { Icon } from '../components/Icon.jsx'

const Q = ['1Q', '2Q', '3Q', '4Q']

// Loads play-by-play for the team's games (only available around our group) and aggregates it.
function usePbpProfile(data, teamId, games) {
  const [profile, setProfile] = useState(null)
  useEffect(() => {
    let alive = true
    const withPbp = games.filter((x) => x.game.pbp)
    // Team pages are keyed by team id, so the profile starts empty for every team.
    if (!withPbp.length) return
    Promise.all(withPbp.map((x) => loadPlayByPlay(x.id).then((ev) => ({ x, ev })).catch(() => null))).then((list) => {
      if (!alive) return
      const players = new Map()
      let runs = 0
      let runsAgainst = 0
      let n = 0
      for (const item of list) {
        if (!item) continue
        const side = item.x.home ? 1 : 2
        for (const p of playerQuarterSplits(item.ev, side)) {
          const k = key(p.name)
          if (!players.has(k)) players.set(k, { name: p.name, n: p.n, pts: [0, 0, 0, 0, 0], pf: [0, 0, 0, 0, 0] })
          const acc = players.get(k)
          p.pts.forEach((v, i) => (acc.pts[i] += v))
          p.pf.forEach((v, i) => (acc.pf[i] += v))
        }
        const a = analysePlayByPlay(item.ev)
        runs += a.bestRun[side].pts
        runsAgainst += a.bestRun[side === 1 ? 2 : 1].pts
        n++
      }
      setProfile({ games: n, players: [...players.values()], avgRun: n ? runs / n : 0, avgRunAgainst: n ? runsAgainst / n : 0 })
    })
    return () => {
      alive = false
    }
  }, [data, teamId, games])
  return profile
}

function insights(data, teamId, summary, players, pbp) {
  const out = []
  const active = players.filter((p) => p.gp > 0)
  const top = active[0]
  if (top && top.share >= 0.2) {
    out.push({
      icon: 'flame',
      text: (
        <>
          <b>{title(top.name)}</b> (#{top.n}) anota el <b>{pct(top.share)}</b> de los puntos del equipo: {one(top.ppg)} por partido, con un máximo de {top.high}.
        </>
      ),
    })
  }
  const hot = active.filter((p) => p.gp >= 3 && p.recent - p.ppg >= 4).slice(0, 2)
  for (const p of hot) {
    out.push({
      icon: 'flame',
      text: (
        <>
          <b>{title(p.name)}</b> llega en racha: {one(p.recent)} puntos de media en los últimos 3 partidos (temporada: {one(p.ppg)}).
        </>
      ),
    })
  }
  const shooters = active.filter((p) => p.t3pg >= 1).sort((a, b) => b.t3pg - a.t3pg)
  const t3 = active.reduce((s, p) => s + p.t3, 0) / Math.max(summary.gp, 1)
  if (shooters.length) {
    out.push({
      icon: 'target',
      text: (
        <>
          {one(t3)} triples por partido. Tirador principal: <b>{title(shooters[0].name)}</b> ({one(shooters[0].t3pg)} por partido).
        </>
      ),
    })
  } else if (summary.gp) {
    out.push({ icon: 'target', text: <>Apenas tiran de tres: {one(t3)} triples por partido. Se puede cerrar la zona.</> })
  }
  const net = summary.qFor.map((v, i) => v - summary.qAgainst[i])
  if (summary.gp >= 2) {
    const best = net.indexOf(Math.max(...net))
    const worst = net.indexOf(Math.min(...net))
    out.push({
      icon: 'clock',
      text: (
        <>
          Su mejor cuarto es el <b>{Q[best]}</b> ({signed(net[best])} de media) y el peor, el <b>{Q[worst]}</b> ({signed(net[worst])}).
        </>
      ),
    })
  }
  const foulers = active.filter((p) => p.gp >= 2 && p.pfpg >= 2.5).sort((a, b) => b.pfpg - a.pfpg).slice(0, 3)
  if (foulers.length) {
    out.push({
      icon: 'whistle',
      text: (
        <>
          Cargados de faltas: {foulers.map((p, i) => (
            <span key={p.name}>
              {i > 0 && ', '}
              <b>{title(p.name)}</b> ({one(p.pfpg)}/p)
            </span>
          ))}
          . Atacarles puede sacarlos del partido.
        </>
      ),
    })
  }
  if (summary.close.w + summary.close.l >= 2) {
    out.push({
      icon: 'shield',
      text: (
        <>
          En finales ajustados (≤5 puntos) van <b>{summary.close.w}-{summary.close.l}</b>.
        </>
      ),
    })
  }
  if (pbp?.games) {
    const closers = pbp.players
      .map((p) => ({ ...p, q4: p.pts[3] + p.pts[4] }))
      .filter((p) => p.q4 > 0)
      .sort((a, b) => b.q4 - a.q4)
      .slice(0, 2)
    if (closers.length) {
      out.push({
        icon: 'clock',
        text: (
          <>
            En el último cuarto tiran de{' '}
            {closers.map((p, i) => (
              <span key={p.name}>
                {i > 0 && ' y '}
                <b>{title(p.name)}</b> ({one(p.q4 / pbp.games)} pts/p)
              </span>
            ))}
            .
          </>
        ),
      })
    }
    out.push({
      icon: 'flame',
      text: (
        <>
          Su mayor parcial medio por partido es de <b>{one(pbp.avgRun)}-0</b>; el de sus rivales, {one(pbp.avgRunAgainst)}-0.
        </>
      ),
    })
  }
  return out
}

function PlayersTable({ teamId, players, pbp }) {
  const q4 = new Map((pbp?.players ?? []).map((p) => [key(p.name), (p.pts[3] + p.pts[4]) / pbp.games]))
  return (
    <DataTable
      caption="Jugadores"
      rows={players}
      rowKey={(p) => p.name}
      initialSort={{ key: 'ppg', dir: 'desc' }}
      columns={[
        { key: 'n', label: '#', render: (p) => <span className="dorsal">{p.n ?? '–'}</span> },
        {
          key: 'name',
          label: 'Jugador',
          align: 'left',
          render: (p) => (
            <Link to={`/jugador/${teamId}/${encodeURIComponent(p.name)}`} className="player-link">
              {title(p.name)}
            </Link>
          ),
        },
        { key: 'gp', label: 'PJ' },
        { key: 'ppg', label: 'Pts/p', render: (p) => <b className="num">{one(p.ppg)}</b> },
        { key: 'pts', label: 'Pts', className: 'hide-sm' },
        { key: 't3', label: 'Triples', className: 'hide-sm' },
        { key: 't3pg', label: '3/p', render: (p) => one(p.t3pg) },
        { key: 'pfpg', label: 'Faltas/p', render: (p) => <span className={p.pfpg >= 3 ? 'warn-text' : ''}>{one(p.pfpg)}</span> },
        { key: 'high', label: 'Máx', className: 'hide-sm' },
        {
          key: 'recent',
          label: 'Últ. 3',
          render: (p) =>
            p.gp ? (
              <span className={p.recent - p.ppg >= 3 ? 'trend-up' : p.ppg - p.recent >= 3 ? 'trend-down' : ''}>
                {one(p.recent)}
                {p.recent - p.ppg >= 3 ? ' ▲' : p.ppg - p.recent >= 3 ? ' ▼' : ''}
              </span>
            ) : (
              '–'
            ),
        },
        ...(pbp?.games ? [{ key: 'q4', label: '4Q/p', className: 'hide-sm', value: (p) => q4.get(key(p.name)) ?? 0, render: (p) => one(q4.get(key(p.name)) ?? 0) }] : []),
      ]}
    />
  )
}

export default function Team({ teamId }) {
  const data = useData()
  const team = data.teamById.get(teamId)
  const isUs = teamId === data.us.id
  const summary = useMemo(() => teamSummary(data, teamId), [data, teamId])
  const players = useMemo(() => playerStats(data, teamId), [data, teamId])
  const row = standingRow(data, teamId)
  const ranks = useMemo(() => leagueRanks(data), [data])
  const pbp = usePbpProfile(data, teamId, summary.results)
  const next = upcoming(data, teamId)[0]

  if (!team) return <Empty>Equipo no encontrado.</Empty>
  const us = teamSummary(data, data.us.id)
  const h2h = isUs ? [] : headToHead(data, data.us.id, teamId)
  const common = isUs ? [] : commonOpponents(data, data.us.id, teamId)
  const facing = !isUs && upcoming(data, data.us.id).find((x) => x.oppId === teamId)
  const keys = insights(data, teamId, summary, players, pbp)

  return (
    <div className="stack">
      <header className={`team-head${isUs ? ' is-us' : ''}`}>
        {isUs && team.photo && <img className="team-photo" src={assetUrl(team.photo)} alt={`Foto del equipo ${team.name}`} />}
        <div className="team-head-main">
          <TeamLogo team={team} size={72} us={isUs} />
          <div>
            <span className="kicker">{isUs ? 'Nuestro equipo' : 'Informe del rival'}</span>
            <h1>{team.name}</h1>
            <p className="muted">
              {row ? `${row.pos}º de ${row.size} en el Grupo ${row.group}` : `Grupo ${team.group ?? '—'}`} · {summary.w}-{summary.l}
              {summary.streak && ` · Racha ${summary.streak}`}
            </p>
            <FormStrip results={summary.last5} />
          </div>
        </div>
        {facing && (
          <Link to={`/partido/${facing.id}`} className="facing">
            <Icon name="calendar" size={16} /> Jugamos {facing.date ? shortDate(facing.date) : 'pronto'}
            {facing.time && ` · ${facing.time}h`} (J{facing.jornada})
          </Link>
        )}
      </header>

      <div className="stats-row">
        <Stat label="Anotan" value={one(summary.ppg)} hint={`${ranks.attack.get(teamId) ?? '—'}º ataque de ${ranks.total}`} />
        <Stat label="Reciben" value={one(summary.oppg)} hint={`${ranks.defence.get(teamId) ?? '—'}º defensa de ${ranks.total}`} />
        <Stat label="Diferencia" value={signed(summary.margin)} hint="por partido" tone={summary.margin >= 0 ? 'win' : 'loss'} />
        <Stat label="Ajustados" value={`${summary.close.w}-${summary.close.l}`} hint="partidos por 5 o menos" />
      </div>

      {keys.length > 0 && (
        <Card title={isUs ? 'Claves del equipo' : 'Claves para el partido'}>
          <ul className="insights">
            {keys.map((k, i) => (
              <li key={i}>
                <Icon name={k.icon} />
                <p>{k.text}</p>
              </li>
            ))}
          </ul>
          {!pbp && !isUs && <p className="subtle">El jugada a jugada solo está disponible para partidos de equipos de nuestro grupo y de nuestros rivales.</p>}
        </Card>
      )}

      <Card title="Puntos por cuarto">
        <Legend
          items={
            isUs
              ? [
                  { name: 'A favor', color: 'var(--us)' },
                  { name: 'En contra', color: 'var(--rival)' },
                ]
              : [
                  { name: data.us.name, color: 'var(--us)' },
                  { name: team.name, color: 'var(--rival)' },
                ]
          }
        />
        <QuarterChart
          series={
            isUs
              ? [
                  { name: 'A favor', values: summary.qFor, color: 'var(--us)' },
                  { name: 'En contra', values: summary.qAgainst, color: 'var(--rival)' },
                ]
              : [
                  { name: data.us.name, values: us.qFor, color: 'var(--us)' },
                  { name: team.name, values: summary.qFor, color: 'var(--rival)' },
                ]
          }
        />
        <p className="subtle">{isUs ? 'Media de puntos anotados y recibidos en cada cuarto.' : 'Media de puntos anotados en cada cuarto por cada equipo.'}</p>
      </Card>

      <Card title="Jugadores" pad={false}>
        <PlayersTable teamId={teamId} players={players} pbp={pbp} />
        <p className="subtle table-note">
          Datos de las actas de liga (sin pretemporada). «Últ. 3»: media de los tres últimos partidos{pbp?.games ? '; «4Q/p»: puntos por partido en el último cuarto' : ''}.
        </p>
      </Card>

      {!isUs && (
        <div className="grid-2">
          <Card title="Precedentes">
            {h2h.length ? (
              <ul className="result-list">
                {h2h.map((x) => (
                  <li key={x.id}>
                    <Link to={`/partido/${x.id}`}>
                      <ResultChip won={x.won} /> <span className="num">{x.pf}–{x.pa}</span> <span className="subtle">J{x.jornada} · {shortDate(x.date)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No nos hemos enfrentado esta temporada.</Empty>
            )}
          </Card>
          <Card title="Rivales en común">
            {common.length ? (
              <DataTable
                compact
                caption="Rivales en común"
                rows={common}
                rowKey={(c) => c.oppId}
                columns={[
                  { key: 'oppName', label: 'Rival', align: 'left', render: (c) => <TeamTag data={data} id={c.oppId} name={c.oppName} size={20} /> },
                  { key: 'a', label: data.us.name, render: (c) => <span className={c.a >= 0 ? 'pos-diff' : 'neg-diff'}>{signed(c.a, 0)}</span> },
                  { key: 'b', label: team.name, render: (c) => <span className={c.b >= 0 ? 'pos-diff' : 'neg-diff'}>{signed(c.b, 0)}</span> },
                ]}
              />
            ) : (
              <Empty>No hay rivales en común todavía.</Empty>
            )}
          </Card>
        </div>
      )}

      <Card title="Resultados" action={next && <MoreLink to={`/partido/${next.id}`}>Próximo: {next.oppName}</MoreLink>}>
        <MarginChart results={summary.results} />
        <ul className="result-list">
          {[...summary.results].reverse().map((x) => (
            <li key={x.id}>
              <Link to={`/partido/${x.id}`}>
                <ResultChip won={x.won} />
                <span className="num">
                  {x.pf}–{x.pa}
                </span>
                <span>vs {x.oppName}</span>
                <span className="subtle">J{x.jornada}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
