import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../../store/authStore'
import { itemsAPI, requestItemsAPI, biddingsAPI, paymentsAPI } from '../../services/api'
import { 
  Package, 
  DollarSign,
  Clock,
  Gavel,
  Plus,
  Flame,
  CheckCircle2,
  TrendingUp
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDistanceToNow, differenceInHours, differenceInDays, format } from 'date-fns'

// Helper function to format time ago
const formatTimeAgo = (date) => {
  if (!date) return 'Recently'
  const now = new Date()
  const past = new Date(date)
  const hours = differenceInHours(now, past)
  const days = differenceInDays(now, past)
  
  if (hours < 1) return 'Just now'
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`
  return formatDistanceToNow(past, { addSuffix: true })
}

// Helper function to format bidding time remaining
const formatBiddingTimeRemaining = (endDate, datePosted, durationDays) => {
  let end
  if (endDate) {
    end = new Date(endDate)
  } else if (datePosted && durationDays) {
    // Fallback: calculate end date from posted date + duration
    end = new Date(new Date(datePosted).getTime() + durationDays * 24 * 60 * 60 * 1000)
  } else {
    return 'Ongoing'
  }
  
  const now = new Date()
  const hours = differenceInHours(end, now)
  const days = differenceInDays(end, now)
  
  if (hours < 0) return 'Ended'
  if (hours < 24) return `${hours}h ${Math.floor((end - now) / (1000 * 60)) % 60}m`
  return `${days}d ${hours % 24}h`
}

export default function OwnerDashboard() {
  const { user } = useAuthStore()

  const { data: items } = useQuery({
    queryKey: ['my-items'],
    queryFn: () => itemsAPI.getAll({ my_items: true }),
  })

  const { data: requests } = useQuery({
    queryKey: ['pending-requests'],
    queryFn: () => requestItemsAPI.getAll(),
  })

  const { data: biddings } = useQuery({
    queryKey: ['active-biddings'],
    queryFn: () => biddingsAPI.getAll(),
  })

  const { data: payments } = useQuery({
    queryKey: ['all-payments'],
    queryFn: () => paymentsAPI.getAll(),
  })

  // Items are already filtered by owner_id on the backend when my_items=true
  const myItems = items?.data || []
  
  // Calculate total earnings from completed payments
  const totalEarnings = payments?.data?.filter(
    (p) => p.owner_id === (user?.owner_id || user?.borrower_id) && p.payment_status === 'Completed'
  ).reduce((sum, p) => sum + parseFloat(p.amount || 0), 0) || 0

  const pendingRequests = requests?.data?.filter(
    (r) => r.request_status === 'Pending' && myItems.some(item => item.item_id === r.item_id)
  ) || []

  // Group biddings by item to get unique items with bidding info
  const biddingItemsMap = new Map()
  biddings?.data?.forEach((bidding) => {
    const item = myItems.find(item => item.item_id === bidding.item_id)
    if (item && (item.status === 'Bidding' || item.status === 'Under Bidding')) {
      if (!biddingItemsMap.has(item.item_id)) {
        biddingItemsMap.set(item.item_id, {
          item,
          biddings: [],
          highestBid: 0
        })
      }
      const itemBidding = biddingItemsMap.get(item.item_id)
      itemBidding.biddings.push(bidding)
      if (parseFloat(bidding.bid_amount || 0) > itemBidding.highestBid) {
        itemBidding.highestBid = parseFloat(bidding.bid_amount || 0)
      }
    }
  })
  // Also include items with bidding status that might not have biddings yet
    myItems.forEach(item => {
    if ((item.status === 'Bidding' || item.status === 'Under Bidding') && !biddingItemsMap.has(item.item_id)) {
      biddingItemsMap.set(item.item_id, {
        item,
        biddings: [],
        highestBid: parseFloat(item.min_bid_price || 0)
      })
    }
  })
  const activeBiddingItems = Array.from(biddingItemsMap.values())

  // Get recent items for performance table
  const recentItems = myItems.slice(0, 3)

  // Count requests per item for the performance table
  const getRequestCount = (itemId) => {
    return requests?.data?.filter(r => r.item_id === itemId).length || 0
  }

  return (
    <div className="space-y-6">
      {/* Owner Dashboard Header with Summary Cards */}
      <div className="bg-primary rounded-xl p-6 text-white">
        {/* Header Section */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-white">Owner Dashboard</h1>
            <Package className="text-white" size={24} />
          </div>
          <p className="text-white/90 text-sm">Manage your listings, track earnings, and respond to borrow requests</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/30 rounded-full flex items-center justify-center flex-shrink-0">
                <DollarSign size={20} />
              </div>
              <div className="flex-1 text-center">
                <p className="text-2xl font-bold mb-1">₱{totalEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                <p className="text-xs opacity-90">Total Earnings</p>
              </div>
            </div>
          </div>

          <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/30 rounded-full flex items-center justify-center flex-shrink-0">
                <Package size={20} />
              </div>
              <div className="flex-1 text-center">
                <p className="text-2xl font-bold mb-1">{myItems.length}</p>
                <p className="text-xs opacity-90">Items Listed</p>
              </div>
            </div>
          </div>

          <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/30 rounded-full flex items-center justify-center flex-shrink-0">
                <Clock size={20} />
              </div>
              <div className="flex-1 text-center">
                <p className="text-2xl font-bold mb-1">{pendingRequests.length}</p>
                <p className="text-xs opacity-90">Pending Requests</p>
              </div>
            </div>
          </div>

          <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/30 rounded-full flex items-center justify-center flex-shrink-0">
                <Gavel size={20} />
              </div>
              <div className="flex-1 text-center">
                <p className="text-2xl font-bold mb-1">{activeBiddingItems.length}</p>
                <p className="text-xs opacity-90">Active Biddings</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/owner/post-item"
          className="bg-white border-2 border-primary text-primary rounded-xl shadow-soft p-4 hover:bg-primary-light transition-all duration-200 text-center flex flex-col items-center justify-center"
        >
          <Plus className="mb-2" size={24} />
          <p className="font-medium text-sm">Post New Item</p>
        </Link>
        <Link
          to="/owner/items"
          className="bg-white border-2 border-primary text-primary rounded-xl shadow-soft p-4 hover:bg-primary-light transition-all duration-200 text-center flex flex-col items-center justify-center"
        >
          <Package className="mb-2" size={24} />
          <p className="font-medium text-sm">Manage Listings</p>
        </Link>
        <Link
          to="/owner/requests"
          className="bg-white border-2 border-primary text-primary rounded-xl shadow-soft p-4 hover:bg-primary-light transition-all duration-200 text-center flex flex-col items-center justify-center relative"
        >
          {pendingRequests.length > 0 && (
            <span className="absolute top-2 right-2 w-5 h-5 bg-orange-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
              {pendingRequests.length > 9 ? '9+' : pendingRequests.length}
            </span>
          )}
          <Clock className="mb-2" size={24} />
          <p className="font-medium text-sm">Requests</p>
        </Link>
        <Link
          to="/owner/biddings"
          className="bg-white border-2 border-primary text-primary rounded-xl shadow-soft p-4 hover:bg-primary-light transition-all duration-200 text-center flex flex-col items-center justify-center"
        >
          <Gavel className="mb-2" size={24} />
          <p className="font-medium text-sm">Biddings</p>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Borrow Requests */}
        <div className="bg-white rounded-xl shadow-soft p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-charcoal flex items-center gap-2">
              <Clock className="text-orange-500" size={18} />
              Pending Borrow Requests
            </h2>
            <Link to="/owner/requests" className="text-sm text-gray-soft hover:text-primary hover:underline font-medium">
              View All
            </Link>
          </div>
          
          {pendingRequests.length > 0 ? (
            <div className="space-y-3">
              {pendingRequests.slice(0, 3).map((request) => {
                const item = myItems.find(i => i.item_id === request.item_id)
                return (
                  <div
                    key={request.request_id}
                    className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    {item?.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.item_name}
                        className="w-14 h-14 object-cover rounded-full flex-shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 bg-primary-light rounded-full flex items-center justify-center flex-shrink-0">
                        <Package className="text-primary" size={20} />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-charcoal mb-1">{item?.item_name || 'Item'}</p>
                      <p className="text-sm text-gray-soft mb-1">{request.borrower?.full_name || 'Unknown'}</p>
                      <p className="text-xs text-gray-soft">{formatTimeAgo(request.created_at)}</p>
                    </div>
                    <Link
                      to="/owner/requests"
                      className="bg-primary text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors whitespace-nowrap flex items-center gap-2 flex-shrink-0"
                    >
                      <CheckCircle2 size={16} />
                      Approve
                    </Link>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-gray-soft text-center py-12">No pending requests</p>
          )}
        </div>

        {/* Ongoing Biddings */}
        <div className="bg-white rounded-xl shadow-soft p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-charcoal flex items-center gap-2">
              <Gavel className="text-primary" size={18} />
              Ongoing Biddings
            </h2>
            <Link to="/owner/biddings" className="text-sm text-gray-soft hover:text-primary hover:underline font-medium">
              View All
            </Link>
          </div>
          
          {activeBiddingItems.length > 0 ? (
            <div className="space-y-3">
              {activeBiddingItems.slice(0, 2).map(({ item, biddings: itemBiddings, highestBid }) => {
                const timeRemaining = formatBiddingTimeRemaining(item.bid_end_date, item.date_posted, item.duration_days)
                return (
                  <div
                    key={item.item_id}
                    className="relative p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.item_name}
                          className="w-14 h-14 object-cover rounded-full flex-shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 bg-primary-light rounded-full flex items-center justify-center flex-shrink-0">
                          <Package className="text-primary" size={20} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-charcoal mb-1">{item.item_name}</p>
                        <p className="text-sm text-gray-soft mb-1">{itemBiddings.length} bidders</p>
                        <p className="text-sm font-semibold text-primary">
                          Current Bid: ₱{highestBid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                    <span className="absolute top-3 right-3 px-2.5 py-1 bg-primary text-white text-xs font-bold rounded-full">
                      {timeRemaining}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-gray-soft text-center py-12">No ongoing biddings</p>
          )}
        </div>
      </div>

      {/* Recent Listings Performance */}
      <div className="bg-white rounded-xl shadow-soft p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-charcoal flex items-center gap-2">
            <TrendingUp className="text-primary" size={18} />
            Recent Listings Performance
          </h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-gray-200">
                <th className="text-left py-4 px-4 text-sm font-semibold text-charcoal">Item Name</th>
                <th className="text-left py-4 px-4 text-sm font-semibold text-charcoal">Status</th>
                <th className="text-left py-4 px-4 text-sm font-semibold text-charcoal">Views</th>
                <th className="text-left py-4 px-4 text-sm font-semibold text-charcoal">Requests</th>
                <th className="text-left py-4 px-4 text-sm font-semibold text-charcoal">Actions</th>
              </tr>
            </thead>
            <tbody>
              {recentItems.length > 0 ? (
                recentItems.map((item) => (
                  <tr key={item.item_id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.item_name}
                            className="w-12 h-12 object-cover rounded-full flex-shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 bg-primary-light rounded-full flex items-center justify-center flex-shrink-0">
                            <Package className="text-primary" size={20} />
                          </div>
                        )}
                        <span className="font-medium text-charcoal">{item.item_name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        item.status === 'Available' 
                          ? 'bg-green-100 text-green-700' 
                          : item.status === 'Borrowed' || item.status === 'Rented'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-gray-soft">
                      {Math.floor(Math.random() * 50) + 10}
                    </td>
                    <td className="py-4 px-4 text-gray-soft">
                      {getRequestCount(item.item_id)}
                    </td>
                    <td className="py-4 px-4">
                      <Link
                        to={`/owner/items/${item.item_id}`}
                        className="text-primary hover:underline text-sm font-medium"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-gray-soft">
                    No listings yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
