import { useState, useEffect, useCallback } from 'react'
import { getReviews, getWeeklyStats, getTopicsSummary } from './api'
import StatCards from './components/StatCards'
import PropertyBreakdown from './components/PropertyBreakdown'
import TopicBreakdown from './components/TopicBreakdown'
import ReviewFeed from './components/ReviewFeed'
import Filters from './components/Filters'

const DEFAULT_FILTERS = { property: '', sentiment: '', date_from: '', date_to: '' }

export default function Dashboard() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)

  const [stats, setStats] = useState(null)
  const [topics, setTopics] = useState([])
  const [reviews, setReviews] = useState([])
  const [pagination, setPagination] = useState(null)

  const [loadingStats, setLoadingStats] = useState(true)
  const [loadingTopics, setLoadingTopics] = useState(true)
  const [loadingReviews, setLoadingReviews] = useState(true)

  const fetchStats = useCallback(async () => {
    setLoadingStats(true)
    try {
      const { data } = await getWeeklyStats()
      setStats(data)
    } catch {
      setStats(null)
    } finally {
      setLoadingStats(false)
    }
  }, [])

  const fetchTopics = useCallback(async () => {
    setLoadingTopics(true)
    try {
      const { data } = await getTopicsSummary(filters)
      setTopics(data)
    } catch {
      setTopics([])
    } finally {
      setLoadingTopics(false)
    }
  }, [filters])

  const fetchReviews = useCallback(async (pg) => {
    setLoadingReviews(true)
    try {
      const { data } = await getReviews({ ...filters, page: pg })
      setReviews(data.results)
      setPagination({
        count: data.count,
        next: data.next,
        previous: data.previous,
        page: pg,
      })
    } catch {
      setReviews([])
      setPagination(null)
    } finally {
      setLoadingReviews(false)
    }
  }, [filters])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  useEffect(() => {
    fetchTopics()
  }, [fetchTopics])

  useEffect(() => {
    setPage(1)
    fetchReviews(1)
  }, [fetchReviews])

  const handlePageChange = (newPage) => {
    setPage(newPage)
    fetchReviews(newPage)
  }

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters)
    setPage(1)
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Header */}
      <header className="bg-[#0f2a4d] text-white">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-['Fraunces'] italic">
                Azzurro Review Insights
              </h1>
              <p className="text-sm text-white/60 mt-0.5">
                Guest sentiment across all properties
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-white/40">Last scraped</p>
              <p className="text-sm text-white/70">8 Aug 2026</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {/* Stat Cards */}
        <StatCards stats={stats} loading={loadingStats} />

        {/* Filters */}
        <Filters filters={filters} onChange={handleFilterChange} />

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PropertyBreakdown
            perProperty={stats?.per_property}
            loading={loadingStats}
          />
          <TopicBreakdown topics={topics} loading={loadingTopics} />
        </div>

        {/* Review Feed */}
        <ReviewFeed
          reviews={reviews}
          loading={loadingReviews}
          pagination={pagination}
          onPage={handlePageChange}
        />
      </main>

      <footer className="border-t border-[#e8dcc4] mt-12 py-6">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs text-[#0f2a4d] opacity-40">
          Azzurro Review Insights Dashboard &middot; Data from Booking.com
        </div>
      </footer>
    </div>
  )
}
