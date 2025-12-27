import { formatDistanceToNow } from 'date-fns'
import { useState } from 'react'
import { useAuthStore } from '../store/authStore'
import OwnerProfileModal from './OwnerProfileModal'

export default function CommentItem({ comment }) {
  const { user } = useAuthStore()
  const [showProfileModal, setShowProfileModal] = useState(false)
  const owner = comment.owner

  const getInitials = (name) => {
    if (!name) return 'O'
    const parts = name.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const handleOwnerClick = () => {
    if (owner?.owner_id) {
      setShowProfileModal(true)
    }
  }

  return (
    <>
      <div className="flex items-start gap-3">
        <button
          onClick={handleOwnerClick}
          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center flex-shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
        >
          {owner?.profile_image ? (
            <img
              src={owner.profile_image}
              alt={owner.full_name}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <span className="text-white font-bold text-sm">
              {getInitials(owner?.full_name)}
            </span>
          )}
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <button
              onClick={handleOwnerClick}
              className="font-semibold text-charcoal hover:text-primary transition-colors cursor-pointer"
            >
              {owner?.full_name || 'Unknown Owner'}
            </button>
            <span className="text-xs text-gray-soft">
              {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
            </span>
          </div>
          <p className="text-sm text-gray-soft leading-relaxed mb-2">{comment.comment_text}</p>
        </div>
      </div>

      <OwnerProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        ownerId={owner?.owner_id}
      />
    </>
  )
}

