// Derived statistics. Everything is computed from finished games of the regular season
// (jornada >= 1); jornada 0 is preseason.
import { key } from './data.jsx'

// Games that are not real fixtures: byes, mirrored intergroup copies and leftovers.
export const HIDDEN = new Set(['bye', 'stale', 'duplicate'])
export const isSeason = (g) => g.jornada >= 1
export const isFinal = (g) => g.status === 'final'
const sum = (a) => a.reduce((s, x) => s + x, 0)
const avg = (a) => (a.length ? sum(a) / a.length : 0)
const byOrder = (a, b) => (a.jornada ?? 99) - (b.jornada ?? 99) || (a.date ?? '').localeCompare(b.date ?? '') || a.id - b.id

// The team's row in the official standings, plus its group.
export function standingRow(data, teamId) {
  const name = key(data.teamById.get(teamId)?.name)
  for (const s of data.standings) {
    const row = s.rows.find((r) => key(r.team) === name)
    if (row) return { ...row, group: s.group, size: s.rows.length }
  }
  return null
}

export function teamName(data, id, fallback) {
  return data.teamById.get(id)?.name ?? fallback ?? '—'
}

// A game seen from one team's side.
export function perspective(g, teamId) {
  const home = g.homeId === teamId
  const pf = home ? g.homeScore : g.awayScore
  const pa = home ? g.awayScore : g.homeScore
  return {
    game: g,
    id: g.id,
    jornada: g.jornada,
    date: g.date,
    home,
    oppId: home ? g.awayId : g.homeId,
    oppName: home ? g.away : g.home,
    pf,
    pa,
    margin: pf != null && pa != null ? pf - pa : null,
    won: pf != null && pa != null ? pf > pa : null,
    qFor: g.quarters ? (home ? g.quarters.home : g.quarters.away) : null,
    qAgainst: g.quarters ? (home ? g.quarters.away : g.quarters.home) : null,
    boxFor: g.box ? (home ? g.box.home : g.box.away) : [],
    boxAgainst: g.box ? (home ? g.box.away : g.box.home) : [],
  }
}

export function teamGames(data, teamId, { season = true } = {}) {
  return (data.gamesByTeam.get(teamId) ?? [])
    .filter((g) => !HIDDEN.has(g.status) && (!season || isSeason(g)))
    .sort(byOrder)
}

export function results(data, teamId) {
  return teamGames(data, teamId).filter(isFinal).map((g) => perspective(g, teamId))
}

export function upcoming(data, teamId) {
  return teamGames(data, teamId)
    .filter((g) => g.status === 'scheduled' || g.status === 'postponed')
    .map((g) => perspective(g, teamId))
}

export function teamSummary(data, teamId) {
  const r = results(data, teamId)
  const w = r.filter((x) => x.won).length
  let streak = ''
  for (let i = r.length - 1; i >= 0; i--) {
    const c = r[i].won ? 'V' : 'D'
    if (!streak) streak = c
    if (streak[0] !== c) break
    streak = c + (Number(streak.slice(1) || 0) + 1)
  }
  const quarters = r.filter((x) => x.qFor?.length >= 4)
  const qAvg = (side) => [0, 1, 2, 3].map((i) => avg(quarters.map((x) => x[side][i] ?? 0)))
  const close = r.filter((x) => Math.abs(x.margin) <= 5)
  const sorted = [...r].sort((a, b) => b.margin - a.margin)
  return {
    gp: r.length,
    w,
    l: r.length - w,
    ppg: avg(r.map((x) => x.pf)),
    oppg: avg(r.map((x) => x.pa)),
    margin: avg(r.map((x) => x.margin)),
    streak,
    last5: r.slice(-5),
    qFor: qAvg('qFor'),
    qAgainst: qAvg('qAgainst'),
    close: { w: close.filter((x) => x.won).length, l: close.filter((x) => !x.won).length },
    bestWin: sorted[0]?.won ? sorted[0] : null,
    worstLoss: sorted.at(-1)?.won === false ? sorted.at(-1) : null,
    results: r,
  }
}

// Player aggregates from box scores, merged with the official roster (players with no games).
export function playerStats(data, teamId) {
  const players = new Map()
  const get = (name, n) => {
    const k = key(name)
    if (!players.has(k)) players.set(k, { name, n, gp: 0, pts: 0, t3: 0, pf: 0, high: 0, log: [] })
    const p = players.get(k)
    if (n != null) p.n = n
    return p
  }
  const r = results(data, teamId)
  for (const x of r) {
    for (const line of x.boxFor) {
      const p = get(line.name, line.n)
      p.gp++
      p.pts += line.pts
      p.t3 += line.t3
      p.pf += line.pf
      p.high = Math.max(p.high, line.pts)
      p.log.push({ id: x.id, jornada: x.jornada, oppName: x.oppName, won: x.won, pts: line.pts, t3: line.t3, pf: line.pf })
    }
  }
  for (const rp of data.teamById.get(teamId)?.roster ?? []) get(rp.name, rp.n)
  const teamPts = sum(r.map((x) => x.pf)) || 1
  return [...players.values()]
    .map((p) => ({
      ...p,
      ppg: p.gp ? p.pts / p.gp : 0,
      t3pg: p.gp ? p.t3 / p.gp : 0,
      pfpg: p.gp ? p.pf / p.gp : 0,
      share: p.pts / teamPts,
      // Last 3 games vs season average: who is hot right now.
      recent: p.log.length ? avg(p.log.slice(-3).map((l) => l.pts)) : 0,
    }))
    .sort((a, b) => b.ppg - a.ppg || b.gp - a.gp)
}

// Offence / defence rank of every team across the whole league (1 = best).
export function leagueRanks(data) {
  const rows = data.teams
    .map((t) => ({ id: t.id, ...teamSummary(data, t.id) }))
    .filter((t) => t.gp > 0)
  const rank = (field, desc) => {
    const sorted = [...rows].sort((a, b) => (desc ? b[field] - a[field] : a[field] - b[field]))
    return new Map(sorted.map((t, i) => [t.id, i + 1]))
  }
  return { total: rows.length, attack: rank('ppg', true), defence: rank('oppg', false), margin: rank('margin', true) }
}

export function headToHead(data, a, b) {
  return results(data, a).filter((x) => x.oppId === b)
}

// Opponents both teams have faced, with each team's average margin against them.
export function commonOpponents(data, a, b) {
  const ra = results(data, a)
  const rb = results(data, b)
  const opps = new Set(ra.map((x) => x.oppId).filter((id) => id !== b))
  const out = []
  for (const id of opps) {
    const ga = ra.filter((x) => x.oppId === id)
    const gb = rb.filter((x) => x.oppId === id)
    if (!gb.length) continue
    out.push({
      oppId: id,
      oppName: ga[0].oppName,
      a: avg(ga.map((x) => x.margin)),
      b: avg(gb.map((x) => x.margin)),
      aGames: ga,
      bGames: gb,
    })
  }
  return out.sort((x, y) => y.a - y.b - (x.a - x.b))
}

// Points per jornada and position evolution inside a group (2 points per win, 1 per loss).
export function groupProgress(data, group) {
  const rows = data.standings.find((s) => s.group === group)?.rows ?? []
  const ids = rows.map((r) => data.teamByName.get(key(r.team))?.id).filter(Boolean)
  const maxJ = Math.max(0, ...data.games.filter((g) => isFinal(g) && isSeason(g) && g.source === 'calendar').map((g) => g.jornada))
  const series = new Map(ids.map((id) => [id, []]))
  for (let j = 1; j <= maxJ; j++) {
    const table = ids.map((id) => {
      const r = results(data, id).filter((x) => x.jornada <= j)
      const w = r.filter((x) => x.won).length
      return { id, pts: w * 2 + (r.length - w), diff: sum(r.map((x) => x.margin)), gp: r.length }
    })
    table.sort((a, b) => b.pts - a.pts || b.diff - a.diff)
    table.forEach((t, i) => series.get(t.id).push({ jornada: j, pos: i + 1, pts: t.pts }))
  }
  return { ids, maxJ, series }
}

// ---------- Play by play ----------
const PTS = { FT: 1, '2P': 2, '3P': 3 }
export const eventPoints = (type) => PTS[type] ?? 0
const QUARTER_MIN = 12
const clockSecs = (c) => {
  const [m, s] = c.split(':').map(Number)
  return m * 60 + s
}
export const quarterIndex = (p) => {
  const n = parseInt(p, 10)
  return Number.isNaN(n) ? 4 : n - 1
}
// Elapsed minutes, assuming the clock counts down from QUARTER_MIN.
export const elapsed = (period, clock) =>
  quarterIndex(period) * QUARTER_MIN + Math.max(0, QUARTER_MIN - clockSecs(clock) / 60)

export function analysePlayByPlay(events) {
  let run = { side: 0, pts: 0, from: null }
  const best = { 1: { pts: 0 }, 2: { pts: 0 } }
  let leadChanges = 0
  let ties = 0
  let lastLeader = 0
  const maxLead = { 1: 0, 2: 0 }
  for (const e of events) {
    const [period, clock, side, , , type, s1, s2] = e
    const p = eventPoints(type)
    if (!p || !side) continue
    if (run.side === side) run.pts += p
    else run = { side, pts: p, from: [period, clock, s1 - (side === 1 ? p : 0), s2 - (side === 2 ? p : 0)] }
    if (run.pts > best[side].pts) best[side] = { ...run, to: [period, clock, s1, s2] }
    const leader = s1 > s2 ? 1 : s2 > s1 ? 2 : 0
    if (leader === 0) ties++
    else if (lastLeader && leader !== lastLeader) leadChanges++
    if (leader) lastLeader = leader
    maxLead[1] = Math.max(maxLead[1], s1 - s2)
    maxLead[2] = Math.max(maxLead[2], s2 - s1)
  }
  return { bestRun: best, leadChanges, ties, maxLead }
}

// Per-player points by quarter and fouls by quarter for one side.
export function playerQuarterSplits(events, side) {
  const map = new Map()
  for (const [period, , s, n, name, type] of events) {
    if (s !== side) continue
    const k = key(name)
    if (!map.has(k)) map.set(k, { n, name, pts: [0, 0, 0, 0, 0], pf: [0, 0, 0, 0, 0] })
    const q = Math.min(quarterIndex(period), 4)
    const p = map.get(k)
    if (type === 'PF') p.pf[q]++
    else p.pts[q] += eventPoints(type)
  }
  return [...map.values()]
}
