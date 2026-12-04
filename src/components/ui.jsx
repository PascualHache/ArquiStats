import { useState } from 'react'
import { assetUrl } from '../lib/data.jsx'
import { Link } from '../lib/router.jsx'
import { Icon } from './Icon.jsx'

const initials = (name = '') =>
  name
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

export function TeamLogo({ team, name, size = 32, us = false }) {
  const src = assetUrl(team?.logo)
  const label = team?.name ?? name ?? ''
  return (
    <span className={`logo${us ? ' logo-us' : ''}`} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {src ? <img src={src} alt="" loading="lazy" width={size} height={size} /> : initials(label)}
    </span>
  )
}

// Team name with logo, linking to its page. `id` may be null for withdrawn teams.
export function TeamTag({ data, id, name, size = 28, link = true, className = '' }) {
  const team = id != null ? data.teamById.get(id) : null
  const us = id === data.us.id
  const content = (
    <>
      <TeamLogo team={team} name={name} size={size} us={us} />
      <span className="team-tag-name">{team?.name ?? name}</span>
    </>
  )
  const cls = `team-tag${us ? ' is-us' : ''} ${className}`
  if (!link || !team) return <span className={cls}>{content}</span>
  return (
    <Link to={us ? '/plantilla' : `/equipo/${id}`} className={cls}>
      {content}
    </Link>
  )
}

export function ResultChip({ won, size = 'md' }) {
  if (won == null) return null
  return (
    <span className={`chip chip-${won ? 'win' : 'loss'} chip-${size}`} title={won ? 'Victoria' : 'Derrota'}>
      {won ? 'V' : 'D'}
    </span>
  )
}

// `linked` is false when the strip sits inside another link (links can't nest).
export function FormStrip({ results, linked = true }) {
  if (!results.length) return <span className="subtle">Sin partidos</span>
  return (
    <span className="form-strip" aria-label={`Últimos resultados: ${results.map((r) => (r.won ? 'victoria' : 'derrota')).join(', ')}`}>
      {results.map((r) =>
        linked ? (
          <Link key={r.id} to={`/partido/${r.id}`} title={`${r.pf}-${r.pa} vs ${r.oppName}`}>
            <ResultChip won={r.won} size="sm" />
          </Link>
        ) : (
          <ResultChip key={r.id} won={r.won} size="sm" />
        ),
      )}
    </span>
  )
}

export function Card({ title, action, children, className = '', pad = true }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      <div className={pad ? 'card-body' : ''}>{children}</div>
    </section>
  )
}

export function Stat({ label, value, hint, tone }) {
  return (
    <div className={`stat${tone ? ` stat-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value num">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  )
}

export function MoreLink({ to, children }) {
  return (
    <Link to={to} className="more-link">
      {children} <Icon name="arrow" size={16} />
    </Link>
  )
}

export function PageHead({ kicker, title, children }) {
  return (
    <div className="page-head">
      {kicker && <span className="kicker">{kicker}</span>}
      <h1>{title}</h1>
      {children}
    </div>
  )
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'is-on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// Sortable table. columns: [{ key, label, render?, value?, align?, className? }]
export function DataTable({ columns, rows, initialSort, rowKey, rowClass, caption, compact }) {
  const [sort, setSort] = useState(initialSort ?? null)
  const sorted = sort
    ? [...rows].sort((a, b) => {
        const col = columns.find((c) => c.key === sort.key)
        const v = (r) => (col.value ? col.value(r) : r[col.key])
        const x = v(a)
        const y = v(b)
        const cmp = typeof x === 'string' ? x.localeCompare(y) : (x ?? -Infinity) - (y ?? -Infinity)
        return sort.dir === 'asc' ? cmp : -cmp
      })
    : rows
  const toggle = (k) =>
    setSort((s) => (s?.key === k ? { key: k, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key: k, dir: 'desc' }))

  return (
    <div className="table-wrap">
      <table className={`table${compact ? ' table-compact' : ''}`}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className={`${c.align === 'left' ? 'left' : ''} ${c.className ?? ''}`}
                aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
              >
                {c.sortable === false ? (
                  c.label
                ) : (
                  <button className="th-sort" onClick={() => toggle(c.key)}>
                    {c.label}
                    <span className="sort-mark" aria-hidden="true">
                      {sort?.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : ''}
                    </span>
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={rowKey(r)} className={rowClass?.(r) ?? ''}>
              {columns.map((c) => (
                <td key={c.key} className={`${c.align === 'left' ? 'left' : ''} ${c.className ?? ''}`}>
                  {c.render ? c.render(r, i) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>
}
