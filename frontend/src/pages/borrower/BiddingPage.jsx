import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { itemsAPI, biddingsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { isAccountComplete } from '../../utils/accountCheck'
import toast from 'react-hot-toast'
import { Gavel, DollarSign, Clock, Package } from 'lucide-react'
import { formatDistanceToNow, differenceInSeconds } from 'date-fns'
import Card from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'

export default function BiddingPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const itemId = searchParams.get('item')
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [bidAmount, setBidAmount] = useState('')
  const [timeRemaining, setTimeRemaining] = useState({ hours: 0, minutes: 0, seconds: 0 })
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  
  const accountComplete = isAccountComplete(user)

  useEffect(() => {
    if (!accountComplete && itemId) {
      toast.error('Please complete your account information before placing bids')
      navigate('/profile')
    }
  }, [accountComplete, navigate, itemId])

  const { data: itemData } = useQuery({
    queryKey: ['item', itemId],
    queryFn: () => itemsAPI.getById(itemId),
    enabled: !!itemId,
  })

  const { data: biddingsData, refetch: refetchBiddings } = useQuery({
    queryKey: ['biddings', itemId],
    queryFn: () => biddingsAPI.getByItem(itemId),
    enabled: !!itemId,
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
      // Redirect to biddings page after successful bid
      navigate('/borrower/bidding')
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

  useEffect(() => {
    if (nextBidAmount > 0 && !bidAmount) {
      setBidAmount(nextBidAmount.toFixed(0))
    }
  }, [nextBidAmount, bidAmount])

  useEffect(() => {
    if (!item?.end_date && !item?.bid_end_date) {
      // Set default timer if no end date
      setTimeRemaining({ hours: 2, minutes: 29, seconds: 37 })
      return
    }

    const endDate = new Date(item.bid_end_date || item.end_date)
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
  }, [item?.end_date, item?.bid_end_date])

  const handleBid = (e) => {
    e.preventDefault()
    
    if (!accountComplete) {
      toast.error('Please complete your account information before placing bids')
      navigate('/profile')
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

  const adjustBid = (amount) => {
    const current = parseFloat(bidAmount) || nextBidAmount
    const newAmount = Math.max(nextBidAmount, current + amount)
    setBidAmount(newAmount.toFixed(0))
  }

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

  const chartData = biddings.length > 0
    ? biddings
        .sort((a, b) => new Date(a.created_at || a.bid_date) - new Date(b.created_at || b.bid_date))
        .slice(-7)
        .map((bid) => ({
          amount: parseFloat(bid.bid_amount),
          maxAmount: Math.max(...biddings.map(b => parseFloat(b.bid_amount)))
        }))
    : []

  if (!itemId || !item) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-charcoal mb-2">Live Bidding</h1>
          <p className="text-gray-soft">Select an item to view bidding details</p>
        </div>
        <Card>
          <div className="text-center py-8">
            <Gavel size={32} className="mx-auto mb-3 text-gray-soft" />
            <p className="text-gray-soft text-sm">No item selected</p>
            <p className="text-gray-soft text-xs mt-2">
              Browse items and click on a bidding item to start bidding
            </p>
          </div>
        </Card>
      </div>
    )
  }

  const currentBid = highestBid ? parseFloat(highestBid.bid_amount) : parseFloat(item.min_bid_price || 0)
  const bidIncrement = parseFloat(item.bid_increment || 50)

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Live Bidding</h1>
        <p className="text-sm text-gray-soft">{item.item_name}</p>
      </div>

      {/* Top Row: Item Details & Participants */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Item Details Card */}
        <Card className="border-2 border-green-500 p-4">
          <div className="space-y-3">
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={item.item_name}
                className="w-full h-48 object-cover rounded-lg"
              />
            ) : (
              <div className="w-full h-48 bg-primary-light rounded-lg flex items-center justify-center">
                <Package size={48} className="text-primary" />
              </div>
            )}
            
            <div>
              <h3 className="text-base font-semibold text-charcoal mb-3">{item.item_name}</h3>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-gray-soft">Starting Bid</span>
                  <span className="font-semibold text-charcoal">₱{parseFloat(item.min_bid_price || 0).toFixed(0)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-soft">Bid Increment</span>
                  <span className="font-semibold text-charcoal">₱{bidIncrement.toFixed(0)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-soft">Rental Duration</span>
                  <span className="font-semibold text-charcoal">{item.duration_days || 3} days</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-soft">Security Deposit</span>
                  <span className="font-semibold text-charcoal">₱{parseFloat(item.deposit_fee || 0).toFixed(0)}</span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Participants Card */}
        <Card className="border-2 border-green-500 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-charcoal">Participants</h3>
            <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center">
              <span className="text-white font-semibold text-xs">{participants.length}</span>
            </div>
          </div>
          
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {participants.length > 0 ? (
              participants.map((participant, index) => (
                <div key={participant.bidder_id} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                  <div className={`w-8 h-8 rounded-full ${getParticipantColor(index)} flex items-center justify-center flex-shrink-0`}>
                    <span className="text-white font-semibold text-xs">
                      {getInitials(participant.bidder_name)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <p className="text-sm font-medium text-charcoal truncate">{participant.bidder_name}</p>
                      {participant.is_leading && (
                        <Badge className="bg-green-500 text-white text-xs px-1.5 py-0.5">Leading</Badge>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-charcoal">
                        ₱{participant.highest_bid.toFixed(0)}
                      </span>
                      <span className="text-xs text-gray-soft">
                        {participant.last_bid_time 
                          ? formatDistanceToNow(new Date(participant.last_bid_time), { addSuffix: true })
                          : 'Recently'}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-soft text-center py-6 text-sm">No participants yet</p>
            )}
          </div>
        </Card>
      </div>

      {/* Middle Row: Current Bid & Bidding Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Bid Section - Large Green */}
        <div className="bg-green-500 rounded-lg p-4 text-white">
          <h3 className="text-sm font-semibold mb-3">Current Bid</h3>
          <div className="text-3xl font-bold mb-3">
            ₱{currentBid.toFixed(0)}
          </div>
          
          {/* Countdown Timer */}
          <div className="mb-4">
            <div className="text-2xl font-bold font-mono">
              {String(timeRemaining.hours).padStart(2, '0')}:
              {String(timeRemaining.minutes).padStart(2, '0')}:
              {String(timeRemaining.seconds).padStart(2, '0')}
            </div>
          </div>

          {!isOwnItem && (
            <form onSubmit={handleBid} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-2">Your Bid Amount</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustBid(-100)}
                    className="bg-white/20 hover:bg-white/30 text-white px-3 py-2 rounded-lg text-sm font-semibold transition-colors"
                  >
                    -₱100
                  </button>
                  <input
                    type="number"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={nextBidAmount}
                    step={100}
                    placeholder={nextBidAmount.toFixed(0)}
                    className="flex-1 px-3 py-2 rounded-lg text-charcoal font-semibold text-center text-base"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => adjustBid(100)}
                    className="bg-white/20 hover:bg-white/30 text-white px-3 py-2 rounded-lg text-sm font-semibold transition-colors"
                  >
                    +₱100
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={bidMutation.isLoading}
                className="w-full bg-white text-green-500 hover:bg-gray-100 font-semibold py-2.5 text-sm flex items-center justify-center gap-2"
              >
                <Gavel size={16} />
                Place Bid
              </Button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => adjustBid(100)}
                  className="flex-1 bg-white/20 hover:bg-white/30 text-white px-3 py-2 rounded-lg text-sm font-semibold transition-colors"
                >
                  +₱100
                </button>
                <button
                  type="button"
                  onClick={() => adjustBid(200)}
                  className="flex-1 bg-white/20 hover:bg-white/30 text-white px-3 py-2 rounded-lg text-sm font-semibold transition-colors"
                >
                  +₱200
                </button>
                <button
                  type="button"
                  onClick={() => adjustBid(500)}
                  className="flex-1 bg-white/20 hover:bg-white/30 text-white px-3 py-2 rounded-lg text-sm font-semibold transition-colors"
                >
                  +₱500
                </button>
              </div>
            </form>
          )}

          {isOwnItem && (
            <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4 text-yellow-800">
              <p className="text-sm font-medium">
                This is your own item. You cannot bid on items you posted.
              </p>
            </div>
          )}
        </div>

        {/* Bidding Stats Card */}
        <Card className="border-2 border-green-500 p-4">
          <h3 className="text-base font-semibold text-charcoal mb-3">Bidding Stats</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-gray-soft">Total Bids</span>
              <span className="font-semibold text-charcoal">{biddings.length}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-soft">Starting Price</span>
              <span className="font-semibold text-charcoal">₱{parseFloat(item.min_bid_price || 0).toFixed(0)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-soft">Current Leader</span>
              <span className="font-semibold text-charcoal">
                {highestBid && participants.find(p => p.is_leading)?.bidder_name || 'No bids yet'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-soft">Bid Increment</span>
              <span className="font-semibold text-charcoal">₱{bidIncrement.toFixed(0)}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Bottom Row: Bid History Chart & Bidding Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bid History Chart */}
        <Card className="border-2 border-green-500 p-4">
          <h3 className="text-base font-semibold text-charcoal mb-3">Bid History</h3>
          <div className="h-64 flex items-end justify-between gap-2">
            {chartData.length > 0 ? (
              <>
                {chartData.map((data, index) => {
                  const height = Math.max(10, (data.amount / data.maxAmount) * 100)
                  return (
                    <div key={index} className="flex-1 flex flex-col items-center">
                      <div className="w-full bg-gray-200 rounded-t-lg relative" style={{ height: '200px' }}>
                        <div
                          className="w-full bg-green-500 rounded-t-lg absolute bottom-0 transition-all duration-300"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
                <span className="text-xs text-gray-soft absolute bottom-0 left-0">30m ago</span>
              </>
            ) : (
              <p className="text-gray-soft text-center w-full py-8">No bid history yet</p>
            )}
          </div>
        </Card>

        {/* Bidding Rules Card */}
        <Card className="border-2 border-green-500 p-4">
          <h3 className="text-base font-semibold text-charcoal mb-3">Bidding Rules</h3>
          <ul className="space-y-2 text-sm text-gray-soft">
            <li className="flex items-start gap-2">
              <span className="text-green-500 font-bold mt-0.5">•</span>
              <span>Bids are binding commitments</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-500 font-bold mt-0.5">•</span>
              <span>Winner must pay within 24 hours</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-500 font-bold mt-0.5">•</span>
              <span>Security deposit required</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-500 font-bold mt-0.5">•</span>
              <span>Item pickup within 48 hours</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-green-500 font-bold mt-0.5">•</span>
              <span>No bid retraction allowed</span>
            </li>
          </ul>
        </Card>
      </div>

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
    </div>
  )
}
