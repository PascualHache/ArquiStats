// Hand-rolled SVG charts. Every chart measures its container so text stays at real pixel
// sizes on phones, and every chart has a hover/tap tooltip.
import { useLayoutEffect, useRef, useState } from 'react'
import { elapsed, eventPoints } from '../lib/stats.js'
import { title, one } from '../lib/format.js'

function useWidth(fallback = 600) {
  const ref = useRef(null)
  const [width, setWidth] = useState(fallback)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(Math.max(260, Math.round(el.clientWidth)))
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

function niceTicks(min, max, count = 4) {
  const span = max - min || 1
  const step0 = span / count
  const mag = 10 ** Math.floor(Math.log10(step0))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= step0)
  const out = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100)
  return out
}

function Tooltip({ tip, width }) {
  if (!tip) return null
  const left = Math.min(Math.max(tip.x, 90), width - 90)
  return (
    <div className="chart-tip" style={{ left, top: tip.y }} role="status">
      {tip.content}
    </div>
  )
}

// ---------- Margin per game (diverging bars, win/loss) ----------
export function MarginChart({ results, height = 220 }) {
  const [ref, width] = useWidth()
  const [tip, setTip] = useState(null)
  const pad = { t: 16, r: 8, b: 28, l: 34 }
  const max = Math.max(10, ...results.map((r) => Math.abs(r.margin)))
  const ticks = niceTicks(-max, max, 4)
  const lo = Math.min(...ticks, -max)
  const hi = Math.max(...ticks, max)
  const iw = width - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const y = (v) => pad.t + ((hi - v) / (hi - lo)) * ih
  const slot = iw / Math.max(results.length, 1)
  const bw = Math.min(28, slot - 6)

  return (
    <div className="chart" ref={ref} onMouseLeave={() => setTip(null)}>
      <svg width={width} height={height} role="img" aria-label="Diferencia de puntos por partido">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis-zero' : 'grid'} />
            <text x={pad.l - 6} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">
              {t > 0 ? `+${t}` : t}
            </text>
          </g>
        ))}
        {results.map((r, i) => {
          const cx = pad.l + slot * i + slot / 2
          const top = y(Math.max(r.margin, 0))
          const h = Math.max(2, Math.abs(y(r.margin) - y(0)))
          const show = () =>
            setTip({
              x: cx,
              y: Math.min(top, y(0)) - 8,
              content: (
                <>
                  <strong>
                    J{r.jornada} · {r.won ? 'Victoria' : 'Derrota'}
                  </strong>
                  <span>
                    {r.pf}–{r.pa} vs {r.oppName}
                  </span>
                </>
              ),
            })
          return (
            <g key={r.id} onMouseEnter={show} onClick={show} className="hit">
              <rect x={cx - slot / 2} y={pad.t} width={slot} height={ih} fill="transparent" />
              <path d={barPath(cx - bw / 2, top, bw, h, r.margin >= 0)} className={r.won ? 'mark-win' : 'mark-loss'} />
              <text x={cx} y={height - 8} className="tick" textAnchor="middle">
                J{r.jornada}
              </text>
            </g>
          )
        })}
      </svg>
      <Tooltip tip={tip} width={width} />
    </div>
  )
}

// Bar with 4px rounded data end (top for positive, bottom for negative).
function barPath(x, y, w, h, up) {
  const r = Math.min(4, w / 2, h)
  if (up)
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
  return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`
}

// ---------- Position evolution (emphasis: highlighted teams in colour, rest grey) ----------
export function PositionChart({ lines, teams, maxJ, height = 280 }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const pad = { t: 14, r: 14, b: 28, l: 30 }
  const iw = width - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const x = (j) => pad.l + ((j - 1) / Math.max(maxJ - 1, 1)) * iw
  const y = (p) => pad.t + ((p - 1) / Math.max(teams - 1, 1)) * ih
  const ordered = [...lines].sort((a, b) => (a.color ? 1 : 0) - (b.color ? 1 : 0))
  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const j = Math.round(((e.clientX - box.left - pad.l) / iw) * (maxJ - 1)) + 1
    setHover(Math.min(Math.max(j, 1), maxJ))
  }
  const highlighted = lines.filter((l) => l.color)

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Evolución de la posición en el grupo por jornada"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onClick={onMove}
      >
        {Array.from({ length: teams }, (_, i) => i + 1).map((p) => (
          <g key={p}>
            <line x1={pad.l} x2={width - pad.r} y1={y(p)} y2={y(p)} className="grid" />
            <text x={pad.l - 8} y={y(p)} className="tick" textAnchor="end" dominantBaseline="middle">
              {p}º
            </text>
          </g>
        ))}
        {Array.from({ length: maxJ }, (_, i) => i + 1).map((j) => (
          <text key={j} x={x(j)} y={height - 8} className="tick" textAnchor="middle">
            J{j}
          </text>
        ))}
        {hover && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="crosshair" />}
        {ordered.map((l) => (
          <g key={l.id}>
            <polyline
              points={l.points.map((p) => `${x(p.jornada)},${y(p.pos)}`).join(' ')}
              fill="none"
              stroke={l.color ?? 'var(--neutral-mark)'}
              strokeWidth={l.color ? 2.5 : 1.5}
              strokeLinejoin="round"
            />
            {l.color &&
              l.points.map((p) => (
                <circle key={p.jornada} cx={x(p.jornada)} cy={y(p.pos)} r={4} fill={l.color} stroke="var(--surface)" strokeWidth="2" />
              ))}
          </g>
        ))}
      </svg>
      {hover && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(x(hover), 90), width - 90), top: pad.t }}>
          <strong>Jornada {hover}</strong>
          {highlighted.map((l) => {
            const p = l.points.find((q) => q.jornada === hover)
            return (
              <span key={l.id} className="tip-row">
                <i style={{ background: l.color }} /> {l.name}: {p ? `${p.pos}º · ${p.pts} pts` : '—'}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ---------- Average points per quarter, two teams ----------
export function QuarterChart({ series, height = 200, labels = ['1Q', '2Q', '3Q', '4Q'] }) {
  const [ref, width] = useWidth()
  const [tip, setTip] = useState(null)
  const pad = { t: 22, r: 8, b: 28, l: 8 }
  const max = Math.max(1, ...series.flatMap((s) => s.values))
  const iw = width - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const group = iw / labels.length
  const bw = Math.min(34, (group - 16) / series.length - 2)
  const y = (v) => pad.t + ih - (v / max) * ih

  return (
    <div className="chart" ref={ref} onMouseLeave={() => setTip(null)}>
      <svg width={width} height={height} role="img" aria-label="Puntos medios por cuarto">
        <line x1={pad.l} x2={width - pad.r} y1={y(0)} y2={y(0)} className="axis-zero" />
        {labels.map((lab, qi) => {
          const gx = pad.l + group * qi + group / 2
          const total = series.length * bw + (series.length - 1) * 2
          return (
            <g key={lab}>
              {series.map((s, si) => {
                const v = s.values[qi] ?? 0
                const bx = gx - total / 2 + si * (bw + 2)
                const show = () =>
                  setTip({
                    x: bx + bw / 2,
                    y: y(v) - 24,
                    content: (
                      <>
                        <strong>{lab}</strong>
                        <span>
                          {s.name}: {one(v)} pts
                        </span>
                      </>
                    ),
                  })
                return (
                  <g key={s.name} onMouseEnter={show} onClick={show} className="hit">
                    <path d={barPath(bx, y(v), bw, Math.max(2, y(0) - y(v)), true)} fill={s.color} />
                    <text x={bx + bw / 2} y={y(v) - 6} className="bar-label" textAnchor="middle">
                      {one(v)}
                    </text>
                  </g>
                )
              })}
              <text x={gx} y={height - 8} className="tick" textAnchor="middle">
                {lab}
              </text>
            </g>
          )
        })}
      </svg>
      <Tooltip tip={tip} width={width} />
    </div>
  )
}

export function Legend({ items }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.name} className="legend-item">
          <i style={{ background: i.color }} />
          {i.name}
        </span>
      ))}
    </div>
  )
}

// ---------- Score flow from play-by-play: lead of the home team over time ----------
const EVENT_LABEL = { FT: 'Tiro libre', '2P': 'Canasta de 2', '3P': 'Triple', PF: 'Falta personal' }

export function ScoreFlow({ events, home, away, height = 240 }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const pts = [{ t: 0, d: 0, e: null }]
  for (const e of events) {
    if (!eventPoints(e[5])) continue
    pts.push({ t: elapsed(e[0], e[1]), d: e[6] - e[7], e })
  }
  const end = Math.max(48, ...pts.map((p) => p.t))
  const maxD = Math.max(6, ...pts.map((p) => Math.abs(p.d)))
  const ticks = niceTicks(-maxD, maxD, 4)
  const lo = Math.min(...ticks, -maxD)
  const hi = Math.max(...ticks, maxD)
  const pad = { t: 14, r: 10, b: 28, l: 34 }
  const iw = width - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const x = (t) => pad.l + (t / end) * iw
  const y = (d) => pad.t + ((hi - d) / (hi - lo)) * ih
  // Step line: the score holds until the next basket.
  const step = pts.map((p, i) => (i ? `H${x(p.t)}V${y(p.d)}` : `M${x(p.t)},${y(p.d)}`)).join('') + `H${x(end)}`
  const area = `${step}V${y(0)}H${x(0)}Z`
  const quarters = [12, 24, 36].filter((q) => q < end)
  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const t = ((e.clientX - box.left - pad.l) / iw) * end
    let best = pts[0]
    for (const p of pts) if (p.t <= t) best = p
    setHover(best)
  }

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Evolución del marcador: ventaja de ${home.name} sobre ${away.name}`}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onClick={onMove}
      >
        <defs>
          <clipPath id="flow-up">
            <rect x={pad.l} y={pad.t} width={iw} height={y(0) - pad.t} />
          </clipPath>
          <clipPath id="flow-down">
            <rect x={pad.l} y={y(0)} width={iw} height={pad.t + ih - y(0)} />
          </clipPath>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis-zero' : 'grid'} />
            <text x={pad.l - 6} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">
              {Math.abs(t)}
            </text>
          </g>
        ))}
        {quarters.map((q) => (
          <line key={q} x1={x(q)} x2={x(q)} y1={pad.t} y2={pad.t + ih} className="grid-q" />
        ))}
        {['1Q', '2Q', '3Q', '4Q'].map((q, i) => (
          <text key={q} x={x(i * 12 + 6)} y={height - 8} className="tick" textAnchor="middle">
            {q}
          </text>
        ))}
        <path d={area} fill={home.color} opacity="0.18" clipPath="url(#flow-up)" />
        <path d={area} fill={away.color} opacity="0.18" clipPath="url(#flow-down)" />
        <path d={step} fill="none" stroke={home.color} strokeWidth="2" clipPath="url(#flow-up)" />
        <path d={step} fill="none" stroke={away.color} strokeWidth="2" clipPath="url(#flow-down)" />
        <text x={pad.l + 6} y={pad.t + 12} className="flow-label">
          ▲ {home.name}
        </text>
        <text x={pad.l + 6} y={pad.t + ih - 6} className="flow-label">
          ▼ {away.name}
        </text>
        {hover && hover.e && (
          <>
            <line x1={x(hover.t)} x2={x(hover.t)} y1={pad.t} y2={pad.t + ih} className="crosshair" />
            <circle cx={x(hover.t)} cy={y(hover.d)} r={4.5} fill={hover.d >= 0 ? home.color : away.color} stroke="var(--surface)" strokeWidth="2" />
          </>
        )}
      </svg>
      {hover && hover.e && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(x(hover.t), 90), width - 90), top: pad.t }}>
          <strong>
            {hover.e[0]} {hover.e[1]} · {hover.e[6]}–{hover.e[7]}
          </strong>
          <span>
            {EVENT_LABEL[hover.e[5]] ?? hover.e[5]}: {hover.e[3] != null ? title(hover.e[4]) : 'Equipo'}
          </span>
        </div>
      )}
    </div>
  )
}

// ---------- One value per game (player game log) with an average reference line ----------
export function GameBars({ items, average, color = 'var(--us)', height = 200, unit = 'pts' }) {
  const [ref, width] = useWidth()
  const [tip, setTip] = useState(null)
  const pad = { t: 18, r: 8, b: 28, l: 30 }
  const max = Math.max(4, ...items.map((i) => i.value))
  const ticks = niceTicks(0, max, 4)
  const hi = Math.max(...ticks, max)
  const iw = width - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const y = (v) => pad.t + ih - (v / hi) * ih
  const slot = iw / Math.max(items.length, 1)
  const bw = Math.min(28, slot - 6)

  return (
    <div className="chart" ref={ref} onMouseLeave={() => setTip(null)}>
      <svg width={width} height={height} role="img" aria-label={`${unit} por partido`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis-zero' : 'grid'} />
            <text x={pad.l - 6} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        {items.map((it, i) => {
          const cx = pad.l + slot * i + slot / 2
          const h = Math.max(it.value ? 2 : 0, y(0) - y(it.value))
          const show = () => setTip({ x: cx, y: y(it.value) - 8, content: it.tip })
          return (
            <g key={it.key} onMouseEnter={show} onClick={show} className="hit">
              <rect x={cx - slot / 2} y={pad.t} width={slot} height={ih} fill="transparent" />
              {h > 0 && <path d={barPath(cx - bw / 2, y(it.value), bw, h, true)} fill={color} />}
              <text x={cx} y={height - 8} className="tick" textAnchor="middle">
                {it.label}
              </text>
            </g>
          )
        })}
        {average != null && (
          <>
            <line x1={pad.l} x2={width - pad.r} y1={y(average)} y2={y(average)} className="ref-line" />
            <text x={width - pad.r} y={y(average) - 5} className="ref-label" textAnchor="end">
              media {one(average)}
            </text>
          </>
        )}
      </svg>
      <Tooltip tip={tip} width={width} />
    </div>
  )
}

// ---------- Horizontal bars (players) — plain HTML ----------
export function HBars({ rows, color = 'var(--us)', format = one, max }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="hbars">
      {rows.map((r) => (
        <li key={r.key} title={r.hint}>
          <span className="hbar-label">{r.label}</span>
          <span className="hbar-track">
            <span className="hbar-fill" style={{ width: `${(r.value / top) * 100}%`, background: color }} />
          </span>
          <span className="hbar-value num">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}
