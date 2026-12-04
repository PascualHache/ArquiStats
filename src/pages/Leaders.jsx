import { useMemo, useState } from 'react'
import { useData, key } from '../lib/data.jsx'
import { playerStats } from '../lib/stats.js'
import { one, title } from '../lib/format.js'
import { Link } from '../lib/router.jsx'
import { PageHead, Card, Segmented, TeamTag, DataTable } from '../components/ui.jsx'

const MIN_GAMES = 3
const TOP = 15

function LeaderTable({ data, rows, metric, label, format = one }) {
  const top = [...rows].sort((a, b) => b[metric] - a[metric]).slice(0, TOP)
  return (
    <DataTable
      compact
      caption={label}
      rows={top}
      rowKey={(p) => `${p.teamId}-${p.name}`}
      rowClass={(p) => (p.teamId === data.us.id ? 'is-us' : '')}
      columns={[
        { key: 'rank', label: '#', sortable: false, render: (_, i) => <span className="pos num">{i + 1}</span> },
        {
          key: 'name',
          label: 'Jugador',
          align: 'left',
          render: (p) => (
            <span className="leader-cell">
              <Link to={`/jugador/${p.teamId}/${encodeURIComponent(p.name)}`} className="player-link">
                {title(p.name)}
              </Link>
              <TeamTag data={data} id={p.teamId} size={18} className="small" />
            </span>
          ),
        },
        { key: 'gp', label: 'PJ' },
        { key: metric, label, render: (p) => <b className="num">{format(p[metric])}</b> },
      ]}
    />
  )
}

export default function Leaders() {
  const data = useData()
  const [scope, setScope] = useState('group')
  const all = useMemo(
    () =>
      data.teams.flatMap((t) =>
        playerStats(data, t.id)
          .filter((p) => p.gp > 0)
          .map((p) => ({ ...p, teamId: t.id, group: t.group })),
      ),
    [data],
  )
  const mvpCount = useMemo(() => {
    const m = new Map()
    for (const g of data.games) {
      if (!g.mvp || g.jornada < 1 || g.status !== 'final') continue
      const teamId = data.teamByName.get(key(g.mvp.team))?.id
      const k = `${teamId}-${key(g.mvp.name)}`
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return m
  }, [data])

  const pool = all
    .filter((p) => (scope === 'group' ? p.group === data.meta.group : true))
    .map((p) => ({ ...p, mvps: mvpCount.get(`${p.teamId}-${key(p.name)}`) ?? 0 }))
  const qualified = pool.filter((p) => p.gp >= MIN_GAMES)

  return (
    <div className="stack">
      <PageHead kicker="Estadísticas" title="Líderes">
        <Segmented
          label="Ámbito"
          value={scope}
          onChange={setScope}
          options={[
            { value: 'group', label: `Grupo ${data.meta.group}` },
            { value: 'league', label: 'Toda la liga' },
          ]}
        />
      </PageHead>
      <p className="muted">Medias con un mínimo de {MIN_GAMES} partidos jugados. Los jugadores de {data.us.name} aparecen destacados.</p>
      <div className="grid-2">
        <Card title="Puntos por partido" pad={false}>
          <LeaderTable data={data} rows={qualified} metric="ppg" label="Pts/p" />
        </Card>
        <Card title="Triples por partido" pad={false}>
          <LeaderTable data={data} rows={qualified} metric="t3pg" label="3/p" />
        </Card>
        <Card title="Más veces MVP" pad={false}>
          <LeaderTable data={data} rows={pool.filter((p) => p.mvps > 0)} metric="mvps" label="MVP" format={(v) => v} />
        </Card>
        <Card title="Máxima anotación en un partido" pad={false}>
          <LeaderTable data={data} rows={pool} metric="high" label="Pts" format={(v) => v} />
        </Card>
      </div>
    </div>
  )
}
