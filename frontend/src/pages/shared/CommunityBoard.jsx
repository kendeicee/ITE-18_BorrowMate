import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { requestedUnlistedItemsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus, Search, Clock, Calendar, Upload, X, Hash, ChevronDown, MessageSquare, Trash2, AlertTriangle } from 'lucide-react'
import { format, formatDistanceToNow } from 'date-fns'
import Modal from '../../components/ui/Modal'
import Input from '../../components/ui/Input'
import Textarea from '../../components/ui/Textarea'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import PostLikeButton from '../../components/PostLikeButton'
import PostComments from '../../components/PostComments'

// Popular categories from the design
const POPULAR_CATEGORIES = [
  { id: 'electronics', name: 'electronics', label: '#electronics' },
  { id: 'textbooks', name: 'textbooks', label: '#textbooks' },
  { id: 'finals', name: 'finals', label: '#finals' },
  { id: 'cameras', name: 'cameras', label: '#cameras' },
  { id: 'lab-equipment', name: 'lab-equipment', label: '#lab-equipment' },
]

export default function CommunityBoard() {
  const { user, role } = useAuthStore()
  
  // Check if user is a borrower (can post requests)
  // Only borrowers (role === 'borrower' OR role_type === 'Borrower' OR role_type === 'Both') can post
  const isBorrower = role === 'borrower' || user?.role_type === 'Borrower' || user?.role_type === 'Both'
  
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showPostModal, setShowPostModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [sortBy, setSortBy] = useState('most_recent')
  const [expandedComments, setExpandedComments] = useState({})
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ isOpen: false, postId: null, postName: '' })
  const [postConfirmModal, setPostConfirmModal] = useState({ isOpen: false, postData: null })
  const [postData, setPostData] = useState({
    item_name: '',
    description: '',
    needed_from: '',
    needed_until: '',
    budget: '',
    image_url: null,
    image_file: null,
  })

  const { data: requestsData } = useQuery({
    queryKey: ['unlisted-requests'],
    queryFn: () => requestedUnlistedItemsAPI.getAll(),
  })

  const postMutation = useMutation({
    mutationFn: (data) => {
      const submitData = {
        item_name: data.item_name,
        description: data.description,
        needed_from: data.needed_from,
        needed_until: data.needed_until,
        budget: data.budget ? parseFloat(data.budget) : null,
        image_url: data.image_url,
      }
      return requestedUnlistedItemsAPI.create(submitData)
    },
    onSuccess: () => {
      toast.success('Post created successfully!')
      setShowPostModal(false)
      setPostConfirmModal({ isOpen: false, postData: null })
      setPostData({
        item_name: '',
        description: '',
        needed_from: '',
        needed_until: '',
        budget: '',
        image_url: null,
        image_file: null,
      })
      queryClient.invalidateQueries(['unlisted-requests'])
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to create post')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (postId) => requestedUnlistedItemsAPI.delete(postId),
    onSuccess: () => {
      toast.success('Post deleted successfully')
      queryClient.invalidateQueries(['unlisted-requests'])
      setDeleteConfirmModal({ isOpen: false, postId: null, postName: '' })
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to delete post')
    },
  })

  // Get current borrower ID to check if post belongs to user
  const getCurrentBorrowerId = () => {
    if (user?.borrower_id) return user.borrower_id
    if (role === 'borrower' && user?.user_id) return user.user_id
    return null
  }

  const requests = requestsData?.data || []
  const filteredRequests = useMemo(() => {
    let filtered = requests

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(req =>
        req.item_name?.toLowerCase().includes(query) ||
        req.description?.toLowerCase().includes(query) ||
        req.requester?.full_name?.toLowerCase().includes(query) ||
        req.requester?.department?.toLowerCase().includes(query)
      )
    }

    // Filter by category
    if (selectedCategory) {
      filtered = filtered.filter(req => 
        req.category?.toLowerCase() === selectedCategory.toLowerCase() ||
        req.category === selectedCategory
      )
    }

    // Sort
    if (sortBy === 'most_recent') {
      filtered = [...filtered].sort((a, b) => 
        new Date(b.date_requested || b.created_at) - new Date(a.date_requested || a.created_at)
      )
    }

    return filtered
  }, [requests, searchQuery, selectedCategory, sortBy])

  const handlePost = (e) => {
    e.preventDefault()
    if (!postData.item_name || !postData.description || !postData.needed_from || !postData.needed_until) {
      toast.error('Please fill in all required fields')
      return
    }

    // Show confirmation modal instead of posting directly
    setPostConfirmModal({ isOpen: true, postData: { ...postData } })
  }

  const confirmPost = () => {
    if (postConfirmModal.postData) {
      postMutation.mutate(postConfirmModal.postData)
      setPostConfirmModal({ isOpen: false, postData: null })
    }
  }

  const handleImageChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB')
        return
      }
      
      const reader = new FileReader()
      reader.onloadend = () => {
        setPostData({ 
          ...postData, 
          image_file: file,
          image_url: reader.result 
        })
      }
      reader.onerror = () => {
        toast.error('Error reading file')
      }
      reader.readAsDataURL(file)
    }
  }

  const removeImage = () => {
    setPostData({
      ...postData,
      image_url: null,
      image_file: null,
    })
  }

  const getInitials = (name) => {
    if (!name) return 'U'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const getBorrowerInfo = (request) => {
    return request.requester || request.borrower
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Community Board</h1>
        <p className="text-sm text-gray-soft">Post requests for items you're looking to borrow from the CARSU community.</p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-soft" size={18} />
        <input
          type="text"
          placeholder="Search requests..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
        />
      </div>

      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-soft">{filteredRequests.length} posts</span>
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="appearance-none px-4 py-2 pr-8 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary bg-white text-sm"
            >
              <option value="most_recent">Most Recent</option>
            </select>
          </div>
        </div>
        {isBorrower && (
          <Button
            onClick={() => setShowPostModal(true)}
            variant="primary"
            className="flex items-center gap-2"
          >
            <Plus size={18} />
            New Request
          </Button>
        )}
      </div>

      {/* Popular Categories */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-charcoal">Popular Categories:</span>
        {POPULAR_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(selectedCategory === cat.name ? '' : cat.name)}
            className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
              selectedCategory === cat.name
                ? 'bg-primary text-white'
                : 'bg-gray-100 text-charcoal hover:bg-gray-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Posts Feed */}
      {filteredRequests.length > 0 ? (
        <div className="space-y-6">
          {filteredRequests.map((request) => {
            const borrower = getBorrowerInfo(request)
            const hasImage = request.image_url
            const currentBorrowerId = getCurrentBorrowerId()
            const isOwnPost = request.requester_id === currentBorrowerId || 
                              (borrower && (borrower.borrower_id === currentBorrowerId || borrower.user_id === currentBorrowerId))
            
            return (
              <div key={request.unlisted_request_id} className="bg-white rounded-lg shadow-soft p-6">
                {/* User Info */}
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                    {borrower?.profile_image ? (
                      <img 
                        src={borrower.profile_image} 
                        alt={borrower.full_name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-white font-bold text-lg">
                        {getInitials(borrower?.full_name)}
                      </span>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-charcoal">
                        {borrower?.full_name || 'Unknown User'}
                      </span>
                      <Badge className="bg-green-500 text-white text-xs">Looking For</Badge>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-soft">
                      {borrower?.department && (
                        <>
                          <span>{borrower.department}</span>
                          <span>•</span>
                        </>
                      )}
                      <span>
                        {(() => {
                          let dateToUse = null
                          if (request.date_requested) {
                            dateToUse = new Date(request.date_requested)
                          } else if (request.created_at) {
                            dateToUse = new Date(request.created_at)
                          } else if (request.updated_at) {
                            dateToUse = new Date(request.updated_at)
                          }
                          
                          if (dateToUse && !isNaN(dateToUse.getTime())) {
                            return formatDistanceToNow(dateToUse, { addSuffix: true })
                          }
                          return 'Just now'
                        })()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Post Content */}
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-charcoal mb-2">
                    Looking for: {request.item_name}
                  </h3>
                  <p className="text-gray-soft leading-relaxed mb-3">
                    {request.description || 'No description provided.'}
                  </p>
                  
                  {/* Dates */}
                  {request.needed_from && request.needed_until && (
                    <div className="flex items-center gap-4 text-sm text-gray-soft mb-2">
                      <div className="flex items-center gap-1">
                        <Calendar size={14} />
                        <span>
                          Needed: {format(new Date(request.needed_from), 'MMM d, yyyy')} - {format(new Date(request.needed_until), 'MMM d, yyyy')}
                        </span>
                      </div>
                    </div>
                  )}
                  
                  {/* Budget */}
                  {request.budget && (
                    <div className="text-sm font-semibold text-charcoal mb-3">
                      Budget: ₱{parseFloat(request.budget).toFixed(2)}
                    </div>
                  )}
                  
                  {/* Image */}
                  {hasImage && (
                    <div className="mt-3 mb-3">
                      <img
                        src={request.image_url}
                        alt={request.item_name}
                        className="max-w-md h-auto rounded-lg border border-gray-200"
                      />
                    </div>
                  )}
                </div>

                {/* Engagement */}
                <div className="flex items-center gap-6 pt-4 border-t border-gray-200">
                  <PostLikeButton 
                    postId={request.unlisted_request_id}
                    likesCount={request.likes_count || 0}
                    isLiked={request.is_liked || false}
                  />
                  <button
                    onClick={() => setExpandedComments(prev => ({
                      ...prev,
                      [request.unlisted_request_id]: !prev[request.unlisted_request_id]
                    }))}
                    className="flex items-center gap-2 hover:opacity-70 transition-opacity"
                  >
                    <MessageSquare size={18} className="text-gray-600" />
                    <span className="text-sm text-charcoal font-medium">
                      {request.comments_count || 0}
                    </span>
                  </button>
                  <div className="flex-1"></div>
                  {isOwnPost && isBorrower && (
                    <button
                      onClick={() => setDeleteConfirmModal({ 
                        isOpen: true, 
                        postId: request.unlisted_request_id, 
                        postName: request.item_name 
                      })}
                      className="flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 size={16} />
                      Delete
                    </button>
                  )}
                </div>

                {/* Comments Section */}
                {expandedComments[request.unlisted_request_id] && (
                  <div className="pt-4 border-t border-gray-200 mt-4">
                    <PostComments postId={request.unlisted_request_id} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="bg-white rounded-lg p-12 text-center shadow-soft">
          <MessageSquare size={48} className="text-gray-400 mx-auto mb-4" />
          <p className="text-gray-soft text-lg font-medium mb-2">No posts found</p>
          <p className="text-sm text-gray-soft">
            {searchQuery ? 'Try a different search term' : 'Be the first to post a request!'}
          </p>
        </div>
      )}

      {/* New Post Modal */}
      <Modal
        isOpen={showPostModal}
        onClose={() => setShowPostModal(false)}
        title="Post a Looking For Request"
        size="md"
      >
        <form onSubmit={handlePost} className="space-y-4">
          <p className="text-sm text-gray-soft mb-4">
            Let the community know what item you're looking to borrow.
          </p>

          <Input
            label="Item You're Looking For *"
            value={postData.item_name}
            onChange={(e) => setPostData({ ...postData, item_name: e.target.value })}
            placeholder="e.g., Scientific Calculator"
            required
          />

          <Textarea
            label="Description *"
            value={postData.description}
            onChange={(e) => setPostData({ ...postData, description: e.target.value })}
            placeholder="Provide details about what you need..."
            rows={4}
            required
          />

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">
              Photo for Reference (Optional)
            </label>
            {postData.image_url ? (
              <div className="relative inline-block">
                <img
                  src={postData.image_url}
                  alt="Preview"
                  className="max-w-full h-48 object-contain rounded-lg border border-gray-200"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <Upload className="w-8 h-8 mb-2 text-gray-500" />
                  <p className="mb-2 text-sm text-gray-500">
                    <span className="font-semibold">Click to upload</span> or drag and drop
                  </p>
                  <p className="text-xs text-gray-500">PNG, JPG, GIF (MAX. 5MB)</p>
                </div>
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={handleImageChange}
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Needed From *"
              type="date"
              value={postData.needed_from}
              onChange={(e) => setPostData({ ...postData, needed_from: e.target.value })}
              min={new Date().toISOString().split('T')[0]}
              required
            />

            <Input
              label="Needed Until *"
              type="date"
              value={postData.needed_until}
              onChange={(e) => setPostData({ ...postData, needed_until: e.target.value })}
              min={postData.needed_from || new Date().toISOString().split('T')[0]}
              required
            />
          </div>

          <Input
            label="Budget (Optional)"
            type="number"
            value={postData.budget}
            onChange={(e) => setPostData({ ...postData, budget: e.target.value })}
            placeholder="e.g., 100"
            min="0"
            step="0.01"
          />

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowPostModal(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={postMutation.isLoading}
              className="flex-1"
            >
              Post Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Post Confirmation Modal */}
      <Modal
        isOpen={postConfirmModal.isOpen}
        onClose={() => setPostConfirmModal({ isOpen: false, postData: null })}
        title="Confirm Post"
        size="md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                <Plus className="text-primary" size={20} />
              </div>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-charcoal mb-2">Post this request?</h3>
              <p className="text-sm text-gray-soft mb-4">
                Please review your post details before submitting:
              </p>
              
              {postConfirmModal.postData && (
                <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                  <div>
                    <span className="text-xs font-medium text-gray-600">Item:</span>
                    <p className="text-sm text-charcoal font-semibold">{postConfirmModal.postData.item_name}</p>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-gray-600">Description:</span>
                    <p className="text-sm text-charcoal">{postConfirmModal.postData.description || 'No description'}</p>
                  </div>
                  <div className="flex gap-4">
                    <div>
                      <span className="text-xs font-medium text-gray-600">Needed From:</span>
                      <p className="text-sm text-charcoal">
                        {postConfirmModal.postData.needed_from ? format(new Date(postConfirmModal.postData.needed_from), 'MMM d, yyyy') : 'Not set'}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs font-medium text-gray-600">Needed Until:</span>
                      <p className="text-sm text-charcoal">
                        {postConfirmModal.postData.needed_until ? format(new Date(postConfirmModal.postData.needed_until), 'MMM d, yyyy') : 'Not set'}
                      </p>
                    </div>
                  </div>
                  {postConfirmModal.postData.budget && (
                    <div>
                      <span className="text-xs font-medium text-gray-600">Budget:</span>
                      <p className="text-sm text-charcoal font-semibold">₱{parseFloat(postConfirmModal.postData.budget).toFixed(2)}</p>
                    </div>
                  )}
                  {postConfirmModal.postData.image_url && (
                    <div>
                      <span className="text-xs font-medium text-gray-600">Image:</span>
                      <img 
                        src={postConfirmModal.postData.image_url} 
                        alt="Preview" 
                        className="mt-2 max-w-full h-32 object-contain rounded-lg border border-gray-200"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <Button
              variant="secondary"
              onClick={() => setPostConfirmModal({ isOpen: false, postData: null })}
              disabled={postMutation.isLoading}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={confirmPost}
              loading={postMutation.isLoading}
            >
              Confirm & Post
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteConfirmModal.isOpen}
        onClose={() => setDeleteConfirmModal({ isOpen: false, postId: null, postName: '' })}
        title="Delete Post"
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
                This action cannot be undone. The post "{deleteConfirmModal.postName}" will be permanently deleted.
              </p>
            </div>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <Button
              variant="secondary"
              onClick={() => setDeleteConfirmModal({ isOpen: false, postId: null, postName: '' })}
              disabled={deleteMutation.isLoading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteConfirmModal.postId) {
                  deleteMutation.mutate(deleteConfirmModal.postId)
                }
              }}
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
