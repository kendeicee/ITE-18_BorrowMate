import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, Link } from 'react-router-dom'
import { itemsAPI, requestItemsAPI, biddingsAPI, categoriesAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { isAccountComplete } from '../../utils/accountCheck'
import toast from 'react-hot-toast'
import { Package, Edit, Trash2, Plus, Eye, MoreVertical, Calendar, DollarSign, Users, Star, X, Shield, AlertTriangle } from 'lucide-react'
import { format } from 'date-fns'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'

export default function ManageItems() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const accountComplete = isAccountComplete(user)
  const [openDropdown, setOpenDropdown] = useState(null)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState(null)
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ isOpen: false, itemId: null })

  useEffect(() => {
    if (!accountComplete) {
      toast.error('Please complete your account information before managing items')
      navigate('/profile')
    }
  }, [accountComplete, navigate])

  const { data: itemsData, isLoading } = useQuery({
    queryKey: ['my-items'],
    queryFn: () => itemsAPI.getAll({ my_items: true }),
  })

  const { data: requestsData } = useQuery({
    queryKey: ['all-requests'],
    queryFn: () => requestItemsAPI.getAll(),
  })

  const { data: biddingsData } = useQuery({
    queryKey: ['all-biddings'],
    queryFn: () => biddingsAPI.getAll(),
  })

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesAPI.getAll(),
    staleTime: 10 * 60 * 1000, // 10 minutes - categories don't change often
    refetchOnWindowFocus: false,
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => itemsAPI.delete(id),
    onSuccess: () => {
      toast.success('Item deleted successfully')
      queryClient.invalidateQueries(['items'])
      queryClient.invalidateQueries(['my-items'])
      setOpenDropdown(null)
      setDeleteConfirmModal({ isOpen: false, itemId: null })
    },
    onError: () => {
      toast.error('Failed to delete item')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => itemsAPI.update(id, data),
    onSuccess: () => {
      toast.success('Item updated successfully!')
      queryClient.invalidateQueries(['items'])
      queryClient.invalidateQueries(['my-items'])
      setEditModalOpen(false)
      setSelectedItem(null)
    },
    onError: (error) => {
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Failed to update item'
      if (error.response?.data?.errors) {
        const validationErrors = Object.values(error.response.data.errors).flat().join(', ')
        toast.error(validationErrors || errorMessage)
      } else {
        toast.error(errorMessage)
      }
    },
  })

  // Items are already filtered by owner_id on the backend when my_items=true
  // So we can use them directly without additional filtering
  const items = itemsData?.data || []

  // Calculate summary statistics
  const totalItems = items.length
  const activeListings = items.filter(item => item.status === 'Available').length
  const currentlyRented = items.filter(item => item.status === 'Borrowed').length
  const inBidding = items.filter(item => item.status === 'Under Bidding' || item.status === 'Bidding').length

  // Get request counts and bidding info for each item
  const itemsWithStats = items.map(item => {
    const requests = requestsData?.data?.filter(req => req.item_id === item.item_id) || []
    const biddings = biddingsData?.data?.filter(bid => bid.item_id === item.item_id) || []
    
    // Calculate average rating from borrower_rating in requests (rating borrowers give to items/experience)
    const ratedRequests = requests.filter(req => req.borrower_rating !== null && req.borrower_rating !== undefined)
    const avgRating = ratedRequests.length > 0
      ? (ratedRequests.reduce((sum, req) => sum + (req.borrower_rating || 0), 0) / ratedRequests.length).toFixed(1)
      : null

    // Get highest bid for bidding items
    const highestBid = biddings.length > 0
      ? Math.max(...biddings.map(bid => parseFloat(bid.bid_amount || 0)))
      : null

    return {
      ...item,
      requestCount: requests.length,
      avgRating,
      highestBid,
      bidderCount: biddings.length,
    }
  })

  const handleDelete = (id) => {
    if (!accountComplete) {
      toast.error('Please complete your account information before deleting items')
      navigate('/profile')
      return
    }
    setDeleteConfirmModal({ isOpen: true, itemId: id })
  }

  const confirmDelete = () => {
    if (deleteConfirmModal.itemId) {
      deleteMutation.mutate(deleteConfirmModal.itemId)
      setDeleteConfirmModal({ isOpen: false, itemId: null })
    }
  }

  const handleEdit = (item) => {
    setSelectedItem(item)
    setEditModalOpen(true)
    setOpenDropdown(null)
  }

  const handleView = (item) => {
    setSelectedItem(item)
    setViewModalOpen(true)
    setOpenDropdown(null)
  }

  const getStatusColor = (status) => {
    const colors = {
      'Available': 'bg-green-100 text-green-700 border-green-200',
      'Borrowed': 'bg-blue-100 text-blue-700 border-blue-200',
      'Under Bidding': 'bg-orange-100 text-orange-700 border-orange-200',
      'Bidding': 'bg-orange-100 text-orange-700 border-orange-200',
      'Unavailable': 'bg-red-100 text-red-700 border-red-200',
    }
    return colors[status] || 'bg-gray-100 text-gray-700 border-gray-200'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-charcoal mb-2">My Items</h1>
          <p className="text-sm text-gray-soft">Manage and track all your listed items</p>
        </div>
        <Link to="/owner/post-item" className="bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-dark transition-colors flex items-center gap-2 font-medium">
          <Plus size={20} />
          Post New Item
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-xs text-green-700 font-medium mb-1">Total Items</p>
          <p className="text-2xl font-bold text-green-700">{totalItems}</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p className="text-xs text-blue-700 font-medium mb-1">Active Listings</p>
          <p className="text-2xl font-bold text-blue-700">{activeListings}</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
          <p className="text-xs text-purple-700 font-medium mb-1">Currently Rented</p>
          <p className="text-2xl font-bold text-purple-700">{currentlyRented}</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
          <p className="text-xs text-purple-700 font-medium mb-1">In Bidding</p>
          <p className="text-2xl font-bold text-purple-700">{inBidding}</p>
        </div>
      </div>

      {/* Items Grid */}
      {isLoading ? (
        <div className="text-center py-12">
          <p className="text-gray-soft">Loading items...</p>
        </div>
      ) : itemsWithStats.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {itemsWithStats.map((item) => (
            <div key={item.item_id} className="bg-white rounded-xl shadow-soft border border-gray-200 overflow-hidden hover:shadow-medium transition-shadow">
              {/* Image */}
              <div className="relative h-48 bg-gray-100">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.item_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package size={48} className="text-gray-400" />
                  </div>
                )}
                {/* Status Badge */}
                <span className={`absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(item.status)}`}>
                  {item.status === 'Under Bidding' ? 'Bidding' : item.status}
                </span>
                {/* Actions Dropdown */}
                <div className="absolute top-3 right-3">
                  <div className="relative">
                    <button
                      onClick={() => setOpenDropdown(openDropdown === item.item_id ? null : item.item_id)}
                      className="p-1.5 bg-white rounded-full shadow-md hover:bg-gray-50 transition-colors"
                    >
                      <MoreVertical size={18} className="text-gray-700" />
                    </button>
                    {openDropdown === item.item_id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setOpenDropdown(null)}></div>
                        <div className="absolute right-0 mt-2 w-32 bg-white rounded-lg shadow-lg border border-gray-200 z-20">
                          <button
                            onClick={() => {
                              handleEdit(item)
                              setOpenDropdown(null)
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Edit size={14} />
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              handleView(item)
                              setOpenDropdown(null)
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Eye size={14} />
                            View
                          </button>
                          <button
                            onClick={() => {
                              handleDelete(item.item_id)
                              setOpenDropdown(null)
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="p-4">
                <h3 className="text-sm font-semibold text-charcoal mb-2 line-clamp-1">{item.item_name}</h3>
                
                {/* Category */}
                {item.category && (
                  <p className="text-sm text-gray-600 mb-3">{item.category.category_name}</p>
                )}

                {/* Price and Deposit */}
                <div className="flex items-center justify-between mb-3">
                  <div>
                    {item.rental_fee > 0 && (
                      <p className="text-sm font-semibold text-primary">₱{parseFloat(item.rental_fee).toFixed(0)}/day</p>
                    )}
                    {item.min_bid_price > 0 && (
                      <p className="text-sm font-semibold text-primary">Starting: ₱{parseFloat(item.min_bid_price).toFixed(0)}</p>
                    )}
                  </div>
                  {item.deposit_fee && (
                    <p className="text-sm text-gray-600">Deposit: ₱{parseFloat(item.deposit_fee).toFixed(0)}</p>
                  )}
                </div>

                {/* Availability Dates - only show if available dates exist in database */}
                {item.available_from && item.available_until && (
                  <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                    <Calendar size={14} />
                    <span>
                      {format(new Date(item.available_from), 'MMM d, yyyy')} - {format(new Date(item.available_until), 'MMM d, yyyy')}
                    </span>
                  </div>
                )}

                {/* Bidding Info */}
                {item.status === 'Under Bidding' && item.highestBid && (
                  <div className="mb-3 p-2 bg-orange-50 rounded-lg">
                    <p className="text-sm font-medium text-orange-700">Current Bid: ₱{item.highestBid.toFixed(0)}</p>
                    <p className="text-xs text-orange-600">{item.bidderCount} bidders</p>
                  </div>
                )}

                {/* Engagement Metrics */}
                <div className="flex items-center gap-4 pt-3 border-t border-gray-200">
                  {item.avgRating && (
                    <div className="flex items-center gap-1 text-sm text-gray-600">
                      <Star size={14} className="text-yellow-500 fill-yellow-500" />
                      <span>{item.avgRating}</span>
                    </div>
                  )}
                  {item.requestCount > 0 && (
                    <div className="flex items-center gap-1 text-sm text-gray-600">
                      <Users size={14} />
                      <span>{item.requestCount} requests</span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 mt-4">
                  <button
                    onClick={() => handleEdit(item)}
                    className="flex-1 px-4 py-2 border border-primary text-primary rounded-lg hover:bg-primary-light transition-colors font-medium text-sm flex items-center justify-center gap-2"
                  >
                    <Edit size={16} />
                    Edit
                  </button>
                  <button
                    onClick={() => handleView(item)}
                    className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium text-sm flex items-center justify-center gap-2"
                  >
                    <Eye size={16} />
                    View
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-soft p-12 text-center">
          <Package className="mx-auto mb-4 text-gray-400" size={48} />
          <p className="text-gray-soft text-lg mb-4">No items posted yet</p>
          <Link to="/owner/post-item" className="bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-dark transition-colors inline-block font-medium">
            Post Your First Item
          </Link>
        </div>
      )}

      {/* Edit Item Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false)
          setSelectedItem(null)
        }}
        title="Edit Item"
        size="lg"
      >
        {selectedItem && (
          <EditItemForm
            item={selectedItem}
            categories={categoriesData?.data || []}
            onClose={() => {
              setEditModalOpen(false)
              setSelectedItem(null)
            }}
            onSuccess={() => {
              setEditModalOpen(false)
              setSelectedItem(null)
            }}
            updateMutation={updateMutation}
          />
        )}
      </Modal>

      {/* View Item Modal */}
      <Modal
        isOpen={viewModalOpen}
        onClose={() => {
          setViewModalOpen(false)
          setSelectedItem(null)
        }}
        title=""
        size="lg"
      >
        {selectedItem && (
          <ViewItemDetails
            item={selectedItem}
            requestsData={requestsData?.data || []}
            onClose={() => {
              setViewModalOpen(false)
              setSelectedItem(null)
            }}
          />
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteConfirmModal.isOpen}
        onClose={() => setDeleteConfirmModal({ isOpen: false, itemId: null })}
        title="Delete Item"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle className="text-red-600" size={20} />
              </div>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-charcoal mb-1">Are you sure?</h3>
              <p className="text-sm text-gray-soft">
                This action cannot be undone. This item will be permanently deleted.
              </p>
            </div>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <Button
              variant="secondary"
              onClick={() => setDeleteConfirmModal({ isOpen: false, itemId: null })}
              disabled={deleteMutation.isLoading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={confirmDelete}
              loading={deleteMutation.isLoading}
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// Edit Item Form Component
function EditItemForm({ item, categories, onClose, onSuccess, updateMutation }) {
  // Get category_id from item.category_id or item.category.category_id
  const categoryId = item.category_id || item.category?.category_id || ''
  
  const [formData, setFormData] = useState({
    item_name: item.item_name || '',
    category_id: categoryId.toString(),
    description: item.description || '',
    rental_fee: item.rental_fee || '',
    deposit_fee: item.deposit_fee || '',
    available_from: item.available_from ? format(new Date(item.available_from), 'yyyy-MM-dd') : '',
    available_until: item.available_until ? format(new Date(item.available_until), 'yyyy-MM-dd') : '',
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    
    const submitData = {
      item_name: formData.item_name,
      category_id: parseInt(formData.category_id),
      description: formData.description || null,
      rental_fee: formData.rental_fee ? parseFloat(formData.rental_fee) : null,
      deposit_fee: formData.deposit_fee ? parseFloat(formData.deposit_fee) : null,
      available_from: formData.available_from || null,
      available_until: formData.available_until || null,
    }

    updateMutation.mutate({ id: item.item_id, data: submitData })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Item Name */}
      <div>
        <label className="block text-sm font-medium text-charcoal mb-2">Item Name</label>
        <input
          type="text"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          value={formData.item_name}
          onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
          required
        />
      </div>

      {/* Category */}
      <div>
        <label className="block text-sm font-medium text-charcoal mb-2">Category</label>
        <select
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          value={formData.category_id}
          onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
          required
        >
          <option value="">Select category</option>
          {categories.map((category) => (
            <option key={category.category_id} value={category.category_id}>
              {category.category_name}
            </option>
          ))}
        </select>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-charcoal mb-2">Description</label>
        <textarea
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          rows="4"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
        />
      </div>

      {/* Daily Rental Fee */}
      <div>
        <label className="block text-sm font-medium text-charcoal mb-2">Daily Rental Fee (₱)</label>
        <input
          type="number"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          step="0.01"
          value={formData.rental_fee}
          onChange={(e) => setFormData({ ...formData, rental_fee: e.target.value })}
        />
      </div>

      {/* Security Deposit */}
      <div>
        <label className="block text-sm font-medium text-charcoal mb-2">Security Deposit (₱)</label>
        <input
          type="number"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          step="0.01"
          value={formData.deposit_fee}
          onChange={(e) => setFormData({ ...formData, deposit_fee: e.target.value })}
        />
      </div>

      {/* Available From */}
      <div>
        <label className="block text-sm font-medium text-charcoal mb-2">Available From</label>
        <input
          type="date"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          value={formData.available_from}
          onChange={(e) => setFormData({ ...formData, available_from: e.target.value })}
        />
      </div>

      {/* Available Until */}
      <div>
        <label className="block text-sm font-medium text-charcoal mb-2">Available Until</label>
        <input
          type="date"
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          value={formData.available_until}
          onChange={(e) => setFormData({ ...formData, available_until: e.target.value })}
          min={formData.available_from || ''}
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 px-6 py-2 bg-white border-2 border-primary text-primary rounded-lg hover:bg-primary-light transition-colors font-medium"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={updateMutation.isLoading}
          className="flex-1 px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {updateMutation.isLoading ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}

// View Item Details Component
function ViewItemDetails({ item, requestsData, onClose }) {
  // Get item's requests to calculate rating and review count
  const itemRequests = requestsData.filter(req => req.item_id === item.item_id)
  const ratedRequests = itemRequests.filter(req => req.borrower_rating !== null && req.borrower_rating !== undefined)
  const avgRating = ratedRequests.length > 0
    ? (ratedRequests.reduce((sum, req) => sum + (req.borrower_rating || 0), 0) / ratedRequests.length).toFixed(1)
    : null
  const reviewCount = ratedRequests.length
  const requestCount = itemRequests.length

  // Format dates
  const formatDate = (dateString) => {
    if (!dateString) return null
    try {
      return format(new Date(dateString), 'MMMM d, yyyy')
    } catch {
      return dateString
    }
  }

  return (
    <div className="space-y-6">
      {/* Item Image and Name */}
      <div>
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.item_name}
            className="w-full h-64 object-cover rounded-lg mb-4"
          />
        ) : (
          <div className="w-full h-64 bg-gray-100 rounded-lg flex items-center justify-center mb-4">
            <Package className="text-gray-400" size={64} />
          </div>
        )}
        <h2 className="text-2xl font-bold text-charcoal">{item.item_name}</h2>
      </div>

      {/* Category */}
      {item.category && (
        <div>
          <p className="text-sm text-gray-600 font-medium mb-1">Category</p>
          <p className="text-base text-charcoal">{item.category.category_name}</p>
        </div>
      )}

      {/* Rating and Requests */}
      <div className="flex items-center gap-6">
        {avgRating && (
          <div className="flex items-center gap-2">
            <Star className="text-yellow-500 fill-yellow-500" size={20} />
            <div>
              <p className="text-lg font-semibold text-charcoal">{avgRating}</p>
              <p className="text-sm text-gray-600">({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})</p>
            </div>
          </div>
        )}
        {requestCount > 0 && (
          <div className="flex items-center gap-2">
            <Users className="text-primary" size={20} />
            <div>
              <p className="text-lg font-semibold text-charcoal">{requestCount}</p>
              <p className="text-sm text-gray-600">{requestCount === 1 ? 'request' : 'requests'}</p>
            </div>
          </div>
        )}
      </div>

      {/* Daily Rental Fee */}
      {item.rental_fee > 0 && (
        <div>
          <p className="text-sm text-gray-600 font-medium mb-1">Daily Rental Fee</p>
          <p className="text-xl font-bold text-primary">₱{parseFloat(item.rental_fee).toFixed(2)}</p>
        </div>
      )}

      {/* Security Deposit */}
      {item.deposit_fee > 0 && (
        <div>
          <p className="text-sm text-gray-600 font-medium mb-1">Security Deposit</p>
          <p className="text-xl font-bold text-charcoal">₱{parseFloat(item.deposit_fee).toFixed(2)}</p>
        </div>
      )}

      {/* Availability Period */}
      {(item.available_from || item.available_until) && (
        <div>
          <p className="text-sm text-gray-600 font-medium mb-1">Availability Period</p>
          <div className="flex items-center gap-2 text-base text-charcoal">
            <Calendar size={18} className="text-primary" />
            <span>
              {item.available_from && formatDate(item.available_from)} - {item.available_until && formatDate(item.available_until)}
            </span>
          </div>
        </div>
      )}

      {/* Description */}
      {item.description && (
        <div>
          <p className="text-sm text-gray-600 font-medium mb-2">Description</p>
          <p className="text-base text-charcoal leading-relaxed whitespace-pre-wrap">{item.description}</p>
        </div>
      )}

      {/* Close Button */}
      <div className="pt-4 border-t border-gray-200">
        <button
          onClick={onClose}
          className="w-full px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors font-medium"
        >
          Close
        </button>
      </div>
    </div>
  )
}
