import { useState, useEffect, useCallback, useRef } from 'react'
import { getReviews, getWeeklyStats, getTopicsSummary } from './api'
import StatCards from './components/StatCards'
import PropertyBreakdown from './components/PropertyBreakdown'
import TopicBreakdown from './components/TopicBreakdown'
import ReviewFeed from './components/ReviewFeed'
import Filters from './components/Filters'
import { RefreshCw, X } from 'lucide-react'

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

  const [pendingReviews, setPendingReviews] = useState(0)
  const lastCountRef = useRef(null)
  const pageRef = useRef(1)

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
      // Detect new reviews: compare current DB count against last known count
      if (lastCountRef.current !== null && data.count > lastCountRef.current) {
        setPendingReviews(data.count - lastCountRef.current)
      }
      lastCountRef.current = data.count
    } catch {
      setReviews([])
      setPagination(null)
    } finally {
      setLoadingReviews(false)
    }
  }, [filters])

  const handleRefresh = useCallback(() => {
    fetchStats()
    fetchTopics()
    fetchReviews(pageRef.current)
    setPendingReviews(0)
  }, [fetchStats, fetchTopics, fetchReviews])

  // Poll every 30 seconds to detect new reviews
  useEffect(() => {
    const interval = setInterval(() => {
      fetchReviews(pageRef.current)
    }, 30000)
    return () => clearInterval(interval)
  }, [fetchReviews])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  useEffect(() => {
    fetchTopics()
  }, [fetchTopics])

  useEffect(() => {
    setPage(1)
    pageRef.current = 1
    fetchReviews(1)
  }, [fetchReviews])

  const handlePageChange = (newPage) => {
    setPage(newPage)
    pageRef.current = newPage
    fetchReviews(newPage)
  }

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters)
    setPage(1)
    pageRef.current = 1
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* New reviews banner */}
      {pendingReviews > 0 && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-[#0f2a4d] text-white px-6 py-3 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-[#e01858] animate-pulse" />
            <p className="text-sm font-medium">
              {pendingReviews} new review{pendingReviews !== 1 ? 's' : ''} detected
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              className="flex items-center gap-2 px-4 py-1.5 bg-[#e01858] rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <RefreshCw size={14} />
              Refresh
            </button>
            <button
              onClick={() => setPendingReviews(0)}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              title="Dismiss"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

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
