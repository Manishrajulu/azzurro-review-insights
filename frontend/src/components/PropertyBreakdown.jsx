import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const PROPERTY_COLORS = {
  'olympic-paddington': '#e01858',
  'potts-point': '#0f2a4d',
  'central-sydney': '#ec3878',
  'darling-harbour': '#25d366',
}

const LONG_NAMES = {
  'olympic-paddington': 'Olympic Paddington',
  'potts-point': 'Potts Point',
  'central-sydney': 'Central Sydney',
  'darling-harbour': 'Darling Harbour',
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-[#e8dcc4] rounded-lg px-3 py-2 shadow-sm">
      <p className="text-sm font-medium text-[#0f2a4d]">{LONG_NAMES[label] ?? label}</p>
      <p className="text-sm text-[#e01858]">
        Avg: <span className="font-semibold">{payload[0].value}</span>
      </p>
      <p className="text-xs text-[#0f2a4d] opacity-50">
        {payload[0].payload.count} reviews
      </p>
    </div>
  )
}

export default function PropertyBreakdown({ perProperty, loading }) {
  if (loading) {
    return (
      <div className="bg-white rounded-lg border border-[#e8dcc4] p-6">
        <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d] mb-4">
          Rating by Property
        </h2>
        <div className="h-48 bg-[#f8fafc] rounded animate-pulse" />
      </div>
    )
  }

  if (!perProperty || Object.keys(perProperty).length === 0) {
    return (
      <div className="bg-white rounded-lg border border-[#e8dcc4] p-6">
        <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d] mb-4">
          Rating by Property
        </h2>
        <p className="text-sm text-[#0f2a4d] opacity-50">No data for this period.</p>
      </div>
    )
  }

  const data = Object.entries(perProperty).map(([slug, v]) => ({
    name: slug,
    avg: v.avg ?? 0,
    count: v.count ?? 0,
    fill: PROPERTY_COLORS[slug] ?? '#0f2a4d',
  }))

  return (
    <div className="bg-white rounded-lg border border-[#e8dcc4] p-6">
      <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d] mb-4">
        Rating by Property
      </h2>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: '#0f2a4d', fontFamily: 'Poppins' }}
            tickFormatter={(v) => LONG_NAMES[v] ?? v}
          />
          <YAxis
            domain={[0, 10]}
            ticks={[0, 2, 4, 6, 8, 10]}
            tick={{ fontSize: 11, fill: '#0f2a4d', fontFamily: 'Poppins' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-3 flex flex-wrap gap-3">
        {data.map((d) => (
          <div key={d.name} className="flex items-center gap-1.5">
            <div
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: d.fill }}
            />
            <span className="text-xs font-medium text-[#0f2a4d]">
              {LONG_NAMES[d.name]}: {d.avg}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
