import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { requestItemsAPI, paymentsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { History, Star } from 'lucide-react'
import { format } from 'date-fns'
import Badge from '../../components/ui/Badge'

export default function BorrowHistory() {
  const { user } = useAuthStore()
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

  // Filter only completed requests, excluding requests for items owned by the current user
  const completedRequests = requests.filter(r => {
    // Exclude requests for items owned by the current user
    if (user?.email && r.item?.owner?.email === user.email) {
      return false
    }
    return r.request_status === 'Completed'
  })

  // Calculate statistics
  const stats = useMemo(() => {
    const totalBorrows = completedRequests.length
    const completed = completedRequests.length
    const totalRatings = completedRequests.filter(r => r.borrower_rating).length
    const avgRating = totalRatings > 0
      ? (completedRequests.reduce((sum, r) => sum + (r.borrower_rating || 0), 0) / totalRatings).toFixed(1)
      : '0.0'
    
    // Calculate total spent from completed payments
    const totalSpent = payments
      .filter(p => p.payment_status === 'Completed' && 
                   completedRequests.some(r => r.request_id === p.request_id))
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0)

    return {
      totalBorrows,
      completed,
      avgRating: parseFloat(avgRating),
      totalSpent,
    }
  }, [completedRequests, payments])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Borrow History</h1>
        <p className="text-sm text-gray-soft">View your past borrowing transactions</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <p className="text-xs text-gray-soft mb-1">Total Borrows</p>
          <p className="text-2xl font-bold text-primary">{stats.totalBorrows}</p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <p className="text-xs text-gray-soft mb-1">Completed</p>
          <p className="text-2xl font-bold text-blue-600">{stats.completed}</p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <p className="text-xs text-gray-soft mb-1">Average Rating</p>
          <p className="text-2xl font-bold text-purple-600">{stats.avgRating}</p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <p className="text-xs text-gray-soft mb-1">Total Spent</p>
          <p className="text-2xl font-bold text-orange-600">
            ₱{stats.totalSpent.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
      </div>

      {/* Borrow History List */}
      {isLoading ? (
        <div className="text-center py-12">
          <p className="text-gray-soft">Loading history...</p>
        </div>
      ) : completedRequests.length > 0 ? (
        <div className="space-y-4">
          {completedRequests.map((request) => {
            const payment = payments.find(p => p.request_id === request.request_id && p.payment_status === 'Completed')
            const price = payment ? parseFloat(payment.amount) : 0
            const rating = request.borrower_rating || 0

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
                        <h3 className="text-sm font-semibold text-charcoal mb-1">
                          {request.item?.item_name || 'Item'}
                        </h3>
                        <p className="text-xs text-gray-soft">
                          Owner: {request.item?.owner?.full_name || 'Unknown'}
                        </p>
                        {request.start_date && (
                          <p className="text-xs text-gray-soft mt-1">
                            {format(new Date(request.start_date), 'MMM d, yyyy')}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <p className="text-sm font-bold text-charcoal">
                          {price > 0 ? `₱${price.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : 'Free'}
                        </p>
                        <Badge variant="success" className="bg-green-100 text-green-700 border-green-200">
                          Completed
                        </Badge>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              size={16}
                              className={star <= rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300'}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="bg-white rounded-lg p-8 text-center shadow-soft">
          <History className="mx-auto mb-3 text-gray-400" size={32} />
          <p className="text-gray-soft text-sm">No history yet</p>
          <p className="text-gray-soft text-xs mt-2">
            Your completed borrows will appear here
          </p>
        </div>
      )}
    </div>
  )
}
