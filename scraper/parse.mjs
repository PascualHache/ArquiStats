// HTML parsers for the 2mes1.com league pages. Each returns plain JSON-friendly objects.
import * as cheerio from 'cheerio'

export const norm = (s = '') => s.replace(/\s+/g, ' ').trim()
export const key = (s = '') => norm(s).toLowerCase()
const int = (s) => {
  const n = parseInt(norm(s), 10)
  return Number.isNaN(n) ? null : n
}
// The site leaves stray "-->" markers and commented-out blocks around; drop real comments first.
const clean = (html) => html.replace(/<!--[\s\S]*?-->/g, '')

// "Dijous 29/10/2026" -> "2026-10-29"
function isoDate(text) {
  const m = norm(text).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null
}

// ---------- Classificació ----------
export function parseStandings(html) {
  const groups = []
  const chunks = clean(html).split(/CLASSIFICACI[ÓO] (DEL TEU GRUP|GRUP \d+)/)
  for (let i = 1; i < chunks.length; i += 2) {
    const label = chunks[i]
    const $ = cheerio.load(chunks[i + 1])
    const table = $('table.clasificacio-table').first()
    if (!table.length) continue
    const rows = table
      .find('tbody tr')
      .toArray()
      .map((tr) => {
        const td = $(tr).find('td')
        const [w, l] = norm(td.eq(3).text()).split('-').map(int)
        return {
          pos: int(td.eq(0).text()),
          team: norm(td.eq(1).text()),
          played: int(td.eq(2).text()),
          w,
          l,
          pts: int(td.eq(4).text()),
          pf: int(td.eq(5).text()),
          pa: int(td.eq(6).text()),
          diff: int(td.eq(7).text()),
          last5: td
            .eq(8)
            .find('.ball-indicator')
            .toArray()
            .map((b) => ($(b).hasClass('ball-win') ? 'W' : 'L')),
        }
      })
      .filter((r) => r.team)
    groups.push({ own: label === 'DEL TEU GRUP', group: int(label.replace(/\D/g, '')), rows })
  }
  return groups
}

// "ESTADÍSTIQUES GRUP 12" → 12
export function parseOwnGroupNumber(html) {
  const m = html.match(/ESTAD[ÍI]STIQUES GRUP (\d+)/)
  return m ? Number(m[1]) : null
}

// ---------- Calendari (own group, incl. intergroup games) ----------
export function parseCalendar(html) {
  const games = []
  const chunks = clean(html).split(/<strong>\s*JORNADA (\d+) \(([^)]*)\)\s*<\/strong>/)
  for (let i = 1; i < chunks.length; i += 3) {
    const jornada = Number(chunks[i])
    const range = norm(chunks[i + 1])
    const $ = cheerio.load(chunks[i + 2])
    $('table.partidos-basket tbody tr').each((_, tr) => {
      const td = $(tr).find('td')
      const teams = $(tr).find('td.equipo-nombre')
      const link = $(tr).find('a[href*="IdPartido="]').attr('href') ?? ''
      const id = int(link.split('IdPartido=')[1])
      const home = norm(teams.eq(0).text())
      const away = norm(teams.eq(1).text())
      if (!home) return
      const dateCell = td.toArray().find((c) => isoDate($(c).text()))
      const timeMatch = norm($(tr).text()).match(/(\d{1,2}:\d{2})h/)
      const scores = $(tr).find('.cuadro-resultado span').toArray().map((s) => norm($(s).text()))
      const info = norm(td.last().text())
      games.push({
        id,
        jornada,
        jornadaRange: range,
        date: dateCell ? isoDate($(dateCell).text()) : null,
        time: timeMatch ? timeMatch[1] : null,
        venue: dateCell ? norm(td.eq(2).text()) || null : null,
        home,
        away,
        homeScore: scores.length === 3 ? int(scores[0]) : null,
        awayScore: scores.length === 3 ? int(scores[2]) : null,
        bye: info.toUpperCase().includes('DESCANSA') || home === away,
        postponed: /AJORNAT/i.test(info),
        intergroup: /INTERGRUP/i.test(info),
        info,
      })
    })
  }
  return games
}

// ---------- Acta del partit ----------
export function parseActa(html, id) {
  const $ = cheerio.load(clean(html))
  const board = $('table.tabla-marcador')
  const periods = board
    .find('thead th')
    .toArray()
    .map((th) => norm($(th).text()))
    .slice(1)
  const lines = board
    .find('tbody tr')
    .toArray()
    .map((tr) => {
      const td = $(tr).find('td')
      const cells = td.toArray().slice(1).map((c) => int($(c).text()))
      return { team: norm(td.eq(0).text()), cells }
    })
  if (lines.length < 2 || !lines[0].team) return null

  const finalIdx = periods.indexOf('F')
  const split = (cells) => ({
    quarters: cells.slice(0, finalIdx === -1 ? cells.length - 1 : finalIdx),
    total: cells[finalIdx === -1 ? cells.length - 1 : finalIdx],
  })
  const home = split(lines[0].cells)
  const away = split(lines[1].cells)

  const boxes = $('table.meuequip-table')
    .toArray()
    .map((t) =>
      $(t)
        .find('tbody tr')
        .toArray()
        .map((tr) => {
          const td = $(tr).find('td')
          return {
            n: int(td.eq(0).text()),
            name: norm(td.eq(1).text()),
            pts: int(td.eq(2).text()) ?? 0,
            t3: int(td.eq(3).text()) ?? 0,
            pf: int(td.eq(4).text()) ?? 0,
          }
        })
        .filter((p) => p.name),
    )

  const mvpText = norm($('h6')
    .toArray()
    .map((h) => $(h).text())
    .find((t) => t.includes('MVP:')) ?? '')
  const mvp = mvpText.match(/MVP:\s*(\d+)-(.+?)\s*\((.+)\)/)

  const final = home.total != null && away.total != null
  return {
    id,
    home: lines[0].team,
    away: lines[1].team,
    homeScore: final ? home.total : null,
    awayScore: final ? away.total : null,
    quarters: final ? { home: home.quarters, away: away.quarters, labels: periods.filter((p) => p !== 'F') } : null,
    mvp: mvp ? { n: Number(mvp[1]), name: norm(mvp[2]), team: norm(mvp[3]) } : null,
    box: final ? { home: boxes[0] ?? [], away: boxes[1] ?? [] } : null,
    status: final ? 'final' : 'scheduled',
  }
}

// ---------- Play by play ----------
// Returns chronological events: [period, clock, side(1|2), dorsal, name, type, homeScore, awayScore]
// The page lists newest first and the clock counts down.
export function parsePlayByPlay(html) {
  const $ = cheerio.load(clean(html))
  const events = $('.acb-event-row')
    .toArray()
    .map((row) => {
      const r = $(row)
      const card = r.find('.acb-card')
      const side = card.hasClass('equipo1') ? 1 : card.hasClass('equipo2') ? 2 : 0
      const who = norm(card.find('.acb-name').text())
      const m = who.match(/^(\d+)\s*-\s*(.+)$/)
      const desc = card.find('.acb-desc').clone()
      desc.find('.acb-stats').remove()
      const badge = norm(card.find('.acb-badge').text())
      const type = { '+1': 'FT', '+2': '2P', '+3': '3P', FP: 'PF' }[badge] ?? norm(desc.text())
      return [
        norm(r.find('.acb-period').text()),
        norm(r.find('.acb-clock').text()),
        side,
        m ? Number(m[1]) : null,
        m ? norm(m[2]) : who,
        type,
        int(r.find('.score-eq1').text()),
        int(r.find('.score-eq2').text()),
      ]
    })
  return events.reverse()
}

// ---------- Equips (Meu equip / Altres equips) ----------
export function parseTeamOptions(html) {
  const $ = cheerio.load(html)
  return $('select[name="Equipos"] option')
    .toArray()
    .map((o) => ({ id: int($(o).attr('value')), name: norm($(o).text()) }))
    .filter((t) => t.id)
}

export function parseTeamPage(html) {
  const $ = cheerio.load(clean(html))
  const h4 = $('h4')
    .toArray()
    .find((h) => $(h).find('img.logo-ajustado').length)
  const logo = h4 ? $(h4).find('img').attr('src') : null
  const photo = $('.equip-container img').attr('src') ?? null
  const roster = $('table.meuequip-table tbody tr')
    .toArray()
    .map((tr) => {
      const td = $(tr).find('td')
      // Some pages have a photo column first, some don't: anchor on the dorsal cell.
      const d = td.toArray().findIndex((c) => $(c).find('.dorsal-circulo').length || $(c).attr('data-label') === 'Dorsal')
      const at = (k) => norm(td.eq(d + k).text())
      return {
        n: int(at(0)),
        name: at(1),
        gp: int(at(2)) ?? 0,
        pts: int(at(3)) ?? 0,
        t3: int(at(4)) ?? 0,
      }
    })
    .filter((p) => p.name)
  return {
    name: h4 ? norm($(h4).text()) : null,
    logo: logo && !logo.includes('sinescudo') ? logo : null,
    photo,
    roster,
  }
}

// Meu equip: "Proper Partit" block
export function parseNextGame(html) {
  const $ = cheerio.load(html)
  const lines = $('p#jornada')
    .toArray()
    .map((p) => norm($(p).text()))
  const i = lines.findIndex((l) => l.startsWith('Proper Partit'))
  if (i === -1) return null
  const [when, match, venue] = lines.slice(i + 1)
  const m = (when ?? '').match(/(\d{1,2}\/\d{1,2}\/\d{4})-(\d{1,2}:\d{2})/)
  return {
    date: m ? isoDate(m[1]) : null,
    time: m ? m[2] : null,
    match: match ?? null,
    venue: venue ? venue.replace(/^Pista:\s*/, '') : null,
  }
}

// ---------- MVP per jornada ----------
export function parseMvp(html) {
  const out = []
  const chunks = clean(html).split(/<strong>\s*JORNADA (\d+)\s*<\/strong>/)
  for (let i = 1; i < chunks.length; i += 2) {
    const jornada = Number(chunks[i])
    const $ = cheerio.load(chunks[i + 1])
    $('table.meuequip-table').first().find('tbody tr').each((_, tr) => {
      const td = $(tr).find('td')
      out.push({
        jornada,
        n: int(td.eq(1).text()),
        name: norm(td.eq(2).text()),
        team: norm(td.eq(3).text()),
        date: isoDate(td.eq(4).text()),
        match: norm(td.eq(5).text()),
      })
    })
  }
  return out
}
