import { useState, useEffect } from 'react'
import { Filter, X } from 'lucide-react'

const PROPERTIES = [
  { value: '', label: 'All Properties' },
  { value: 'olympic-paddington', label: 'Olympic Paddington' },
  { value: 'potts-point', label: 'Potts Point' },
  { value: 'central-sydney', label: 'Central Sydney' },
  { value: 'darling-harbour', label: 'Darling Harbour' },
]

const SENTIMENTS = [
  { value: '', label: 'All Sentiment' },
  { value: 'positive', label: 'Positive' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'negative', label: 'Negative' },
]

function DateRange({ date_from, date_to, onChange }) {
  // Initialize local state directly from props, not via useState(initialiser)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  // Sync when props change
  useEffect(() => {
    setFrom(date_from || '')
    setTo(date_to || '')
  }, [date_from, date_to])

  const handleFrom = (v) => {
    const clean = v || ''
    setFrom(clean)
    onChange({ date_from: clean, date_to: to || '' })
  }

  const handleTo = (v) => {
    const clean = v || ''
    setTo(clean)
    onChange({ date_from: from || '', date_to: clean })
  }

  return (
    <div className="flex gap-2">
      <div>
        <label className="block text-xs text-[#0f2a4d] opacity-60 mb-1">From</label>
        <input
          type="date"
          value={from}
          onChange={(e) => handleFrom(e.target.value)}
          className="text-sm border border-[#e8dcc4] rounded-lg px-3 py-2 text-[#0f2a4d] font-['Poppins'] focus:outline-none focus:border-[#e01858] focus:ring-1 focus:ring-[#e01858] transition-colors"
        />
      </div>
      <div>
        <label className="block text-xs text-[#0f2a4d] opacity-60 mb-1">To</label>
        <input
          type="date"
          value={to}
          onChange={(e) => handleTo(e.target.value)}
          className="text-sm border border-[#e8dcc4] rounded-lg px-3 py-2 text-[#0f2a4d] font-['Poppins'] focus:outline-none focus:border-[#e01858] focus:ring-1 focus:ring-[#e01858] transition-colors"
        />
      </div>
    </div>
  )
}

function Select({ label, value, options, onChange }) {
  return (
    <div>
      <label className="block text-xs text-[#0f2a4d] opacity-60 mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-sm border border-[#e8dcc4] rounded-lg px-3 py-2 text-[#0f2a4d] font-['Poppins'] focus:outline-none focus:border-[#e01858] focus:ring-1 focus:ring-[#e01858] transition-colors bg-white cursor-pointer"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  )
}

export default function Filters({ filters, onChange }) {
  const hasActiveFilters =
    filters.property || filters.sentiment || filters.date_from || filters.date_to

  const clearAll = () => onChange({ property: '', sentiment: '', date_from: '', date_to: '' })

  return (
    <div className="bg-white rounded-lg border border-[#e8dcc4] p-4">
      <div className="flex items-center gap-2 mb-4">
        <Filter size={16} color="#e01858" />
        <h3 className="text-sm font-semibold text-[#0f2a4d]">Filters</h3>
        {hasActiveFilters && (
          <button
            onClick={clearAll}
            className="ml-auto flex items-center gap-1 text-xs text-[#e01858] hover:opacity-70 transition-opacity"
          >
            <X size={12} />
            Clear all
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <Select
          label="Property"
          value={filters.property || ''}
          options={PROPERTIES}
          onChange={(v) => onChange({ ...filters, property: v, date_from: '', date_to: '' })}
        />
        <Select
          label="Sentiment"
          value={filters.sentiment || ''}
          options={SENTIMENTS}
          onChange={(v) => onChange({ ...filters, sentiment: v })}
        />
        <DateRange
          date_from={filters.date_from}
          date_to={filters.date_to}
          onChange={(dates) => onChange({ ...filters, ...dates })}
        />
      </div>
    </div>
  )
}
