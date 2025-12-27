import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { biddingsAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { useNavigate } from 'react-router-dom'
import { isAccountComplete } from '../utils/accountCheck'
import toast from 'react-hot-toast'
import { Gavel, CheckCircle } from 'lucide-react'
import Modal from './ui/Modal'
import Button from './ui/Button'
import { differenceInSeconds } from 'date-fns'

export default function BidModal({ isOpen, onClose, item, biddings }) {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [bidAmount, setBidAmount] = useState('')
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState({ hours: 0, minutes: 0, seconds: 0 })

  // Get highest bid
  const highestBid = biddings && biddings.length > 0 
    ? biddings.reduce((max, bid) => parseFloat(bid.bid_amount) > parseFloat(max.bid_amount) ? bid : max, biddings[0])
    : null

  const bidIncrement = item ? parseFloat(item.bid_increment || 50) : 50
  const nextBidAmount = item 
    ? (highestBid 
        ? parseFloat(highestBid.bid_amount) + bidIncrement
        : parseFloat(item.min_bid_price || 0))
    : 0

  useEffect(() => {
    if (nextBidAmount > 0 && !bidAmount) {
      setBidAmount(nextBidAmount.toFixed(0))
    }
  }, [nextBidAmount])

  // Countdown timer
  useEffect(() => {
    if (!item?.bid_end_date) {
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
  }, [item?.bid_end_date])

  const bidMutation = useMutation({
    mutationFn: (data) => biddingsAPI.create(data),
    onSuccess: () => {
      toast.success('Bid placed successfully!')
      setBidAmount('')
      setShowConfirmation(false)
      queryClient.invalidateQueries(['biddings'])
      queryClient.invalidateQueries(['my-biddings'])
      queryClient.invalidateQueries(['items'])
      queryClient.invalidateQueries(['notifications'])
      queryClient.invalidateQueries(['notifications-unread-count'])
      onClose()
      // Redirect to biddings page after successful bid
      navigate('/borrower/bidding')
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to place bid')
      setShowConfirmation(false)
    },
  })

  const handleBidSubmit = (e) => {
    e.preventDefault()
    
    if (!isAccountComplete(user)) {
      toast.error('Please complete your account information before placing bids')
      navigate('/profile')
      return
    }

    const amount = parseFloat(bidAmount)
    
    if (!amount || amount < nextBidAmount) {
      toast.error(`Minimum bid is ₱${nextBidAmount.toFixed(2)}`)
      return
    }

    setShowConfirmation(true)
  }

  const handleConfirmBid = () => {
    bidMutation.mutate({
      item_id: item.item_id,
      bid_amount: parseFloat(bidAmount),
    })
  }

  const adjustBid = (amount) => {
    const current = parseFloat(bidAmount) || nextBidAmount
    const newAmount = Math.max(nextBidAmount, current + amount)
    setBidAmount(newAmount.toFixed(0))
  }

  if (!item) return null

  const currentBid = highestBid ? parseFloat(highestBid.bid_amount) : parseFloat(item.min_bid_price || 0)
  const isBiddingEnded = item.bid_end_date && new Date(item.bid_end_date) < new Date()

  return (
    <>
      <Modal
        isOpen={isOpen && !showConfirmation}
        onClose={onClose}
        title="Place Your Bid"
        size="md"
      >
        <form onSubmit={handleBidSubmit} className="space-y-4">
          {/* Item Info */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <h3 className="font-semibold text-charcoal">{item.item_name}</h3>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-soft">Current Highest Bid:</span>
              <span className="font-bold text-primary text-lg">₱{currentBid.toFixed(2)}</span>
            </div>
            {item.bid_end_date && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-soft">Time Remaining:</span>
                <span className="font-mono font-semibold text-charcoal">
                  {String(timeRemaining.hours).padStart(2, '0')}:
                  {String(timeRemaining.minutes).padStart(2, '0')}:
                  {String(timeRemaining.seconds).padStart(2, '0')}
                </span>
              </div>
            )}
          </div>

          {isBiddingEnded ? (
            <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4 text-center">
              <p className="text-red-800 font-medium">Bidding has ended for this item</p>
            </div>
          ) : (
            <>
              {/* Bid Amount Input */}
              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">
                  Your Bid Amount (Minimum: ₱{nextBidAmount.toFixed(2)})
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustBid(-bidIncrement)}
                    className="px-3 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm font-semibold transition-colors"
                  >
                    -₱{bidIncrement.toFixed(0)}
                  </button>
                  <input
                    type="number"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={nextBidAmount}
                    step={bidIncrement}
                    className="flex-1 px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary text-center font-semibold text-lg"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => adjustBid(bidIncrement)}
                    className="px-3 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm font-semibold transition-colors"
                  >
                    +₱{bidIncrement.toFixed(0)}
                  </button>
                </div>
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => adjustBid(bidIncrement)}
                    className="flex-1 px-3 py-1.5 bg-primary-light text-primary rounded-lg text-sm font-medium hover:bg-primary transition-colors"
                  >
                    +₱{bidIncrement.toFixed(0)}
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustBid(bidIncrement * 2)}
                    className="flex-1 px-3 py-1.5 bg-primary-light text-primary rounded-lg text-sm font-medium hover:bg-primary transition-colors"
                  >
                    +₱{(bidIncrement * 2).toFixed(0)}
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustBid(bidIncrement * 5)}
                    className="flex-1 px-3 py-1.5 bg-primary-light text-primary rounded-lg text-sm font-medium hover:bg-primary transition-colors"
                  >
                    +₱{(bidIncrement * 5).toFixed(0)}
                  </button>
                </div>
              </div>

              {/* Bid Rules */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
                <p className="font-semibold mb-1">⚠️ Important:</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Bids are binding commitments</li>
                  <li>You cannot retract your bid</li>
                  <li>If you win, payment must be made within 24 hours</li>
                </ul>
              </div>

              {/* Submit Button */}
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="flex-1 flex items-center justify-center gap-2"
                >
                  <Gavel size={18} />
                  Place Bid
                </Button>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Confirmation Modal */}
      <Modal
        isOpen={showConfirmation}
        onClose={() => setShowConfirmation(false)}
        title="Confirm Your Bid"
        size="md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center bg-green-100">
              <CheckCircle className="text-green-600" size={20} />
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-soft mb-3">
                Are you sure you want to place a bid of <span className="font-semibold text-charcoal">₱{parseFloat(bidAmount).toFixed(2)}</span> on <span className="font-semibold text-charcoal">{item.item_name}</span>?
              </p>
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-xs text-gray-soft">Item:</span>
                  <span className="text-sm font-semibold text-charcoal">{item.item_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-gray-soft">Your Bid Amount:</span>
                  <span className="text-sm font-bold text-primary">₱{parseFloat(bidAmount).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-gray-soft">Current Highest:</span>
                  <span className="text-sm font-semibold text-charcoal">₱{currentBid.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
            <p className="font-semibold">Remember: Bids cannot be retracted!</p>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setShowConfirmation(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary"
              onClick={handleConfirmBid}
              disabled={bidMutation.isLoading}
              className="flex items-center gap-2"
            >
              <Gavel size={16} />
              {bidMutation.isLoading ? 'Placing Bid...' : 'Confirm Bid'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}

