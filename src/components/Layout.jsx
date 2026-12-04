import { useEffect, useState } from 'react'
import { Link } from '../lib/router.jsx'
import { useData } from '../lib/data.jsx'
import { updatedLabel } from '../lib/format.js'
import { Icon } from './Icon.jsx'

const NAV = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/calendario', label: 'Calendario', icon: 'calendar' },
  { to: '/clasificacion', label: 'Clasificación', icon: 'table' },
  { to: '/plantilla', label: 'Plantilla', icon: 'users' },
  { to: '/rivales', label: 'Rivales', icon: 'target' },
  { to: '/lideres', label: 'Líderes', icon: 'trophy' },
]

const THEMES = ['auto', 'light', 'dark']
const THEME_LABEL = { auto: 'Tema automático', light: 'Tema claro', dark: 'Tema oscuro' }

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('theme') ?? 'auto'
    } catch {
      return 'auto'
    }
  })
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'auto') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Storage can be blocked; the theme still applies for this visit.
    }
  }, [theme])
  return [theme, () => setTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length])]
}

export function Layout({ path, children }) {
  const data = useData()
  const [theme, cycleTheme] = useTheme()
  const active = (to) => (to === '/' ? path === '/' : path.startsWith(to))

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" aria-label="ArquiStats, inicio">
            <span className="brand-ball" aria-hidden="true" />
            <span className="brand-name">
              Arqui<b>Stats</b>
            </span>
          </Link>
          {data && (
            <span className="brand-team">
              {data.us.name} · Grupo {data.meta.group}
            </span>
          )}
          <button className="icon-btn" onClick={cycleTheme} aria-label={THEME_LABEL[theme]} title={THEME_LABEL[theme]}>
            <Icon name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'contrast'} />
          </button>
        </div>
        <nav className="nav" aria-label="Secciones">
          <div className="nav-inner">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className={`nav-link${active(n.to) ? ' is-active' : ''}`} aria-current={active(n.to) ? 'page' : undefined}>
                <Icon name={n.icon} />
                <span>{n.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      </header>
      <main className="page">{children}</main>
      <footer className="footer">
        {data && <span>Datos actualizados el {updatedLabel(data.meta.updatedAt)}</span>}
        <span>
          Fuente: <a href="https://www.2mes1.com/web2019/login_esp.php">Lliga 2+1</a>
        </span>
      </footer>
    </div>
  )
}
