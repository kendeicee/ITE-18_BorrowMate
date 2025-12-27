import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { paymentsAPI } from '../services/api'
import toast from 'react-hot-toast'
import { Upload } from 'lucide-react'
import Modal from './ui/Modal'
import Input from './ui/Input'
import Button from './ui/Button'
import Select from './ui/Select'

export default function PaymentModal({ isOpen, onClose, requestId, itemId, ownerId, amount, depositFee }) {
  const queryClient = useQueryClient()
  const totalAmount = (amount || 0) + (depositFee || 0)
  const rentalAmount = amount || 0
  const depositAmount = depositFee || 0
  
  const [paymentData, setPaymentData] = useState({
    payment_method: 'Cash on Pick-up',
    proof_photo_url: null,
    proof_photo_file: null,
  })

  const paymentMutation = useMutation({
    mutationFn: async (data) => {
      // Create payments for both rental and deposit (if deposit exists)
      const payments = []
      
      // Create rental payment
      if (rentalAmount > 0) {
        const rentalPayload = {
          owner_id: ownerId,
          amount: rentalAmount,
          payment_method: data.payment_method,
          payment_type: 'rental',
        }
        if (requestId) rentalPayload.request_id = requestId
        if (itemId) rentalPayload.item_id = itemId
        if (data.proof_photo_url) {
          rentalPayload.proof_photo_url = data.proof_photo_url
        }
        const rentalPayment = await paymentsAPI.create(rentalPayload)
        payments.push(rentalPayment.data)
      }
      
      // Create deposit payment (if deposit exists)
      if (depositAmount > 0) {
        const depositPayload = {
          owner_id: ownerId,
          amount: depositAmount,
          payment_method: data.payment_method,
          payment_type: 'deposit',
        }
        if (requestId) depositPayload.request_id = requestId
        if (itemId) depositPayload.item_id = itemId
        // Don't include proof_photo_url for deposit (same as rental)
        if (data.proof_photo_url) {
          depositPayload.proof_photo_url = data.proof_photo_url
        }
        const depositPayment = await paymentsAPI.create(depositPayload)
        payments.push(depositPayment.data)
      }
      
      return { data: payments }
    },
    onSuccess: () => {
      toast.success('Payment submitted successfully!')
      onClose()
      // Invalidate all payment and request queries to ensure owner sees the payment
      queryClient.invalidateQueries(['payments'])
      queryClient.invalidateQueries(['my-requests'])
      queryClient.invalidateQueries(['all-requests'])
      queryClient.invalidateQueries(['owner-requests'])
      queryClient.invalidateQueries(['borrower-requests'])
      setPaymentData({
        payment_method: 'Cash on Pick-up',
        proof_photo_url: null,
        proof_photo_file: null,
      })
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to submit payment')
    },
  })

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB')
        return
      }
      
      // Convert file to base64
      const reader = new FileReader()
      reader.onloadend = () => {
        setPaymentData({ 
          ...paymentData, 
          proof_photo_file: file,
          proof_photo_url: reader.result 
        })
      }
      reader.onerror = () => {
        toast.error('Error reading file')
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (paymentData.payment_method === 'GCash' && !paymentData.proof_photo_url) {
      toast.error('Please upload proof of payment for GCash')
      return
    }
    paymentMutation.mutate(paymentData)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Make Payment"
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-primary-light p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm text-gray-soft">Total Amount to Pay</span>
          </div>
          <p className="text-2xl font-bold text-primary">
            ₱{totalAmount.toFixed(2)}
          </p>
          {(rentalAmount > 0 || depositAmount > 0) && (
            <div className="mt-2 text-xs text-gray-soft space-y-1">
              {rentalAmount > 0 && (
                <p>Rental Fee: ₱{rentalAmount.toFixed(2)}</p>
              )}
              {depositAmount > 0 && (
                <p>Deposit (refundable): ₱{depositAmount.toFixed(2)}</p>
              )}
            </div>
          )}
        </div>

        <Select
          label="Payment Method"
          value={paymentData.payment_method}
          onChange={(e) => {
            const newMethod = e.target.value
            setPaymentData({ 
              ...paymentData, 
              payment_method: newMethod,
              // Clear proof photo if switching to Cash on Pick-up
              ...(newMethod === 'Cash on Pick-up' && { proof_photo_url: null, proof_photo_file: null })
            })
          }}
          options={[
            { value: 'Cash on Pick-up', label: 'Cash on Pick-up' },
            { value: 'GCash', label: 'GCash' },
          ]}
          required
        />

        {paymentData.payment_method === 'GCash' && (
          <div>
            <label className="label">
              <Upload size={16} className="inline mr-2" />
              Proof of Payment (Photo)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="input-field"
              required={paymentData.payment_method === 'GCash'}
            />
            {paymentData.proof_photo_url && (
              <div className="mt-2">
                {paymentData.proof_photo_file && (
                  <p className="text-sm text-gray-soft">Selected: {paymentData.proof_photo_file.name}</p>
                )}
                <img
                  src={paymentData.proof_photo_url}
                  alt="Proof"
                  className="mt-2 w-full h-32 object-cover rounded-lg border border-gray-200"
                />
              </div>
            )}
            <p className="text-xs text-gray-soft mt-1">
              Upload a screenshot or photo of your GCash payment confirmation
            </p>
          </div>
        )}
        
        {paymentData.payment_method === 'Cash on Pick-up' && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-sm text-blue-800">
              You will pay in cash when you pick up the item. The owner will mark the payment as completed upon pickup.
            </p>
          </div>
        )}

        <div className="flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={paymentMutation.isLoading}
            className="flex-1"
          >
            Submit Payment
          </Button>
        </div>
      </form>
    </Modal>
  )
}

