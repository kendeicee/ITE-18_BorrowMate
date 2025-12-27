import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { biddingsAPI, itemsAPI, requestItemsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { Gavel, Clock, Package, ArrowRight, MessageSquare } from 'lucide-react'
import { format, differenceInHours, differenceInMinutes, isAfter } from 'date-fns'
import Card from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import BiddingDetailsModal from '../../components/BiddingDetailsModal'
import PaymentModal from '../../components/PaymentModal'

export default function MyBiddings() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const [selectedItemId, setSelectedItemId] = useState(null)
  const [paymentModal, setPaymentModal] = useState({ isOpen: false, request: null, winningBidAmount: null })

  const { data: biddingsData, isLoading } = useQuery({
    queryKey: ['my-biddings'],
    queryFn: () => biddingsAPI.getAll({ params: { my_biddings: true } }),
    refetchInterval: 10000, // Refetch every 10 seconds
  })

  const { data: requestsData } = useQuery({
    queryKey: ['my-requests'],
    queryFn: () => requestItemsAPI.getAll(),
  })

  const biddings = biddingsData?.data || []
  const requests = Array.isArray(requestsData) ? requestsData : (requestsData?.data || [])
  
  // Get user's borrower_id (could be user_id or borrower_id depending on API response)
  const userBorrowerId = user?.borrower_id || user?.user_id
  
  // Create a map of item_id to request for quick lookup (for bidding items that belong to current user)
  const requestsByItemId = requests.reduce((acc, req) => {
    if (req.item_id && req.item?.min_bid_price && req.borrower_id === userBorrowerId) {
      // This is a bidding item request that belongs to the current user
      acc[req.item_id] = req
    }
    return acc
  }, {})

  // Group biddings by item_id
  const biddingsByItem = biddings.reduce((acc, bid) => {
    if (!acc[bid.item_id]) {
      acc[bid.item_id] = {
        item: bid.item,
        bids: [],
      }
    }
    acc[bid.item_id].bids.push(bid)
    return acc
  }, {})

  // Get highest bid for each item (user's highest bid)
  Object.keys(biddingsByItem).forEach(itemId => {
    const itemBids = biddingsByItem[itemId].bids
    biddingsByItem[itemId].myHighestBid = itemBids.reduce((max, bid) => 
      parseFloat(bid.bid_amount) > parseFloat(max.bid_amount) ? bid : max, itemBids[0]
    )
  })

  // Get bidding status - check if request exists to determine if won
  const getBiddingStatus = (itemBidding) => {
    const item = itemBidding.item
    const myHighestBid = itemBidding.myHighestBid
    const bids = itemBidding.bids
    
    // Check if bidding has ended
    const isEnded = item.bid_end_date && isAfter(new Date(), new Date(item.bid_end_date))
    
    // Get all bids for this item to determine current highest bid
    const allBids = bids.sort((a, b) => parseFloat(b.bid_amount) - parseFloat(a.bid_amount))
    const highestBid = allBids[0]
    
    // Check if request exists for this item (means bidding ended and winner was determined)
    const request = requestsByItemId[item.item_id]
    
    // Also check from bid data if available (new API response format)
    const bidWithRequest = bids.find(b => b.request_item || b.bid_won !== null)
    
    let isWon = false
    let isLost = false
    
    if (isEnded) {
      if (request) {
        // Request exists and belongs to current user - they won
        isWon = true
      } else if (bidWithRequest && bidWithRequest.bid_won !== null) {
        // Use bid_won flag from API (set by backend)
        isWon = bidWithRequest.bid_won === true
        isLost = bidWithRequest.bid_won === false
      } else {
        // Determine based on highest bid comparison (fallback)
        isWon = highestBid && highestBid.bid_id === myHighestBid.bid_id
        isLost = !isWon
      }
    }
    
    const isLeading = !isEnded && highestBid && highestBid.bid_id === myHighestBid.bid_id

    // Calculate time remaining
    let timeRemaining = null
    if (item.bid_end_date && !isEnded) {
      const endDate = new Date(item.bid_end_date)
      const now = new Date()
      const hours = differenceInHours(endDate, now)
      const minutes = differenceInMinutes(endDate, now) % 60
      
      if (hours > 0) {
        timeRemaining = `${hours}h ${minutes}m`
      } else if (minutes > 0) {
        timeRemaining = `${minutes}m`
      }
    }

    // Get current highest bid
    const currentHighestBid = allBids.length > 0 ? parseFloat(allBids[0].bid_amount) : parseFloat(item.min_bid_price || 0)

    return { 
      isEnded, 
      isLeading, 
      isWon, 
      isLost, 
      timeRemaining, 
      currentHighestBid, 
      highestBid,
      request,
      winningBidAmount: isWon ? parseFloat(myHighestBid.bid_amount) : null
    }
  }
  
  const handlePayment = (request, winningBidAmount) => {
    setPaymentModal({ 
      isOpen: true, 
      request, 
      winningBidAmount 
    })
  }
  
  const handleMessage = (ownerId) => {
    navigate(`/borrower/messages?conversation=${ownerId}`)
  }

  const handleViewBidding = (itemId) => {
    setSelectedItemId(itemId)
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-charcoal mb-2">Biddings</h1>
          <p className="text-sm text-gray-soft">Active and past bidding participation</p>
        </div>
        <Card>
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-gray-soft">Loading your biddings...</p>
          </div>
        </Card>
      </div>
    )
  }

  const itemsArray = Object.values(biddingsByItem)
  
  // Separate active and past biddings
  const activeBiddings = itemsArray.filter(itemBidding => {
    const status = getBiddingStatus(itemBidding)
    return !status.isEnded
  })
  
  const pastBiddings = itemsArray.filter(itemBidding => {
    const status = getBiddingStatus(itemBidding)
    return status.isEnded
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">My Biddings</h1>
        <p className="text-sm text-gray-soft">Active and past bidding participation</p>
      </div>

      {/* Active Biddings */}
      {activeBiddings.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {activeBiddings.map((itemBidding) => {
            const item = itemBidding.item
            const myHighestBid = itemBidding.myHighestBid
            const status = getBiddingStatus(itemBidding)

            return (
              <Card key={item.item_id} className="p-4 cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleViewBidding(item.item_id)}>
                {/* Item Image - Square */}
                <div className="w-full aspect-square rounded-lg overflow-hidden bg-gray-200 mb-3">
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

                  {/* Item Info */}
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-charcoal line-clamp-2">
                          {item.item_name}
                        </h3>
                  
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-soft">Current bid:</span>
                      <span className="text-sm font-bold text-charcoal">
                        ₱{status.currentHighestBid.toFixed(0)}
                      </span>
                    </div>
                    {status.timeRemaining && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-soft">Ends in:</span>
                        <span className="text-xs font-semibold text-primary flex items-center gap-1">
                          <Clock size={12} />
                          {status.timeRemaining}
                        </span>
                        </div>
                      )}
                    </div>

                    {/* Action Button */}
                      <Button
                        variant="primary"
                        size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleViewBidding(item.item_id)
                    }}
                    className="w-full flex items-center justify-center gap-1 text-xs"
                      >
                    View Bidding <ArrowRight size={12} />
                      </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Past Biddings */}
      {pastBiddings.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {pastBiddings.map((itemBidding) => {
            const item = itemBidding.item
            const myHighestBid = itemBidding.myHighestBid
            const status = getBiddingStatus(itemBidding)

            return (
              <Card key={item.item_id} className="p-4 cursor-pointer hover:shadow-md transition-shadow relative" onClick={() => handleViewBidding(item.item_id)}>
                {/* Status Badge */}
                <div className="absolute top-2 right-2 z-10">
                  {status.isWon && (
                    <Badge className="bg-green-500 text-white text-xs">Bid Won</Badge>
                  )}
                  {status.isLost && (
                    <Badge className="bg-orange-500 text-white text-xs">Bid Lost</Badge>
                  )}
                </div>

                {/* Item Image - Square */}
                <div className="w-full aspect-square rounded-lg overflow-hidden bg-gray-200 mb-3">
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

                {/* Item Info */}
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-charcoal line-clamp-2">
                    {item.item_name}
                  </h3>
                  
                  <div className="space-y-1">
                    {status.isWon ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-soft">Winning Fee:</span>
                          <span className="text-sm font-bold text-green-600">
                            ₱{status.currentHighestBid.toFixed(0)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-soft">Your Bid:</span>
                          <span className="text-xs font-semibold text-charcoal">
                            ₱{parseFloat(myHighestBid.bid_amount).toFixed(0)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-soft">Final Bid:</span>
                          <span className="text-sm font-bold text-charcoal">
                            ₱{status.currentHighestBid.toFixed(0)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-soft">Your Bid:</span>
                          <span className="text-xs font-semibold text-charcoal">
                            ₱{parseFloat(myHighestBid.bid_amount).toFixed(0)}
                          </span>
                        </div>
                      </>
                    )}
                    {item.bid_end_date && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-soft">Ended:</span>
                        <span className="text-xs font-semibold text-charcoal">
                          {format(new Date(item.bid_end_date), 'MMM d, yyyy')}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  {status.isWon && status.request ? (
                    <div className="space-y-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          handlePayment(status.request, status.winningBidAmount)
                        }}
                        className="w-full flex items-center justify-center gap-1 text-xs"
                      >
                        Make Payment
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (item.owner?.owner_id) {
                            handleMessage(item.owner.owner_id)
                          }
                        }}
                        className="w-full flex items-center justify-center gap-1 text-xs"
                      >
                        <MessageSquare size={12} />
                        Message Owner
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate('/borrower/requests')
                        }}
                        className="w-full flex items-center justify-center gap-1 text-xs"
                      >
                        <Clock size={12} />
                        Track Borrow Status
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleViewBidding(item.item_id)
                      }}
                      className="w-full flex items-center justify-center gap-1 text-xs"
                    >
                      View Listing <ArrowRight size={12} />
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Bidding Details Modal */}
      <BiddingDetailsModal
        isOpen={!!selectedItemId}
        onClose={() => setSelectedItemId(null)}
        itemId={selectedItemId}
      />

      {/* Payment Modal */}
      {paymentModal.isOpen && paymentModal.request && paymentModal.winningBidAmount !== null && (
        <PaymentModal
          isOpen={paymentModal.isOpen}
          onClose={() => setPaymentModal({ isOpen: false, request: null, winningBidAmount: null })}
          requestId={paymentModal.request.request_id}
          itemId={paymentModal.request.item_id}
          ownerId={paymentModal.request.item?.owner_id}
          amount={paymentModal.winningBidAmount}
          depositFee={paymentModal.request.item?.deposit_fee || 0}
        />
      )}

      {/* Empty State */}
      {itemsArray.length === 0 && (
        <Card>
          <div className="text-center py-12">
            <Gavel className="mx-auto mb-4 text-gray-400" size={32} />
            <p className="text-gray-soft text-sm">No biddings yet</p>
            <p className="text-gray-soft text-xs mt-2">
              Browse items and join biddings to see them here
            </p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => navigate('/borrower/browse')}
            >
              Browse Items
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
