import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { itemsAPI, requestItemsAPI, biddingsAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { isAccountComplete } from '../utils/accountCheck'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import Modal from './ui/Modal'
import Card from './ui/Card'
import Badge from './ui/Badge'
import Button from './ui/Button'
import Input from './ui/Input'
import { 
  Package, 
  Calendar, 
  Star,
  MessageSquare,
  ArrowLeft,
  Gavel,
  Clock,
  CheckCircle
} from 'lucide-react'
import { formatDistanceToNow, differenceInSeconds } from 'date-fns'

export default function ItemDetailsModal({ isOpen, onClose, itemId }) {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [requestData, setRequestData] = useState({
    start_date: '',
    end_date: '',
  })
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [bidAmount, setBidAmount] = useState('')
  const [timeRemaining, setTimeRemaining] = useState({ hours: 0, minutes: 0, seconds: 0 })

  const { data: itemData, isLoading } = useQuery({
    queryKey: ['item', itemId],
    queryFn: () => itemsAPI.getById(itemId),
    enabled: !!itemId && isOpen,
  })

  const { data: biddingsData, refetch: refetchBiddings } = useQuery({
    queryKey: ['biddings', itemId],
    queryFn: () => biddingsAPI.getByItem(itemId),
    enabled: !!itemId && isOpen && (itemData?.data?.status === 'Bidding' || itemData?.data?.status === 'Under Bidding'),
    refetchInterval: 5000,
  })

  const requestMutation = useMutation({
    mutationFn: (data) => requestItemsAPI.create(data),
    onSuccess: () => {
      toast.success('Borrow request submitted successfully!')
      setRequestData({ start_date: '', end_date: '' })
      setShowConfirmModal(false)
      queryClient.invalidateQueries(['request-items'])
      queryClient.invalidateQueries(['all-requests'])
      queryClient.invalidateQueries(['pending-requests'])
      queryClient.invalidateQueries(['notifications'])
      queryClient.invalidateQueries(['notifications-unread-count'])
      onClose()
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to submit request')
      setShowConfirmModal(false)
    },
  })

  const [showBidConfirmModal, setShowBidConfirmModal] = useState(false)

  const bidMutation = useMutation({
    mutationFn: (data) => biddingsAPI.create(data),
    onSuccess: () => {
      toast.success('Bid placed successfully!')
      setBidAmount('')
      setShowBidConfirmModal(false)
      refetchBiddings()
      queryClient.invalidateQueries(['biddings'])
      queryClient.invalidateQueries(['my-biddings'])
      // Redirect to biddings page after successful bid
      navigate('/borrower/bidding')
      onClose()
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to place bid')
      setShowBidConfirmModal(false)
    },
  })

  const item = itemData?.data
  const biddings = biddingsData?.data || []
  const isBiddingItem = item && (item.status === 'Bidding' || item.status === 'Under Bidding')

  // Get highest bid
  const highestBid = biddings.length > 0 
    ? biddings.reduce((max, bid) => parseFloat(bid.bid_amount) > parseFloat(max.bid_amount) ? bid : max, biddings[0])
    : null

  // Get unique participants
  const participants = biddings.reduce((acc, bid) => {
    const existing = acc.find(p => p.bidder_id === bid.bidder_id)
    if (!existing) {
      acc.push({
        bidder_id: bid.bidder_id,
        bidder_name: bid.bidder?.full_name || `Bidder #${bid.bidder_id}`,
        highest_bid: parseFloat(bid.bid_amount),
        last_bid_time: bid.created_at || bid.bid_date,
        is_leading: highestBid && bid.bid_id === highestBid.bid_id
      })
    } else {
      if (parseFloat(bid.bid_amount) > existing.highest_bid) {
        existing.highest_bid = parseFloat(bid.bid_amount)
        existing.last_bid_time = bid.created_at || bid.bid_date
        existing.is_leading = highestBid && bid.bid_id === highestBid.bid_id
      }
    }
    return acc
  }, []).sort((a, b) => b.highest_bid - a.highest_bid)

  // Get bid increment - try multiple possible field names
  const bidIncrement = item 
    ? parseFloat(item.bid_increment || item.bid_increment_amount || 50)
    : 50

  const nextBidAmount = item 
    ? (highestBid 
        ? parseFloat(highestBid.bid_amount) + bidIncrement
        : parseFloat(item.min_bid_price || 0))
    : 0

  useEffect(() => {
    if (nextBidAmount > 0 && !bidAmount && isBiddingItem) {
      setBidAmount(nextBidAmount.toFixed(0))
    }
  }, [nextBidAmount, isBiddingItem])

  // Countdown timer - use bid_end_date from item
  useEffect(() => {
    if (!isBiddingItem || !item) return

    // Try multiple possible field names for bid end date
    const endDate = item.bid_end_date || item.bid_end || item.end_date
    
    // Debug logging
    if (process.env.NODE_ENV === 'development') {
      console.log('Item data:', item)
      console.log('Bid end date:', endDate)
      console.log('All date fields:', {
        bid_end_date: item.bid_end_date,
        bid_end: item.bid_end,
        end_date: item.end_date
      })
    }
    
    if (!endDate) {
      // If no end date is set, show 00:00:00
      setTimeRemaining({ hours: 0, minutes: 0, seconds: 0 })
      return
    }

    const end = new Date(endDate)
    
    // Check if date is valid
    if (isNaN(end.getTime())) {
      console.error('Invalid end date:', endDate)
      setTimeRemaining({ hours: 0, minutes: 0, seconds: 0 })
      return
    }

    const updateTimer = () => {
      const now = new Date()
      const diff = differenceInSeconds(end, now)
      
      if (diff <= 0) {
        setTimeRemaining({ hours: 0, minutes: 0, seconds: 0 })
        return
      }

      const hours = Math.floor(diff / 3600)
      const minutes = Math.floor((diff % 3600) / 60)
      const seconds = diff % 60
      setTimeRemaining({ hours, minutes, seconds })
    }

    updateTimer()
    const interval = setInterval(updateTimer, 1000)
    return () => clearInterval(interval)
  }, [item?.bid_end_date, item?.bid_end, item?.end_date, isBiddingItem])

  const handleRequestSubmit = (e) => {
    e.preventDefault()
    
    if (!isAccountComplete(user)) {
      toast.error('Please complete your account information before making a request')
      navigate('/profile')
      return
    }
    
    if (!requestData.start_date || !requestData.end_date) {
      toast.error('Please select start and end dates')
      return
    }

    if (new Date(requestData.end_date) < new Date(requestData.start_date)) {
      toast.error('End date must be after start date')
      return
    }

    setShowConfirmModal(true)
  }

  const handleConfirmRequest = () => {
    requestMutation.mutate({
      item_id: parseInt(itemId),
      start_date: requestData.start_date,
      end_date: requestData.end_date,
    })
    setShowConfirmModal(false)
  }

  const handleBid = (e) => {
    e.preventDefault()
    
    if (!isAccountComplete(user)) {
      toast.error('Please complete your account information before placing bids')
      navigate('/profile')
      return
    }
    
    const isOwnItem = item && user && item.owner && (
      item.owner.email === user.email ||
      (item.owner.owner_id && user.owner_id && item.owner.owner_id === user.owner_id)
    )
    
    if (isOwnItem) {
      toast.error('You cannot bid on your own item')
      return
    }
    
    const amount = parseFloat(bidAmount)
    
    if (!amount || amount < nextBidAmount) {
      toast.error(`Minimum bid is ₱${nextBidAmount.toFixed(2)}`)
      return
    }

    // Show confirmation modal
    setShowBidConfirmModal(true)
  }

  const handleConfirmBid = () => {
    const amount = parseFloat(bidAmount)
    bidMutation.mutate({
      item_id: parseInt(itemId),
      bid_amount: amount,
    })
  }

  const currentBidForConfirm = highestBid ? parseFloat(highestBid.bid_amount) : parseFloat(item?.min_bid_price || 0)

  const adjustBid = (amount) => {
    const current = parseFloat(bidAmount) || nextBidAmount
    const newAmount = Math.max(nextBidAmount, current + amount)
    setBidAmount(newAmount.toFixed(0))
  }

  const handleMessageOwner = () => {
    navigate('/borrower/messages')
    onClose()
  }

  const getInitials = (name) => {
    if (!name) return 'U'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const ownerRating = item?.owner?.trust_score 
    ? parseFloat((item.owner.trust_score / 100 * 5).toFixed(1)) 
    : 0
  const ownerInitials = getInitials(item?.owner?.full_name)

  const renderStars = (rating) => {
    const stars = []
    const fullStars = Math.floor(rating)
    const hasHalfStar = rating % 1 >= 0.5

    for (let i = 0; i < 5; i++) {
      if (i < fullStars) {
        stars.push(<Star key={i} size={16} className="text-yellow-500 fill-yellow-500" />)
      } else if (i === fullStars && hasHalfStar) {
        stars.push(<Star key={i} size={16} className="text-yellow-500 fill-yellow-500" />)
      } else {
        stars.push(<Star key={i} size={16} className="text-gray-300" />)
      }
    }
    return stars
  }

  const getParticipantColor = (index) => {
    const colors = ['bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 'bg-teal-500']
    return colors[index % colors.length]
  }

  const chartData = biddings.length > 0
    ? biddings
        .sort((a, b) => new Date(a.created_at || a.bid_date) - new Date(b.created_at || b.bid_date))
        .slice(-7)
        .map((bid) => ({
          amount: parseFloat(bid.bid_amount),
          maxAmount: Math.max(...biddings.map(b => parseFloat(b.bid_amount)))
        }))
    : []

  if (!isOpen || !itemId) return null

  // If item is in bidding status, show Live Bidding interface
  if (isBiddingItem && item) {
    const currentBid = highestBid ? parseFloat(highestBid.bid_amount) : parseFloat(item.min_bid_price || 0)
    const isOwnItem = item && user && item.owner && (
      item.owner.email === user.email ||
      (item.owner.owner_id && user.owner_id && item.owner.owner_id === user.owner_id)
    )

    const isEnded = item.bid_end_date && new Date(item.bid_end_date) < new Date()

    return (
      <>
        <Modal isOpen={isOpen && !showBidConfirmModal} onClose={onClose} size="lg" title={item.item_name}>
          <div className="space-y-4">
            {/* Item Image - Bigger */}
            <div className="w-full h-64 rounded-lg overflow-hidden bg-gray-200">
              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt={item.item_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-400">
                  <Package size={48} />
                </div>
              )}
            </div>

            {/* Current Bid & Timer */}
            <div className="bg-primary-light p-4 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-soft">Current Bid:</span>
                <span className="text-2xl font-bold text-primary">₱{currentBid.toFixed(0)}</span>
              </div>
              {!isEnded && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-soft">Time Remaining:</span>
                  <span className="text-base font-mono font-semibold text-charcoal">
                    {String(timeRemaining.hours).padStart(2, '0')}:
                    {String(timeRemaining.minutes).padStart(2, '0')}:
                    {String(timeRemaining.seconds).padStart(2, '0')}
                  </span>
                </div>
              )}
            </div>

            {/* Participants List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-charcoal">Participants ({participants.length})</h4>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-2">
                {participants.length > 0 ? (
                  participants.map((participant, index) => (
                    <div key={participant.bidder_id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                      <div className={`w-8 h-8 rounded-full ${getParticipantColor(index)} flex items-center justify-center flex-shrink-0`}>
                        <span className="text-white font-semibold text-xs">
                          {getInitials(participant.bidder_name)}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium text-charcoal truncate">{participant.bidder_name}</p>
                          {participant.is_leading && (
                            <Badge className="bg-green-500 text-white text-xs px-1.5 py-0.5">Leading</Badge>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-charcoal">
                            ₱{participant.highest_bid.toFixed(0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-soft text-center py-2">No participants yet</p>
                )}
              </div>
            </div>

            {/* Bid Form */}
            {!isEnded && !isOwnItem && (
              <form onSubmit={handleBid} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1">
                    Your Bid Amount (Min: ₱{nextBidAmount.toFixed(0)})
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => adjustBid(-bidIncrement)}
                      className="px-2 py-1.5 bg-gray-200 hover:bg-gray-300 rounded text-xs font-semibold"
                    >
                      -₱{bidIncrement.toFixed(0)}
                    </button>
                    <Input
                      type="number"
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      min={nextBidAmount}
                      step={bidIncrement}
                      className="flex-1 text-center font-semibold"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => adjustBid(bidIncrement)}
                      className="px-2 py-1.5 bg-gray-200 hover:bg-gray-300 rounded text-xs font-semibold"
                    >
                      +₱{bidIncrement.toFixed(0)}
                    </button>
                  </div>
                  <div className="flex gap-1 mt-1">
                    <button
                      type="button"
                      onClick={() => adjustBid(bidIncrement)}
                      className="flex-1 px-2 py-1 bg-primary-light text-primary rounded text-xs font-medium hover:bg-primary hover:text-white"
                    >
                      +₱{bidIncrement.toFixed(0)}
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustBid(bidIncrement * 2)}
                      className="flex-1 px-2 py-1 bg-primary-light text-primary rounded text-xs font-medium hover:bg-primary hover:text-white"
                    >
                      +₱{(bidIncrement * 2).toFixed(0)}
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustBid(bidIncrement * 5)}
                      className="flex-1 px-2 py-1 bg-primary-light text-primary rounded text-xs font-medium hover:bg-primary hover:text-white"
                    >
                      +₱{(bidIncrement * 5).toFixed(0)}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full flex items-center justify-center gap-2"
                  disabled={bidMutation.isLoading}
                >
                  <Gavel size={16} />
                  Place Bid
                </Button>
              </form>
            )}

            {isEnded && (
              <div className="bg-gray-100 p-3 rounded-lg text-center text-sm text-gray-soft">
                Bidding has ended
              </div>
            )}

            {isOwnItem && (
              <div className="bg-gray-100 p-3 rounded-lg text-center text-sm text-gray-soft">
                You cannot bid on your own item
              </div>
            )}
          </div>
        </Modal>

        {/* Bid Confirmation Modal */}
        <Modal
          isOpen={showBidConfirmModal}
          onClose={() => setShowBidConfirmModal(false)}
          title="Confirm Your Bid"
          size="sm"
        >
          <div className="space-y-4">
            <div className="bg-gray-50 p-3 rounded-lg space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-soft">Item:</span>
                <span className="font-semibold text-charcoal">{item.item_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-soft">Your Bid:</span>
                <span className="font-bold text-primary">₱{parseFloat(bidAmount).toFixed(0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-soft">Current Highest:</span>
                <span className="font-semibold text-charcoal">₱{currentBid.toFixed(0)}</span>
              </div>
            </div>
            
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2 text-xs text-yellow-800">
              <p className="font-semibold">⚠️ Bids cannot be retracted!</p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBidConfirmModal(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleConfirmBid}
                disabled={bidMutation.isLoading}
                className="flex-1 flex items-center justify-center gap-2"
              >
                <CheckCircle size={16} />
                {bidMutation.isLoading ? 'Placing...' : 'Confirm Bid'}
              </Button>
            </div>
          </div>
        </Modal>
      </>
    )
  }

  // Regular item details modal (for Available items)
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" title={null}>
      <div className="max-h-[90vh] overflow-y-auto -mx-6 -my-4">
        {isLoading ? (
          <div className="text-center py-12 px-6">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-gray-soft">Loading item details...</p>
          </div>
        ) : !item ? (
          <div className="text-center py-12 px-6">
            <p className="text-gray-soft">Item not found</p>
          </div>
        ) : (
          <div>
            {/* Back to Browse Link */}
            <div className="px-6 pt-4 pb-2">
              <button
                onClick={onClose}
                className="flex items-center gap-2 text-gray-soft hover:text-charcoal transition-colors"
              >
                <ArrowLeft size={20} />
                Back to Browse
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 px-6 pb-4">
              {/* Left Column - Item Details */}
              <div className="lg:col-span-2 space-y-6">
                {/* Image with Available tag */}
                <div className="relative">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.item_name}
                      className="w-full h-96 object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-full h-96 bg-primary-light flex items-center justify-center rounded-lg">
                      <Package size={80} className="text-primary" />
                    </div>
                  )}
                  {item.status === 'Available' && (
                    <div className="absolute top-3 right-3">
                      <span className="px-4 py-1.5 bg-green-500 text-white text-sm font-medium rounded-full">
                        Available
                      </span>
                    </div>
                  )}
                </div>

                {/* Item Title */}
                <h1 className="text-2xl font-bold text-charcoal">{item.item_name}</h1>

                {/* Tags */}
                <div className="flex flex-wrap gap-2">
                  {item.category && (
                    <span className="px-3 py-1 bg-primary-light text-primary text-sm font-medium rounded">
                      {item.category.category_name}
                    </span>
                  )}
                  <span className="px-3 py-1 bg-primary-light text-primary text-sm font-medium rounded">
                    Recently borrowed
                  </span>
                  <span className="px-3 py-1 bg-primary-light text-primary text-sm font-medium rounded">
                    Trending
                  </span>
                </div>

                {/* Description */}
                {item.description && (
                  <div>
                    <h3 className="text-base font-semibold text-charcoal mb-2">Description</h3>
                    <p className="text-sm text-gray-soft">{item.description}</p>
                  </div>
                )}

                {/* Pricing and Duration */}
                <div className="space-y-2">
                  {item.rental_fee && (
                    <div>
                      <p className="text-xs text-gray-soft">Rental Fee</p>
                      <p className="text-sm font-semibold text-charcoal">
                        ₱{parseFloat(item.rental_fee).toFixed(0)}/day
                      </p>
                    </div>
                  )}
                  {item.deposit_fee && (
                    <div>
                      <p className="text-xs text-gray-soft">Deposit Fee</p>
                      <p className="text-sm font-semibold text-charcoal">
                        ₱{parseFloat(item.deposit_fee).toFixed(0)}
                      </p>
                    </div>
                  )}
                  {item.duration_days && (
                    <div>
                      <p className="text-xs text-gray-soft">Duration</p>
                      <p className="text-sm font-semibold text-charcoal">
                        {item.duration_days} days
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column - Owner Info and Request */}
              <div className="space-y-6">
                {/* Owner Information */}
                {item.owner && (
                  <div className="bg-white rounded-lg border border-gray-200 p-4">
                    <h3 className="text-base font-semibold text-charcoal mb-4">Owner Information</h3>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                        <span className="text-white text-sm font-semibold">
                          {ownerInitials}
                        </span>
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-charcoal">{item.owner.full_name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {renderStars(ownerRating)}
                          <span className="text-sm text-gray-soft">{ownerRating} Trust Score</span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={handleMessageOwner}
                      className="w-full border-2 border-primary bg-white text-primary py-2 px-4 rounded-lg font-medium hover:bg-primary-light transition-colors flex items-center justify-center gap-2"
                    >
                      <MessageSquare size={18} />
                      Contact Owner
                    </button>
                  </div>
                )}

                {/* Request to Borrow Section */}
                {item.status === 'Available' && (
                  <div className="bg-white rounded-lg border border-gray-200 p-4">
                    <h3 className="text-base font-semibold text-charcoal mb-4">Request to Borrow</h3>
                    <form onSubmit={handleRequestSubmit} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-charcoal mb-2">
                          Start Date
                        </label>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                          <input
                            type="date"
                            className="w-full pl-10 pr-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                            value={requestData.start_date}
                            onChange={(e) => setRequestData({ ...requestData, start_date: e.target.value })}
                            min={new Date().toISOString().split('T')[0]}
                            required
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-charcoal mb-2">
                          End Date
                        </label>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                          <input
                            type="date"
                            className="w-full pl-10 pr-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                            value={requestData.end_date}
                            onChange={(e) => setRequestData({ ...requestData, end_date: e.target.value })}
                            min={requestData.start_date || new Date().toISOString().split('T')[0]}
                            required
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-primary text-white py-3 px-4 rounded-lg font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
                        disabled={requestMutation.isLoading}
                      >
                        {requestMutation.isLoading ? 'Submitting...' : 'Request to Borrow'}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Confirm Borrow Request"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-gray-soft">
            Are you sure you want to request to borrow <span className="font-semibold text-charcoal">{item?.item_name}</span>?
          </p>
          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-sm text-gray-soft">Start Date:</span>
              <span className="text-sm font-medium text-charcoal">
                {requestData.start_date ? new Date(requestData.start_date).toLocaleDateString() : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-soft">End Date:</span>
              <span className="text-sm font-medium text-charcoal">
                {requestData.end_date ? new Date(requestData.end_date).toLocaleDateString() : ''}
              </span>
            </div>
            {item?.rental_fee && (
              <div className="flex justify-between pt-2 border-t border-gray-200">
                <span className="text-sm text-gray-soft">Estimated Cost:</span>
                <span className="text-sm font-semibold text-charcoal">
                  ₱{(() => {
                    const start = new Date(requestData.start_date)
                    const end = new Date(requestData.end_date)
                    const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1
                    return (parseFloat(item.rental_fee) * days).toFixed(0)
                  })()}
                </span>
              </div>
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowConfirmModal(false)}
              className="flex-1 bg-gray-200 text-charcoal py-2 px-4 rounded-lg font-medium hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmRequest}
              className="flex-1 bg-primary text-white py-2 px-4 rounded-lg font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
              disabled={requestMutation.isLoading}
            >
              {requestMutation.isLoading ? 'Submitting...' : 'Confirm Request'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Bid Confirmation Modal */}
      {isBiddingItem && (
        <Modal
          isOpen={showBidConfirmModal}
          onClose={() => setShowBidConfirmModal(false)}
          title="Confirm Your Bid"
          size="sm"
        >
          <div className="space-y-4">
            <div className="bg-gray-50 p-3 rounded-lg space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-soft">Item:</span>
                <span className="font-semibold text-charcoal">{item?.item_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-soft">Your Bid:</span>
                <span className="font-bold text-primary">₱{parseFloat(bidAmount).toFixed(0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-soft">Current Highest:</span>
                <span className="font-semibold text-charcoal">₱{currentBidForConfirm.toFixed(0)}</span>
              </div>
            </div>
            
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2 text-xs text-yellow-800">
              <p className="font-semibold">⚠️ Bids cannot be retracted!</p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBidConfirmModal(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleConfirmBid}
                disabled={bidMutation.isLoading}
                className="flex-1 flex items-center justify-center gap-2"
              >
                <CheckCircle size={16} />
                {bidMutation.isLoading ? 'Placing...' : 'Confirm Bid'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  )
}
