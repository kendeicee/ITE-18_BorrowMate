import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { postCommentsAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { MessageSquare, Send, ShoppingBag } from 'lucide-react'
import toast from 'react-hot-toast'
import Input from './ui/Input'
import Button from './ui/Button'
import CommentItem from './CommentItem'
import OwnerItemsModal from './OwnerItemsModal'

export default function PostComments({ postId }) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const isOwner = user?.role_type === 'Owner' || user?.role_type === 'Both'
  const isBorrower = user?.role_type === 'Borrower' || user?.role_type === 'Both'
  const [commentText, setCommentText] = useState('')
  const [showOwnerItemsModal, setShowOwnerItemsModal] = useState(false)
  const [selectedOwnerId, setSelectedOwnerId] = useState(null)

  const { data: commentsData, isLoading } = useQuery({
    queryKey: ['post-comments', postId],
    queryFn: () => postCommentsAPI.getAll(postId),
    enabled: !!postId,
  })

  const comments = commentsData?.data || []

  const commentMutation = useMutation({
    mutationFn: (text) => postCommentsAPI.create(postId, { comment_text: text }),
    onSuccess: () => {
      setCommentText('')
      queryClient.invalidateQueries(['post-comments', postId])
      queryClient.invalidateQueries(['unlisted-requests'])
      toast.success('Comment posted!')
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to post comment')
    },
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!commentText.trim()) {
      toast.error('Please enter a comment')
      return
    }
    commentMutation.mutate(commentText.trim())
  }

  return (
    <div className="space-y-4">
      {/* Comments List */}
      <div className="space-y-3 max-h-96 overflow-y-auto">
        {isLoading ? (
          <div className="text-center text-gray-soft py-4">Loading comments...</div>
        ) : comments.length === 0 ? (
          <div className="text-center text-gray-soft py-4">No comments yet</div>
        ) : (
          comments.map((comment) => (
            <div key={comment.comment_id}>
              <CommentItem comment={comment} />
              {/* Show "View Available Items" button for borrowers when owner comments */}
              {isBorrower && comment.owner && (
                <div className="ml-12 mt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedOwnerId(comment.owner.owner_id)
                      setShowOwnerItemsModal(true)
                    }}
                    className="text-xs"
                  >
                    <ShoppingBag size={14} className="mr-1" />
                    View Available Items
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Owner Items Modal */}
      <OwnerItemsModal
        isOpen={showOwnerItemsModal}
        onClose={() => {
          setShowOwnerItemsModal(false)
          setSelectedOwnerId(null)
        }}
        postId={postId}
        ownerId={selectedOwnerId}
      />

      {/* Comment Form (only for owners) */}
      {isOwner && (
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-2">
            <Input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={commentMutation.isLoading}
              className="flex items-center gap-2"
            >
              <Send size={16} />
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

