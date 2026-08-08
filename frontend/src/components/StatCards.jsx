import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

function StatCard({ label, value, delta, deltaLabel, icon: Icon }) {
  const isPositive = delta > 0
  const isNegative = delta < 0

  return (
    <div className="bg-white rounded-lg border border-[#e8dcc4] p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-[#0f2a4d] opacity-60">{label}</p>
          <p className="mt-1 text-3xl font-semibold text-[#0f2a4d] font-['Poppins']">
            {value ?? '—'}
          </p>
        </div>
        {Icon && (
          <div className="p-2 rounded-lg bg-[#fff0f5]">
            <Icon size={20} color="#e01858" />
          </div>
        )}
      </div>
      {delta !== null && delta !== undefined && (
        <div className="mt-3 flex items-center gap-1">
          {isPositive && <TrendingUp size={14} color="#25d366" />}
          {isNegative && <TrendingDown size={14} color="#e01858" />}
          {!isPositive && !isNegative && <Minus size={14} color="#ffd236" />}
          <span
            className="text-sm font-medium"
            style={{ color: isPositive ? '#25d366' : isNegative ? '#e01858' : '#ffd236' }}
          >
            {isPositive ? '+' : ''}{delta}
          </span>
          <span className="text-sm text-[#0f2a4d] opacity-50">{deltaLabel}</span>
        </div>
      )}
    </div>
  )
}

export default function StatCards({ stats, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg border border-[#e8dcc4] p-6 animate-pulse">
            <div className="h-4 bg-[#e8dcc4] rounded w-24 mb-3" />
            <div className="h-8 bg-[#e8dcc4] rounded w-16" />
          </div>
        ))}
      </div>
    )
  }

  if (!stats) return null

  const currentCount = stats.current_week_count ?? 0
  const previousCount = stats.previous_week_count ?? 0

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        label="Avg Rating — This Week"
        value={stats.current_week_avg ?? '—'}
        delta={stats.delta}
        deltaLabel="vs last week"
        icon={TrendingUp}
      />
      <StatCard
        label="Avg Rating — Last Week"
        value={stats.previous_week_avg ?? '—'}
        deltaLabel={`${previousCount} reviews`}
        icon={TrendingDown}
      />
      <StatCard
        label="Reviews This Week"
        value={currentCount}
        deltaLabel="in last 7 days"
        icon={null}
      />
      <StatCard
        label="Reviews Last Week"
        value={previousCount}
        deltaLabel="in prior 7 days"
        icon={null}
      />
    </div>
  )
}
