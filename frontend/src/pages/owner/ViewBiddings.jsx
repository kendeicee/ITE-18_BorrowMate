import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { biddingsAPI, itemsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { Gavel, Clock, Users, TrendingUp, Package } from 'lucide-react'
import { formatDistanceToNow, differenceInHours, differenceInMinutes } from 'date-fns'
import Card from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'

export default function ViewBiddings() {
  const { user } = useAuthStore()
  const [expandedItems, setExpandedItems] = useState({})

  const { data: itemsData } = useQuery({
    queryKey: ['my-items'],
    queryFn: () => itemsAPI.getAll({ my_items: true }),
  })

  const { data: biddingsData } = useQuery({
    queryKey: ['all-biddings'],
    queryFn: () => biddingsAPI.getAll({ params: { owner_items: true } }),
    refetchInterval: 5000, // Refetch every 5 seconds for real-time updates
  })

  // Get only bidding items (status = 'Bidding' or 'Under Bidding')
  const myItems = (itemsData?.data || []).filter(item => 
    item.status === 'Bidding' || item.status === 'Under Bidding'
  )
  const myItemIds = myItems.map(item => item.item_id)

  // Filter biddings by owner's items
  const myItemBiddings = (biddingsData?.data || []).filter(bid => 
    myItemIds.includes(bid.item_id)
  )

  // Group biddings by item
  const biddingsByItem = useMemo(() => {
    const grouped = myItemBiddings.reduce((acc, bid) => {
    if (!acc[bid.item_id]) {
      acc[bid.item_id] = {
        item: myItems.find(item => item.item_id === bid.item_id),
        biddings: [],
      }
    }
    acc[bid.item_id].biddings.push(bid)
    return acc
  }, {})

    // Sort biddings by amount (highest first) and get unique bidders
    Object.keys(grouped).forEach(itemId => {
      grouped[itemId].biddings.sort((a, b) => 
      parseFloat(b.bid_amount) - parseFloat(a.bid_amount)
    )
  })

    return grouped
  }, [myItemBiddings, myItems])

  // Calculate summary statistics
  const stats = useMemo(() => {
    const activeItems = Object.values(biddingsByItem).filter(({ item }) => {
      if (!item?.bid_end_date) return true
      return new Date(item.bid_end_date) > new Date()
    })

    const allBidderIds = new Set()
    myItemBiddings.forEach(bid => {
      if (bid.bidder_id) {
        allBidderIds.add(bid.bidder_id)
      }
    })

    let highestBidAmount = 0
    Object.values(biddingsByItem).forEach(({ biddings }) => {
      if (biddings.length > 0) {
        const highest = parseFloat(biddings[0].bid_amount)
        if (highest > highestBidAmount) {
          highestBidAmount = highest
        }
      }
    })

    const endingSoonCount = Object.values(biddingsByItem).filter(({ item }) => {
      if (!item?.bid_end_date) return false
      const endDate = new Date(item.bid_end_date)
      const now = new Date()
      const hoursLeft = differenceInHours(endDate, now)
      return hoursLeft > 0 && hoursLeft <= 24
    }).length

    return {
      activeBiddings: activeItems.length,
      totalBidders: allBidderIds.size,
      highestBid: highestBidAmount,
      endingSoon: endingSoonCount,
    }
  }, [biddingsByItem, myItemBiddings])

  const toggleBids = (itemId) => {
    setExpandedItems(prev => ({
      ...prev,
      [itemId]: !prev[itemId]
    }))
  }

  const formatTimeRemaining = (endDate, datePosted, durationDays) => {
    let end
    if (endDate) {
      end = new Date(endDate)
    } else if (datePosted && durationDays) {
      end = new Date(new Date(datePosted).getTime() + durationDays * 24 * 60 * 60 * 1000)
    } else {
      return 'Ongoing'
    }
    
    const now = new Date()
    const hours = differenceInHours(end, now)
    const minutes = differenceInMinutes(end, now) % 60
    
    if (hours < 0) return 'Ended'
    if (hours < 24) return `${hours}h ${minutes}m`
    const days = Math.floor(hours / 24)
    return `${days}d ${hours % 24}h`
  }

  const formatTimeAgo = (date) => {
    if (!date) return 'Recently'
    try {
      return formatDistanceToNow(new Date(date), { addSuffix: true })
    } catch (e) {
      return 'Recently'
    }
  }

  const getInitials = (name) => {
    if (!name) return 'U'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const getBidderColor = (index) => {
    const colors = ['bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 'bg-teal-500', 'bg-green-500']
    return colors[index % colors.length]
  }

  const getBidderRating = (bidder) => {
    // Try to get rating from bidder object
    if (bidder?.average_rating) return parseFloat(bidder.average_rating).toFixed(1)
    if (bidder?.trust_score) return (parseFloat(bidder.trust_score) / 100 * 5).toFixed(1)
    return 'N/A'
  }

  const biddingItems = Object.values(biddingsByItem)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">View Biddings</h1>
        <p className="text-sm text-gray-soft">Monitor and manage bidding activity on your items.</p>
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Active Biddings</p>
              <p className="text-2xl font-bold text-charcoal">{stats.activeBiddings}</p>
            </div>
            <div className="w-12 h-12 bg-primary-light rounded-lg flex items-center justify-center">
              <Gavel className="text-primary" size={24} />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Total Bidders</p>
              <p className="text-2xl font-bold text-charcoal">{stats.totalBidders}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="text-blue-600" size={24} />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Highest Bid</p>
              <p className="text-2xl font-bold text-charcoal">₱{stats.highestBid.toFixed(0)}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="text-green-600" size={24} />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Ending Soon</p>
              <p className="text-2xl font-bold text-charcoal">{stats.endingSoon}</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Clock className="text-orange-600" size={24} />
            </div>
          </div>
        </Card>
      </div>

      {/* Bidding Items List */}
      {biddingItems.length > 0 ? (
        <div className="space-y-4">
          {biddingItems.map(({ item, biddings }) => {
            const highestBid = biddings.length > 0 ? biddings[0] : null
            const isExpanded = expandedItems[item.item_id]
            const isEndingSoon = item?.bid_end_date && differenceInHours(new Date(item.bid_end_date), new Date()) <= 24 && differenceInHours(new Date(item.bid_end_date), new Date()) > 0
            const isActive = !item?.bid_end_date || new Date(item.bid_end_date) > new Date()

            return (
              <Card key={item.item_id} className="p-4">
                <div className="flex gap-4">
                  {/* Item Image */}
                  <div className="w-24 h-24 flex-shrink-0 rounded-lg overflow-hidden bg-gray-200">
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
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-charcoal mb-1">{item.item_name}</h3>
                        <p className="text-sm text-gray-soft">{item.category?.category_name || 'Uncategorized'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {isActive && (
                          <Badge className={isEndingSoon ? 'bg-orange-500 text-white' : 'bg-green-500 text-white'}>
                            {isEndingSoon ? 'Ending Soon' : 'Active'}
                          </Badge>
                        )}
                  </div>
                </div>

                    <div className="grid grid-cols-3 gap-4 mb-4">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="text-green-600" size={16} />
                    <div>
                          <p className="text-xs text-gray-soft">Highest Bid</p>
                          <p className="text-sm font-semibold text-charcoal">
                            ₱{highestBid ? parseFloat(highestBid.bid_amount).toFixed(0) : parseFloat(item.min_bid_price || 0).toFixed(0)}
                      </p>
                    </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="text-blue-600" size={16} />
                        <div>
                          <p className="text-xs text-gray-soft">Total Bids</p>
                          <p className="text-sm font-semibold text-charcoal">{biddings.length}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="text-orange-600" size={16} />
                        <div>
                          <p className="text-xs text-gray-soft">Time Left</p>
                          <p className="text-sm font-semibold text-charcoal">
                            {formatTimeRemaining(item.bid_end_date, item.date_posted, item.duration_days)}
                          </p>
                    </div>
                  </div>
                </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2">
                      <Button
                        variant={isExpanded ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => toggleBids(item.item_id)}
                      >
                        {isExpanded ? 'Hide Bids' : 'View All Bids'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          // TODO: Implement end bidding functionality
                          console.log('End bidding for item:', item.item_id)
                        }}
                      >
                        End Bidding
                      </Button>
                    </div>

                    {/* Expandable Bids List */}
                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-sm font-semibold text-charcoal">
                            ({biddings.length}) All Bids
                          </h4>
                        </div>
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                          {biddings.map((bid, index) => {
                            const bidder = bid.bidder || bid.bidder_id
                            const bidderName = typeof bidder === 'object' && bidder?.full_name 
                              ? bidder.full_name 
                              : `Bidder #${bid.bidder_id}`
                            const bidderRating = typeof bidder === 'object' ? getBidderRating(bidder) : 'N/A'

                            return (
                      <div
                        key={bid.bid_id}
                                className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                              >
                                {/* Rank */}
                                <span className="text-sm font-semibold text-gray-soft w-8">#{index + 1}</span>

                                {/* Bidder Avatar */}
                                <div className={`w-10 h-10 rounded-full ${getBidderColor(index)} flex items-center justify-center flex-shrink-0`}>
                                  <span className="text-white font-semibold text-sm">
                                    {getInitials(bidderName)}
                                  </span>
                                </div>

                                {/* Bidder Info */}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <p className="text-sm font-medium text-charcoal truncate">
                                      {bidderName}
                                    </p>
                                    <span className="text-xs text-gray-soft">Rating {bidderRating}</span>
                                  </div>
                        <div className="flex items-center justify-between">
                                    <span className="text-xs text-gray-soft">
                                      {formatTimeAgo(bid.created_at || bid.bid_date)}
                                    </span>
                                    <span className="text-sm font-semibold text-charcoal">
                                      Bid ₱{parseFloat(bid.bid_amount).toFixed(0)}
                                    </span>
                                  </div>
                            </div>
                          </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card>
          <div className="text-center py-12">
            <Gavel className="mx-auto mb-4 text-gray-400" size={48} />
            <p className="text-gray-soft text-lg font-medium mb-2">No active biddings</p>
            <p className="text-gray-soft text-sm">
              Items with active biddings will appear here
            </p>
          </div>
        </Card>
      )}
    </div>
  )
}
