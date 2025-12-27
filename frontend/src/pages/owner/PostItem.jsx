import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { itemsAPI, categoriesAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { isAccountComplete } from '../../utils/accountCheck'
import toast from 'react-hot-toast'
import { Package, DollarSign, Gavel, Upload, X, Gift, AlertCircle } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'

export default function PostItem() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const accountComplete = isAccountComplete(user)
  const [searchParams] = useSearchParams()
  
  // Get post_id and borrower_id from query params (from notification redirect)
  const postId = searchParams.get('post_id')
  const borrowerId = searchParams.get('borrower_id')

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesAPI.getAll(),
    staleTime: 10 * 60 * 1000, // 10 minutes - categories don't change often
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (!accountComplete) {
      toast.error('Please complete your account information before posting items')
      navigate('/profile')
    }
  }, [accountComplete, navigate])

  const [formData, setFormData] = useState({
    category_id: '',
    item_name: '',
    description: '',
    images: [], // Array of image URLs or File objects
    status: 'Available',
    rental_fee: '',
    deposit_fee: '',
    min_bid_price: '',
    duration_days: '',
    item_type: 'rental', // rental (paid), free, bidding
    available_from: '',
    available_until: '',
    bid_start_date: '',
    bid_end_date: '',
    bid_increment: '',
  })
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [submitData, setSubmitData] = useState(null)

  const createMutation = useMutation({
    mutationFn: (data) => itemsAPI.create(data),
    onSuccess: () => {
      toast.success('Item posted successfully!')
      queryClient.invalidateQueries(['items'])
      queryClient.invalidateQueries(['my-items'])
      navigate('/owner/items')
    },
    onError: (error) => {
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Failed to post item'
      if (error.response?.data?.errors) {
        // Handle validation errors
        const validationErrors = Object.values(error.response.data.errors).flat().join(', ')
        toast.error(validationErrors || errorMessage)
      } else {
        toast.error(errorMessage)
      }
    },
  })

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files)
    const remainingSlots = 4 - formData.images.length
    const filesToAdd = files.slice(0, remainingSlots)
    
    filesToAdd.forEach(file => {
      const reader = new FileReader()
      reader.onloadend = () => {
        setFormData(prev => ({
          ...prev,
          images: [...prev.images, { file, preview: reader.result }]
        }))
      }
      reader.readAsDataURL(file)
    })
  }

  const handleRemoveImage = (index) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    const dataToSubmit = {
      category_id: parseInt(formData.category_id),
      item_name: formData.item_name,
      description: formData.description || null,
      duration_days: formData.duration_days ? parseInt(formData.duration_days) : null,
      // Include post_id and borrower_id if they exist (from notification redirect)
      ...(postId && { post_id: parseInt(postId) }),
      ...(borrowerId && { borrower_id: parseInt(borrowerId) }),
    }

      if (formData.item_type === 'rental') {
        dataToSubmit.rental_fee = parseFloat(formData.rental_fee) || 0
        dataToSubmit.deposit_fee = formData.deposit_fee ? parseFloat(formData.deposit_fee) : null
        dataToSubmit.status = 'Available'
      } else if (formData.item_type === 'free') {
        dataToSubmit.rental_fee = 0
        dataToSubmit.deposit_fee = formData.deposit_fee ? parseFloat(formData.deposit_fee) : null
        dataToSubmit.status = 'Available'
      } else if (formData.item_type === 'bidding') {
        dataToSubmit.min_bid_price = parseFloat(formData.min_bid_price) || 0
        dataToSubmit.status = 'Under Bidding' // Backend only accepts: Available, Borrowed, Under Bidding, Unavailable
        // Add bidding fields
        if (formData.bid_start_date) {
          // Convert datetime-local to ISO string format
          dataToSubmit.bid_start_date = new Date(formData.bid_start_date).toISOString()
        }
        if (formData.bid_end_date) {
          // Convert datetime-local to ISO string format
          dataToSubmit.bid_end_date = new Date(formData.bid_end_date).toISOString()
        }
        // Use provided bid_increment or default to 50
        dataToSubmit.bid_increment = formData.bid_increment ? parseFloat(formData.bid_increment) : 50
      }

      // Use first image as primary image
      // Store base64 image data (backend field may need to be updated to TEXT instead of VARCHAR(255) for base64)
      if (formData.images.length > 0) {
        dataToSubmit.image_url = formData.images[0].preview
      }

      // Note: available_from and available_until are displayed in the form
      // but not currently stored in the backend items table
      // These fields are kept in the form for future implementation

    // Store the data and show confirmation modal
    setSubmitData(dataToSubmit)
    setShowConfirmModal(true)
  }

  const handleConfirmSubmit = () => {
    if (submitData) {
      createMutation.mutate(submitData)
      setShowConfirmModal(false)
      setSubmitData(null)
    }
  }

  const selectedCategory = categoriesData?.data?.find(
    cat => cat.category_id === parseInt(formData.category_id)
  )
  const previewImage = formData.images.length > 0 ? formData.images[0].preview : null

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Panel - Form */}
      <div className="lg:col-span-2 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-charcoal mb-2">Post New Item</h1>
          <p className="text-sm text-gray-soft">List your item to share with the CARSU community</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-soft p-4 space-y-4">
          {/* Item Photos */}
          <div>
            <label className="label">Item Photos (Up to 4)</label>
            <p className="text-sm text-gray-soft mb-3">Add clear photos of your item from different angles.</p>
            <div className="flex flex-wrap gap-4">
              {formData.images.map((image, index) => (
                <div key={index} className="relative w-24 h-24 rounded-lg overflow-hidden border-2 border-gray-200">
                  <img
                    src={image.preview}
                    alt={`Preview ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(index)}
                    className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {formData.images.length < 4 && (
                <label className="w-24 h-24 border-2 border-dashed border-primary rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-primary-light transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <Upload className="text-primary mb-1" size={20} />
                  <span className="text-xs text-primary font-medium">Add</span>
                </label>
              )}
            </div>
          </div>

          {/* Item Name */}
          <div>
            <label className="label">Item Name</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g., MacBook Pro 14-inch M1 Pro (2021)"
              value={formData.item_name}
              onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
              required
            />
          </div>

          {/* Category */}
          <div>
            <label className="label">Category</label>
            <select
              className="input-field"
              value={formData.category_id}
              onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
              required
            >
              <option value="">Select category</option>
              {categoriesData?.data?.map((category) => (
                <option key={category.category_id} value={category.category_id}>
                  {category.category_name}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="label">Description</label>
            <textarea
              className="input-field"
              rows="4"
              placeholder="Describe your item, its condition, and any important details..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          {/* Rental Type */}
          <div>
            <label className="label">Rental Type</label>
            <div className="grid grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, item_type: 'free' })}
                className={`p-4 rounded-lg border-2 transition-all text-left ${
                  formData.item_type === 'free'
                    ? 'border-primary bg-primary-light'
                    : 'border-gray-200 hover:border-primary-light'
                }`}
              >
                <Gift className="mb-2 text-primary" size={24} />
                <p className="font-medium text-charcoal mb-1">Free</p>
                <p className="text-xs text-gray-soft">Lend for free, build reputation.</p>
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, item_type: 'rental' })}
                className={`p-4 rounded-lg border-2 transition-all text-left ${
                  formData.item_type === 'rental'
                    ? 'border-primary bg-primary-light'
                    : 'border-gray-200 hover:border-primary-light'
                }`}
              >
                <DollarSign className="mb-2 text-primary" size={24} />
                <p className="font-medium text-charcoal mb-1">Paid</p>
                <p className="text-xs text-gray-soft">Set a daily rental fee.</p>
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, item_type: 'bidding' })}
                className={`p-4 rounded-lg border-2 transition-all text-left ${
                  formData.item_type === 'bidding'
                    ? 'border-primary bg-primary-light'
                    : 'border-gray-200 hover:border-primary-light'
                }`}
              >
                <Gavel className="mb-2 text-primary" size={24} />
                <p className="font-medium text-charcoal mb-1">Bidding</p>
                <p className="text-xs text-gray-soft">Let users bid for rental.</p>
              </button>
            </div>
          </div>

          {/* Daily Rental Fee - Only show for Paid */}
          {formData.item_type === 'rental' && (
            <div>
              <label className="label">Daily Rental Fee (₱)</label>
              <input
                type="number"
                className="input-field"
                placeholder="80"
                step="0.01"
                value={formData.rental_fee}
                onChange={(e) => setFormData({ ...formData, rental_fee: e.target.value })}
                required
              />
            </div>
          )}

          {/* Max Lending Days */}
          <div>
            <label className="label">Max Lending Days</label>
            <input
              type="number"
              className="input-field"
              placeholder="7"
              value={formData.duration_days}
              onChange={(e) => setFormData({ ...formData, duration_days: e.target.value })}
            />
          </div>

          {/* Security Deposit */}
          <div>
            <label className="label">Security Deposit (₱)</label>
            <input
              type="number"
              className="input-field"
              placeholder="500"
              step="0.01"
              value={formData.deposit_fee}
              onChange={(e) => setFormData({ ...formData, deposit_fee: e.target.value })}
            />
            <p className="text-sm text-gray-soft mt-1">Refundable deposit to ensure item safety.</p>
          </div>

          {/* Starting Bid - Only show for Bidding */}
          {formData.item_type === 'bidding' && (
            <>
              <div>
                <label className="label">Starting Bid (₱)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="0.00"
                  step="0.01"
                  value={formData.min_bid_price}
                  onChange={(e) => setFormData({ ...formData, min_bid_price: e.target.value })}
                  required
                />
              </div>
              
              <div>
                <label className="label">Bid Increment (₱)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="50"
                  step="0.01"
                  value={formData.bid_increment || ''}
                  onChange={(e) => setFormData({ ...formData, bid_increment: e.target.value })}
                />
                <p className="text-sm text-gray-soft mt-1">Minimum amount by which bids must increase (default: ₱50)</p>
              </div>
              
              {/* Bid Period */}
              <div>
                <label className="label">Bid Period</label>
                <p className="text-sm text-gray-soft mb-3">Set the dates and times when bidding is open for this item.</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-charcoal mb-2 block">Start Bid Date & Time</label>
                    <input
                      type="datetime-local"
                      className="input-field"
                      value={formData.bid_start_date || ''}
                      onChange={(e) => setFormData({ ...formData, bid_start_date: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-charcoal mb-2 block">End Bid Date & Time</label>
                    <input
                      type="datetime-local"
                      className="input-field"
                      value={formData.bid_end_date || ''}
                      onChange={(e) => setFormData({ ...formData, bid_end_date: e.target.value })}
                      min={formData.bid_start_date || ''}
                      required
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Item Availability Period */}
          <div>
            <label className="label">Item Availability Period</label>
            <p className="text-sm text-gray-soft mb-3">Set the dates when your item is available to be borrowed.</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-charcoal mb-2 block">Available From</label>
                <input
                  type="date"
                  className="input-field"
                  value={formData.available_from}
                  onChange={(e) => setFormData({ ...formData, available_from: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-charcoal mb-2 block">Available Until</label>
                <input
                  type="date"
                  className="input-field"
                  value={formData.available_until}
                  onChange={(e) => setFormData({ ...formData, available_until: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full bg-primary text-white rounded-lg py-3 px-6 font-medium hover:bg-primary-dark transition-colors"
            disabled={createMutation.isLoading}
          >
            {createMutation.isLoading ? 'Posting...' : 'Post Item'}
          </button>
        </form>

        {/* Confirmation Modal */}
        <Modal
          isOpen={showConfirmModal}
          onClose={() => {
            setShowConfirmModal(false)
            setSubmitData(null)
          }}
          title="Confirm Post Item"
          size="md"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="text-primary mt-0.5" size={24} />
              <div className="flex-1">
                <p className="text-charcoal font-medium mb-2">Are you sure you want to post this item?</p>
                <p className="text-sm text-gray-soft">
                  Once posted, your item will be visible to all borrowers in the community. 
                  Make sure all information is correct before proceeding.
                </p>
              </div>
            </div>

            {submitData && (
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-soft">Item Name:</span>
                  <span className="text-sm font-medium text-charcoal">{submitData.item_name}</span>
                </div>
                {submitData.rental_fee !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-soft">Rental Fee:</span>
                    <span className="text-sm font-medium text-charcoal">₱{parseFloat(submitData.rental_fee || 0).toFixed(2)}/day</span>
                  </div>
                )}
                {submitData.min_bid_price !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-soft">Starting Bid:</span>
                    <span className="text-sm font-medium text-charcoal">₱{parseFloat(submitData.min_bid_price || 0).toFixed(2)}</span>
                  </div>
                )}
                {submitData.deposit_fee && (
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-soft">Security Deposit:</span>
                    <span className="text-sm font-medium text-charcoal">₱{parseFloat(submitData.deposit_fee).toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowConfirmModal(false)
                  setSubmitData(null)
                }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleConfirmSubmit}
                loading={createMutation.isLoading}
                className="flex-1"
              >
                Yes, Post Item
              </Button>
            </div>
          </div>
        </Modal>
      </div>

      {/* Right Panel - Preview & Guidelines */}
      <div className="lg:col-span-1 space-y-6">
        {/* Preview */}
        <div className="bg-white rounded-xl shadow-soft p-4">
          <h2 className="text-lg font-semibold text-charcoal mb-4">Preview</h2>
          {previewImage ? (
            <img
              src={previewImage}
              alt="Preview"
              className="w-full h-64 object-cover rounded-lg mb-4"
            />
          ) : (
            <div className="w-full h-64 bg-gray-100 rounded-lg flex items-center justify-center mb-4">
              <Package className="text-gray-400" size={48} />
            </div>
          )}
          {formData.item_name && (
            <p className="font-semibold text-charcoal mb-1">{formData.item_name}</p>
          )}
          {selectedCategory && (
            <p className="text-sm text-gray-soft mb-3">{selectedCategory.category_name}</p>
          )}
          <div className="flex justify-between text-sm">
            {formData.item_type === 'rental' && formData.rental_fee && (
              <span className="font-medium text-primary">₱{parseFloat(formData.rental_fee || 0).toFixed(0)}/day</span>
            )}
            {formData.deposit_fee && (
              <span className="text-gray-soft">Deposit: ₱{parseFloat(formData.deposit_fee || 0).toFixed(0)}</span>
            )}
          </div>
        </div>

        {/* Posting Guidelines */}
        <div className="bg-white rounded-xl shadow-soft p-4">
          <h2 className="text-lg font-semibold text-charcoal mb-4">Posting Guidelines</h2>
          <ul className="space-y-3 text-sm text-gray-soft">
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Use clear, well-lit photos</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Describe item condition honestly</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Set reasonable rental fees</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Respond to requests promptly</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Maintain good reputation</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
