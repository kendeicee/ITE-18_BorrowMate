import { useQuery } from '@tanstack/react-query'
import { ownersAPI } from '../services/api'
import { useNavigate } from 'react-router-dom'
import { MessageSquare, Star, TrendingUp } from 'lucide-react'
import Modal from './ui/Modal'
import Button from './ui/Button'

export default function OwnerProfileModal({ isOpen, onClose, ownerId }) {
  const navigate = useNavigate()

  const { data: ownerData, isLoading } = useQuery({
    queryKey: ['owner', ownerId],
    queryFn: () => ownersAPI.getById(ownerId),
    enabled: !!ownerId && isOpen,
  })

  const owner = ownerData?.data

  const handleMessage = () => {
    onClose()
    // Navigate to messages with owner's borrower_id or create conversation
    if (owner?.borrower_id) {
      navigate(`/borrower/messages?conversation=${owner.borrower_id}`)
    } else {
      // Try to find owner by email in messages
      navigate(`/borrower/messages?user=${ownerId}`)
    }
  }

  const getInitials = (name) => {
    if (!name) return 'O'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Owner Profile" size="md">
      {isLoading ? (
        <div className="py-8 text-center">Loading...</div>
      ) : owner ? (
        <div className="space-y-6">
          {/* Profile Header */}
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
              {owner.profile_image ? (
                <img
                  src={owner.profile_image}
                  alt={owner.full_name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="text-white font-bold text-2xl">
                  {getInitials(owner.full_name)}
                </span>
              )}
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-charcoal mb-1">{owner.full_name}</h3>
              {owner.department && (
                <p className="text-sm text-gray-soft mb-2">{owner.department}</p>
              )}
              {owner.email && (
                <p className="text-xs text-gray-soft">{owner.email}</p>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4">
            {owner.trust_score !== undefined && (
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp size={16} className="text-primary" />
                  <span className="text-xs text-gray-soft">Trust Score</span>
                </div>
                <p className="text-2xl font-bold text-charcoal">{owner.trust_score}</p>
              </div>
            )}
            {owner.average_rating !== undefined && owner.average_rating !== null && (
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <Star size={16} className="text-yellow-500" />
                  <span className="text-xs text-gray-soft">Rating</span>
                </div>
                <p className="text-2xl font-bold text-charcoal">
                  {parseFloat(owner.average_rating).toFixed(1)}
                  {owner.total_ratings_count && (
                    <span className="text-sm font-normal text-gray-soft">
                      {' '}({owner.total_ratings_count})
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>

          {owner.reputation_level && (
            <div className="bg-primary-light p-3 rounded-lg">
              <span className="text-sm font-medium text-primary">
                Reputation: {owner.reputation_level}
              </span>
            </div>
          )}

          {/* Message Button */}
          <div className="pt-4 border-t border-gray-200">
            <Button
              variant="primary"
              className="w-full flex items-center justify-center gap-2"
              onClick={handleMessage}
            >
              <MessageSquare size={18} />
              Message Owner
            </Button>
          </div>
        </div>
      ) : (
        <div className="py-8 text-center text-gray-soft">Owner not found</div>
      )}
    </Modal>
  )
}

