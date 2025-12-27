import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { itemsAPI, categoriesAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import ItemDetailsModal from '../../components/ItemDetailsModal'
import { 
  Search, 
  Filter,
  Package,
  DollarSign,
  Star,
  ChevronDown,
  Gavel,
  Calendar
} from 'lucide-react'
import { format } from 'date-fns'

export default function BrowseItems() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [rentalType, setRentalType] = useState({
    free: false,
    rent: false,
    bidding: false
  })
  const [availability, setAvailability] = useState({
    availableNow: false,
    openForBidding: false
  })
  const [sortBy, setSortBy] = useState('most_relevant')
  const [selectedItemId, setSelectedItemId] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const { data: itemsData, isLoading: itemsLoading } = useQuery({
    queryKey: ['items', selectedCategory],
    queryFn: () => itemsAPI.getAll({
      category_id: selectedCategory || undefined,
    }),
    staleTime: 2 * 60 * 1000, // 2 minutes - consider data fresh for 2 minutes
    refetchOnWindowFocus: false,
  })

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesAPI.getAll(),
    staleTime: 10 * 60 * 1000, // 10 minutes - categories don't change often
    refetchOnWindowFocus: false,
  })

  const filteredItems = useMemo(() => {
    if (!itemsData?.data) return []
    
    let filtered = itemsData.data

    // Filter out items owned by the current user (by email comparison)
    // This prevents users with role_type 'Both' from seeing their own items in borrower portal
    if (user?.email) {
      filtered = filtered.filter(item => {
        // Check if item owner's email matches current user's email
        if (item.owner?.email === user.email) {
          return false // Exclude own items
        }
        return true
      })
    }

    // Filter by rental type
    if (rentalType.free || rentalType.rent || rentalType.bidding) {
      filtered = filtered.filter(item => {
        if (rentalType.free && !item.rental_fee && !item.min_bid_price) return true
        if (rentalType.rent && item.rental_fee) return true
        if (rentalType.bidding && item.min_bid_price) return true
        return false
      })
    }

    // Filter by availability
    if (availability.availableNow) {
      filtered = filtered.filter(item => item.status === 'Available')
    }
    if (availability.openForBidding) {
      filtered = filtered.filter(item => item.status === 'Bidding')
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(item =>
        item.item_name?.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query) ||
        item.category?.category_name?.toLowerCase().includes(query) ||
        item.owner?.full_name?.toLowerCase().includes(query)
      )
    }

    // Filter by category (by category name if it's a string, or by ID if it's a number)
    if (selectedCategory) {
      filtered = filtered.filter(item => {
        if (typeof selectedCategory === 'string' && isNaN(selectedCategory)) {
          return item.category?.category_name === selectedCategory
        }
        return item.category_id?.toString() === selectedCategory || item.category?.category_name === selectedCategory
      })
    }

    return filtered
  }, [itemsData, searchQuery, selectedCategory, rentalType, availability, user?.email])

  const handleApplyFilters = () => {
    // Filters are already applied in useMemo, this is just for UI
  }

  const getInitials = (name) => {
    if (!name) return 'U'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const handleItemClick = (itemId) => {
    // Always open the modal - it will show bidding interface if item is in bidding status
    setSelectedItemId(itemId)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedItemId(null)
  }

  return (
    <div className="flex gap-6">
      {/* Left Filter Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-white rounded-lg shadow-soft p-4 h-fit sticky top-24">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={16} className="text-charcoal" />
          <h2 className="text-sm font-bold text-charcoal">Filters</h2>
        </div>

        {/* Search */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-charcoal mb-2">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-soft" size={16} />
            <input
              type="text"
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Category */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-charcoal mb-2 flex items-center gap-2">
            <Package size={14} />
            Category
          </label>
          <div className="relative">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-4 pr-10 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary appearance-none bg-white"
            >
              <option value="">All Categories</option>
              {categoriesData?.data?.map((category) => (
                <option key={category.category_id} value={category.category_name}>
                  {category.category_name}
                </option>
              ))}
              {/* Hardcoded categories from the image */}
              <option value="Electronics">Electronics</option>
              <option value="Books">Books</option>
              <option value="Sports Equipment">Sports Equipment</option>
              <option value="Musical Instruments">Musical Instruments</option>
              <option value="Lab Equipment">Lab Equipment</option>
              <option value="Tools">Tools</option>
              <option value="Clothing & Accessories">Clothing & Accessories</option>
              <option value="Furniture">Furniture</option>
              <option value="Study Materials">Study Materials</option>
              <option value="Art Supplies">Art Supplies</option>
              <option value="Cooking & Kitchen">Cooking & Kitchen</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-soft pointer-events-none" size={18} />
          </div>
        </div>

        {/* Rental Type */}
        <div className="mb-4">
          <h4 className="text-xs font-medium text-charcoal mb-2">Rental Type</h4>
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rentalType.free}
                onChange={(e) => setRentalType({ ...rentalType, free: e.target.checked })}
                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
              />
              <span className="text-xs text-charcoal">Free</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rentalType.rent}
                onChange={(e) => setRentalType({ ...rentalType, rent: e.target.checked })}
                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
              />
              <span className="text-xs text-charcoal">Rent</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rentalType.bidding}
                onChange={(e) => setRentalType({ ...rentalType, bidding: e.target.checked })}
                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
              />
              <span className="text-xs text-charcoal">Bidding</span>
            </label>
          </div>
        </div>

        {/* Availability */}
        <div className="mb-4">
          <h4 className="text-xs font-medium text-charcoal mb-2">Availability</h4>
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={availability.availableNow}
                onChange={(e) => setAvailability({ ...availability, availableNow: e.target.checked })}
                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
              />
              <span className="text-xs text-charcoal">Available Now</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={availability.openForBidding}
                onChange={(e) => setAvailability({ ...availability, openForBidding: e.target.checked })}
                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
              />
              <span className="text-xs text-charcoal">Open for Bidding</span>
            </label>
          </div>
        </div>

        {/* Apply Filters Button */}
        <button
          onClick={handleApplyFilters}
          className="w-full bg-primary text-white py-2.5 rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
        >
          Apply Filters
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1">
        {/* Header with Count and Sort */}
        <div className="flex items-center justify-between mb-6">
          <p className="text-charcoal font-medium">
            {filteredItems.length} items found
          </p>
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="pl-4 pr-10 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary appearance-none bg-white"
            >
              <option value="most_relevant">Most Relevant</option>
              <option value="newest">Newest First</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-soft pointer-events-none" size={18} />
          </div>
        </div>

        {/* Item Grid */}
        {itemsLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-gray-soft">Loading items...</p>
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredItems.map((item) => {
              const ownerRating = item.owner?.trust_score ? parseFloat((item.owner.trust_score / 100 * 5).toFixed(1)) : 0
              const ownerInitials = getInitials(item.owner?.full_name)
              
              return (
                <div
                  key={item.item_id}
                  onClick={() => handleItemClick(item.item_id)}
                  className="bg-white rounded-lg shadow-soft overflow-hidden hover:shadow-medium transition-shadow cursor-pointer"
                >
                  <div className="relative">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.item_name}
                        className="w-full h-64 object-cover"
                      />
                    ) : (
                      <div className="w-full h-64 bg-primary-light flex items-center justify-center">
                        <Package size={48} className="text-primary" />
                      </div>
                    )}
                    {/* Status Tag */}
                    <div className="absolute top-3 left-3">
                      {item.status === 'Available' && (
                        <span className="px-3 py-1 bg-green-500 text-white text-xs font-medium rounded-full">
                          Available
                        </span>
                      )}
                      {(item.status === 'Bidding' || item.status === 'Under Bidding') && (
                        <span className="px-3 py-1 bg-orange-500 text-white text-xs font-medium rounded-full flex items-center gap-1">
                          <Gavel size={12} />
                          Bidding
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4">
                    {/* Title and Category */}
                    <h3 className="text-sm font-semibold text-charcoal mb-2 line-clamp-2">
                      {item.item_name}
                    </h3>
                    <p className="text-xs text-gray-soft mb-3">{item.category?.category_name || 'Uncategorized'}</p>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {(item.status === 'Bidding' || item.status === 'Under Bidding') && (
                        <span className="px-2 py-0.5 bg-primary-light text-primary text-xs font-medium rounded">
                          Bidding - 2h left
                        </span>
                      )}
                      {!item.rental_fee && !item.min_bid_price && (
                        <span className="px-2 py-0.5 bg-primary-light text-primary text-xs font-medium rounded">
                          Based on your department
                        </span>
                      )}
                      {item.status === 'Available' && (
                        <span className="px-2 py-0.5 bg-primary-light text-primary text-xs font-medium rounded">
                          Trending
                        </span>
                      )}
                    </div>

                    {/* Lender Info */}
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {item.owner?.profile_image ? (
                          <img
                            src={item.owner.profile_image}
                            alt={item.owner.full_name || 'Owner'}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              // Fallback to initials if image fails to load
                              e.target.style.display = 'none'
                              const fallback = e.target.parentElement.querySelector('.profile-initials')
                              if (fallback) fallback.style.display = 'flex'
                            }}
                          />
                        ) : null}
                        <span 
                          className={`profile-initials text-white text-xs font-semibold ${item.owner?.profile_image ? 'hidden' : 'flex items-center justify-center w-full h-full'}`}
                        >
                          {ownerInitials}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-charcoal text-xs truncate">
                          {item.owner?.full_name || 'Unknown'}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <Star size={12} className="text-yellow-500 fill-yellow-500" />
                          <span className="text-xs text-gray-soft">{ownerRating}</span>
                          {item.owner?.total_ratings_count > 0 && (
                            <span className="text-xs text-gray-soft">
                              ({item.owner.total_ratings_count} {item.owner.total_ratings_count === 1 ? 'review' : 'reviews'})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Availability Dates */}
                    {item.start_date && item.end_date && (
                      <div className="flex items-center gap-2 mb-3 text-xs text-gray-soft">
                        <Calendar size={12} />
                        <span>
                          {format(new Date(item.start_date), 'MMM d, yyyy')} - {format(new Date(item.end_date), 'MMM d, yyyy')}
                        </span>
                      </div>
                    )}

                    {/* Rental Fee and Deposit */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                      <div>
                        {item.rental_fee ? (
                          <span className="text-sm font-semibold text-charcoal">
                            ₱{parseFloat(item.rental_fee).toFixed(0)}/day
                          </span>
                        ) : item.min_bid_price ? (
                          <span className="text-sm font-semibold text-charcoal">
                            Starting ₱{parseFloat(item.min_bid_price).toFixed(0)}
                          </span>
                        ) : (
                          <span className="text-sm font-semibold text-primary">Free</span>
                        )}
                      </div>
                      {item.deposit && (
                        <span className="text-xs text-gray-soft">
                          Deposit: ₱{parseFloat(item.deposit).toFixed(0)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="bg-white rounded-lg p-8 text-center shadow-soft">
            <Package size={32} className="text-gray-soft mx-auto mb-3" />
            <p className="text-gray-soft text-sm mb-2">No items found</p>
            <p className="text-xs text-gray-soft">Try adjusting your search or filters</p>
          </div>
        )}
      </div>

      {/* Item Details Modal */}
      <ItemDetailsModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        itemId={selectedItemId}
      />
    </div>
  )
}
