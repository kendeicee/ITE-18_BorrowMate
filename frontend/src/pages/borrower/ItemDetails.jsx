import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { itemsAPI, requestItemsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { isAccountComplete } from '../../utils/accountCheck'
import toast from 'react-hot-toast'
import { 
  Package, 
  Calendar, 
  DollarSign, 
  User, 
  ArrowLeft,
  Clock,
  MapPin
} from 'lucide-react'
import { format } from 'date-fns'
import { useState } from 'react'

export default function ItemDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [requestData, setRequestData] = useState({
    start_date: '',
    end_date: '',
  })
  const [showRequestModal, setShowRequestModal] = useState(false)

  const { data: itemData, isLoading } = useQuery({
    queryKey: ['item', id],
    queryFn: () => itemsAPI.getById(id),
  })

  const requestMutation = useMutation({
    mutationFn: (data) => requestItemsAPI.create(data),
    onSuccess: () => {
      toast.success('Borrow request submitted successfully!')
      setShowRequestModal(false)
      queryClient.invalidateQueries(['request-items'])
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to submit request')
    },
  })

  const item = itemData?.data

  // Check if the current user owns this item (by email comparison)
  // This handles users with role_type 'Both' who might be logged in as borrower
  const isOwnItem = item && user && item.owner && (
    item.owner.email === user.email ||
    (item.owner.owner_id && user.owner_id && item.owner.owner_id === user.owner_id)
  )

  const handleRequest = (e) => {
    e.preventDefault()
    
    // Check if account is complete
    if (!isAccountComplete(user)) {
      toast.error('Please complete your account information before making a request')
      navigate('/complete-account')
      return
    }
    
    if (!requestData.start_date || !requestData.end_date) {
      toast.error('Please select start and end dates')
      return
    }

    requestMutation.mutate({
      item_id: parseInt(id),
      start_date: requestData.start_date,
      end_date: requestData.end_date,
    })
  }

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-soft">Loading item details...</p>
      </div>
    )
  }

  if (!item) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-soft">Item not found</p>
        <button onClick={() => navigate('/borrower/browse')} className="btn-primary mt-4">
          Back to Browse
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/borrower/browse')}
        className="flex items-center gap-2 text-gray-soft hover:text-charcoal transition-colors"
      >
        <ArrowLeft size={20} />
        Back to Browse
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Image */}
        <div className="card p-0 overflow-hidden">
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={item.item_name}
              className="w-full h-96 object-cover"
            />
          ) : (
            <div className="w-full h-96 bg-primary-light flex items-center justify-center">
              <Package size={80} className="text-primary" />
            </div>
          )}
        </div>

        {/* Details */}
        <div className="space-y-6">
          <div>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold text-charcoal mb-2">{item.item_name}</h1>
                {item.category && (
                  <span className="inline-block px-3 py-1 bg-primary-light text-primary rounded-full text-sm font-medium">
                    {item.category.category_name}
                  </span>
                )}
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                item.status === 'Available' ? 'bg-green-100 text-green-700' :
                item.status === 'Bidding' ? 'bg-purple-100 text-purple-700' :
                'bg-gray-100 text-gray-700'
              }`}>
                {item.status}
              </span>
            </div>

            {item.description && (
              <p className="text-gray-soft mb-6">{item.description}</p>
            )}

            <div className="space-y-4">
              {item.rental_fee && (
                <div className="flex items-center gap-3">
                  <DollarSign className="text-primary" size={20} />
                  <div>
                    <p className="text-xs text-gray-soft">Rental Fee</p>
                    <p className="text-sm font-semibold text-charcoal">
                      ₱{parseFloat(item.rental_fee).toFixed(2)} per day
                    </p>
                  </div>
                </div>
              )}

              {item.min_bid_price && (
                <div className="flex items-center gap-3">
                  <DollarSign className="text-purple-600" size={20} />
                  <div>
                    <p className="text-xs text-gray-soft">Starting Bid</p>
                    <p className="text-sm font-semibold text-charcoal">
                      ₱{parseFloat(item.min_bid_price).toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

              {item.deposit_fee && (
                <div className="flex items-center gap-3">
                  <DollarSign className="text-yellow-600" size={20} />
                  <div>
                    <p className="text-xs text-gray-soft">Deposit Fee</p>
                    <p className="text-sm font-semibold text-charcoal">
                      ₱{parseFloat(item.deposit_fee).toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

              {item.duration_days && (
                <div className="flex items-center gap-3">
                  <Clock className="text-primary" size={20} />
                  <div>
                    <p className="text-xs text-gray-soft">Maximum Duration</p>
                    <p className="text-sm font-semibold text-charcoal">
                      {item.duration_days} days
                    </p>
                  </div>
                </div>
              )}

              {item.owner && (
                <div className="flex items-center gap-3">
                  <User className="text-primary" size={20} />
                  <div>
                    <p className="text-xs text-gray-soft">Owner</p>
                    <p className="text-sm font-semibold text-charcoal">
                      {item.owner.full_name}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {item.status === 'Available' && !isOwnItem && (
            <button
              onClick={() => {
                if (!isAccountComplete(user)) {
                  toast.error('Please complete your account information before making a request')
                  navigate('/profile')
                  return
                }
                setShowRequestModal(true)
              }}
              className="btn-primary w-full"
            >
              Request to Borrow
            </button>
          )}

          {item.status === 'Available' && isOwnItem && (
            <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800 text-sm font-medium">
                This is your own item. You cannot borrow items you posted. Switch to the Owner portal to manage this item.
              </p>
            </div>
          )}

          {item.status === 'Bidding' && !isOwnItem && (
            <button
              onClick={() => {
                if (!isAccountComplete(user)) {
                  toast.error('Please complete your account information before bidding')
                  navigate('/profile')
                  return
                }
                navigate(`/borrower/bidding?item=${id}`)
              }}
              className="btn-primary w-full"
            >
              View Bidding & Bid
            </button>
          )}

          {item.status === 'Bidding' && isOwnItem && (
            <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4">
              <p className="text-yellow-800 text-sm font-medium">
                This is your own item. You cannot bid on items you posted. Switch to the Owner portal to manage this bidding.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Request Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-5 max-w-md w-full">
            <h2 className="text-xl font-semibold text-charcoal mb-4">Request to Borrow</h2>
            <form onSubmit={handleRequest} className="space-y-4">
              <div>
                <label className="label">
                  <Calendar size={16} className="inline mr-2" />
                  Start Date
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={requestData.start_date}
                  onChange={(e) => setRequestData({ ...requestData, start_date: e.target.value })}
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>
              <div>
                <label className="label">
                  <Calendar size={16} className="inline mr-2" />
                  End Date
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={requestData.end_date}
                  onChange={(e) => setRequestData({ ...requestData, end_date: e.target.value })}
                  min={requestData.start_date || new Date().toISOString().split('T')[0]}
                  required
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1"
                  disabled={requestMutation.isLoading}
                >
                  {requestMutation.isLoading ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}


