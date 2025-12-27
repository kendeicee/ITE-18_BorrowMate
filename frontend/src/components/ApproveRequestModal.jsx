import { useState } from 'react'
import { Info } from 'lucide-react'
import { differenceInDays } from 'date-fns'
import Modal from './ui/Modal'
import Button from './ui/Button'
import Textarea from './ui/Textarea'

export default function ApproveRequestModal({ 
  isOpen, 
  onClose, 
  request, 
  onConfirm,
  isLoading 
}) {
  const [pickupInstructions, setPickupInstructions] = useState('')

  if (!request) return null

  const durationDays = request.end_date && request.start_date 
    ? differenceInDays(new Date(request.end_date), new Date(request.start_date)) + 1
    : 0
  const rentalFee = parseFloat(request.item?.rental_fee || 0)
  const deposit = parseFloat(request.item?.deposit_fee || 0)
  const totalAmount = rentalFee * durationDays

  const handleConfirm = () => {
    onConfirm(pickupInstructions)
  }

  const handleClose = () => {
    setPickupInstructions('')
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Approve Borrow Request"
      size="md"
    >
      <div className="space-y-4">
        {/* Info Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2">
          <Info size={16} className="text-blue-600 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-blue-800">
            Before approving, ensure you've verified the borrower's profile and agreed on pickup details.
          </p>
        </div>

        {/* Request Details */}
        <div className="space-y-3">
          <div>
            <span className="text-sm text-gray-soft">Item:</span>
            <p className="font-medium text-charcoal">{request.item?.item_name || 'N/A'}</p>
          </div>

          <div>
            <span className="text-sm text-gray-soft">Borrower:</span>
            <p className="font-medium text-charcoal">{request.borrower?.full_name || 'Unknown'}</p>
          </div>

          <div>
            <span className="text-sm text-gray-soft">Total Payment:</span>
            <p className="font-medium text-charcoal">₱{totalAmount.toFixed(2)}</p>
          </div>

          <div>
            <span className="text-sm text-gray-soft">Security Deposit:</span>
            <p className="font-medium text-charcoal">₱{deposit.toFixed(2)}</p>
          </div>

          <div>
            <Textarea
              label="Pickup Instructions"
              value={pickupInstructions}
              onChange={(e) => setPickupInstructions(e.target.value)}
              placeholder="Enter pickup location and instructions..."
              rows={3}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            className="flex-1"
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleConfirm}
            loading={isLoading}
            className="flex-1"
          >
            Confirm Approval
          </Button>
        </div>
      </div>
    </Modal>
  )
}

