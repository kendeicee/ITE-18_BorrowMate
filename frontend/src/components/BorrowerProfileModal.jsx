import { useQuery } from '@tanstack/react-query'
import { borrowersAPI } from '../services/api'
import Modal from './ui/Modal'
import Button from './ui/Button'
import Badge from './ui/Badge'
import { Star, TrendingUp, Shield, MessageSquare, User, Hash, Building2, Phone, Calendar } from 'lucide-react'
import { format } from 'date-fns'

export default function BorrowerProfileModal({ isOpen, onClose, borrowerId, onSendMessage }) {
  const { data: borrowerData } = useQuery({
    queryKey: ['borrower', borrowerId],
    queryFn: () => borrowersAPI.getById(borrowerId),
    enabled: isOpen && !!borrowerId,
  })

  const borrower = borrowerData?.data

  if (!borrower) return null

  // Calculate metrics
  const trustScore = borrower.trust_score || 0
  const rating = trustScore > 0 ? ((trustScore / 100) * 5).toFixed(1) : '0.0'
  const completed = borrower.total_completed_borrows || 0
  const reliability = borrower.reliability_percentage || 0

  const handleSendMessage = () => {
    if (onSendMessage) {
      onSendMessage(borrower.borrower_id)
    }
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Borrower Profile" size="lg">
      <div className="space-y-6">
        {/* Profile Header */}
        <div className="flex items-start gap-4">
          {/* Profile Picture */}
          <div className="w-20 h-20 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
            {borrower.profile_image ? (
              <img 
                src={borrower.profile_image} 
                alt={borrower.full_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-primary text-white">
                <User size={32} />
              </div>
            )}
          </div>

          {/* Name and Email */}
          <div className="flex-1">
            <h3 className="text-xl font-semibold text-charcoal mb-2">
              {borrower.full_name || 'Unknown'}
            </h3>
            <div className="flex items-center gap-2 text-sm text-gray-soft mb-2">
              <MessageSquare size={14} />
              <span>{borrower.email}</span>
            </div>
            <Badge variant="primary">Borrower</Badge>
          </div>
        </div>

        {/* Key Details */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-green-50 rounded-lg p-4 border border-green-100">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-white border border-green-200 flex items-center justify-center">
                <Hash size={16} className="text-green-600" />
              </div>
              <p className="text-xs text-gray-soft font-medium">ID Number</p>
            </div>
            <p className="text-base font-semibold text-charcoal">{borrower.id_number || 'N/A'}</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4 border border-green-100">
            <div className="flex items-center gap-2 mb-2">
              <Building2 size={16} className="text-green-600" />
              <p className="text-xs text-gray-soft font-medium">Department</p>
            </div>
            <p className="text-base font-semibold text-charcoal">{borrower.department || 'N/A'}</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4 border border-green-100">
            <div className="flex items-center gap-2 mb-2">
              <Phone size={16} className="text-green-600" />
              <p className="text-xs text-gray-soft font-medium">Contact Number</p>
            </div>
            <p className="text-base font-semibold text-charcoal">{borrower.contact_number || 'N/A'}</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4 border border-green-100">
            <div className="flex items-center gap-2 mb-2">
              <Calendar size={16} className="text-green-600" />
              <p className="text-xs text-gray-soft font-medium">Member Since</p>
            </div>
            <p className="text-base font-semibold text-charcoal">
              {borrower.date_registered 
                ? format(new Date(borrower.date_registered), 'MMMM yyyy')
                : 'N/A'}
            </p>
          </div>
        </div>

        {/* Trust Score */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Shield size={16} className="text-charcoal" />
            <p className="text-sm font-medium text-charcoal">Trust Score</p>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2.5 mb-1">
            <div
              className="bg-primary h-2.5 rounded-full transition-all"
              style={{ width: `${trustScore}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-soft">out of 100</span>
            <p className="text-base font-semibold text-charcoal">{trustScore}</p>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-green-50 rounded-lg p-4 text-center border border-green-100">
            <Star className="mx-auto mb-2 text-yellow-500" size={24} />
            <p className="text-2xl font-bold text-charcoal">{rating}</p>
            <p className="text-xs text-gray-soft">Rating</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-4 text-center border border-blue-100">
            <TrendingUp className="mx-auto mb-2 text-blue-600" size={24} />
            <p className="text-2xl font-bold text-charcoal">{completed}</p>
            <p className="text-xs text-gray-soft">Completed</p>
          </div>
          <div className="bg-yellow-50 rounded-lg p-4 text-center border border-yellow-100">
            <Shield className="mx-auto mb-2 text-orange-500" size={24} />
            <p className="text-2xl font-bold text-charcoal">{reliability}%</p>
            <p className="text-xs text-gray-soft">Reliability</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t border-gray-200">
          <Button
            variant="primary"
            className="flex-1"
            onClick={handleSendMessage}
          >
            <MessageSquare size={16} className="mr-2" />
            Send Message
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}

