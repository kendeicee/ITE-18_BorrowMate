import { useEffect, useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { notificationsAPI } from '../../services/api'
import socketService from '../../services/socket'
import { Bell, CheckCircle, AlertCircle, Info } from 'lucide-react'
import { format } from 'date-fns'
import Card from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import { 
  markNotificationAsRead, 
  isNotificationRead,
  deleteNotification,
  isNotificationDeleted
} from '../../utils/notificationStorage'

export default function Notifications() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { role, user } = useAuthStore()
  const [storageUpdate, setStorageUpdate] = useState(0)

  // Check if user has owner capabilities (either role is 'owner' or role_type includes 'Owner' or 'Both')
  const isOwner = role === 'owner' || user?.role_type === 'Owner' || user?.role_type === 'Both'

  const { data: notificationsData, refetch: refetchNotifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsAPI.getAll(),
    // Removed refetchInterval - using WebSocket instead
  })

  // Listen for localStorage changes to update unread count
  useEffect(() => {
    const handleStorageChange = () => {
      setStorageUpdate(prev => prev + 1)
    }
    
    // Listen for storage events (from other tabs/windows)
    window.addEventListener('storage', handleStorageChange)
    
    // Also listen for custom event (from same tab)
    window.addEventListener('notificationRead', handleStorageChange)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('notificationRead', handleStorageChange)
    }
  }, [])

  // Socket.io setup for real-time notifications
  useEffect(() => {
    // Socket should already be connected from layout, just ensure it is
    if (user) {
    socketService.connect()
    }

    // Listen for new notifications
    const handleNewNotification = (notification) => {
      // Force immediate refetch - don't just invalidate, actually refetch
      setTimeout(() => {
        refetchNotifications()
      queryClient.invalidateQueries(['notifications'])
      queryClient.invalidateQueries(['notifications-unread-count'])
      }, 500) // Small delay to ensure backend has processed the request
    }

    socketService.on('new_notification', handleNewNotification)

    return () => {
      socketService.off('new_notification', handleNewNotification)
    }
  }, [queryClient, user, refetchNotifications])

  const handleNotificationClick = useMutation({
    mutationFn: (id) => {
      const notificationId = id?.toString()
      // Mark as read in localStorage
      markNotificationAsRead(notificationId)
      // Mark as deleted in localStorage (so it disappears from the page)
      deleteNotification(notificationId)
      // Trigger local state update IMMEDIATELY (this will cause useMemo to recalculate)
      setStorageUpdate(prev => prev + 1)
      // Dispatch custom event to notify layouts (for badge update)
      window.dispatchEvent(new Event('notificationRead'))
      // Also call API (even though it doesn't do anything, for consistency)
      return notificationsAPI.markAsRead(id)
    },
    onSuccess: () => {
      // Only invalidate queries for badge count, don't refetch notifications
      // because the API doesn't know about localStorage deletions
      queryClient.invalidateQueries(['notifications-unread-count'])
    },
  })

  // Enhance notifications with read status from localStorage and filter out deleted ones
  // Include storageUpdate in dependencies to force recalculation when localStorage changes
  const notifications = useMemo(() => {
    // Axios wraps responses in { data: ... }, so notificationsData is the axios response
    // The actual array is in notificationsData.data
    const rawNotifications = notificationsData?.data || []
    // Filter out deleted notifications and add read status
    const filtered = rawNotifications.filter(notification => {
      const notificationId = notification.notification_id?.toString()
      return !isNotificationDeleted(notificationId)
    })
    return filtered.map(notification => ({
      ...notification,
      is_read: isNotificationRead(notification.notification_id?.toString()) || notification.is_read
    }))
  }, [notificationsData, storageUpdate])

  const unreadCount = notifications.filter(n => !n.is_read).length

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="text-green-600" size={14} />
      case 'warning':
        return <AlertCircle className="text-yellow-600" size={14} />
      case 'error':
        return <AlertCircle className="text-red-600" size={14} />
      default:
        return <Info className="text-blue-600" size={14} />
    }
  }

  const getNotificationColor = (type) => {
    switch (type) {
      case 'success':
        return 'bg-green-50 border-green-200'
      case 'warning':
        return 'bg-yellow-50 border-yellow-200'
      case 'error':
        return 'bg-red-50 border-red-200'
      default:
        return 'bg-blue-50 border-blue-200'
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-charcoal mb-1">Notifications</h1>
          <p className="text-xs text-gray-soft">
            {notifications.length > 0 ? `${notifications.length} notification${notifications.length > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
      </div>

      {notifications.length > 0 ? (
        <div className="space-y-1.5">
          {notifications
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
            .map((notification) => (
              <Card
                key={notification.notification_id}
                className={`border cursor-pointer hover:shadow-sm transition-shadow ${
                  !notification.is_read
                    ? getNotificationColor(notification.type || 'info')
                    : 'bg-white'
                }`}
                onClick={(e) => {
                  // Prevent navigation when clicking buttons
                  if (e.target.closest('button')) {
                    return
                  }
                  
                  // Mark as read and delete the notification
                  handleNotificationClick.mutate(notification.notification_id)
                  
                  // Handle redirects based on notification_type
                  const notificationType = notification.notification_type
                  
                  // Handle borrow_request notifications - always redirect owner to approve requests page
                  if (notificationType === 'borrow_request') {
                    if (isOwner) {
                      // Navigate to approve requests page
                      setTimeout(() => {
                        navigate('/owner/requests')
                      }, 150)
                      return
                    }
                  } else if (['request_approved', 'request_rejected', 'request_picked_up', 'request_returned', 'request_completed', 'payment_verified', 'deposit_refunded'].includes(notificationType)) {
                    // Borrower: redirect to my requests page
                    if (role === 'borrower' || user?.role_type === 'Borrower' || user?.role_type === 'Both') {
                      setTimeout(() => {
                        navigate('/borrower/requests')
                      }, 150)
                    }
                  } else if (notificationType === 'post_liked' || notificationType === 'post_commented') {
                    // Borrower: redirect to community board
                    if (role === 'borrower' || user?.role_type === 'Borrower' || user?.role_type === 'Both') {
                      setTimeout(() => {
                        navigate('/community')
                      }, 150)
                    }
                  } else if (notificationType === 'item_listing_request') {
                    // Owner: redirect to post item page to list the item
                    if (isOwner) {
                      setTimeout(() => {
                        const postId = notification.post_id
                        const borrowerId = notification.borrower_id
                        if (postId && borrowerId) {
                          navigate(`/owner/post-item?post_id=${postId}&borrower_id=${borrowerId}`)
                        } else {
                          navigate('/owner/post-item')
                        }
                      }, 150)
                    }
                  } else if (notificationType === 'item_listed') {
                    // Borrower: redirect to item details page
                    if (role === 'borrower' || user?.role_type === 'Borrower' || user?.role_type === 'Both') {
                      setTimeout(() => {
                        const itemId = notification.item_id
                        if (itemId) {
                          navigate(`/borrower/items/${itemId}`)
                        } else {
                          navigate('/borrower/browse')
                        }
                      }, 150)
                    }
                  } else if (notificationType === 'new_bid' || notificationType === 'payment_received') {
                    // Owner: redirect to relevant pages
                    if (isOwner) {
                      setTimeout(() => {
                        if (notificationType === 'new_bid') {
                          navigate('/owner/biddings')
                        } else if (notificationType === 'payment_received') {
                      navigate('/owner/requests')
                    }
                      }, 150)
                    }
                  } else if (notificationType === 'outbid' || notificationType === 'bidding_ending_soon') {
                    // Borrower: redirect to bidding page
                    if (role === 'borrower' || user?.role_type === 'Borrower' || user?.role_type === 'Both') {
                      setTimeout(() => {
                        if (notification.item_id) {
                          navigate(`/borrower/bidding?item=${notification.item_id}`)
                        } else {
                          navigate('/borrower/bidding')
                        }
                      }, 150)
                    } else if (isOwner && notificationType === 'bidding_ending_soon') {
                      // Owner: redirect to biddings page
                      setTimeout(() => {
                        navigate('/owner/biddings')
                      }, 150)
                    }
                  } else {
                    // Fallback: try to determine redirect from notification content
                    setTimeout(() => {
                      if (notification.request_id && (notification.title?.toLowerCase().includes('request') || notification.message?.toLowerCase().includes('request'))) {
                        if (isOwner && notification.type === 'warning') {
                          navigate('/owner/requests')
                        } else if ((role === 'borrower' || user?.role_type === 'Borrower' || user?.role_type === 'Both') && notification.type === 'success') {
                      navigate('/borrower/requests')
                    }
                      } else if (notification.item_id) {
                        // If it's about an item, navigate to item details or bidding
                        if (notification.title?.toLowerCase().includes('bid')) {
                          navigate(`/borrower/bidding/${notification.item_id}`)
                        }
                      }
                    }, 150)
                  }
                }}
              >
                <div className="flex items-start gap-2 p-2.5">
                  <div className="mt-0.5 flex-shrink-0">
                    {getNotificationIcon(notification.type || 'info')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-1">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-xs font-semibold text-charcoal mb-0.5 line-clamp-1">
                          {notification.title || 'Notification'}
                        </h3>
                        <p className="text-xs text-gray-soft line-clamp-2">
                          {notification.message || notification.content}
                        </p>
                      </div>
                      {!notification.is_read && (
                        <Badge variant="primary" className="text-[10px] px-1.5 py-0.5 ml-2">New</Badge>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1.5">
                      <p className="text-[10px] text-gray-soft">
                        {notification.created_at 
                          ? (() => {
                              try {
                                // Parse the date - handle both ISO 8601 and MySQL datetime format
                                let dateStr = notification.created_at
                                  const date = new Date(dateStr)
                                  if (isNaN(date.getTime())) {
                                    return 'Recently'
                                  }
                                return format(date, 'MMM d, h:mm a')
                              } catch (e) {
                                return 'Recently'
                              }
                            })()
                          : 'Recently'}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
        </div>
      ) : (
        <Card>
          <div className="text-center py-12">
            <Bell className="mx-auto mb-4 text-gray-400" size={32} />
            <p className="text-gray-soft text-sm">No notifications</p>
            <p className="text-gray-soft text-xs mt-2">
              You're all caught up!
            </p>
          </div>
        </Card>
      )}
    </div>
  )
}

