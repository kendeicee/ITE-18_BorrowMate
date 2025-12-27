import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
})

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      localStorage.removeItem('role')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  googleLogin: (codeOrToken, roleType = 'Both') => {
    // Send as 'code' if it looks like an authorization code (starts with '4/')
    // Otherwise send as 'token' for access token
    const payload = { role_type: roleType }
    if (codeOrToken?.startsWith('4/')) {
      payload.code = codeOrToken
      // Include the redirect URI that matches the frontend origin
      // This ensures the backend uses the same redirect URI that was used in the OAuth request
      payload.redirect_uri = window.location.origin
    } else {
      payload.token = codeOrToken
    }
    return api.post('/auth/google', payload)
  },
  completeAccount: (data) => api.post('/auth/complete-account', data),
  setPassword: (data) => api.post('/auth/set-password', data),
  changePassword: (data) => api.post('/auth/change-password', data),
  requestPasswordReset: (data) => api.post('/auth/password/reset-request', data),
  verifyPasswordResetOtp: (data) => api.post('/auth/password/verify-otp', data),
  resetPassword: (data) => api.post('/auth/password/reset', data),
  googleCallback: (code) => api.post('/auth/google/callback', { code }),
}

// Borrowers API
export const borrowersAPI = {
  getAll: () => api.get('/borrowers'),
  getById: (id) => api.get(`/borrowers/${id}`),
  create: (data) => api.post('/borrowers', data),
  update: (id, data) => api.put(`/borrowers/${id}`, data),
  delete: (id) => api.delete(`/borrowers/${id}`),
}

// Owners API
export const ownersAPI = {
  getAll: () => api.get('/owners'),
  getById: (id) => api.get(`/owners/${id}`),
  create: (data) => api.post('/owners', data),
  update: (id, data) => api.put(`/owners/${id}`, data),
  delete: (id) => api.delete(`/owners/${id}`),
}

// Categories API
export const categoriesAPI = {
  getAll: () => api.get('/categories'),
  getById: (id) => api.get(`/categories/${id}`),
  create: (data) => api.post('/categories', data),
  update: (id, data) => api.put(`/categories/${id}`, data),
  delete: (id) => api.delete(`/categories/${id}`),
}

// Items API
export const itemsAPI = {
  getAll: (params) => api.get('/items', { params }),
  getById: (id) => api.get(`/items/${id}`),
  create: (data) => api.post('/items', data),
  update: (id, data) => api.put(`/items/${id}`, data),
  delete: (id) => api.delete(`/items/${id}`),
}

// Request Items API
export const requestItemsAPI = {
  getAll: () => api.get('/request-items'),
  getOwnerRequests: () => api.get('/request-items', { params: { owner_only: true } }),
  getBorrowerRequests: () => api.get('/request-items', { params: { borrower_only: true } }),
  getById: (id) => api.get(`/request-items/${id}`),
  create: (data) => api.post('/request-items', data),
  update: (id, data) => api.put(`/request-items/${id}`, data),
  delete: (id) => api.delete(`/request-items/${id}`),
}

// Requested Unlisted Items API
export const requestedUnlistedItemsAPI = {
  getAll: () => api.get('/requested-unlisted-items'),
  getById: (id) => api.get(`/requested-unlisted-items/${id}`),
  create: (data) => api.post('/requested-unlisted-items', data),
  update: (id, data) => api.put(`/requested-unlisted-items/${id}`, data),
  delete: (id) => api.delete(`/requested-unlisted-items/${id}`),
}

// Post Likes API
export const postLikesAPI = {
  toggle: (postId) => api.post(`/posts/${postId}/like`),
  isLiked: (postId) => api.get(`/posts/${postId}/is-liked`),
  getLikesCount: (postId) => api.get(`/posts/${postId}/likes-count`),
}

// Post Comments API
export const postCommentsAPI = {
  getAll: (postId) => api.get(`/posts/${postId}/comments`),
  create: (postId, data) => api.post(`/posts/${postId}/comments`, data),
  update: (commentId, data) => api.put(`/comments/${commentId}`, data),
  delete: (commentId) => api.delete(`/comments/${commentId}`),
}

// Community Post API
export const communityPostAPI = {
  checkOwnerItem: (postId, ownerId) => api.get(`/community-posts/${postId}/owners/${ownerId}/check-item`),
  requestOwnerToListItem: (postId, ownerId) => api.post(`/community-posts/${postId}/owners/${ownerId}/request-list`),
}

// Biddings API
export const biddingsAPI = {
  getAll: (config) => api.get('/biddings', config),
  getById: (id) => api.get(`/biddings/${id}`),
  create: (data) => api.post('/biddings', data),
  update: (id, data) => api.put(`/biddings/${id}`, data),
  delete: (id) => api.delete(`/biddings/${id}`),
  getByItem: (itemId) => api.get('/biddings', { params: { item_id: itemId } }),
}

// Payments API
export const paymentsAPI = {
  getAll: () => api.get('/payments'),
  getById: (id) => api.get(`/payments/${id}`),
  create: (data) => {
    // Send as JSON since proof_photo_url is base64 string
    return api.post('/payments', data)
  },
  update: (id, data) => {
    // Send as JSON since proof_photo_url is base64 string
    return api.put(`/payments/${id}`, data)
  },
  delete: (id) => api.delete(`/payments/${id}`),
}

// Messages API
export const messagesAPI = {
  getAll: () => api.get('/messages'),
  getById: (id) => api.get(`/messages/${id}`),
  create: (data) => api.post('/messages', data),
  update: (id, data) => api.put(`/messages/${id}`, data),
  delete: (id) => api.delete(`/messages/${id}`),
  getConversation: (userId) => api.get('/messages', { params: { user_id: userId } }),
  markAsRead: (senderId) => api.post('/messages/mark-as-read', { sender_id: senderId }),
}

// Helper functions for recommendations and analytics
export const recommendationsAPI = {
  getForBorrower: (borrowerId) => api.get(`/borrowers/${borrowerId}/recommendations`),
  getTrending: () => api.get('/items/trending'),
  getByDepartment: (department) => api.get('/items', { params: { department } }),
  getRecentlyBorrowed: (borrowerId) => api.get(`/borrowers/${borrowerId}/recent-items`),
}

// Trust Score API
export const trustScoreAPI = {
  getScore: (userId, role) => {
    const endpoint = role === 'owner' ? 'owners' : 'borrowers'
    return api.get(`/${endpoint}/${userId}/trust-score`)
  },
  getHistory: (userId, role) => {
    const endpoint = role === 'owner' ? 'owners' : 'borrowers'
    return api.get(`/${endpoint}/${userId}/trust-history`)
  },
}

// Notifications API
export const notificationsAPI = {
  getAll: () => api.get('/notifications'),
  markAsRead: (id) => api.put(`/notifications/${id}`, { is_read: true }),
  markAllAsRead: () => api.put('/notifications/read-all'),
  getUnreadCount: () => api.get('/notifications/unread-count'),
}

export default api


