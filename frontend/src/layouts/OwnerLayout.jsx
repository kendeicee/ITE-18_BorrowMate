import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { 
  LayoutDashboard, 
  Plus, 
  Package, 
  CheckCircle, 
  Gavel,
  MessageSquare,
  Users,
  Bell,
  User,
  LogOut,
  FileText
} from 'lucide-react'
import { useState, useEffect, useMemo } from 'react'
import toast from 'react-hot-toast'
import { authAPI, notificationsAPI, messagesAPI } from '../services/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getReadNotifications, getDeletedNotifications } from '../utils/notificationStorage'
import socketService from '../services/socket'
import Logo from '../components/Logo'

export default function OwnerLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const queryClient = useQueryClient()

  // Get all notifications to calculate unread count (accounting for localStorage)
  // Keep query active even when not on notifications page
  const { data: notificationsData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsAPI.getAll(),
    staleTime: 0, // Always consider stale to ensure fresh data
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes (React Query v5)
  })

  // State to force re-render when localStorage changes
  const [storageUpdate, setStorageUpdate] = useState(0)

  // Listen for storage changes (when notifications are marked as read)
  useEffect(() => {
    const handleStorageChange = () => {
      // Force state update first
      setStorageUpdate(prev => prev + 1)
      // Then invalidate and refetch notifications query
      queryClient.invalidateQueries(['notifications'])
      queryClient.refetchQueries(['notifications'])
    }
    
    // Listen for storage events (from other tabs/windows)
    window.addEventListener('storage', handleStorageChange)
    
    // Also listen for custom event (from same tab)
    window.addEventListener('notificationRead', handleStorageChange)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('notificationRead', handleStorageChange)
    }
  }, [queryClient])

  // Calculate unread count based on localStorage (filtering out deleted notifications)
  const unreadCount = useMemo(() => {
    if (!notificationsData?.data) return 0
    const notifications = notificationsData.data
    const readNotifications = getReadNotifications()
    const deletedNotifications = getDeletedNotifications()
    const unread = notifications.filter(n => {
      const notificationId = n.notification_id?.toString()
      // Exclude deleted and read notifications
      return !deletedNotifications.includes(notificationId) && !readNotifications.includes(notificationId)
    })
    return unread.length
  }, [notificationsData?.data, storageUpdate])

  // Socket.io setup for real-time notifications
  useEffect(() => {
    // Connect socket only once when component mounts
    if (user) {
    socketService.connect()
    }

    // Listen for new notifications
    const handleNewNotification = (notification) => {
      // Invalidate notifications queries to refetch
      queryClient.invalidateQueries(['notifications'])
      queryClient.invalidateQueries(['notifications-unread-count'])
      
      // Show toast notification
      toast(notification.message || notification.title, {
        icon: notification.type === 'success' ? '✅' : notification.type === 'error' ? '❌' : 'ℹ️',
      })
    }

    socketService.on('new_notification', handleNewNotification)

    return () => {
      socketService.off('new_notification', handleNewNotification)
      // Don't disconnect on unmount - keep connection alive across navigation
    }
  }, [queryClient, user])

  const { data: messagesData, error: messagesError } = useQuery({
    queryKey: ['messages'],
    queryFn: () => messagesAPI.getAll(),
    retry: false, // Don't retry on error to prevent blocking
    refetchOnWindowFocus: false, // Don't refetch on window focus
    refetchOnMount: false, // Don't refetch on mount if data exists
    staleTime: 2 * 60 * 1000, // 2 minutes - consider data fresh for 2 minutes
  })

  // Calculate unread message count
  // Handle API response structure: { data: [...], user_borrower_id: ... }
  // React Query stores response.data in query.data, so messagesData is { data: [...], user_borrower_id: ... }
  // If there's an error, just use empty array to prevent crashes
  const messages = messagesError ? [] : (Array.isArray(messagesData?.data) ? messagesData.data : [])
  // Check both possible structures: messagesData.user_borrower_id or messagesData.data.user_borrower_id
  const userBorrowerId = messagesData?.user_borrower_id || messagesData?.data?.user_borrower_id || user?.borrower_id
  const unreadMessageCount = messages.filter(
    (msg) => msg.receiver_id === userBorrowerId && !msg.is_read
  ).length || 0

  // Get user initials for avatar
  const userInitials = user?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 3) || 'U'

  const handleLogout = async () => {
    try {
      socketService.disconnect() // Disconnect socket on logout
      await authAPI.logout()
      logout()
      toast.success('Logged out successfully')
      navigate('/login')
    } catch (error) {
      socketService.disconnect() // Disconnect socket on logout
      logout()
      navigate('/login')
    }
  }

  const navItems = [
    { path: '/owner/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/owner/post-item', icon: Plus, label: 'Post Item' },
    { path: '/owner/items', icon: Package, label: 'My Items' },
    { path: '/owner/requests', icon: CheckCircle, label: 'Approve Requests' },
    { path: '/owner/biddings', icon: Gavel, label: 'View Biddings' },
    { path: '/community', icon: Users, label: 'Community Board' },
  ]

  return (
    <div className="min-h-screen bg-cream">
      {/* Green Sidebar - Always Visible */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-primary text-white shadow-medium z-50 flex flex-col">
        <div className="p-6 border-b border-primary-dark">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 pt-1">
              <Logo showText={false} size="large" className="text-white" linkToHome={false} />
            </div>
            <div className="flex flex-col justify-center">
              <span className="text-xl font-bold text-white leading-tight">BorrowMate</span>
              <span className="text-sm text-white/80 leading-tight mt-0.5">Owner Portal</span>
            </div>
          </div>
        </div>
        
        <nav className="p-4 space-y-1 overflow-y-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-white text-primary shadow-soft'
                    : 'text-white hover:bg-primary-dark'
                }`}
              >
                <Icon size={20} />
                <span className="font-medium">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Bottom Section: Profile and Logout */}
        <div className="p-4 border-t border-primary-dark space-y-1 mt-auto">
          <Link
            to="/profile"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
              location.pathname === '/profile'
                ? 'bg-white text-primary shadow-soft'
                : 'text-white hover:bg-primary-dark'
            }`}
          >
            <User size={20} />
            <span className="font-medium">Profile</span>
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 text-white hover:bg-primary-dark"
          >
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 min-h-screen bg-cream">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-end gap-4">
            {/* Notifications */}
            <Link
              to="/notifications"
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Bell size={24} className="text-charcoal" />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* Messages */}
            <Link
              to="/owner/messages"
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <MessageSquare size={24} className="text-charcoal" />
              {unreadMessageCount > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-primary text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {unreadMessageCount > 9 ? '9+' : unreadMessageCount}
                </span>
              )}
            </Link>

            {/* Profile Picture */}
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center overflow-hidden">
              {user?.profile_image ? (
                <img 
                  src={user.profile_image} 
                  alt={user.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-white text-sm font-semibold">
                  {userInitials}
                </span>
              )}
            </div>

            {/* User Name and Email */}
            <div>
              <p className="text-sm font-bold text-charcoal">
                {user?.full_name || 'User'}
              </p>
              <p className="text-xs text-primary font-medium">
                {user?.email || ''}
              </p>
            </div>
          </div>
        </header>

        <div className="p-6">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}

// Wrapper component for shared routes (renders children directly instead of using Outlet)
export function OwnerLayoutWrapper({ children }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const queryClient = useQueryClient()

  // Get notifications to calculate unread count
  const { data: notificationsData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsAPI.getAll(),
  })

  // State to force re-render when localStorage changes
  const [storageUpdate, setStorageUpdate] = useState(0)

  // Listen for storage changes (when notifications are marked as read or deleted)
  useEffect(() => {
    const handleStorageChange = () => {
      // Force state update first
      setStorageUpdate(prev => prev + 1)
      // Then invalidate and refetch notifications query
      queryClient.invalidateQueries(['notifications'])
      queryClient.refetchQueries(['notifications'])
    }
    
    // Listen for storage events (from other tabs/windows)
    window.addEventListener('storage', handleStorageChange)
    
    // Also listen for custom event (from same tab)
    window.addEventListener('notificationRead', handleStorageChange)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('notificationRead', handleStorageChange)
    }
  }, [queryClient])

  // Calculate unread notification count (accounting for localStorage and deleted notifications)
  const unreadCount = useMemo(() => {
    if (!notificationsData?.data) return 0
    const notifications = notificationsData.data
    const readNotifications = getReadNotifications()
    const deletedNotifications = getDeletedNotifications()
    const unread = notifications.filter(n => {
      const notificationId = n.notification_id?.toString()
      // Exclude deleted and read notifications
      return !deletedNotifications.includes(notificationId) && !readNotifications.includes(notificationId)
    })
    return unread.length
  }, [notificationsData?.data, storageUpdate])

  const { data: messagesData, error: messagesError } = useQuery({
    queryKey: ['messages'],
    queryFn: () => messagesAPI.getAll(),
    retry: false, // Don't retry on error to prevent blocking
    refetchOnWindowFocus: false, // Don't refetch on window focus
    refetchOnMount: false, // Don't refetch on mount if data exists
    staleTime: 2 * 60 * 1000, // 2 minutes - consider data fresh for 2 minutes
  })

  // Calculate unread message count
  // Handle API response structure: { data: [...], user_borrower_id: ... }
  // React Query stores response.data in query.data, so messagesData is { data: [...], user_borrower_id: ... }
  // If there's an error, just use empty array to prevent crashes
  const messages = messagesError ? [] : (Array.isArray(messagesData?.data) ? messagesData.data : [])
  // Check both possible structures: messagesData.user_borrower_id or messagesData.data.user_borrower_id
  const userBorrowerId = messagesData?.user_borrower_id || messagesData?.data?.user_borrower_id || user?.borrower_id
  const unreadMessageCount = messages.filter(
    (msg) => msg.receiver_id === userBorrowerId && !msg.is_read
  ).length || 0

  // Get user initials for avatar
  const userInitials = user?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 3) || 'U'

  const handleLogout = async () => {
    try {
      socketService.disconnect() // Disconnect socket on logout
      await authAPI.logout()
      logout()
      toast.success('Logged out successfully')
      navigate('/login')
    } catch (error) {
      socketService.disconnect() // Disconnect socket on logout
      logout()
      navigate('/login')
    }
  }

  const navItems = [
    { path: '/owner/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/owner/post-item', icon: Plus, label: 'Post Item' },
    { path: '/owner/items', icon: Package, label: 'My Items' },
    { path: '/owner/requests', icon: CheckCircle, label: 'Approve Requests' },
    { path: '/owner/biddings', icon: Gavel, label: 'View Biddings' },
    { path: '/community', icon: Users, label: 'Community Board' },
  ]

  return (
    <div className="min-h-screen bg-cream">
      {/* Green Sidebar - Always Visible */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-primary text-white shadow-medium z-50 flex flex-col">
        <div className="p-6 border-b border-primary-dark">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 pt-1">
              <Logo showText={false} size="large" className="text-white" linkToHome={false} />
            </div>
            <div className="flex flex-col justify-center">
              <span className="text-xl font-bold text-white leading-tight">BorrowMate</span>
              <span className="text-sm text-white/80 leading-tight mt-0.5">Owner Portal</span>
            </div>
          </div>
        </div>
        
        <nav className="p-4 space-y-1 overflow-y-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-white text-primary shadow-soft'
                    : 'text-white hover:bg-primary-dark'
                }`}
              >
                <Icon size={20} />
                <span className="font-medium">{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Bottom Section: Profile and Logout */}
        <div className="p-4 border-t border-primary-dark space-y-1 mt-auto">
          <Link
            to="/profile"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
              location.pathname === '/profile'
                ? 'bg-white text-primary shadow-soft'
                : 'text-white hover:bg-primary-dark'
            }`}
          >
            <User size={20} />
            <span className="font-medium">Profile</span>
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 text-white hover:bg-primary-dark"
          >
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 min-h-screen bg-cream">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-end gap-4">
            {/* Notifications */}
            <Link
              to="/notifications"
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Bell size={24} className="text-charcoal" />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* Messages */}
            <Link
              to="/owner/messages"
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <MessageSquare size={24} className="text-charcoal" />
              {unreadMessageCount > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-primary text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {unreadMessageCount > 9 ? '9+' : unreadMessageCount}
                </span>
              )}
            </Link>

            {/* Profile Picture */}
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center overflow-hidden">
              {user?.profile_image ? (
                <img 
                  src={user.profile_image} 
                  alt={user.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-white text-sm font-semibold">
                  {userInitials}
                </span>
              )}
            </div>

            {/* User Name and Email */}
            <div>
              <p className="text-sm font-bold text-charcoal">
                {user?.full_name || 'User'}
              </p>
              <p className="text-xs text-primary font-medium">
                {user?.email || ''}
              </p>
            </div>
          </div>
        </header>

        <div className="p-6">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
