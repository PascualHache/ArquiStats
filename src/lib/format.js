const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// "2026-12-10" → "jue 10 dic"
export function shortDate(iso) {
  if (!iso) return 'Fecha por confirmar'
  const d = parse(iso)
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export function daysUntil(iso) {
  if (!iso) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((parse(iso) - today) / 86400000)
}

export function relativeDay(iso) {
  const n = daysUntil(iso)
  if (n == null) return ''
  if (n === 0) return 'hoy'
  if (n === 1) return 'mañana'
  if (n > 1) return `en ${n} días`
  if (n === -1) return 'ayer'
  return `hace ${-n} días`
}

export const one = (n) => (Math.round(n * 10) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const signed = (n, digits = 1) => {
  const v = digits ? one(Math.abs(n)) : Math.round(Math.abs(n))
  return n > 0 ? `+${v}` : n < 0 ? `−${v}` : `${v}`
}
export const pct = (n) => `${Math.round(n * 100)}%`

// "JESUS MANUEL" → "Jesus Manuel"
export function title(name = '') {
  return name
    .toLowerCase()
    .replace(/(^|[\s.'-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase())
}

export function updatedLabel(iso) {
  const d = new Date(iso)
  return d.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
