// Scrapes the 2+1 league site and writes static JSON for the app into public/data.
// Usage: SCRAPER_USER=... SCRAPER_PASS=... npm run scrape
// Finished games and play-by-play files are cached in public/data and never fetched again.
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { createClient, pool } from './client.mjs'
import * as P from './parse.mjs'

const OUR_TEAM = process.env.TEAM_NAME ?? 'ArquiXXL'
const OUT = path.resolve('public/data')
const CONCURRENCY = 6
const PROBE_GAP = 25 // consecutive empty match ids before we stop looking for more

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
const readJson = async (file, fallback) => {
  try {
    return JSON.parse(await fs.readFile(path.join(OUT, file), 'utf8'))
  } catch {
    return fallback
  }
}
const writeJson = (file, data) => fs.writeFile(path.join(OUT, file), JSON.stringify(data))
const exists = (file) => fs.access(path.join(OUT, file)).then(() => true, () => false)

async function main() {
  const { SCRAPER_USER, SCRAPER_PASS } = process.env
  if (!SCRAPER_USER || !SCRAPER_PASS) throw new Error('Set SCRAPER_USER and SCRAPER_PASS')
  await fs.mkdir(path.join(OUT, 'pbp'), { recursive: true })
  await fs.mkdir(path.join(OUT, 'img'), { recursive: true })

  const client = createClient()
  await client.login(SCRAPER_USER, SCRAPER_PASS)
  log('logged in')

  const [meuEquip, standingsHtml, calendarHtml, mvpHtml, statsHtml, teamsHtml] = await Promise.all(
    ['meuequip', 'clasificacio', 'calendari', 'mvp', 'estadisticas', 'altresequips'].map((p) =>
      client.html(`lliga/${p}.php`),
    ),
  )
  const ownGroup = P.parseOwnGroupNumber(statsHtml)
  const standings = P.parseStandings(standingsHtml).map((g) => (g.own ? { ...g, group: ownGroup } : g))
  standings.sort((a, b) => a.group - b.group)
  const calendar = P.parseCalendar(calendarHtml)
  const mvps = P.parseMvp(mvpHtml)
  const nextGame = P.parseNextGame(meuEquip)
  log(`standings: ${standings.length} groups, calendar: ${calendar.length} rows, mvps: ${mvps.length}`)

  // ---------- Teams + rosters ----------
  const groupOf = new Map()
  for (const g of standings) for (const r of g.rows) groupOf.set(P.key(r.team), g.group)
  const options = P.parseTeamOptions(teamsHtml)
  const teams = await pool(options, CONCURRENCY, async (opt) => {
    const page = P.parseTeamPage(await client.html('lliga/altresequips.php', { Equipos: opt.id }))
    return { ...page, id: opt.id, name: opt.name, group: groupOf.get(P.key(opt.name)) ?? null }
  })
  const ourTeam = teams.find((t) => P.key(t.name) === P.key(OUR_TEAM))
  if (!ourTeam) throw new Error(`Team "${OUR_TEAM}" not found`)
  log(`teams: ${teams.length}, our team id ${ourTeam.id}`)

  // Logos (and our team photo) are huge PNG/JPEGs on the source site: store small WebP copies.
  await pool(teams, CONCURRENCY, async (t) => {
    t.logoFile = null
    if (t.logo) {
      const file = `img/logo-${t.id}.webp`
      if (!(await exists(file))) {
        try {
          const buf = await client.bytes(`lliga/${encodeURI(t.logo)}`)
          await sharp(buf).resize(128, 128, { fit: 'inside' }).webp({ quality: 85 }).toFile(path.join(OUT, file))
        } catch (err) {
          log(`logo ${t.name}: ${err.message}`)
        }
      }
      if (await exists(file)) t.logoFile = file
    }
  })
  if (ourTeam.photo) {
    const file = `img/team-${ourTeam.id}.webp`
    try {
      const buf = await client.bytes(`lliga/${encodeURI(ourTeam.photo)}`)
      await sharp(buf).resize(1400, 900, { fit: 'inside' }).webp({ quality: 80 }).toFile(path.join(OUT, file))
      ourTeam.photoFile = file
    } catch (err) {
      log(`team photo: ${err.message}`)
    }
  }

  // ---------- Games ----------
  const cached = new Map((await readJson('games.json', [])).map((g) => [g.id, g]))
  const known = new Set([...cached.keys(), ...calendar.map((c) => c.id).filter(Boolean)])
  const maxKnown = Math.max(0, ...known)
  const acta = async (id) => {
    const prev = cached.get(id)
    // Reuse finished games, but only their parsed fields: jornada/date/status are re-derived each run.
    if (prev?.box) {
      const { home, away, homeScore, awayScore, quarters, mvp, box } = prev
      return { id, home, away, homeScore, awayScore, quarters, mvp, box, status: 'final' }
    }
    return P.parseActa(await client.html(`lliga/actapartit.php?IdPartido=${id}`), id)
  }

  const games = new Map()
  const ids = Array.from({ length: maxKnown }, (_, i) => i + 1)
  for (const g of await pool(ids, CONCURRENCY, acta)) if (g) games.set(g.id, g)
  // Look past the highest known id until we hit a run of empty pages.
  for (let id = maxKnown + 1, empty = 0; empty < PROBE_GAP; id++) {
    const g = await acta(id)
    if (g) {
      games.set(id, g)
      empty = 0
    } else empty++
  }
  log(`games: ${games.size} (${[...games.values()].filter((g) => g.status === 'final').length} final)`)

  // ---------- Jornada / date / venue ----------
  for (const g of games.values()) {
    if (P.key(g.home) === P.key(g.away)) g.status = 'bye'
  }
  for (const c of calendar) {
    const g = c.id && games.get(c.id)
    if (!g) continue
    Object.assign(g, {
      jornada: c.jornada,
      jornadaRange: c.jornadaRange,
      date: c.date,
      time: c.time,
      venue: c.venue,
      intergroup: c.intergroup,
      source: 'calendar',
    })
    if (c.bye) g.status = 'bye'
    else if (c.postponed && g.status !== 'final') g.status = 'postponed'
  }
  // The calendar is the source of truth for our group: unplayed games of our group's teams that it
  // doesn't list are leftovers (e.g. rescheduled under a new id).
  const ownTeams = new Set(standings.find((s) => s.group === ownGroup)?.rows.map((r) => P.key(r.team)))
  const calendarIds = new Set(calendar.map((c) => c.id))
  for (const g of games.values()) {
    const ours = ownTeams.has(P.key(g.home)) || ownTeams.has(P.key(g.away))
    if (ours && g.status === 'scheduled' && !calendarIds.has(g.id)) g.status = 'stale'
  }
  // MVP list gives "Home-Away" + date for every game that already has an MVP.
  const byMvp = new Map()
  for (const g of games.values()) {
    if (g.mvp) byMvp.set(`${P.key(g.home)}-${P.key(g.away)}|${P.key(g.mvp.name)}`, g)
  }
  for (const m of mvps) {
    const g = byMvp.get(`${P.key(m.match)}|${P.key(m.name)}`)
    if (g && g.source !== 'calendar') Object.assign(g, { jornada: m.jornada, date: m.date, source: 'mvp' })
  }
  // Ids are created in blocks per jornada: infer the rest from the nearest anchored ids.
  const anchors = [...games.values()].filter((g) => g.source).sort((a, b) => a.id - b.id)
  for (const g of games.values()) {
    if (g.jornada != null) continue
    const near = anchors
      .map((a) => ({ j: a.jornada, d: Math.abs(a.id - g.id) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
    const votes = new Map()
    for (const n of near) votes.set(n.j, (votes.get(n.j) ?? 0) + 1)
    g.jornada = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    g.source = 'inferred'
  }

  // Intergroup games exist twice (one id in each group's block, home/away swapped).
  // Keep the best-sourced copy and flag the mirror as a duplicate.
  const rankSource = { calendar: 0, mvp: 1, inferred: 2 }
  const seen = new Map()
  const ordered = [...games.values()]
    .filter((g) => g.status !== 'bye')
    .sort((a, b) => rankSource[a.source] - rankSource[b.source] || a.id - b.id)
  for (const g of ordered) {
    const pair = [P.key(g.home), P.key(g.away)].sort().join('|')
    const score = g.status === 'final' ? [g.homeScore, g.awayScore].sort((a, b) => a - b).join('-') : `j${g.jornada}`
    const k = `${pair}|${score}`
    if (seen.has(k)) {
      g.status = 'duplicate'
      g.duplicateOf = seen.get(k)
    } else seen.set(k, g.id)
  }

  // ---------- Play by play for games around our group ----------
  const watch = new Set(standings.find((s) => s.group === ownGroup)?.rows.map((r) => P.key(r.team)))
  for (const c of calendar) {
    if (P.key(c.home) === P.key(OUR_TEAM)) watch.add(P.key(c.away))
    if (P.key(c.away) === P.key(OUR_TEAM)) watch.add(P.key(c.home))
  }
  const pbpTargets = [...games.values()].filter(
    (g) => g.status === 'final' && (watch.has(P.key(g.home)) || watch.has(P.key(g.away))),
  )
  let fetched = 0
  await pool(pbpTargets, CONCURRENCY, async (g) => {
    const file = `pbp/${g.id}.json`
    if (!(await exists(file))) {
      const events = P.parsePlayByPlay(await client.html(`lliga/playpartit.php?IdPartido=${g.id}`))
      await writeJson(file, events)
      fetched++
    }
    g.pbp = true
  })
  log(`play-by-play: ${pbpTargets.length} games (${fetched} new)`)

  // ---------- Write ----------
  const teamIdByName = new Map(teams.map((t) => [P.key(t.name), t.id]))
  const out = [...games.values()]
    .sort((a, b) => a.id - b.id)
    .map((g) => ({
      ...g,
      homeId: teamIdByName.get(P.key(g.home)) ?? null,
      awayId: teamIdByName.get(P.key(g.away)) ?? null,
    }))
  await writeJson('games.json', out)
  await writeJson(
    'teams.json',
    teams.map(({ id, name, group, logoFile, photoFile, roster }) => ({
      id,
      name,
      group,
      logo: logoFile,
      photo: photoFile ?? null,
      roster,
    })),
  )
  await writeJson('standings.json', standings.map(({ group, rows }) => ({ group, rows })))
  await writeJson('meta.json', {
    updatedAt: new Date().toISOString(),
    team: { id: ourTeam.id, name: ourTeam.name },
    group: ownGroup,
    nextGame,
  })
  log('done')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
