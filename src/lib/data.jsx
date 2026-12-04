// Loads the JSON produced by the scraper and builds lookup indexes used across the app.
import { createContext, useContext, useEffect, useState } from 'react'

export const key = (s = '') => s.replace(/\s+/g, ' ').trim().toLowerCase()
const url = (file) => `${import.meta.env.BASE_URL}data/${file}`

async function getJson(file) {
  const res = await fetch(url(file))
  if (!res.ok) throw new Error(`No se pudo cargar ${file}`)
  return res.json()
}

export const assetUrl = (file) => (file ? url(file) : null)

export async function loadPlayByPlay(id) {
  return getJson(`pbp/${id}.json`)
}

export async function loadData() {
  const [meta, teams, standings, games] = await Promise.all(
    ['meta.json', 'teams.json', 'standings.json', 'games.json'].map(getJson),
  )
  const teamById = new Map(teams.map((t) => [t.id, t]))
  const teamByName = new Map(teams.map((t) => [key(t.name), t]))
  const gameById = new Map(games.map((g) => [g.id, g]))
  // Games whose team isn't in the current team list (withdrawn teams) still need a display name.
  const gamesByTeam = new Map()
  for (const g of games) {
    for (const id of [g.homeId, g.awayId]) {
      if (id == null) continue
      if (!gamesByTeam.has(id)) gamesByTeam.set(id, [])
      gamesByTeam.get(id).push(g)
    }
  }
  return {
    meta,
    teams,
    standings,
    games,
    teamById,
    teamByName,
    gameById,
    gamesByTeam,
    us: teamById.get(meta.team.id),
  }
}

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const [state, setState] = useState({ data: null, error: null })
  useEffect(() => {
    loadData().then(
      (data) => setState({ data, error: null }),
      (error) => setState({ data: null, error }),
    )
  }, [])
  return <DataContext.Provider value={state}>{children}</DataContext.Provider>
}

export const useDataState = () => useContext(DataContext)
export const useData = () => useContext(DataContext).data
