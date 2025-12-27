import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../../store/authStore'
import { itemsAPI, requestItemsAPI, biddingsAPI } from '../../services/api'
import ItemCard from '../../components/ItemCard'
import { 
  Package, 
  FileText, 
  Gavel, 
  TrendingUp,
  Clock,
  AlertCircle,
  Star,
  Search,
  Filter,
  DollarSign,
  Calendar,
  Box,
  ShoppingBag
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { format, differenceInDays } from 'date-fns'

export default function BorrowerDashboard() {
  const { user } = useAuthStore()

  const { data: items } = useQuery({
    queryKey: ['trending-items'],
    queryFn: () => itemsAPI.getAll({ limit: 6, sort: 'trending' }),
  })

  const { data: requests } = useQuery({
    queryKey: ['my-requests'],
    queryFn: () => requestItemsAPI.getAll(),
  })

  const { data: biddings } = useQuery({
    queryKey: ['my-biddings'],
    queryFn: () => biddingsAPI.getAll(),
  })

  // Filter out requests for items owned by the current user
  // Handle both direct array response and wrapped {data: [...]} response
  const requestsArray = Array.isArray(requests) ? requests : (requests?.data || [])
  const filteredRequests = requestsArray.filter(r => {
    // Exclude requests for items owned by the current user
    if (user?.email && r.item?.owner?.email === user.email) {
      return false
    }
    return true
  })

  const activeBorrows = filteredRequests.filter(
    (r) => r.request_status === 'Approved'
  )

  // Handle both direct array response and wrapped {data: [...]} response
  const biddingsArray = Array.isArray(biddings) ? biddings : (biddings?.data || [])
  const activeBiddings = biddingsArray.filter(
    (b) => !b.is_outbid
  )

  const dueThisWeek = filteredRequests.filter((r) => {
    if (r.request_status !== 'Approved' || !r.end_date) return false
    const daysUntilDue = differenceInDays(new Date(r.end_date), new Date())
    return daysUntilDue >= 0 && daysUntilDue <= 7
  })

  const upcomingDeadline = filteredRequests
    ?.filter((r) => r.request_status === 'Approved' && r.end_date)
    .sort((a, b) => new Date(a.end_date) - new Date(b.end_date))[0]

  const userRating = user?.trust_score ? parseFloat((user.trust_score / 100 * 5).toFixed(1)) : 0

  return (
    <div className="space-y-6">
      {/* Dashboard Title */}
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">
          Borrower Dashboard
        </h1>
        <p className="text-sm text-gray-soft">Overview of your borrowing activity</p>
      </div>

      {/* Activity Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Active Borrows</p>
              <p className="text-2xl font-bold text-charcoal">{activeBorrows.length}</p>
            </div>
            <div className="w-10 h-10 bg-primary-light rounded-lg flex items-center justify-center">
              <Box className="text-primary" size={18} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Due This Week</p>
              <p className="text-2xl font-bold text-charcoal">{dueThisWeek.length}</p>
            </div>
            <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
              <Clock className="text-yellow-600" size={18} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Active Bids</p>
              <p className="text-2xl font-bold text-charcoal">{activeBiddings.length}</p>
            </div>
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="text-purple-600" size={18} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-soft">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-soft mb-1">Your Rating</p>
              <p className="text-2xl font-bold text-charcoal">{userRating}</p>
            </div>
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Star className="text-blue-600" size={18} />
            </div>
          </div>
        </div>
      </div>

      {/* Second Search Bar with Filters */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-soft" size={20} />
          <input
            type="text"
            placeholder="Search items, categories, users..."
            className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary bg-white"
          />
        </div>
        <button className="px-6 py-3 border-2 border-gray-200 rounded-lg hover:bg-primary-light transition-colors flex items-center gap-2">
          <Filter size={20} className="text-charcoal" />
          <span className="font-medium text-charcoal">Filters</span>
        </button>
      </div>

      {/* Smart Recommendations Banner */}
      <div className="bg-primary rounded-lg p-4 text-white">
        <h2 className="text-lg font-semibold mb-2">Smart Recommendations</h2>
        <p className="text-sm text-white/90">
          Based on your {user?.department || 'College of Forestry and Environmental Sciences (COFES)'} enrollment and recent activity, we've curated these items that might interest you.
        </p>
      </div>

      {/* Recommended Items Grid */}
      {items?.data?.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.data.slice(0, 3).map((item) => {
            const itemRating = item.owner?.trust_score ? parseFloat((item.owner.trust_score / 100 * 5).toFixed(1)) : 0
            return (
              <Link 
                key={item.item_id} 
                to={`/borrower/items/${item.item_id}`}
                className="bg-white rounded-lg shadow-soft overflow-hidden hover:shadow-medium transition-shadow"
              >
                <div className="relative">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.item_name}
                      className="w-full h-48 object-cover"
                    />
                  ) : (
                    <div className="w-full h-48 bg-primary-light flex items-center justify-center">
                      <Package size={48} className="text-primary" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <p className="text-xs text-gray-soft mb-2">{item.category?.category_name || 'Uncategorized'}</p>
                  <div className="flex items-center justify-between">
                    {item.rental_fee ? (
                      <span className="text-base font-semibold text-charcoal">
                        ₱{parseFloat(item.rental_fee).toFixed(0)}/day
                      </span>
                    ) : (
                      <span className="text-base font-semibold text-charcoal">Free</span>
                    )}
                    <div className="flex items-center gap-1">
                      <Star size={14} className="text-yellow-500 fill-yellow-500" />
                      <span className="text-sm font-medium text-charcoal">{itemRating}</span>
                    </div>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="bg-white rounded-lg p-12 text-center">
          <Package size={48} className="text-gray-soft mx-auto mb-4" />
          <p className="text-gray-soft">No items available at the moment</p>
        </div>
      )}

      {/* Your Active Requests */}
      <div className="bg-white rounded-lg shadow-soft p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-charcoal">Your Active Requests</h2>
          <Link 
            to="/borrower/requests" 
            className="text-sm text-primary hover:underline font-medium"
          >
            View all
          </Link>
        </div>

        {filteredRequests.filter(
          (r) => r.request_status === 'Pending' || r.request_status === 'Approved'
        ).length > 0 ? (
          <div className="space-y-4">
            {filteredRequests
              .filter((r) => r.request_status === 'Pending' || r.request_status === 'Approved')
              .slice(0, 3)
              .map((request) => (
                <div
                  key={request.request_id}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-primary transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-sm font-semibold text-charcoal">
                          {request.item?.item_name || 'Item'}
                        </h3>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          request.request_status === 'Pending' 
                            ? 'bg-yellow-100 text-yellow-700' 
                            : 'bg-green-100 text-green-700'
                        }`}>
                          {request.request_status}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-soft">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">Owner:</span>
                          <span>{request.item?.owner?.full_name || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar size={16} />
                          <span>{format(new Date(request.start_date || request.created_at), 'MMM d, yyyy')}</span>
                        </div>
                      </div>
                    </div>
                    <Link
                      to={`/borrower/items/${request.item_id}`}
                      className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors text-sm font-medium"
                    >
                      View Item Detail
                    </Link>
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <FileText size={48} className="text-gray-soft mx-auto mb-4" />
            <p className="text-gray-soft">No active requests at this time</p>
          </div>
        )}
      </div>
    </div>
  )
}


