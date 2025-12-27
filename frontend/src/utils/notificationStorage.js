// Utility functions to manage read notifications in localStorage

const STORAGE_KEY = 'borrowmate_read_notifications'

/**
 * Get all read notification IDs from localStorage
 */
export function getReadNotifications() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error('Error reading notifications from localStorage:', error)
    return []
  }
}

/**
 * Mark a notification as read
 */
export function markNotificationAsRead(notificationId) {
  try {
    const readNotifications = getReadNotifications()
    if (!readNotifications.includes(notificationId)) {
      readNotifications.push(notificationId)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(readNotifications))
      // Note: Event is dispatched by the calling component to avoid duplicate events
    }
  } catch (error) {
    console.error('Error marking notification as read:', error)
  }
}

/**
 * Mark all notifications as read
 */
export function markAllNotificationsAsRead(notificationIds) {
  try {
    const readNotifications = getReadNotifications()
    notificationIds.forEach(id => {
      if (!readNotifications.includes(id)) {
        readNotifications.push(id)
      }
    })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readNotifications))
    // Note: Event is dispatched by the calling component to avoid duplicate events
  } catch (error) {
    console.error('Error marking all notifications as read:', error)
  }
}

/**
 * Check if a notification is read
 */
export function isNotificationRead(notificationId) {
  const readNotifications = getReadNotifications()
  // Ensure consistent string comparison
  const idString = notificationId?.toString()
  return readNotifications.includes(idString)
}

/**
 * Clear all read notifications (useful for logout or testing)
 */
export function clearReadNotifications() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (error) {
    console.error('Error clearing read notifications:', error)
  }
}

const DELETED_STORAGE_KEY = 'borrowmate_deleted_notifications'

/**
 * Get all deleted notification IDs from localStorage
 */
export function getDeletedNotifications() {
  try {
    const stored = localStorage.getItem(DELETED_STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error('Error reading deleted notifications from localStorage:', error)
    return []
  }
}

/**
 * Delete a notification (mark as deleted in localStorage)
 */
export function deleteNotification(notificationId) {
  try {
    const deletedNotifications = getDeletedNotifications()
    if (!deletedNotifications.includes(notificationId)) {
      deletedNotifications.push(notificationId)
      localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(deletedNotifications))
    }
  } catch (error) {
    console.error('Error deleting notification:', error)
  }
}

/**
 * Delete all notifications
 */
export function deleteAllNotifications(notificationIds) {
  try {
    const deletedNotifications = getDeletedNotifications()
    notificationIds.forEach(id => {
      if (!deletedNotifications.includes(id)) {
        deletedNotifications.push(id)
      }
    })
    localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(deletedNotifications))
  } catch (error) {
    console.error('Error deleting all notifications:', error)
  }
}

/**
 * Check if a notification is deleted
 */
export function isNotificationDeleted(notificationId) {
  const deletedNotifications = getDeletedNotifications()
  // Ensure consistent string comparison
  const idString = notificationId?.toString()
  return deletedNotifications.includes(idString)
}

/**
 * Clear all deleted notifications (useful for logout or testing)
 */
export function clearDeletedNotifications() {
  try {
    localStorage.removeItem(DELETED_STORAGE_KEY)
  } catch (error) {
    console.error('Error clearing deleted notifications:', error)
  }
}

