import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { requestItemsAPI, paymentsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { isAccountComplete } from '../../utils/accountCheck'
import toast from 'react-hot-toast'
import { CheckCircle, XCircle, Clock, User, Calendar, MessageSquare, Info, Package, AlertTriangle, Eye, RotateCcw, ChevronDown, ChevronUp, History } from 'lucide-react'
import { format, formatDistanceToNow, differenceInDays } from 'date-fns'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Input from '../../components/ui/Input'
import BorrowerProfileModal from '../../components/BorrowerProfileModal'

export default function ApproveRequests() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const accountComplete = isAccountComplete(user)
  const [selectedBorrowerId, setSelectedBorrowerId] = useState(null)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)
  const [confirmationModal, setConfirmationModal] = useState({
    isOpen: false,
    type: null, // 'approve' or 'reject'
    request: null,
  })

  useEffect(() => {
    if (!accountComplete) {
      toast.error('Please complete your account information before managing requests')
      navigate('/profile')
    }
  }, [accountComplete, navigate])

  const { data: requestsData } = useQuery({
    queryKey: ['owner-requests'],
    queryFn: () => requestItemsAPI.getOwnerRequests(),
  })

  const { data: paymentsData } = useQuery({
    queryKey: ['payments'],
    queryFn: () => paymentsAPI.getAll(),
    refetchOnWindowFocus: true,
    staleTime: 0, // Always consider stale to ensure fresh data
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => requestItemsAPI.update(id, data),
    onSuccess: (_, variables) => {
      const status = variables.data.request_status
      if (status === 'Completed') {
        toast.success('Transaction completed successfully')
      } else {
        toast.success(`Request ${status?.toLowerCase() || 'updated'} successfully`)
      }
      queryClient.invalidateQueries(['owner-requests'])
      queryClient.invalidateQueries(['all-requests'])
      queryClient.invalidateQueries(['pending-requests'])
      queryClient.invalidateQueries(['notifications'])
      queryClient.invalidateQueries(['notifications-unread-count'])
      queryClient.invalidateQueries(['payments'])
      // Also invalidate dashboard queries to update stats
      queryClient.invalidateQueries(['my-items'])
      queryClient.invalidateQueries(['active-biddings'])
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update request')
    },
  })

  const paymentUpdateMutation = useMutation({
    mutationFn: ({ id, data }) => paymentsAPI.update(id, data),
    onSuccess: () => {
      toast.success('Payment verified successfully')
      queryClient.invalidateQueries(['payments'])
      queryClient.invalidateQueries(['owner-requests'])
      queryClient.invalidateQueries(['all-requests'])
      queryClient.invalidateQueries(['pending-requests'])
      queryClient.invalidateQueries(['borrower-requests'])
      queryClient.invalidateQueries(['notifications'])
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update payment')
    },
  })
  
  const handleMarkPaid = (paymentId, requestId) => {
    paymentUpdateMutation.mutate({
      id: paymentId,
      data: { payment_status: 'Completed', date_paid: new Date().toISOString() }
    }, {
      onSuccess: () => {
        // After marking payment as paid, invalidate queries to refresh data
        queryClient.invalidateQueries(['payments'])
        queryClient.invalidateQueries(['owner-requests'])
      }
    })
  }
  
  const handleStatusChange = (request, newStatus) => {
    if (newStatus === 'Returned') {
      // Update status to Returned first, then open modal for rating the borrower
      updateMutation.mutate({
        id: request.request_id,
        data: { request_status: newStatus }
      }, {
        onSuccess: () => {
          // Open modal for rating the borrower (status is now Returned)
          setCompleteModal({ isOpen: true, request: { ...request, request_status: 'Returned' } })
          setCompleteForm({
            borrower_rating: '',
            feedback_comment: ''
          })
        }
      })
    } else if (newStatus === 'Completed') {
      // Only mark as completed if both ratings exist, otherwise just update status
      updateMutation.mutate({
        id: request.request_id,
        data: { request_status: newStatus }
      })
    } else if (newStatus === 'Ongoing') {
      // When marking as "Picked Up" (Ongoing), if Cash on Pick-up, mark payments as completed
      const requestPayments = getRequestPayments(request.request_id)
      const cashOnPickupPayments = requestPayments.filter(
        p => p.payment_method === 'Cash on Pick-up' && p.payment_status === 'Pending'
      )
      
      // Mark all Cash on Pick-up payments as completed first
      if (cashOnPickupPayments.length > 0) {
        Promise.all(
          cashOnPickupPayments.map(payment =>
            paymentsAPI.update(payment.payment_id, {
              payment_status: 'Completed',
              date_paid: new Date().toISOString()
            })
          )
        )
        .then(() => {
          toast.success('Payments marked as completed')
          // Now update the request status
          updateMutation.mutate({
            id: request.request_id,
            data: { request_status: newStatus }
          })
        })
        .catch((error) => {
          toast.error('Failed to mark payments as completed')
          console.error('Payment update error:', error)
        })
      } else {
        // No Cash on Pick-up payments to mark, just update the request status
        updateMutation.mutate({
          id: request.request_id,
          data: { request_status: newStatus }
        })
      }
    } else {
      // Direct status update
      updateMutation.mutate({
        id: request.request_id,
        data: { request_status: newStatus }
      })
    }
  }
  
  const handleCompleteSubmit = () => {
    if (!completeModal.request) return
    
    if (!completeForm.borrower_rating) {
      toast.error('Please provide a rating for the borrower')
      return
    }
    
    // Update with borrower rating (owner rates borrower)
    updateMutation.mutate({
      id: completeModal.request.request_id,
      data: {
        borrower_rating: parseInt(completeForm.borrower_rating),
        feedback_comment: completeForm.feedback_comment || null
      }
    }, {
      onSuccess: () => {
        // Refetch request to check if both ratings exist
        queryClient.invalidateQueries(['owner-requests'])
        toast.success('Rating submitted successfully')
      }
    })
    
    setCompleteModal({ isOpen: false, request: null })
    setCompleteForm({
      borrower_rating: '',
      feedback_comment: ''
    })
  }
  
  const getAvailableStatusOptions = (request) => {
    const currentStatus = request.request_status
    const options = []
    
    if (currentStatus === 'Pending') {
      options.push({ value: 'Approved', label: 'Approve' })
      options.push({ value: 'Rejected', label: 'Reject' })
    } else if (currentStatus === 'Approved') {
      // Check if payment is completed or item is free
      // For free items, can mark as picked up immediately
      // For items with payment, all payments must be completed first
      if (isFreeItem(request) || hasCompletedPayment(request.request_id)) {
        options.push({ value: 'Ongoing', label: 'Mark as Picked Up' })
      }
    } else if (currentStatus === 'Ongoing') {
      options.push({ value: 'Returned', label: 'Mark as Returned' })
    } else if (currentStatus === 'Returned') {
      // Show "Rate Borrower" if owner hasn't rated yet
      if (!request.borrower_rating) {
        // This will be handled by a separate button, not in dropdown
      }
      // Only show "Complete Transaction" if both ratings exist
      const hasBorrowerRating = request.borrower_rating
      const hasOwnerRating = request.owner_rating
      if (hasBorrowerRating && hasOwnerRating) {
        options.push({ value: 'Completed', label: 'Complete Transaction' })
      }
    }
    
    return options
  }
  
  const handleViewProof = (proofUrl) => {
    setProofModal({ isOpen: true, proofUrl })
  }

  // Backend already filters requests for this user's items
  // Handle both direct array response and wrapped {data: [...]} response
  const requests = Array.isArray(requestsData) ? requestsData : (requestsData?.data || [])
  const payments = Array.isArray(paymentsData) ? paymentsData : (paymentsData?.data || [])
  
  // Debug logging
  if (process.env.NODE_ENV === 'development') {
    console.log('Owner ApproveRequests - Payments data:', {
      paymentsCount: payments.length,
      payments: payments.map(p => ({
        payment_id: p.payment_id,
        request_id: p.request_id,
        payment_method: p.payment_method,
        payment_status: p.payment_status,
        payment_type: p.payment_type,
        has_proof: !!p.proof_photo_url,
        amount: p.amount
      }))
    })
    console.log('Owner ApproveRequests - Approved requests:', {
      approvedCount: requests.filter(r => r.request_status === 'Approved').length,
      approvedRequestIds: requests.filter(r => r.request_status === 'Approved').map(r => r.request_id)
    })
  }
  
  // Create a map of payments by request_id for easy lookup
  const paymentsByRequestId = payments.reduce((acc, payment) => {
    if (payment.request_id) {
      if (!acc[payment.request_id]) {
        acc[payment.request_id] = []
      }
      acc[payment.request_id].push(payment)
    }
    return acc
  }, {})
  
  // Filter by status only - backend already filtered by ownership
  const pendingRequests = requests.filter(r => r.request_status === 'Pending')
  const approvedRequests = requests.filter(r => r.request_status === 'Approved')
  const ongoingRequests = requests.filter(r => r.request_status === 'Ongoing')
  const returnedRequests = requests.filter(r => r.request_status === 'Returned')
  const rejectedRequests = requests.filter(r => r.request_status === 'Rejected')
  
  // Helper function to check if request has all required payments completed
  const hasCompletedPayment = (requestId) => {
    const requestPayments = paymentsByRequestId[requestId] || []
    if (requestPayments.length === 0) return false
    // All payments must be completed
    return requestPayments.every(p => p.payment_status === 'Completed')
  }
  
  // Helper function to check if request has any pending payments
  const hasPendingPayments = (requestId) => {
    const requestPayments = paymentsByRequestId[requestId] || []
    return requestPayments.some(p => p.payment_status === 'Pending')
  }
  
  // Helper function to check if item is free
  const isFreeItem = (request) => {
    return !request.item?.rental_fee && !request.item?.deposit_fee
  }
  
  // Helper function to get payments for a request
  const getRequestPayments = (requestId) => {
    return paymentsByRequestId[requestId] || []
  }
  
  const [proofModal, setProofModal] = useState({ isOpen: false, proofUrl: null })
  const [completeModal, setCompleteModal] = useState({ isOpen: false, request: null })
  const [completeForm, setCompleteForm] = useState({
    borrower_rating: '',
    feedback_comment: ''
  })
  const [expandedStatusHistory, setExpandedStatusHistory] = useState({})
  
  // Helper function to build status history
  const buildStatusHistory = (request) => {
    const history = []
    
    // Always start with Pending (when request was created)
    const requestDate = request.date_requested ? new Date(request.date_requested) : (request.created_at ? new Date(request.created_at) : new Date())
    history.push({
      status: 'Pending',
      timestamp: requestDate,
      label: 'Request Created'
    })
    
    // Check if there are payments and when they were verified
    const requestPayments = getRequestPayments(request.request_id)
    const hasCompletedPayment = requestPayments.length > 0 && requestPayments.every(p => p.payment_status === 'Completed')
    
    if (requestPayments.length > 0) {
      // Payment submitted
      const paymentCreated = requestPayments[0].created_at ? new Date(requestPayments[0].created_at) : null
      if (paymentCreated) {
        history.push({
          status: 'Payment Submitted',
          timestamp: paymentCreated,
          label: 'Payment Submitted'
        })
      }
      
      // Payment verified (if completed)
      if (hasCompletedPayment) {
        const paymentUpdated = requestPayments.find(p => p.payment_status === 'Completed' && p.updated_at)?.updated_at
        if (paymentUpdated) {
          history.push({
            status: 'Payment Verified',
            timestamp: new Date(paymentUpdated),
            label: 'Payment Verified'
          })
        }
      }
    }
    
    // Add current status if not Pending
    const currentStatus = request.request_status
    const lastUpdate = request.updated_at ? new Date(request.updated_at) : null
    
    if (currentStatus === 'Approved' && lastUpdate) {
      history.push({
        status: 'Approved',
        timestamp: lastUpdate,
        label: 'Request Approved'
      })
    } else if (currentStatus === 'Ongoing' && lastUpdate) {
      history.push({
        status: 'Ongoing',
        timestamp: lastUpdate,
        label: 'Item Picked Up'
      })
    } else if (currentStatus === 'Returned' && lastUpdate) {
      history.push({
        status: 'Returned',
        timestamp: lastUpdate,
        label: 'Item Returned'
      })
    } else if (currentStatus === 'Completed' && lastUpdate) {
      history.push({
        status: 'Completed',
        timestamp: lastUpdate,
        label: 'Transaction Completed'
      })
    } else if (currentStatus === 'Rejected' && lastUpdate) {
      history.push({
        status: 'Rejected',
        timestamp: lastUpdate,
        label: 'Request Rejected'
      })
    }
    
    // Sort by timestamp (oldest first)
    return history.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
  }
  
  const toggleStatusHistory = (requestId) => {
    setExpandedStatusHistory(prev => ({
      ...prev,
      [requestId]: !prev[requestId]
    }))
  }

  const handleApprove = (request) => {
    if (!accountComplete) {
      toast.error('Please complete your account information before approving requests')
      navigate('/profile')
      return
    }
    setConfirmationModal({
      isOpen: true,
      type: 'approve',
      request: request,
    })
  }

  const handleReject = (request) => {
    if (!accountComplete) {
      toast.error('Please complete your account information before rejecting requests')
      navigate('/profile')
      return
    }
    setConfirmationModal({
      isOpen: true,
      type: 'reject',
      request: request,
    })
  }

  const confirmAction = () => {
    if (!confirmationModal.request) return

    const { request, type } = confirmationModal
    const status = type === 'approve' ? 'Approved' : 'Rejected'
    
    updateMutation.mutate({
      id: request.request_id,
      data: { request_status: status },
    })

    setConfirmationModal({
      isOpen: false,
      type: null,
      request: null,
    })
  }

  const cancelAction = () => {
    setConfirmationModal({
      isOpen: false,
      type: null,
      request: null,
    })
  }

  const handleBorrowerClick = (borrowerId) => {
    setSelectedBorrowerId(borrowerId)
    setIsProfileModalOpen(true)
  }

  const handleSendMessage = (borrowerId) => {
    navigate(`/owner/messages?borrower_id=${borrowerId}`)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Borrow Requests</h1>
        <p className="text-sm text-gray-soft">Review and manage borrow requests for your items</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-soft mb-1">Pending</p>
              <p className="text-2xl font-bold text-charcoal">{pendingRequests.length}</p>
            </div>
            <Clock className="text-yellow-600" size={24} />
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-soft mb-1">Approved</p>
              <p className="text-2xl font-bold text-charcoal">{approvedRequests.length}</p>
            </div>
            <CheckCircle className="text-blue-600" size={24} />
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-soft mb-1">Currently Renting</p>
              <p className="text-2xl font-bold text-charcoal">{ongoingRequests.length}</p>
            </div>
            <Package className="text-purple-600" size={24} />
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-soft mb-1">Rejected</p>
              <p className="text-2xl font-bold text-charcoal">{rejectedRequests.length}</p>
            </div>
            <XCircle className="text-red-600" size={24} />
          </div>
        </Card>
      </div>

      {/* Pending Requests */}
      {pendingRequests.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-charcoal mb-4">Pending Requests</h2>
          <div className="space-y-4">
            {pendingRequests.map((request) => {
              const durationDays = differenceInDays(new Date(request.end_date), new Date(request.start_date)) + 1
              const rentalFee = parseFloat(request.item?.rental_fee || 0)
              const deposit = parseFloat(request.item?.deposit_fee || 0)
              const totalAmount = rentalFee * durationDays
              
              return (
                <Card key={request.request_id} className="overflow-hidden">
                  <div className="flex gap-4">
                    {/* Item Image - Smaller */}
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-200 flex-shrink-0">
                      {request.item?.image_url ? (
                        <img 
                          src={request.item.image_url} 
                          alt={request.item.item_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <Package size={20} />
                        </div>
                      )}
                    </div>

                    {/* Request Details - Compact */}
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-1.5">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-xs font-semibold text-charcoal mb-0.5 truncate">
                            {request.item?.item_name || 'Item'}
                          </h3>
                          <div className="flex items-center gap-2 text-xs text-gray-soft mb-1">
                            <span>Requested by:</span>
                              <button
                                onClick={() => handleBorrowerClick(request.borrower?.borrower_id)}
                                className="text-primary hover:underline font-medium cursor-pointer"
                              >
                                {request.borrower?.full_name || 'Unknown'}
                              </button>
                          </div>
                          <p className="text-xs text-gray-soft">
                            {request.date_requested ? (() => {
                              try {
                                const date = request.date_requested instanceof Date 
                                  ? request.date_requested 
                                  : new Date(request.date_requested);
                                if (isNaN(date.getTime())) return 'Recently';
                                return formatDistanceToNow(date, { addSuffix: true });
                              } catch (e) {
                                return 'Recently';
                              }
                            })() : 'Recently'}
                          </p>
                        </div>
                        <Badge variant="warning" className="text-xs px-2 py-0.5">Pending</Badge>
                      </div>

                      {/* Borrow Details */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3 text-sm">
                        <div>
                          <span className="text-gray-soft">Duration:</span>
                          <span className="font-medium text-charcoal ml-1">{durationDays} {durationDays === 1 ? 'day' : 'days'}</span>
                        </div>
                        <div>
                          <span className="text-gray-soft">Rental Fee:</span>
                          <span className="font-medium text-green-600 ml-1">₱{rentalFee.toFixed(2)}/day</span>
                        </div>
                        <div>
                          <span className="text-gray-soft">Deposit:</span>
                          <span className="font-medium text-charcoal ml-1">₱{deposit.toFixed(2)}</span>
                        </div>
                        <div>
                          <span className="text-gray-soft">Total Amount:</span>
                          <span className="font-bold text-charcoal ml-1">₱{totalAmount.toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleApprove(request)}
                          disabled={updateMutation.isLoading}
                        >
                          <CheckCircle size={16} className="mr-1" />
                          Approve Request
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleReject(request)}
                          disabled={updateMutation.isLoading}
                        >
                          <XCircle size={16} className="mr-1" />
                          Reject
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/owner/messages?borrower_id=${request.borrower?.borrower_id}`)}
                        >
                          <MessageSquare size={16} className="mr-1" />
                          Message
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Approved Requests */}
      {approvedRequests.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-charcoal mb-4">Approved Requests</h2>
          <div className="space-y-4">
            {approvedRequests.map((request) => {
              const durationDays = differenceInDays(new Date(request.end_date), new Date(request.start_date)) + 1
              const rentalFee = parseFloat(request.item?.rental_fee || 0)
              const deposit = parseFloat(request.item?.deposit_fee || 0)
              const totalAmount = rentalFee * durationDays
              
              return (
                <Card key={request.request_id} className="overflow-hidden">
                  <div className="flex gap-4">
                    {/* Item Image - Smaller */}
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-200 flex-shrink-0">
                      {request.item?.image_url ? (
                        <img 
                          src={request.item.image_url} 
                          alt={request.item.item_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <Package size={20} />
                        </div>
                      )}
                    </div>

                    {/* Request Details - Compact */}
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-1.5">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-xs font-semibold text-charcoal mb-0.5 truncate">
                            {request.item?.item_name || 'Item'}
                          </h3>
                          <div className="flex items-center gap-2 text-xs text-gray-soft mb-1">
                            <span>Requested by:</span>
                              <button
                                onClick={() => handleBorrowerClick(request.borrower?.borrower_id)}
                                className="text-primary hover:underline font-medium cursor-pointer"
                              >
                                {request.borrower?.full_name || 'Unknown'}
                              </button>
                          </div>
                          <p className="text-xs text-gray-soft">
                            {request.date_requested ? (() => {
                              try {
                                const date = request.date_requested instanceof Date 
                                  ? request.date_requested 
                                  : new Date(request.date_requested);
                                if (isNaN(date.getTime())) return 'Recently';
                                return formatDistanceToNow(date, { addSuffix: true });
                              } catch (e) {
                                return 'Recently';
                              }
                            })() : 'Recently'}
                          </p>
                        </div>
                        <Badge variant="success" className="text-xs px-2 py-0.5">Approved</Badge>
                      </div>

                      {/* Borrow Details - Compact */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 mb-2 text-xs">
                        <div>
                          <span className="text-gray-soft">Duration:</span>
                          <span className="font-medium text-charcoal ml-1">{durationDays}d</span>
                        </div>
                        <div>
                          <span className="text-gray-soft">Rental:</span>
                          <span className="font-medium text-green-600 ml-1">₱{rentalFee.toFixed(2)}/day</span>
                        </div>
                        <div>
                          <span className="text-gray-soft">Deposit:</span>
                          <span className="font-medium text-charcoal ml-1">₱{deposit.toFixed(2)}</span>
                        </div>
                        <div>
                          <span className="text-gray-soft">Total:</span>
                          <span className="font-bold text-charcoal ml-1">₱{totalAmount.toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Track Borrow Status - Collapsible */}
                      <div className="mb-2">
                        <button
                          onClick={() => toggleStatusHistory(request.request_id)}
                          className="w-full flex items-center justify-between p-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <History size={14} className="text-gray-600" />
                            <span className="text-xs font-medium text-charcoal">Track Borrow Status</span>
                          </div>
                          {expandedStatusHistory[request.request_id] ? (
                            <ChevronUp size={16} className="text-gray-600" />
                          ) : (
                            <ChevronDown size={16} className="text-gray-600" />
                          )}
                        </button>
                        
                        {expandedStatusHistory[request.request_id] && (
                          <div className="mt-2 bg-white border border-gray-200 rounded-lg p-3">
                            {/* Status History */}
                            <div className="mb-3">
                              <h5 className="text-xs font-semibold text-charcoal mb-2">Status History</h5>
                              <div className="space-y-1.5">
                                {buildStatusHistory(request).map((historyItem, idx) => (
                                  <div key={idx} className="flex items-start gap-2 text-xs">
                                    <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                                      historyItem.status === 'Pending' ? 'bg-yellow-500' :
                                      historyItem.status === 'Payment Submitted' ? 'bg-blue-500' :
                                      historyItem.status === 'Payment Verified' ? 'bg-green-500' :
                                      historyItem.status === 'Approved' ? 'bg-blue-600' :
                                      historyItem.status === 'Ongoing' ? 'bg-purple-500' :
                                      historyItem.status === 'Returned' ? 'bg-orange-500' :
                                      historyItem.status === 'Completed' ? 'bg-green-600' :
                                      'bg-red-500'
                                    }`} />
                                    <div className="flex-1 min-w-0">
                                      <span className="font-medium text-charcoal">{historyItem.label}</span>
                                      <span className="text-gray-soft ml-1">• {formatDistanceToNow(historyItem.timestamp, { addSuffix: true })}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                            
                            {/* Payment Verification (if not free item) */}
                            {!isFreeItem(request) && (
                              <div className="mb-3 pb-3 border-b border-gray-200">
                                <h5 className="text-xs font-semibold text-charcoal mb-2">Payment Verification</h5>
                                {(() => {
                                  const requestPayments = getRequestPayments(request.request_id)
                                  const hasPayment = requestPayments.length > 0
                                  
                                  if (!hasPayment) {
                                    return (
                                      <p className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 rounded px-2 py-1">
                                        ⏳ Waiting for payment from borrower
                                      </p>
                                    )
                                  }
                                  
                                  return (
                                    <div className="space-y-1.5">
                                      {requestPayments.map((payment) => (
                                        <div key={payment.payment_id} className="flex items-center justify-between bg-gray-50 rounded px-2 py-1.5">
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <span className="text-xs font-medium text-charcoal">
                                                {payment.payment_type === 'rental' ? 'Rental' : 'Deposit'}
                                              </span>
                                              <span className="text-xs font-bold text-charcoal">₱{parseFloat(payment.amount).toFixed(2)}</span>
                      </div>
                                            <span className="text-xs text-gray-soft">{payment.payment_method} • {payment.payment_status}</span>
                                          </div>
                                          <div className="flex gap-1 ml-2">
                                            {payment.payment_method === 'GCash' && payment.proof_photo_url && (
                                              <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleViewProof(payment.proof_photo_url)}
                                                className="text-xs px-2 py-1 h-auto"
                                              >
                                                <Eye size={12} className="mr-1" />
                                                View
                                              </Button>
                                            )}
                                            {payment.payment_status === 'Pending' && (
                                              <Button
                                                variant="primary"
                                                size="sm"
                                                onClick={() => handleMarkPaid(payment.payment_id, request.request_id)}
                                                disabled={paymentUpdateMutation.isLoading}
                                                className="text-xs px-2 py-1 h-auto"
                                              >
                                                {payment.payment_method === 'GCash' ? 'Verify' : 'Mark Paid'}
                                              </Button>
                                            )}
                                            {payment.payment_status === 'Completed' && (
                                              <Badge variant="success" className="text-xs px-1.5 py-0.5">✓</Badge>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )
                                })()}
                              </div>
                            )}
                            
                            {/* Status Update Controls */}
                            <div>
                              <h5 className="text-xs font-semibold text-charcoal mb-2">Update Status</h5>
                              {(() => {
                                const statusOptions = getAvailableStatusOptions(request)
                                // Show "Rate Borrower" button for Returned status if not rated yet
                                if (request.request_status === 'Returned' && !request.borrower_rating) {
                                  return (
                                    <Button
                                      variant="primary"
                                      onClick={() => {
                                        setCompleteModal({ isOpen: true, request })
                                        setCompleteForm({
                                          borrower_rating: '',
                                          feedback_comment: ''
                                        })
                                      }}
                                      className="text-xs px-3 py-1.5 h-auto w-full"
                                    >
                                      Rate Borrower
                                    </Button>
                                  )
                                }
                                if (statusOptions.length > 0) {
                                  return (
                                    <Select
                                      options={[
                                        { value: '', label: 'Select action...' },
                                        ...statusOptions
                                      ]}
                                      value=""
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          handleStatusChange(request, e.target.value)
                                          e.target.value = ''
                                        }
                                      }}
                                      className="text-xs"
                                    />
                                  )
                                }
                                return (
                                  <p className="text-xs text-gray-soft">No status update available</p>
                                )
                              })()}
                            </div>
                          </div>
                        )}
                        
                        {/* Message Button */}
                        <div className="flex justify-end mt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/owner/messages?borrower_id=${request.borrower?.borrower_id}`)}
                            className="text-xs px-3 py-1.5 h-auto"
                        >
                            <MessageSquare size={14} className="mr-1" />
                          Message
                        </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Ongoing Requests */}
      {ongoingRequests.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-charcoal mb-4">Ongoing Requests</h2>
          <div className="space-y-4">
            {ongoingRequests.map((request) => {
              const durationDays = differenceInDays(new Date(request.end_date), new Date(request.start_date)) + 1
              
              return (
                <Card key={request.request_id} className="overflow-hidden">
                  <div className="flex gap-3">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-200 flex-shrink-0">
                      {request.item?.image_url ? (
                        <img 
                          src={request.item.image_url} 
                          alt={request.item.item_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <Package size={20} />
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-1.5">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-xs font-semibold text-charcoal mb-0.5 truncate">
                            {request.item?.item_name || 'Item'}
                          </h3>
                          <p className="text-xs text-gray-soft">
                            Borrowed by: {request.borrower?.full_name || 'Unknown'}
                          </p>
                        </div>
                        <Badge variant="info" className="text-xs px-2 py-0.5">Ongoing</Badge>
                      </div>
                      <p className="text-xs text-gray-soft mb-2">Return due: {format(new Date(request.end_date), 'MMM d, yyyy')}</p>
                      
                      {/* Track Borrow Status - Collapsible */}
                      <div className="mb-2">
                        <button
                          onClick={() => toggleStatusHistory(request.request_id)}
                          className="w-full flex items-center justify-between p-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <History size={14} className="text-gray-600" />
                            <span className="text-xs font-medium text-charcoal">Track Borrow Status</span>
                          </div>
                          {expandedStatusHistory[request.request_id] ? (
                            <ChevronUp size={16} className="text-gray-600" />
                          ) : (
                            <ChevronDown size={16} className="text-gray-600" />
                          )}
                        </button>
                        
                        {expandedStatusHistory[request.request_id] && (
                          <div className="mt-2 bg-white border border-gray-200 rounded-lg p-3">
                            {/* Status History */}
                            <div className="mb-3">
                              <h5 className="text-xs font-semibold text-charcoal mb-2">Status History</h5>
                              <div className="space-y-1.5">
                                {buildStatusHistory(request).map((historyItem, idx) => (
                                  <div key={idx} className="flex items-start gap-2 text-xs">
                                    <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                                      historyItem.status === 'Pending' ? 'bg-yellow-500' :
                                      historyItem.status === 'Payment Submitted' ? 'bg-blue-500' :
                                      historyItem.status === 'Payment Verified' ? 'bg-green-500' :
                                      historyItem.status === 'Approved' ? 'bg-blue-600' :
                                      historyItem.status === 'Ongoing' ? 'bg-purple-500' :
                                      historyItem.status === 'Returned' ? 'bg-orange-500' :
                                      historyItem.status === 'Completed' ? 'bg-green-600' :
                                      'bg-red-500'
                                    }`} />
                                    <div className="flex-1 min-w-0">
                                      <span className="font-medium text-charcoal">{historyItem.label}</span>
                                      <span className="text-gray-soft ml-1">• {formatDistanceToNow(historyItem.timestamp, { addSuffix: true })}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                            
                            {/* Status Update Controls */}
                            <div>
                              <h5 className="text-xs font-semibold text-charcoal mb-2">Update Status</h5>
                              {(() => {
                                const statusOptions = getAvailableStatusOptions(request)
                                // Show "Rate Borrower" button for Returned status if not rated yet
                                if (request.request_status === 'Returned' && !request.borrower_rating) {
                                  return (
                                    <Button
                                      variant="primary"
                                      onClick={() => {
                                        setCompleteModal({ isOpen: true, request })
                                        setCompleteForm({
                                          borrower_rating: '',
                                          feedback_comment: ''
                                        })
                                      }}
                                      className="text-xs px-3 py-1.5 h-auto w-full"
                                    >
                                      Rate Borrower
                                    </Button>
                                  )
                                }
                                if (statusOptions.length > 0) {
                                  return (
                                    <Select
                                      options={[
                                        { value: '', label: 'Select action...' },
                                        ...statusOptions
                                      ]}
                                      value=""
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          handleStatusChange(request, e.target.value)
                                          e.target.value = ''
                                        }
                                      }}
                                      className="text-xs"
                                    />
                                  )
                                }
                                return (
                                  <p className="text-xs text-gray-soft">No status update available</p>
                                )
                              })()}
                            </div>
                          </div>
                        )}
                        
                        {/* Message Button */}
                        <div className="flex justify-end mt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/owner/messages?borrower_id=${request.borrower?.borrower_id}`)}
                            className="text-xs px-3 py-1.5 h-auto"
                          >
                            <MessageSquare size={14} className="mr-1" />
                            Message
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Returned Requests */}
      {returnedRequests.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-charcoal mb-4">Returned Requests</h2>
          <div className="space-y-4">
            {returnedRequests.map((request) => {
              return (
                <Card key={request.request_id} className="overflow-hidden">
                  <div className="flex gap-3">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-200 flex-shrink-0">
                      {request.item?.image_url ? (
                        <img 
                          src={request.item.image_url} 
                          alt={request.item.item_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <Package size={20} />
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-1.5">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-xs font-semibold text-charcoal mb-0.5 truncate">
                            {request.item?.item_name || 'Item'}
                          </h3>
                          <p className="text-xs text-gray-soft">
                            Returned by: {request.borrower?.full_name || 'Unknown'}
                          </p>
                        </div>
                        <Badge variant="success" className="text-xs px-2 py-0.5">Returned</Badge>
                      </div>
                      <div className="bg-green-50 border border-green-200 rounded-lg p-2 mb-2">
                        <p className="text-xs text-green-800">
                          <Info size={12} className="inline mr-1" />
                          Deposit has been automatically refunded.
                        </p>
                      </div>
                      
                      {/* Track Borrow Status - Collapsible */}
                      <div className="mb-2">
                        <button
                          onClick={() => toggleStatusHistory(request.request_id)}
                          className="w-full flex items-center justify-between p-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <History size={14} className="text-gray-600" />
                            <span className="text-xs font-medium text-charcoal">Track Borrow Status</span>
                          </div>
                          {expandedStatusHistory[request.request_id] ? (
                            <ChevronUp size={16} className="text-gray-600" />
                          ) : (
                            <ChevronDown size={16} className="text-gray-600" />
                          )}
                        </button>
                        
                        {expandedStatusHistory[request.request_id] && (
                          <div className="mt-2 bg-white border border-gray-200 rounded-lg p-3">
                            {/* Status History */}
                            <div className="mb-3">
                              <h5 className="text-xs font-semibold text-charcoal mb-2">Status History</h5>
                              <div className="space-y-1.5">
                                {buildStatusHistory(request).map((historyItem, idx) => (
                                  <div key={idx} className="flex items-start gap-2 text-xs">
                                    <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                                      historyItem.status === 'Pending' ? 'bg-yellow-500' :
                                      historyItem.status === 'Payment Submitted' ? 'bg-blue-500' :
                                      historyItem.status === 'Payment Verified' ? 'bg-green-500' :
                                      historyItem.status === 'Approved' ? 'bg-blue-600' :
                                      historyItem.status === 'Ongoing' ? 'bg-purple-500' :
                                      historyItem.status === 'Returned' ? 'bg-orange-500' :
                                      historyItem.status === 'Completed' ? 'bg-green-600' :
                                      'bg-red-500'
                                    }`} />
                                    <div className="flex-1 min-w-0">
                                      <span className="font-medium text-charcoal">{historyItem.label}</span>
                                      <span className="text-gray-soft ml-1">• {formatDistanceToNow(historyItem.timestamp, { addSuffix: true })}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                            
                            {/* Status Update Controls */}
                            <div>
                              <h5 className="text-xs font-semibold text-charcoal mb-2">Update Status</h5>
                              {(() => {
                                const statusOptions = getAvailableStatusOptions(request)
                                // Show "Rate Borrower" button for Returned status if not rated yet
                                if (request.request_status === 'Returned' && !request.borrower_rating) {
                                  return (
                                    <Button
                                      variant="primary"
                                      onClick={() => {
                                        setCompleteModal({ isOpen: true, request })
                                        setCompleteForm({
                                          borrower_rating: '',
                                          feedback_comment: ''
                                        })
                                      }}
                                      className="text-xs px-3 py-1.5 h-auto w-full"
                                    >
                                      Rate Borrower
                                    </Button>
                                  )
                                }
                                if (statusOptions.length > 0) {
                                  return (
                                    <Select
                                      options={[
                                        { value: '', label: 'Select action...' },
                                        ...statusOptions
                                      ]}
                                      value=""
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          handleStatusChange(request, e.target.value)
                                          e.target.value = ''
                                        }
                                      }}
                                      className="text-xs"
                                    />
                                  )
                                }
                                return (
                                  <p className="text-xs text-gray-soft">No status update available</p>
                                )
                              })()}
                            </div>
                          </div>
                        )}
                        
                        {/* Message Button */}
                        <div className="flex justify-end mt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/owner/messages?borrower_id=${request.borrower?.borrower_id}`)}
                            className="text-xs px-3 py-1.5 h-auto"
                          >
                            <MessageSquare size={14} className="mr-1" />
                            Message
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {requests.length === 0 && (
        <Card>
          <div className="text-center py-12">
            <Clock className="mx-auto mb-4 text-gray-400" size={32} />
            <p className="text-gray-soft text-sm">No requests yet</p>
            <p className="text-gray-soft text-xs mt-2">
              Requests for your items will appear here
            </p>
          </div>
        </Card>
      )}

      {/* Confirmation Modal */}
      <Modal
        isOpen={confirmationModal.isOpen}
        onClose={cancelAction}
        title={confirmationModal.type === 'approve' ? 'Approve Request' : 'Reject Request'}
        size="md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
              confirmationModal.type === 'approve' 
                ? 'bg-green-100' 
                : 'bg-red-100'
            }`}>
              {confirmationModal.type === 'approve' ? (
                <CheckCircle className="text-green-600" size={20} />
              ) : (
                <XCircle className="text-red-600" size={20} />
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-soft mb-3">
                Are you sure you want to {confirmationModal.type === 'approve' ? 'approve' : 'reject'} this request?
              </p>
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div>
                  <span className="text-xs text-gray-soft">Item:</span>
                  <p className="text-sm font-semibold text-charcoal">
                    {confirmationModal.request?.item?.item_name || 'Unknown Item'}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-gray-soft">Borrower:</span>
                  <p className="text-sm font-semibold text-charcoal">
                    {confirmationModal.request?.borrower?.full_name || 'Unknown Borrower'}
                  </p>
                </div>
              </div>
              {confirmationModal.type === 'approve' && (
                <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-start gap-2">
                  <AlertTriangle className="text-yellow-600 flex-shrink-0 mt-0.5" size={16} />
                  <p className="text-xs text-yellow-800">
                    Note: All other pending requests for this item will be automatically rejected.
                  </p>
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={cancelAction}
              className="flex-1"
              disabled={updateMutation.isLoading}
            >
              Cancel
            </Button>
            <Button
              variant={confirmationModal.type === 'approve' ? 'primary' : 'danger'}
              onClick={confirmAction}
              className="flex-1"
              loading={updateMutation.isLoading}
            >
              {confirmationModal.type === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Proof Photo Modal */}
      <Modal
        isOpen={proofModal.isOpen}
        onClose={() => setProofModal({ isOpen: false, proofUrl: null })}
        title="Payment Proof"
        size="lg"
      >
        <div className="space-y-4">
          {proofModal.proofUrl && (
            <div className="flex justify-center">
              <img 
                src={proofModal.proofUrl} 
                alt="Payment proof" 
                className="max-w-full h-auto rounded-lg border border-gray-200"
                style={{ maxHeight: '500px' }}
              />
            </div>
          )}
        </div>
      </Modal>

      {/* Rate Borrower Modal (shown when marking as Returned) */}
      <Modal
        isOpen={completeModal.isOpen}
        onClose={() => setCompleteModal({ isOpen: false, request: null })}
        title="Rate Borrower"
        size="sm"
      >
        {completeModal.request && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                Please rate the borrower and provide feedback about your experience.
              </p>
            </div>
            
            <div>
              <label className="label">Rate Borrower (1-5) *</label>
              <Select
                options={[
                  { value: '', label: 'Select rating...' },
                  { value: '1', label: '1 - Poor' },
                  { value: '2', label: '2 - Fair' },
                  { value: '3', label: '3 - Good' },
                  { value: '4', label: '4 - Very Good' },
                  { value: '5', label: '5 - Excellent' }
                ]}
                value={completeForm.borrower_rating}
                onChange={(e) => setCompleteForm({ ...completeForm, borrower_rating: e.target.value })}
              />
            </div>
            
            <div>
              <label className="label">Feedback (Optional)</label>
              <textarea
                className="input-field"
                rows={3}
                placeholder="Share your experience with the borrower..."
                value={completeForm.feedback_comment}
                onChange={(e) => setCompleteForm({ ...completeForm, feedback_comment: e.target.value })}
              />
            </div>
            
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setCompleteModal({ isOpen: false, request: null })}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleCompleteSubmit}
                disabled={updateMutation.isLoading || !completeForm.borrower_rating}
              >
                Submit Rating
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Borrower Profile Modal */}
      <BorrowerProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => {
          setIsProfileModalOpen(false)
          setSelectedBorrowerId(null)
        }}
        borrowerId={selectedBorrowerId}
        onSendMessage={handleSendMessage}
      />
    </div>
  )
}

