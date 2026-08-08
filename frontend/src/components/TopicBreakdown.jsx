import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { ToggleLeft, ToggleRight } from 'lucide-react'

const TOPIC_COLORS = [
  '#0f2a4d', '#e01858', '#ec3878', '#25d366',
  '#ffd236', '#07182a', '#f575a0', '#a8855e',
]

const TOPIC_LABELS = {
  cleanliness: 'Cleanliness',
  'check-in': 'Check-in',
  staff: 'Staff',
  noise: 'Noise',
  facilities: 'Facilities',
  location: 'Location',
  'room condition': 'Room Condition',
  value: 'Value',
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div className="bg-white border border-[#e8dcc4] rounded-lg px-3 py-2 shadow-sm">
      <p className="text-sm font-medium text-[#0f2a4d]">
        {TOPIC_LABELS[d.payload.topic] ?? d.payload.topic}
      </p>
      <p className="text-sm text-[#e01858]">
        {d.value}% of reviews
      </p>
      <p className="text-xs text-[#0f2a4d] opacity-50">{d.payload.count} mentions</p>
    </div>
  )
}

export default function TopicBreakdown({ topics, loading }) {
  const [showAll, setShowAll] = useState(false)

  if (loading) {
    return (
      <div className="bg-white rounded-lg border border-[#e8dcc4] p-6">
        <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d] mb-4">
          Topic Breakdown
        </h2>
        <div className="h-48 bg-[#f8fafc] rounded animate-pulse" />
      </div>
    )
  }

  if (!topics || topics.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-[#e8dcc4] p-6">
        <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d] mb-4">
          Topic Breakdown
        </h2>
        <p className="text-sm text-[#0f2a4d] opacity-50">No data for this period.</p>
      </div>
    )
  }

  const displayData = showAll ? topics : topics.slice(0, 6)

  return (
    <div className="bg-white rounded-lg border border-[#e8dcc4] p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d]">
          Topic Breakdown
        </h2>
        <button
          onClick={() => setShowAll((v) => !v)}
          className="flex items-center gap-1 text-xs font-medium text-[#e01858] hover:opacity-70 transition-opacity"
        >
          {showAll ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
          {showAll ? 'Show less' : 'Show all'}
        </button>
      </div>
      <ResponsiveContainer width="100%" height={showAll ? Math.max(200, displayData.length * 40) : 200}>
        <BarChart
          data={displayData}
          layout="vertical"
          margin={{ top: 0, right: 20, left: 0, bottom: 0 }}
        >
          <XAxis
            type="number"
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: '#0f2a4d', fontFamily: 'Poppins' }}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis
            type="category"
            dataKey="topic"
            tick={{ fontSize: 11, fill: '#0f2a4d', fontFamily: 'Poppins' }}
            tickFormatter={(v) => TOPIC_LABELS[v] ?? v}
            width={90}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="percentage" radius={[0, 4, 4, 0]}>
            {displayData.map((d, i) => (
              <Cell key={d.topic} fill={TOPIC_COLORS[i % TOPIC_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="mt-2 text-xs text-[#0f2a4d] opacity-40">
        % of filtered reviews mentioning each topic
      </p>
    </div>
  )
}
