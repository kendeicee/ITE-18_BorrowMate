import { create } from 'zustand'

// Load initial state from localStorage
const loadInitialState = () => {
  const token = localStorage.getItem('token')
  const userStr = localStorage.getItem('user')
  const role = localStorage.getItem('role')
  
  return {
    user: userStr ? JSON.parse(userStr) : null,
    token,
    role,
    isAuthenticated: !!(token && userStr),
  }
}

export const useAuthStore = create((set) => ({
  ...loadInitialState(),
  
  setAuth: (user, token, role) => {
    set({ user, token, role, isAuthenticated: true })
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(user))
    localStorage.setItem('role', role)
  },
  
  setRole: (role) => {
    set({ role })
    localStorage.setItem('role', role)
  },
  
  logout: () => {
    set({ user: null, token: null, role: null, isAuthenticated: false })
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    localStorage.removeItem('role')
  },
  
  updateUser: (userData) => {
    set((state) => {
      const updatedUser = { ...state.user, ...userData }
      localStorage.setItem('user', JSON.stringify(updatedUser))
      return { user: updatedUser }
    })
  },
}))

