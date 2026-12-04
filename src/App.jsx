import { DataProvider, useDataState } from './lib/data.jsx'
import { useRoute, match } from './lib/router.jsx'
import { Layout } from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Calendar from './pages/Calendar.jsx'
import Standings from './pages/Standings.jsx'
import Team from './pages/Team.jsx'
import Rivals from './pages/Rivals.jsx'
import Game from './pages/Game.jsx'
import Player from './pages/Player.jsx'
import Leaders from './pages/Leaders.jsx'

const ROUTES = [
  ['/', () => <Home />],
  ['/calendario', () => <Calendar />],
  ['/clasificacion', () => <Standings />],
  ['/plantilla', (_, data) => <Team key={data.us.id} teamId={data.us.id} />],
  ['/rivales', () => <Rivals />],
  ['/lideres', () => <Leaders />],
  ['/equipo/:id', (p) => <Team key={p.id} teamId={Number(p.id)} />],
  ['/partido/:id', (p) => <Game key={p.id} id={p.id} />],
  ['/jugador/:team/:name', (p) => <Player key={p.team + p.name} teamId={p.team} name={p.name} />],
]

function Routes({ path }) {
  const { data, error } = useDataState()
  if (error) return <p className="empty">No se han podido cargar los datos. {error.message}</p>
  if (!data) return <div className="loading" aria-label="Cargando" />
  for (const [pattern, render] of ROUTES) {
    const params = match(pattern, path)
    if (params) return render(params, data)
  }
  return <p className="empty">Página no encontrada.</p>
}

export default function App() {
  const path = useRoute()
  return (
    <DataProvider>
      <Layout path={path}>
        <Routes path={path} />
      </Layout>
    </DataProvider>
  )
}
