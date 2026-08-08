import { useState } from 'react'
import { ChevronUp, ChevronDown } from 'lucide-react'

const PROPERTY_LABELS = {
  'olympic-paddington': 'Olympic Paddington',
  'potts-point': 'Potts Point',
  'central-sydney': 'Central Sydney',
  'darling-harbour': 'Darling Harbour',
}

const PROPERTY_COLORS = {
  'olympic-paddington': '#e01858',
  'potts-point': '#0f2a4d',
  'central-sydney': '#ec3878',
  'darling-harbour': '#25d366',
}

const SENTIMENT_CONFIG = {
  positive: { label: 'Positive', bg: '#f0fdf4', text: '#25d366', dot: '#25d366' },
  neutral: { label: 'Neutral', bg: '#fefce8', text: '#b45309', dot: '#ffd236' },
  negative: { label: 'Negative', bg: '#fff0f5', text: '#e01858', dot: '#e01858' },
}

function TopicTag({ topic }) {
  const labels = {
    cleanliness: 'Cleanliness',
    'check-in': 'Check-in',
    staff: 'Staff',
    noise: 'Noise',
    facilities: 'Facilities',
    location: 'Location',
    'room condition': 'Room',
    value: 'Value',
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[#f8fafc] text-[#0f2a4d] border border-[#e8dcc4]">
      {labels[topic] ?? topic}
    </span>
  )
}

function ReviewCard({ review }) {
  const [expanded, setExpanded] = useState(false)
  const sentiment = SENTIMENT_CONFIG[review.sentiment] ?? SENTIMENT_CONFIG.neutral
  const shortText = review.review_text?.length > 180
  const displayText = !expanded && shortText
    ? review.review_text?.slice(0, 180) + '…'
    : review.review_text

  return (
    <div className="border border-[#e8dcc4] rounded-lg p-4 bg-white">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {/* Property badge */}
            <span
              className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold text-white"
              style={{
                backgroundColor: PROPERTY_COLORS[review.property_slug] ?? '#0f2a4d',
              }}
            >
              {PROPERTY_LABELS[review.property_slug] ?? review.property_slug}
            </span>
            {/* Sentiment badge */}
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium"
              style={{ backgroundColor: sentiment.bg, color: sentiment.text }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full inline-block"
                style={{ backgroundColor: sentiment.dot }}
              />
              {sentiment.label}
            </span>
            {/* Rating */}
            <span className="text-sm font-semibold text-[#0f2a4d]">
              {review.rating}/10
            </span>
          </div>
          <p className="text-xs text-[#0f2a4d] opacity-50">
            {review.reviewer_name} &middot; {review.review_date}
          </p>
        </div>
      </div>

      {review.review_text && (
        <p className="mt-3 text-sm text-[#0f2a4d] leading-relaxed font-['Poppins']">
          {displayText}
          {shortText && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="ml-1 text-[#e01858] text-xs font-medium hover:underline inline-flex items-center gap-0.5"
            >
              {expanded ? (
                <>less <ChevronUp size={12} /></>
              ) : (
                <>more <ChevronDown size={12} /></>
              )}
            </button>
          )}
        </p>
      )}

      {review.topics?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {review.topics.map((t) => (
            <TopicTag key={t} topic={t} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function ReviewFeed({ reviews, loading, onPage, pagination }) {
  if (loading) {
    return (
      <div className="space-y-3">
        <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d]">
          Review Feed
        </h2>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="border border-[#e8dcc4] rounded-lg p-4 bg-white animate-pulse">
            <div className="flex gap-2 mb-2">
              <div className="h-5 bg-[#e8dcc4] rounded w-24" />
              <div className="h-5 bg-[#e8dcc4] rounded w-16" />
            </div>
            <div className="h-4 bg-[#e8dcc4] rounded w-full mb-2" />
            <div className="h-4 bg-[#e8dcc4] rounded w-3/4" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-['Fraunces'] italic text-[#0f2a4d]">
          Review Feed
        </h2>
        {pagination && (
          <p className="text-xs text-[#0f2a4d] opacity-50">
            {pagination.count} total
          </p>
        )}
      </div>

      {!reviews || reviews.length === 0 ? (
        <div className="border border-[#e8dcc4] rounded-lg p-8 text-center bg-white">
          <p className="text-sm text-[#0f2a4d] opacity-50">No reviews match your filters.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </div>
      )}

      {pagination && (pagination.next || pagination.previous) && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button
            onClick={() => onPage(Math.max(1, pagination.page - 1))}
            disabled={!pagination.previous}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#e8dcc4] text-[#0f2a4d] disabled:opacity-30 hover:bg-[#fff0f5] disabled:hover:bg-transparent transition-colors"
          >
            Previous
          </button>
          <span className="text-sm text-[#0f2a4d] opacity-60">
            Page {pagination.page}
          </span>
          <button
            onClick={() => onPage(pagination.page + 1)}
            disabled={!pagination.next}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#e8dcc4] text-[#0f2a4d] disabled:opacity-30 hover:bg-[#fff0f5] disabled:hover:bg-transparent transition-colors"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}
