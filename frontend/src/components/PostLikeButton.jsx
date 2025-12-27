import { useMutation, useQueryClient } from '@tanstack/react-query'
import { postLikesAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { ThumbsUp } from 'lucide-react'
import toast from 'react-hot-toast'

export default function PostLikeButton({ postId, likesCount: initialLikesCount, isLiked: initialIsLiked }) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const isOwner = user?.role_type === 'Owner' || user?.role_type === 'Both'

  const likeMutation = useMutation({
    mutationFn: () => postLikesAPI.toggle(postId),
    onSuccess: (data) => {
      // Invalidate posts query to refresh the list
      queryClient.invalidateQueries(['unlisted-requests'])
      toast.success(data.data.liked ? 'Post liked!' : 'Post unliked!')
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to like post')
    },
  })

  if (!isOwner) {
    // Borrowers can't like posts, just show the count
    return (
      <div className="flex items-center gap-2">
        <ThumbsUp size={18} className="text-gray-400" />
        <span className="text-sm text-charcoal font-medium">{initialLikesCount || 0}</span>
      </div>
    )
  }

  const handleLike = () => {
    likeMutation.mutate()
  }

  return (
    <button
      onClick={handleLike}
      disabled={likeMutation.isLoading}
      className="flex items-center gap-2 hover:opacity-70 transition-opacity disabled:opacity-50"
    >
      <ThumbsUp 
        size={18} 
        className={initialIsLiked ? 'text-primary fill-primary' : 'text-gray-600'} 
      />
      <span className="text-sm text-charcoal font-medium">{initialLikesCount || 0}</span>
    </button>
  )
}

