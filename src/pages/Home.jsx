import { useData } from '../lib/data.jsx'
import { teamSummary, upcoming, results, playerStats, headToHead, leagueRanks, standingRow } from '../lib/stats.js'
import { shortDate, relativeDay, one, signed, title } from '../lib/format.js'
import { Link } from '../lib/router.jsx'
import { Card, Stat, TeamTag, TeamLogo, FormStrip, ResultChip, MoreLink, Empty } from '../components/ui.jsx'
import { MarginChart, HBars } from '../components/charts.jsx'
import { Icon } from '../components/Icon.jsx'

function NextGame({ data, game }) {
  const us = data.us.id
  const opp = game.oppId
  const sUs = teamSummary(data, us)
  const sOpp = teamSummary(data, opp)
  const rowOpp = standingRow(data, opp)
  const h2h = headToHead(data, us, opp)
  const ranks = leagueRanks(data)
  const oppPlayers = playerStats(data, opp).filter((p) => p.gp >= 2).slice(0, 3)
  const g = game.game

  return (
    <section className="hero">
      <div className="hero-top">
        <span className="kicker">
          Próximo partido · Jornada {g.jornada}
          {g.intergroup ? ' · Intergrupos' : ''}
        </span>
        <span className="hero-when">
          <Icon name="clock" size={16} />
          {shortDate(g.date)}
          {g.time && ` · ${g.time}h`}
          {g.date && <b> ({relativeDay(g.date)})</b>}
          {g.venue && (
            <>
              <Icon name="pin" size={16} />
              {g.venue}
            </>
          )}
        </span>
      </div>
      <div className="matchup">
        <div className="matchup-team">
          <TeamLogo team={data.us} size={64} us />
          <span className="matchup-name">{data.us.name}</span>
          <span className="subtle">{game.home ? 'Local' : 'Visitante'}</span>
        </div>
        <span className="matchup-vs">vs</span>
        <div className="matchup-team">
          <TeamLogo team={data.teamById.get(opp)} name={game.oppName} size={64} />
          <span className="matchup-name">{game.oppName}</span>
          <span className="subtle">{game.home ? 'Visitante' : 'Local'}</span>
        </div>
      </div>

      <div className="compare">
        <div className="compare-head">
          <span className="c-us">{data.us.name}</span>
          <span />
          <span className="c-rival">{game.oppName}</span>
        </div>
        {[
          ['Balance', `${sUs.w}-${sUs.l}`, `${sOpp.w}-${sOpp.l}`],
          ['Puntos a favor', one(sUs.ppg), one(sOpp.ppg), sUs.ppg - sOpp.ppg],
          ['Puntos en contra', one(sUs.oppg), one(sOpp.oppg), sOpp.oppg - sUs.oppg],
          ['Diferencia media', signed(sUs.margin), signed(sOpp.margin), sUs.margin - sOpp.margin],
          ['Ataque en la liga', `${ranks.attack.get(us)}º`, `${ranks.attack.get(opp) ?? '—'}º`],
          ['Defensa en la liga', `${ranks.defence.get(us)}º`, `${ranks.defence.get(opp) ?? '—'}º`],
        ].map(([label, a, b, edge]) => (
          <div className="compare-row" key={label}>
            <span className={`num ${edge > 0 ? 'edge' : ''}`}>{a}</span>
            <span className="compare-label">{label}</span>
            <span className={`num ${edge < 0 ? 'edge' : ''}`}>{b}</span>
          </div>
        ))}
        <div className="compare-row">
          <span>
            <FormStrip results={sUs.last5} />
          </span>
          <span className="compare-label">Últimos 5</span>
          <span>
            <FormStrip results={sOpp.last5} />
          </span>
        </div>
      </div>

      <div className="hero-foot">
        <div>
          <h3>A vigilar</h3>
          <ul className="watch-list">
            {oppPlayers.map((p) => (
              <li key={p.name}>
                <span className="dorsal">{p.n ?? '–'}</span>
                <span>{title(p.name)}</span>
                <span className="num">{one(p.ppg)}</span>
                <span className="subtle">pts/p</span>
              </li>
            ))}
            {!oppPlayers.length && <li className="subtle">Sin datos suficientes</li>}
          </ul>
        </div>
        <div>
          <h3>Precedentes</h3>
          {h2h.length ? (
            <ul className="h2h-list">
              {h2h.map((x) => (
                <li key={x.id}>
                  <Link to={`/partido/${x.id}`}>
                    <ResultChip won={x.won} size="sm" /> J{x.jornada} · {x.pf}–{x.pa}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="subtle">Primer enfrentamiento esta temporada{rowOpp ? ` · ${rowOpp.pos}º del Grupo ${rowOpp.group}` : ''}</p>
          )}
        </div>
      </div>
      {data.teamById.get(opp) && (
        <Link to={`/equipo/${opp}`} className="btn btn-primary">
          Ver informe completo del rival <Icon name="arrow" size={16} />
        </Link>
      )}
    </section>
  )
}

function LastGame({ data, game }) {
  const players = [...game.boxFor].sort((a, b) => b.pts - a.pts).slice(0, 3)
  return (
    <Card title="Último partido" action={<MoreLink to={`/partido/${game.id}`}>Acta</MoreLink>}>
      <div className="last-game">
        <ResultChip won={game.won} />
        <span className="last-score num">
          {game.pf}–{game.pa}
        </span>
        <span className="muted">
          vs <TeamTag data={data} id={game.oppId} name={game.oppName} size={22} />
        </span>
      </div>
      <p className="subtle">
        Jornada {game.jornada} · {shortDate(game.date)}
      </p>
      {game.qFor && (
        <div className="mini-quarters">
          {game.qFor.map((q, i) => (
            <span key={i} className={q > game.qAgainst[i] ? 'won' : q < game.qAgainst[i] ? 'lost' : ''}>
              <small>{i + 1}Q</small>
              <b className="num">
                {q}–{game.qAgainst[i]}
              </b>
            </span>
          ))}
        </div>
      )}
      <ul className="top-lines">
        {players.map((p) => (
          <li key={p.name}>
            <span>{title(p.name)}</span>
            <span className="num">{p.pts}</span>
            <span className="subtle">pts{p.t3 ? ` · ${p.t3} triples` : ''}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export default function Home() {
  const data = useData()
  const us = data.us.id
  const summary = teamSummary(data, us)
  const next = upcoming(data, us)[0]
  const last = results(data, us).at(-1)
  const row = standingRow(data, us)
  const players = playerStats(data, us).filter((p) => p.gp > 0)

  return (
    <div className="stack">
      {next ? <NextGame data={data} game={next} /> : <Card title="Próximo partido"><Empty>No hay partidos programados.</Empty></Card>}

      <div className="stats-row">
        <Stat label="Posición" value={row ? `${row.pos}º` : '—'} hint={row ? `de ${row.size} · Grupo ${row.group}` : ''} />
        <Stat label="Balance" value={`${summary.w}-${summary.l}`} hint={row ? `${row.pts} puntos` : ''} />
        <Stat label="Anotamos" value={one(summary.ppg)} hint="puntos por partido" />
        <Stat label="Recibimos" value={one(summary.oppg)} hint="puntos por partido" />
        <Stat
          label="Racha"
          value={summary.streak || '—'}
          hint={summary.streak.startsWith('V') ? 'victorias seguidas' : 'derrotas seguidas'}
          tone={summary.streak.startsWith('V') ? 'win' : 'loss'}
        />
      </div>

      <div className="grid-2">
        {last && <LastGame data={data} game={last} />}
        <Card title="Anotadores" action={<MoreLink to="/plantilla">Plantilla</MoreLink>}>
          <HBars
            rows={players.slice(0, 6).map((p) => ({
              key: p.name,
              label: title(p.name),
              value: p.ppg,
              hint: `${p.pts} puntos en ${p.gp} partidos`,
            }))}
          />
          <p className="subtle">Puntos por partido</p>
        </Card>
      </div>

      <Card title="Temporada partido a partido" action={<MoreLink to="/calendario">Calendario</MoreLink>}>
        <p className="muted chart-intro">
          Diferencia final de cada partido. Verde, victoria; rojo, derrota. En partidos ajustados (5 puntos o menos) vamos{' '}
          <b>
            {summary.close.w}-{summary.close.l}
          </b>
          .
        </p>
        <MarginChart results={summary.results} />
      </Card>
    </div>
  )
}
