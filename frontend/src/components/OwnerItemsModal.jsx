import { useQuery, useMutation } from '@tanstack/react-query'
import { communityPostAPI, requestItemsAPI } from '../services/api'
import { useNavigate } from 'react-router-dom'
import { Package, Calendar, DollarSign, ShoppingBag, MessageSquare } from 'lucide-react'
import toast from 'react-hot-toast'
import Modal from './ui/Modal'
import Button from './ui/Button'
import Input from './ui/Input'
import { useState } from 'react'
import { format } from 'date-fns'

function RequestOwnerToListItemButton({ postId, ownerId, onClose }) {
  const requestToListMutation = useMutation({
    mutationFn: () => communityPostAPI.requestOwnerToListItem(postId, ownerId),
    onSuccess: () => {
      toast.success('Request sent to owner! They will be notified to list the item.')
      onClose()
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to send request')
    },
  })

  return (
    <div className="space-y-3">
      <Button
        variant="primary"
        onClick={() => requestToListMutation.mutate()}
        loading={requestToListMutation.isLoading}
        className="w-full"
      >
        <MessageSquare size={16} className="mr-2" />
        Request Owner to List Item
      </Button>
      <Button variant="outline" onClick={onClose} className="w-full">
        Close
      </Button>
    </div>
  )
}

export default function OwnerItemsModal({ isOpen, onClose, postId, ownerId, postData }) {
  const navigate = useNavigate()
  const [selectedItem, setSelectedItem] = useState(null)
  const [requestData, setRequestData] = useState({
    start_date: '',
    end_date: '',
  })
  const [showRequestForm, setShowRequestForm] = useState(false)

  const { data: checkData, isLoading } = useQuery({
    queryKey: ['owner-items', postId, ownerId],
    queryFn: () => communityPostAPI.checkOwnerItem(postId, ownerId),
    enabled: isOpen && !!postId && !!ownerId,
  })

  const requestMutation = useMutation({
    mutationFn: (data) => requestItemsAPI.create(data),
    onSuccess: () => {
      toast.success('Borrow request submitted successfully!')
      onClose()
      navigate('/borrower/requests')
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to submit request')
    },
  })

  const handleRequest = (item) => {
    setSelectedItem(item)
    setShowRequestForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!selectedItem) return

    requestMutation.mutate({
      item_id: selectedItem.item_id,
      start_date: requestData.start_date,
      end_date: requestData.end_date,
      community_post_id: postId,
    })
  }

  const items = checkData?.data?.items || []
  const hasItem = checkData?.data?.has_item || false
  const owner = checkData?.data?.owner

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Available Items" size="lg">
      {isLoading ? (
        <div className="py-8 text-center">Loading...</div>
      ) : !hasItem ? (
        <RequestOwnerToListItemButton postId={postId} ownerId={ownerId} onClose={onClose} />
      ) : showRequestForm && selectedItem ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-gray-50 p-4 rounded-lg mb-4">
            <h3 className="font-semibold text-charcoal mb-2">{selectedItem.item_name}</h3>
            {selectedItem.rental_fee && (
              <p className="text-sm text-gray-soft">
                Rental Fee: ₱{parseFloat(selectedItem.rental_fee).toFixed(2)}
              </p>
            )}
            {selectedItem.deposit_fee && (
              <p className="text-sm text-gray-soft">
                Deposit: ₱{parseFloat(selectedItem.deposit_fee).toFixed(2)}
              </p>
            )}
          </div>

          <Input
            label="Start Date *"
            type="date"
            value={requestData.start_date}
            onChange={(e) => setRequestData({ ...requestData, start_date: e.target.value })}
            min={new Date().toISOString().split('T')[0]}
            required
          />

          <Input
            label="End Date *"
            type="date"
            value={requestData.end_date}
            onChange={(e) => setRequestData({ ...requestData, end_date: e.target.value })}
            min={requestData.start_date || new Date().toISOString().split('T')[0]}
            required
          />

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowRequestForm(false)
                setSelectedItem(null)
                setRequestData({ start_date: '', end_date: '' })
              }}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={requestMutation.isLoading}
              className="flex-1"
            >
              Submit Request
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="mb-4">
            <p className="text-sm text-gray-soft">
              Items available from <strong>{owner?.full_name}</strong>:
            </p>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.item_id}
                className="border border-gray-200 rounded-lg p-4 hover:border-primary transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-charcoal mb-1">{item.item_name}</h3>
                    {item.description && (
                      <p className="text-sm text-gray-soft line-clamp-2">{item.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm text-gray-soft mb-3">
                  {item.rental_fee && (
                    <div className="flex items-center gap-1">
                      <DollarSign size={14} />
                      <span>₱{parseFloat(item.rental_fee).toFixed(2)}/day</span>
                    </div>
                  )}
                  {item.deposit_fee && (
                    <div className="flex items-center gap-1">
                      <Package size={14} />
                      <span>Deposit: ₱{parseFloat(item.deposit_fee).toFixed(2)}</span>
                    </div>
                  )}
                  {item.status && (
                    <span className={`px-2 py-1 rounded text-xs ${
                      item.status === 'Available' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {item.status}
                    </span>
                  )}
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleRequest(item)}
                  className="w-full"
                >
                  <ShoppingBag size={16} className="mr-2" />
                  Request This Item
                </Button>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-gray-200">
            <Button variant="outline" onClick={onClose} className="w-full">
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

