import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8000/api',
})

export const getReviews = (filters = {}) => {
  const params = {}
  if (filters.property) params.property = filters.property
  if (filters.date_from) params.date_from = filters.date_from
  if (filters.date_to) params.date_to = filters.date_to
  if (filters.sentiment) params.sentiment = filters.sentiment
  if (filters.page) params.page = filters.page
  return api.get('/reviews/', { params })
}

export const getWeeklyStats = () => api.get('/stats/weekly/')

export const getTopicsSummary = (filters = {}) => {
  const params = {}
  if (filters.date_from) params.date_from = filters.date_from
  if (filters.date_to) params.date_to = filters.date_to
  if (filters.sentiment) params.sentiment = filters.sentiment
  return api.get('/topics/summary/', { params })
}
