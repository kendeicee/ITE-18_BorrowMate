import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { itemsAPI, biddingsAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { isAccountComplete } from '../utils/accountCheck'
import toast from 'react-hot-toast'
import { Gavel, Clock, Package, CheckCircle, X } from 'lucide-react'
import { differenceInSeconds } from 'date-fns'
import Modal from './ui/Modal'
import Button from './ui/Button'
import Input from './ui/Input'
import Badge from './ui/Badge'

export default function BiddingDetailsModal({ isOpen, onClose, itemId }) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [bidAmount, setBidAmount] = useState('')
  const [timeRemaining, setTimeRemaining] = useState({ hours: 0, minutes: 0, seconds: 0 })
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  
  const accountComplete = isAccountComplete(user)

  const { data: itemData } = useQuery({
    queryKey: ['item', itemId],
    queryFn: () => itemsAPI.getById(itemId),
    enabled: !!itemId && isOpen,
  })

  const { data: biddingsData, refetch: refetchBiddings } = useQuery({
    queryKey: ['biddings', itemId],
    queryFn: () => biddingsAPI.getByItem(itemId),
    enabled: !!itemId && isOpen,
    refetchInterval: 5000,
  })

  const bidMutation = useMutation({
    mutationFn: (data) => biddingsAPI.create(data),
    onSuccess: () => {
      toast.success('Bid placed successfully!')
      setBidAmount('')
      setShowConfirmModal(false)
      refetchBiddings()
      queryClient.invalidateQueries(['biddings'])
      queryClient.invalidateQueries(['my-biddings'])
      onClose()
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to place bid')
      setShowConfirmModal(false)
    },
  })

  const item = itemData?.data
  const biddings = biddingsData?.data || []

  const isOwnItem = item && user && item.owner && (
    item.owner.email === user.email ||
    (item.owner.owner_id && user.owner_id && item.owner.owner_id === user.owner_id)
  )

  const highestBid = biddings.length > 0 
    ? biddings.reduce((max, bid) => parseFloat(bid.bid_amount) > parseFloat(max.bid_amount) ? bid : max, biddings[0])
    : null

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

  const nextBidAmount = item 
    ? (highestBid 
        ? parseFloat(highestBid.bid_amount) + parseFloat(item.bid_increment || 50)
        : parseFloat(item.min_bid_price || 0))
    : 0

  const getInitials = (name) => {
    if (!name) return 'U'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const getParticipantColor = (index) => {
    const colors = ['bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 'bg-teal-500']
    return colors[index % colors.length]
  }

  useEffect(() => {
    if (nextBidAmount > 0 && !bidAmount && isOpen) {
      setBidAmount(nextBidAmount.toFixed(0))
    }
  }, [nextBidAmount, bidAmount, isOpen])

  useEffect(() => {
    if (!item?.bid_end_date || !isOpen) {
      setTimeRemaining({ hours: 0, minutes: 0, seconds: 0 })
      return
    }

    const endDate = new Date(item.bid_end_date)
    const updateTimer = () => {
      const now = new Date()
      const diff = differenceInSeconds(endDate, now)
      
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
  }, [item?.bid_end_date, isOpen])

  const adjustBid = (amount) => {
    const current = parseFloat(bidAmount) || nextBidAmount
    const newAmount = Math.max(nextBidAmount, current + amount)
    setBidAmount(newAmount.toFixed(0))
  }

  const handleBidSubmit = (e) => {
    e.preventDefault()
    
    if (!accountComplete) {
      toast.error('Please complete your account information before placing bids')
      return
    }
    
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
    setShowConfirmModal(true)
  }

  const handleConfirmBid = () => {
    const amount = parseFloat(bidAmount)
    bidMutation.mutate({
      item_id: parseInt(itemId),
      bid_amount: amount,
    })
  }

  const currentBid = highestBid ? parseFloat(highestBid.bid_amount) : parseFloat(item?.min_bid_price || 0)
  const isEnded = item?.bid_end_date && new Date(item.bid_end_date) < new Date()

  if (!item) return null

  return (
    <>
      <Modal
        isOpen={isOpen && !showConfirmModal}
        onClose={onClose}
        title={item.item_name}
        size="md"
      >
        <div className="space-y-4">
          {/* Item Image */}
          <div className="w-full h-40 rounded-lg overflow-hidden bg-gray-200">
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={item.item_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400">
                <Package size={32} />
              </div>
            )}
          </div>

          {/* Current Bid & Timer */}
          <div className="bg-primary-light p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-soft">Current Bid:</span>
              <span className="text-xl font-bold text-primary">₱{currentBid.toFixed(0)}</span>
            </div>
            {!isEnded && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-soft">Time Remaining:</span>
                <span className="text-sm font-mono font-semibold text-charcoal">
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
            <div className="max-h-32 overflow-y-auto space-y-2">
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
                          <span className="text-xs bg-green-500 text-white px-1.5 py-0.5 rounded">Leading</span>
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
            <form onSubmit={handleBidSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1">
                  Your Bid Amount (Min: ₱{nextBidAmount.toFixed(0)})
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustBid(-50)}
                    className="px-2 py-1.5 bg-gray-200 hover:bg-gray-300 rounded text-xs font-semibold"
                  >
                    -₱50
                  </button>
                  <Input
                    type="number"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={nextBidAmount}
                    step={50}
                    className="flex-1 text-center font-semibold"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => adjustBid(50)}
                    className="px-2 py-1.5 bg-gray-200 hover:bg-gray-300 rounded text-xs font-semibold"
                  >
                    +₱50
                  </button>
                </div>
                <div className="flex gap-1 mt-1">
                  <button
                    type="button"
                    onClick={() => adjustBid(100)}
                    className="flex-1 px-2 py-1 bg-primary-light text-primary rounded text-xs font-medium hover:bg-primary hover:text-white"
                  >
                    +₱100
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustBid(200)}
                    className="flex-1 px-2 py-1 bg-primary-light text-primary rounded text-xs font-medium hover:bg-primary hover:text-white"
                  >
                    +₱200
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustBid(500)}
                    className="flex-1 px-2 py-1 bg-primary-light text-primary rounded text-xs font-medium hover:bg-primary hover:text-white"
                  >
                    +₱500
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

      {/* Confirmation Modal */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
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
              onClick={() => setShowConfirmModal(false)}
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

