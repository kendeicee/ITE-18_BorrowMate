import { useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { requestItemsAPI, paymentsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { Clock, CheckCircle, XCircle, Calendar, AlertCircle, Search, Package, RotateCcw, Star, ChevronDown, ChevronUp, History } from 'lucide-react'
import { format, differenceInDays, formatDistanceToNow } from 'date-fns'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import PaymentModal from '../../components/PaymentModal'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import toast from 'react-hot-toast'

export default function BorrowRequests() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [paymentModal, setPaymentModal] = useState({ isOpen: false, request: null })
  const [expandedStatusHistory, setExpandedStatusHistory] = useState({})
  const [ratingModal, setRatingModal] = useState({ isOpen: false, request: null })
  const [ratingForm, setRatingForm] = useState({
    owner_rating: '',
    feedback_comment: ''
  })

  const { data: requestsData, isLoading } = useQuery({
    queryKey: ['my-requests'],
    queryFn: () => requestItemsAPI.getAll(),
  })

  const { data: paymentsData } = useQuery({
    queryKey: ['payments'],
    queryFn: () => paymentsAPI.getAll(),
  })

  // Handle both direct array response and wrapped {data: [...]} response
  const requests = Array.isArray(requestsData) ? requestsData : (requestsData?.data || [])
  const payments = Array.isArray(paymentsData) ? paymentsData : (paymentsData?.data || [])

  // Get request IDs that have payments (for status checking)
  const requestPaymentsMap = payments.reduce((acc, payment) => {
    if (payment.request_id) {
      if (!acc[payment.request_id]) {
        acc[payment.request_id] = []
      }
      acc[payment.request_id].push(payment)
    }
    return acc
  }, {})
  
  // Helper to check if request has completed payment
  const hasCompletedPayment = (requestId) => {
    const requestPayments = requestPaymentsMap[requestId] || []
    return requestPayments.some(p => p.payment_status === 'Completed' && p.payment_type === 'rental')
  }
  
  // Helper to check if request has any payment (pending or completed)
  const hasAnyPayment = (requestId) => {
    return requestPaymentsMap[requestId] && requestPaymentsMap[requestId].length > 0
  }

  // Filter to show Pending, Approved (unpaid), Ongoing, and Returned items
  // Exclude Completed items (they should only appear in Borrow History)
  // Also exclude requests for items owned by the current user
  const filteredRequests = requests.filter(request => {
    // Exclude requests for items owned by the current user (by email comparison)
    // This prevents showing requests for own items, even if they were created before validation
    if (user?.email && request.item?.owner?.email === user.email) {
      return false
    }
    
    // Exclude completed items
    if (request.request_status === 'Completed') return false
    
    // Show pending items
    if (request.request_status === 'Pending') return true
    
    // Show approved items
    if (request.request_status === 'Approved') {
      // Free items (no rental fee and no deposit fee) don't need payment
      const isFree = !request.item?.rental_fee && !request.item?.deposit_fee
      if (isFree) return true
      // Show both unpaid and paid approved items (paid items can proceed to pick up)
      return true
    }
    
    // Show Ongoing and Returned items
    if (['Ongoing', 'Returned'].includes(request.request_status)) return true
    
    return false
  })

  const getStatusBadge = (status, request) => {
    // Check if overdue
    if (status === 'Approved' && request.end_date) {
      const daysUntilDue = differenceInDays(new Date(request.end_date), new Date())
      if (daysUntilDue < 0) {
        return {
          label: 'Overdue',
          variant: 'danger',
          className: 'bg-red-100 text-red-700 border-red-200'
        }
      }
    }

    switch (status) {
      case 'Pending':
        return {
          label: 'Pending',
          variant: 'warning',
          className: 'bg-orange-100 text-orange-700 border-orange-200'
        }
      case 'Approved':
        return {
          label: 'Approved',
          variant: 'success',
          className: 'bg-blue-100 text-blue-700 border-blue-200'
        }
      case 'Ongoing':
        return {
          label: 'Ongoing',
          variant: 'info',
          className: 'bg-purple-100 text-purple-700 border-purple-200'
        }
      case 'Rejected':
        return {
          label: 'Rejected',
          variant: 'danger',
          className: 'bg-red-100 text-red-700 border-red-200'
        }
      case 'Returned':
        return {
          label: 'Returned',
          variant: 'success',
          className: 'bg-green-100 text-green-700 border-green-200'
        }
      default:
        return {
          label: status,
          variant: 'default',
          className: 'bg-gray-100 text-gray-700 border-gray-200'
        }
    }
  }

  const calculateRentalFee = (request) => {
    if (!request.item) return 0
    if (request.item.rental_fee && request.start_date && request.end_date) {
      const days = differenceInDays(new Date(request.end_date), new Date(request.start_date)) + 1
      return parseFloat(request.item.rental_fee) * Math.max(1, days)
    }
    return 0
  }

  const handlePayment = (request) => {
    setPaymentModal({ isOpen: true, request })
  }

  // Mutation to update request status
  const updateStatusMutation = useMutation({
    mutationFn: ({ requestId, status, ratings }) => {
      const updateData = { request_status: status }
      if (ratings) {
        if (ratings.borrower_rating) updateData.borrower_rating = ratings.borrower_rating
        if (ratings.owner_rating) updateData.owner_rating = ratings.owner_rating
        if (ratings.feedback_comment) updateData.feedback_comment = ratings.feedback_comment
      }
      return requestItemsAPI.update(requestId, updateData)
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['my-requests'])
      toast.success('Status updated successfully')
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update status')
    }
  })

  const handleMarkPickedUp = (request) => {
    updateStatusMutation.mutate({ 
      requestId: request.request_id, 
      status: 'Ongoing' 
    })
  }

  const handleMarkReturned = (request) => {
    // Open rating modal when marking as returned
    updateStatusMutation.mutate({ 
      requestId: request.request_id, 
      status: 'Returned' 
    }, {
      onSuccess: () => {
        // Open modal to rate the owner (status is now Returned)
        setRatingModal({ isOpen: true, request: { ...request, request_status: 'Returned' } })
        setRatingForm({
          owner_rating: '',
          feedback_comment: ''
        })
      }
    })
  }

  const handleRatingSubmit = () => {
    if (!ratingModal.request) return
    
    if (!ratingForm.owner_rating) {
      toast.error('Please provide a rating for the owner')
      return
    }
    
    // Update with owner rating (borrower rates owner)
    // Use requestItemsAPI.update directly to update only ratings without changing status
    requestItemsAPI.update(ratingModal.request.request_id, {
      owner_rating: parseInt(ratingForm.owner_rating),
      feedback_comment: ratingForm.feedback_comment || null
    }).then(() => {
      queryClient.invalidateQueries(['my-requests'])
      queryClient.invalidateQueries(['borrower-requests'])
      toast.success('Rating submitted successfully')
    }).catch((error) => {
      toast.error(error.response?.data?.message || 'Failed to submit rating')
    })
    
    setRatingModal({ isOpen: false, request: null })
    setRatingForm({
      owner_rating: '',
      feedback_comment: ''
      })
  }

  // Check if item is free
  const isFreeItem = (request) => {
    return !request.item?.rental_fee && !request.item?.deposit_fee
  }
  
  // Helper function to get payments for a request
  const getRequestPayments = (requestId) => {
    return requestPaymentsMap[requestId] || []
  }
  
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">My Borrow Requests</h1>
        <p className="text-sm text-gray-soft">Track your borrowing requests and rental history</p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-soft" size={18} />
        <input
          type="text"
          placeholder="Search items, users, or categories..."
          className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
        />
      </div>

      {isLoading ? (
        <div className="text-center py-12">
          <p className="text-gray-soft">Loading requests...</p>
        </div>
      ) : filteredRequests.length > 0 ? (
        <div className="space-y-4">
          {filteredRequests.map((request) => {
            const statusBadge = getStatusBadge(request.request_status, request)
            const rentalFee = calculateRentalFee(request)
            const days = request.start_date && request.end_date
              ? differenceInDays(new Date(request.end_date), new Date(request.start_date)) + 1
              : 0
            const isOverdue = request.request_status === 'Approved' && request.end_date && 
                             differenceInDays(new Date(request.end_date), new Date()) < 0

            return (
              <div key={request.request_id} className="bg-white rounded-lg shadow-soft p-4 hover:shadow-medium transition-shadow">
                <div className="flex gap-4">
                  {/* Item Image */}
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-200 flex-shrink-0">
                    {request.item?.image_url ? (
                      <img
                        src={request.item.image_url}
                        alt={request.item.item_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-primary-light">
                        <span className="text-primary text-2xl font-bold">
                          {request.item?.item_name?.charAt(0) || '?'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Item Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-xs font-semibold text-charcoal mb-0.5 truncate">
                          {request.item?.item_name || 'Item'}
                        </h3>
                        <p className="text-xs text-gray-soft">
                          Owner: {request.item?.owner?.full_name || 'Unknown'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={statusBadge.className}>
                          {statusBadge.label}
                        </Badge>
                        {/* Show payment status for paid items */}
                        {request.request_status === 'Approved' && 
                         !isFreeItem(request) && 
                         hasCompletedPayment(request.request_id) && (
                          <Badge variant="success" className="bg-green-100 text-green-700 border-green-200 text-xs">
                            Paid
                          </Badge>
                        )}
                        {request.request_status === 'Approved' && 
                         !isFreeItem(request) && 
                         hasAnyPayment(request.request_id) && 
                         !hasCompletedPayment(request.request_id) && (
                          <Badge variant="warning" className="bg-yellow-100 text-yellow-700 border-yellow-200 text-xs">
                            Payment Pending
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 mt-2 mb-2 text-xs">
                      <div className="text-gray-soft">
                        <span>Duration: {days}d</span>
                      </div>
                      <div className="text-gray-soft">
                        <span>Rental: {request.item?.rental_fee ? `₱${parseFloat(request.item.rental_fee).toFixed(0)}/day` : 'Free'}</span>
                      </div>
                      {request.start_date && (
                        <div className="text-gray-soft">
                          <span>Start: {format(new Date(request.start_date), 'MMM d')}</span>
                        </div>
                      )}
                      <div className="text-gray-soft">
                        <span>Date: {request.date_requested || request.created_at ? format(new Date(request.date_requested || request.created_at), 'MMM d') : 'N/A'}</span>
                      </div>
                    </div>

                    {/* Overdue/Rejected Warning */}
                    {isOverdue && (
                      <div className="mb-2 flex items-center gap-2 text-red-600 text-xs">
                        <AlertCircle size={12} />
                        <span>This item is overdue! Please return it.</span>
                      </div>
                    )}
                    {request.request_status === 'Rejected' && (
                      <div className="mb-2 flex items-center gap-2 text-red-600 text-xs">
                        <AlertCircle size={12} />
                        <span>Item no longer available.</span>
                      </div>
                    )}

                    {/* Track Borrow Status - Collapsible */}
                    <div className="mt-2">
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

                    {/* Action Buttons */}
                          <div>
                            <h5 className="text-xs font-semibold text-charcoal mb-2">Actions</h5>
                            <div className="flex flex-col gap-2">
                              {/* Payment button */}
                      {request.request_status === 'Approved' && 
                       !isFreeItem(request) && 
                               !hasAnyPayment(request.request_id) && (
                        <Button
                          variant="primary"
                          onClick={() => handlePayment(request)}
                                  className="text-xs px-3 py-1.5 h-auto w-full"
                        >
                                  Make Payment
                        </Button>
                      )}
                      
                              {/* Mark as Picked Up */}
                      {request.request_status === 'Approved' && 
                               (isFreeItem(request) || hasCompletedPayment(request.request_id) || 
                                (hasAnyPayment(request.request_id) && !hasCompletedPayment(request.request_id) && 
                                 requestPaymentsMap[request.request_id]?.some(p => p.payment_method === 'Cash on Pick-up'))) && (
                        <Button
                          variant="success"
                          onClick={() => handleMarkPickedUp(request)}
                          disabled={updateStatusMutation.isLoading}
                                  className="text-xs px-3 py-1.5 h-auto w-full flex items-center justify-center gap-2"
                        >
                                  <Package size={14} />
                          Mark as Picked Up
                        </Button>
                      )}
                      
                              {/* Mark as Returned */}
                      {request.request_status === 'Ongoing' && (
                        <Button
                          variant="info"
                          onClick={() => handleMarkReturned(request)}
                          disabled={updateStatusMutation.isLoading}
                                  className="text-xs px-3 py-1.5 h-auto w-full flex items-center justify-center gap-2"
                        >
                                  <RotateCcw size={14} />
                          Mark as Returned
                        </Button>
                      )}
                      
                              {/* Rate Owner (for Returned status) */}
                              {request.request_status === 'Returned' && !request.owner_rating && (
                        <Button
                                  variant="primary"
                                  onClick={() => {
                                    setRatingModal({ isOpen: true, request })
                                    setRatingForm({
                                      owner_rating: '',
                                      feedback_comment: ''
                                    })
                                  }}
                                  className="text-xs px-3 py-1.5 h-auto w-full flex items-center justify-center gap-2"
                        >
                                  <Star size={14} />
                                  Rate Owner
                        </Button>
                              )}
                              
                              {request.request_status !== 'Approved' && request.request_status !== 'Ongoing' && request.request_status !== 'Returned' && (
                                <p className="text-xs text-gray-soft text-center py-2">No actions available</p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="bg-white rounded-lg p-8 text-center shadow-soft">
          <Clock className="mx-auto mb-3 text-gray-400" size={32} />
          <p className="text-gray-soft text-sm">No requests yet</p>
          <p className="text-gray-soft text-xs mt-2">
            Start browsing items to make your first request
          </p>
        </div>
      )}
      
      {/* Payment Modal */}
      <PaymentModal
        isOpen={paymentModal.isOpen}
        onClose={() => setPaymentModal({ isOpen: false, request: null })}
        requestId={paymentModal.request?.request_id}
        itemId={paymentModal.request?.item_id}
        ownerId={paymentModal.request?.item?.owner_id}
        amount={paymentModal.request ? calculateRentalFee(paymentModal.request) : 0}
        depositFee={paymentModal.request ? parseFloat(paymentModal.request.item?.deposit_fee || 0) : 0}
      />
      
      {/* Rate Owner Modal */}
      <Modal
        isOpen={ratingModal.isOpen}
        onClose={() => setRatingModal({ isOpen: false, request: null })}
        title="Rate Owner"
        size="sm"
      >
        {ratingModal.request && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                Please rate the owner and provide feedback about your experience.
              </p>
            </div>
            
            <div>
              <label className="label">Rate Owner (1-5) *</label>
              <Select
                options={[
                  { value: '', label: 'Select rating...' },
                  { value: '1', label: '1 - Poor' },
                  { value: '2', label: '2 - Fair' },
                  { value: '3', label: '3 - Good' },
                  { value: '4', label: '4 - Very Good' },
                  { value: '5', label: '5 - Excellent' }
                ]}
                value={ratingForm.owner_rating}
                onChange={(e) => setRatingForm({ ...ratingForm, owner_rating: e.target.value })}
              />
            </div>
            
            <div>
              <label className="label">Feedback (Optional)</label>
              <textarea
                className="input-field"
                rows={3}
                placeholder="Share your experience with the owner..."
                value={ratingForm.feedback_comment}
                onChange={(e) => setRatingForm({ ...ratingForm, feedback_comment: e.target.value })}
              />
            </div>
            
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setRatingModal({ isOpen: false, request: null })}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleRatingSubmit}
                disabled={updateStatusMutation.isLoading || !ratingForm.owner_rating}
              >
                Submit Rating
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
