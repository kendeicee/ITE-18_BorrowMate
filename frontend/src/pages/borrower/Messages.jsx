import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { messagesAPI, borrowersAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import socketService from '../../services/socket'
import toast from 'react-hot-toast'
import { MessageSquare, Send, User, Check, CheckCheck } from 'lucide-react'
import { format } from 'date-fns'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'

export default function BorrowerMessages() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedConversation, setSelectedConversation] = useState(null)
  const [messageText, setMessageText] = useState('')
  const messagesEndRef = useRef(null)
  const borrowerIdFromUrl = searchParams.get('borrower_id')

  const { data: messagesData, refetch, isLoading: messagesLoading } = useQuery({
    queryKey: ['messages'],
    queryFn: async () => {
      const response = await messagesAPI.getAll()
      // React Query wraps axios response, so response.data is the actual data
      const newData = response?.data || response
      
      // Debug logging
      if (process.env.NODE_ENV === 'development') {
        console.log('Messages query response:', {
          hasResponse: !!response,
          hasData: !!newData,
          dataType: Array.isArray(newData) ? 'array' : typeof newData,
          dataKeys: newData && typeof newData === 'object' ? Object.keys(newData) : null,
          messagesCount: Array.isArray(newData?.data) ? newData.data.length : (Array.isArray(newData) ? newData.length : 0),
          userBorrowerId: newData?.user_borrower_id
        })
      }
      
      // Ensure we return the correct structure: { data: [...], user_borrower_id: ... }
      if (newData && !newData.data && Array.isArray(newData)) {
        // If newData is directly an array, wrap it
        return {
          data: newData,
          user_borrower_id: null // Will be set by backend
        }
      }
      
      // Merge with existing cache to preserve optimistic updates and socket messages
      // Only merge if we have both current cache and new data
      const currentData = queryClient.getQueryData(['messages'])
      if (currentData && newData && Array.isArray(newData?.data)) {
        const currentMessages = Array.isArray(currentData?.data) ? currentData.data : []
        const newMessages = newData.data
        
        // Debug logging
        if (process.env.NODE_ENV === 'development') {
          console.log('Merging messages:', {
            currentCount: currentMessages.length,
            newCount: newMessages.length,
            userBorrowerId: newData?.user_borrower_id
          })
        }
        
        // Merge strategy: 
        // 1. Start with all new messages from server (authoritative)
        // 2. Add any current messages that aren't in server response (preserve optimistic/socket updates)
        const mergedMessages = []
        const seenIds = new Set()
        
        // First, add all new messages from server (these are authoritative)
        newMessages.forEach(msg => {
          mergedMessages.push(msg)
          seenIds.add(msg.message_id)
        })
        
        // Then, add current messages that aren't in server response
        // This preserves optimistic updates and socket messages that might not be in server yet
        currentMessages.forEach(msg => {
          if (!seenIds.has(msg.message_id)) {
            mergedMessages.push(msg)
            seenIds.add(msg.message_id)
          }
        })
        
        return {
          ...newData,
          data: mergedMessages,
          user_borrower_id: newData?.user_borrower_id || currentData?.user_borrower_id
        }
      }
      
      // On reload (no cache), just return server data directly
      if (process.env.NODE_ENV === 'development') {
        console.log('Returning server data directly (no cache):', {
          hasData: !!newData,
          messagesCount: Array.isArray(newData?.data) ? newData.data.length : 0,
          userBorrowerId: newData?.user_borrower_id
        })
      }
      return newData
    },
    refetchOnWindowFocus: false, // Don't refetch on window focus
    refetchOnMount: true, // Always refetch on mount to get latest messages (like messenger apps)
    staleTime: 0, // Always consider stale to ensure fresh data on reload
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    // Removed refetchInterval - using WebSocket instead
    // Removed placeholderData - we want fresh data on reload, not stale cache
  })

  // Fetch borrower info if we have a borrower_id from URL
  // Note: This might fail if borrowerIdFromUrl is actually an owner_id,
  // but that's okay - we'll handle it gracefully
  const { data: borrowerData, error: borrowerError } = useQuery({
    queryKey: ['borrower', borrowerIdFromUrl],
    queryFn: () => borrowersAPI.getById(borrowerIdFromUrl),
    enabled: !!borrowerIdFromUrl,
    retry: false, // Don't retry if it fails (might be an owner_id)
  })

  const sendMutation = useMutation({
    mutationFn: (data) => messagesAPI.create(data),
    onSuccess: (response) => {
      setMessageText('')
      // Optimistically add the sent message to the cache immediately
      const sentMessage = response?.data?.data || response?.data
      if (sentMessage) {
        queryClient.setQueryData(['messages'], (oldData) => {
          const messagesArray = Array.isArray(oldData?.data) ? oldData.data : []
          const userBorrowerId = oldData?.user_borrower_id || oldData?.data?.user_borrower_id || user?.borrower_id
          
          // Check if message already exists by message_id
          const exists = messagesArray.some(msg => msg.message_id === sentMessage.message_id)
          if (!exists) {
            return {
              ...oldData,
              data: [sentMessage, ...messagesArray],
              user_borrower_id: userBorrowerId
            }
          }
          return oldData
        })
        // Scroll immediately after adding to cache
        setTimeout(() => {
          scrollToBottom()
        }, 10)
      }
      // DO NOT refetch after sending - it causes messages to disappear
      // The message is already:
      // 1. Saved to database (backend confirmed)
      // 2. Added to cache optimistically (above)
      // 3. Will be updated via socket event with relationships
      // 4. Will be loaded on next page mount/refresh
      // Refetching here causes race conditions where the message disappears
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to send message')
    },
  })

  const markAsReadMutation = useMutation({
    mutationFn: (senderId) => messagesAPI.markAsRead(senderId),
    onSuccess: (_, senderId) => {
      // Update the cache directly instead of invalidating to avoid refetch
      queryClient.setQueryData(['messages'], (oldData) => {
        const messagesArray = Array.isArray(oldData?.data) ? oldData.data : []
        const userBorrowerId = oldData?.user_borrower_id || oldData?.data?.user_borrower_id || user?.borrower_id
        
        // Mark messages from this sender as read
        const updated = messagesArray.map(msg => {
          if (msg.sender_id === parseInt(senderId) && msg.receiver_id === userBorrowerId) {
            return { ...msg, is_read: true }
          }
          return msg
        })
        
        return { ...oldData, data: updated, user_borrower_id: userBorrowerId }
      })
    },
  })

  // Handle API response structure: { data: [...], user_borrower_id: ... }
  // React Query stores response.data in query.data, so messagesData is { data: [...], user_borrower_id: ... }
  // But sometimes React Query might return the full axios response, so we check both
  const messages = Array.isArray(messagesData?.data) ? messagesData.data : []
  
  // Get user's borrower_id from messages response or fallback to user object
  // Check both possible structures: messagesData.user_borrower_id (React Query extracted) 
  // or messagesData.data.user_borrower_id (if full axios response)
  const userBorrowerId = messagesData?.user_borrower_id || messagesData?.data?.user_borrower_id || user?.borrower_id

  // Get unique conversations
  const conversations = messages.reduce((acc, msg) => {
    // If userBorrowerId is still undefined, we can't determine the other user correctly
    // This should not happen since the backend automatically creates borrower accounts for owners
    // But we'll handle it gracefully by skipping messages we can't process
    if (!userBorrowerId) {
      // Silently skip - the backend should always provide user_borrower_id
      return acc
    }
    
    // Determine the other user's ID (the one we're conversing with)
    const otherId = msg.sender_id === userBorrowerId ? msg.receiver_id : msg.sender_id
    
    // Debug logging for conversation name issue
    if (process.env.NODE_ENV === 'development') {
      console.log('Processing message:', {
        message_id: msg.message_id,
        sender_id: msg.sender_id,
        receiver_id: msg.receiver_id,
        userBorrowerId,
        otherId,
        sender_name: msg.sender?.full_name,
        sender_profile_image: msg.sender?.profile_image,
        receiver_name: msg.receiver?.full_name,
        receiver_profile_image: msg.receiver?.profile_image,
        sender_keys: msg.sender ? Object.keys(msg.sender) : null,
        receiver_keys: msg.receiver ? Object.keys(msg.receiver) : null,
      })
    }
    
    // Get the other user's info - prefer the relationship data, but verify it's correct
    let otherUser = null
    let otherProfileImage = null
    let otherName = null
    
    if (msg.sender_id === userBorrowerId) {
      // We sent this message, so the other user is the receiver
      otherUser = msg.receiver
      // Critical: Verify the receiver_id matches and it's not ourselves
      // Use strict comparison with type coercion to handle string/number mismatches
      const receiverBorrowerId = otherUser?.borrower_id ? parseInt(otherUser.borrower_id) : null
      const expectedReceiverId = parseInt(msg.receiver_id)
      const currentUserBorrowerId = userBorrowerId ? parseInt(userBorrowerId) : null
      
      // Extract profile image and name before potentially nulling otherUser
      if (otherUser) {
        // Try multiple possible field names for profile image
        otherProfileImage = otherUser.profile_image || otherUser.profile_picture || null
        otherName = otherUser.full_name || null
        // Debug logging
        if (process.env.NODE_ENV === 'development') {
          console.log('Extracted receiver data:', {
            borrower_id: otherUser.borrower_id,
            full_name: otherName,
            profile_image: otherProfileImage,
            profile_picture: otherUser.profile_picture,
            all_keys: Object.keys(otherUser),
            otherUser_stringified: JSON.stringify(otherUser, null, 2)
          })
        }
      }
      
      if (otherUser && (
        receiverBorrowerId !== expectedReceiverId || 
        receiverBorrowerId === currentUserBorrowerId
      )) {
        console.warn('Invalid receiver relationship:', { 
          receiver_id: msg.receiver_id, 
          receiver_borrower_id: otherUser.borrower_id, 
          userBorrowerId,
          message_id: msg.message_id,
          profile_image_was: otherProfileImage
        })
        // Don't null otherUser - keep the profile image we extracted
        // otherUser = null
      }
    } else {
      // We received this message, so the other user is the sender
      otherUser = msg.sender
      // Critical: Verify the sender_id matches and it's not ourselves
      // Use strict comparison with type coercion to handle string/number mismatches
      const senderBorrowerId = otherUser?.borrower_id ? parseInt(otherUser.borrower_id) : null
      const expectedSenderId = parseInt(msg.sender_id)
      const currentUserBorrowerId = userBorrowerId ? parseInt(userBorrowerId) : null
      
      // Extract profile image and name before potentially nulling otherUser
      if (otherUser) {
        // Try multiple possible field names for profile image
        otherProfileImage = otherUser.profile_image || otherUser.profile_picture || null
        otherName = otherUser.full_name || null
        // Debug logging
        if (process.env.NODE_ENV === 'development') {
          console.log('Extracted sender data:', {
            borrower_id: otherUser.borrower_id,
            full_name: otherName,
            profile_image: otherProfileImage,
            profile_picture: otherUser.profile_picture,
            all_keys: Object.keys(otherUser),
            otherUser_stringified: JSON.stringify(otherUser, null, 2)
          })
        }
      }
      
      if (otherUser && (
        senderBorrowerId !== expectedSenderId || 
        senderBorrowerId === currentUserBorrowerId
      )) {
        console.warn('Invalid sender relationship:', { 
          sender_id: msg.sender_id, 
          sender_borrower_id: otherUser.borrower_id, 
          userBorrowerId,
          message_id: msg.message_id,
          profile_image_was: otherProfileImage
        })
        // Don't null otherUser - keep the profile image we extracted
        // otherUser = null
      }
    }
    
    // If relationship data is missing or incorrect, we'll use a placeholder
    // The name will be updated when we have better data
    // Double-check: never use our own name as the conversation name
    // Use the extracted values - use them if they exist and the otherUser is valid
    // Even if validation fails, we can still use the profile image if we extracted it
    const finalOtherName = otherName || `User #${otherId}`
    // Use profile image if we extracted it, regardless of validation status
    // The validation is just to ensure we don't show our own profile image
    const finalOtherProfileImage = otherProfileImage || null
    
    if (!acc[otherId]) {
      acc[otherId] = {
        userId: otherId,
        userName: finalOtherName,
        userProfileImage: finalOtherProfileImage,
        messages: [],
        lastMessage: msg,
        unreadCount: 0,
      }
    }
    acc[otherId].messages.push(msg)
    
    // Calculate unread count for this conversation
    const unreadCount = acc[otherId].messages.filter(
      m => m.receiver_id === userBorrowerId && !m.is_read
    ).length
    acc[otherId].unreadCount = unreadCount
    
    if (new Date(msg.sent_at || msg.created_at) > new Date(acc[otherId].lastMessage.sent_at || acc[otherId].lastMessage.created_at)) {
      acc[otherId].lastMessage = msg
      // Update name and image if we have valid data from the latest message
      // Only update if the otherUser is valid and not ourselves (with strict type checking)
      // Use the extracted values from above
      if (finalOtherName && finalOtherName !== `User #${otherId}`) {
        const otherBorrowerId = otherUser ? parseInt(otherUser.borrower_id) : null
        const currentBorrowerId = parseInt(userBorrowerId)
        if (otherBorrowerId && otherBorrowerId !== currentBorrowerId && otherBorrowerId === parseInt(otherId)) {
          acc[otherId].userName = finalOtherName
          acc[otherId].userProfileImage = finalOtherProfileImage
        } else if (finalOtherName) {
          // Even if validation fails, use the name if we have it
          acc[otherId].userName = finalOtherName
          acc[otherId].userProfileImage = finalOtherProfileImage
        }
      }
    }
    return acc
  }, {})

  const conversationList = Object.values(conversations).sort((a, b) => 
    new Date(b.lastMessage.sent_at || b.lastMessage.created_at) - 
    new Date(a.lastMessage.sent_at || a.lastMessage.created_at)
  )

  // If we have a borrower_id from URL, check if there's an existing conversation
  useEffect(() => {
    if (borrowerIdFromUrl && messages) {
      const borrowerId = parseInt(borrowerIdFromUrl)
      const existingConv = conversationList.find(c => parseInt(c.userId) === borrowerId)
      if (existingConv) {
        setSelectedConversation(existingConv.userId)
        // Clean up URL param after selecting
        setSearchParams({}, { replace: true })
      } else {
        // No existing conversation, but set it so we can send a message
        setSelectedConversation(borrowerId.toString())
      }
    }
  }, [borrowerIdFromUrl, conversationList, messages, setSearchParams])

  const currentConversation = selectedConversation 
    ? (conversationList.find(c => c.userId.toString() === selectedConversation.toString()) || 
       (selectedConversation.toString() === borrowerIdFromUrl?.toString() && borrowerData?.data ? {
         userId: borrowerIdFromUrl,
         userName: borrowerData.data.full_name || `User #${borrowerIdFromUrl}`,
         userProfileImage: borrowerData.data.profile_image || null,
         messages: [],
       } : null))
    : null

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [currentConversation?.messages])

  // Mark messages as read when conversation is viewed
  useEffect(() => {
    if (currentConversation && currentConversation.userId && userBorrowerId) {
      const otherUserId = parseInt(currentConversation.userId)
      // Only mark as read if we're the receiver (not the sender)
      const hasUnreadMessages = currentConversation.messages?.some(
        msg => msg.sender_id === otherUserId && msg.receiver_id === userBorrowerId && !msg.is_read
      )
      
      if (hasUnreadMessages) {
        markAsReadMutation.mutate(otherUserId)
      }
    }
  }, [currentConversation?.userId, currentConversation?.messages, userBorrowerId])

  // Socket.io setup for real-time messages
  useEffect(() => {
    // Connect socket
    socketService.connect()

    // Listen for new messages
    const handleNewMessage = (data) => {
      console.log('Received new message event:', data)
      const newMessage = data.message || data
      
      // Ensure sent_at is set to current time if missing (for real-time display)
      if (!newMessage.sent_at && !newMessage.created_at) {
        newMessage.sent_at = new Date().toISOString()
      } else if (!newMessage.sent_at) {
        newMessage.sent_at = newMessage.created_at
      }
      
      // Get current user's borrower_id from the cache or user object
      queryClient.setQueryData(['messages'], (oldData) => {
        // Handle API response structure: { data: [...], user_borrower_id: ... }
        const messagesArray = Array.isArray(oldData?.data) ? oldData.data : []
        const currentUserBorrowerId = oldData?.user_borrower_id || oldData?.data?.user_borrower_id || user?.borrower_id
        
        // If we're viewing this conversation and received a message, mark it as read
        if (currentConversation && currentUserBorrowerId) {
          const conversationUserId = parseInt(currentConversation.userId)
          // If we received a message from the person we're chatting with
          if (newMessage.sender_id === conversationUserId && 
              newMessage.receiver_id === currentUserBorrowerId) {
            newMessage.is_read = true
            // Also call the API to mark as read
            markAsReadMutation.mutate(newMessage.sender_id)
          }
        }
        
        if (!Array.isArray(messagesArray)) {
          // If no valid data structure, initialize with the new message
          // This handles the case when receiver has no messages yet or cache is empty
          return {
            data: [newMessage],
            user_borrower_id: currentUserBorrowerId || user?.borrower_id
          }
        }
        
        // Check if message already exists (avoid duplicates)
        // Only check by message_id to avoid false positives
        const messageId = newMessage.message_id
        const existingIndex = messagesArray.findIndex(msg => msg.message_id === messageId)
        
        if (existingIndex !== -1) {
          // Message already exists, update it with any new data (like relationships)
          // But preserve the position - don't move it to the beginning
          const updated = [...messagesArray]
          updated[existingIndex] = { ...updated[existingIndex], ...newMessage }
          
          // Clear any pending refetch timeout since we got the message via socket
          if (window._messageRefetchTimeout) {
            clearTimeout(window._messageRefetchTimeout)
            window._messageRefetchTimeout = null
          }
          
          return { ...oldData, data: updated, user_borrower_id: currentUserBorrowerId }
        }
        
        // Add new message to the beginning of the array for instant display
        // If the message has relationships, use them; otherwise they'll be loaded on refetch
        const newMessagesArray = [newMessage, ...messagesArray]
        
        // Clear any pending refetch timeout since we got the message via socket
        if (window._messageRefetchTimeout) {
          clearTimeout(window._messageRefetchTimeout)
          window._messageRefetchTimeout = null
        }
        
        return { ...oldData, data: newMessagesArray, user_borrower_id: currentUserBorrowerId }
      })
      
      // Scroll immediately for instant feedback
      setTimeout(() => {
        scrollToBottom()
      }, 10)
      
      // DO NOT refetch - it causes messages to disappear
      // The message is already in cache with relationships from socket
      // Past conversations will be loaded on next page mount/refresh
      // Refetching here causes the socket message to disappear
    }

    // Listen for messages read events (when receiver marks messages as read)
    const handleMessagesRead = (data) => {
      console.log('Messages read event:', data)
      // Update the cache to reflect read status
      queryClient.setQueryData(['messages'], (oldData) => {
        // Handle API response structure: { data: [...], user_borrower_id: ... }
        const messagesArray = Array.isArray(oldData?.data) ? oldData.data : []
        
        if (!Array.isArray(messagesArray)) return oldData
        
        // Mark all messages from this receiver as read
        const currentUserBorrowerId = messagesData?.user_borrower_id || user?.borrower_id
        const updated = messagesArray.map(msg => {
          if (msg.sender_id === currentUserBorrowerId && 
              msg.receiver_id === data.receiver_id) {
            return { ...msg, is_read: true }
          }
          return msg
        })
        
        return { ...oldData, data: updated }
      })
    }

    socketService.on('new_message', handleNewMessage)
    socketService.on('message_sent', handleNewMessage)
    socketService.on('messages_read', handleMessagesRead)

    return () => {
      socketService.off('new_message', handleNewMessage)
      socketService.off('message_sent', handleNewMessage)
      socketService.off('messages_read', handleMessagesRead)
    }
  }, [queryClient, user, currentConversation, markAsReadMutation, messagesData, userBorrowerId])

  const handleSend = (e) => {
    e.preventDefault()
    if (!messageText.trim() || !selectedConversation) {
      console.warn('Cannot send message:', { messageText: messageText.trim(), selectedConversation, userBorrowerId })
      return
    }

    if (!userBorrowerId) {
      toast.error('Unable to send message. Please refresh the page.')
      console.error('userBorrowerId is undefined when trying to send message')
      return
    }

    sendMutation.mutate({
      receiver_id: parseInt(selectedConversation),
      content: messageText.trim(),
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Messages</h1>
        <p className="text-sm text-gray-soft">Chat with owners and borrowers</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" style={{ height: 'calc(100vh - 250px)', minHeight: '500px' }}>
        {/* Conversations List */}
        <div className="lg:col-span-1 flex flex-col">
          <Card className="flex-1 flex flex-col overflow-hidden">
            <h2 className="text-base font-semibold text-charcoal mb-4">Conversations</h2>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2">
              {conversationList.length > 0 ? (
                conversationList.map((conv) => (
                  <button
                    key={conv.userId}
                    onClick={() => setSelectedConversation(conv.userId)}
                    className={`w-full text-left p-4 rounded-lg border-2 transition-all duration-200 ${
                      selectedConversation === conv.userId
                        ? 'border-primary bg-primary-light'
                        : 'border-gray-200 hover:border-primary-light'
                    } ${conv.unreadCount > 0 ? 'bg-blue-50' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center overflow-hidden flex-shrink-0">
                        {conv.userProfileImage ? (
                          <img 
                            src={conv.userProfileImage} 
                            alt={conv.userName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User size={20} className="text-primary" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <p className="font-semibold text-charcoal truncate">{conv.userName}</p>
                          {conv.unreadCount > 0 && (
                            <span className="w-5 h-5 bg-primary text-white text-xs font-bold rounded-full flex items-center justify-center">
                              {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-soft truncate">
                          {conv.lastMessage.content}
                        </p>
                        <p className="text-xs text-gray-soft mt-1">
                          {format(new Date(conv.lastMessage.sent_at || conv.lastMessage.created_at), 'MMM d, h:mm a')}
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="text-center py-12">
                  <MessageSquare className="mx-auto mb-4 text-gray-400" size={32} />
                  <p className="text-gray-soft text-sm">No conversations yet</p>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-2 flex flex-col">
          <Card className="flex-1 flex flex-col overflow-hidden">
            {currentConversation ? (
              <>
                <div className="border-b border-gray-200 pb-4 mb-4 flex items-center gap-3 flex-shrink-0">
                  {currentConversation.userProfileImage && (
                    <img 
                      src={currentConversation.userProfileImage} 
                      alt={currentConversation.userName}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  )}
                  <h2 className="text-base font-semibold text-charcoal">{currentConversation.userName}</h2>
                </div>

                <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2 min-h-0">
                  {currentConversation.messages && currentConversation.messages.length > 0 ? (
                    currentConversation.messages
                      .sort((a, b) => new Date(a.sent_at || a.created_at) - new Date(b.sent_at || b.created_at))
                      .map((msg) => {
                        const isOwn = msg.sender_id === userBorrowerId
                        return (
                          <div
                            key={msg.message_id}
                            className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[70%] p-3 rounded-lg ${
                                isOwn
                                  ? 'bg-primary text-white'
                                  : 'bg-gray-100 text-charcoal'
                              }`}
                            >
                              <div className="flex items-end justify-between gap-2">
                                <p className="flex-1">{msg.content}</p>
                                {isOwn && (
                                  <div className="flex-shrink-0">
                                    {msg.is_read ? (
                                      <CheckCheck size={14} className="text-blue-300" />
                                    ) : (
                                      <Check size={14} className="text-white/50" />
                                    )}
                                  </div>
                                )}
                              </div>
                              <p className={`text-xs mt-1 ${
                                isOwn ? 'text-white/70' : 'text-gray-soft'
                              }`}>
                                {format(new Date(msg.sent_at || msg.created_at), 'h:mm a')}
                              </p>
                            </div>
                          </div>
                        )
                      })
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <MessageSquare className="mx-auto mb-4 text-gray-400" size={32} />
                        <p className="text-gray-soft text-sm">No messages yet. Start the conversation!</p>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form onSubmit={handleSend} className="flex gap-2 flex-shrink-0 pt-4 border-t border-gray-200">
                  <Input
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!messageText.trim() || sendMutation.isLoading}
                  >
                    <Send size={18} />
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <MessageSquare className="mx-auto mb-4 text-gray-400" size={32} />
                  <p className="text-gray-soft text-sm">Select a conversation to start chatting</p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}


