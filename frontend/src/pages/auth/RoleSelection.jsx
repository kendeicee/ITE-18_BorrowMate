import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { Package, ShoppingBag } from 'lucide-react'
import toast from 'react-hot-toast'

export default function RoleSelection() {
  const navigate = useNavigate()
  const { user, setRole } = useAuthStore()
  const [selectedRole, setSelectedRole] = useState(null)

  // Determine available roles from user data
  const hasBorrower = user?.hasBorrower || user?.role_type === 'Borrower' || user?.role_type === 'Both'
  const hasOwner = user?.hasOwner || user?.role_type === 'Owner' || user?.role_type === 'Both'
  
  // If only one role available, auto-select and redirect
  useEffect(() => {
    if (hasBorrower && !hasOwner) {
      setRole('borrower')
      navigate('/borrower/dashboard')
      toast.success('Welcome as Borrower!')
    } else if (hasOwner && !hasBorrower) {
      setRole('owner')
      navigate('/owner/dashboard')
      toast.success('Welcome as Owner!')
    }
  }, [hasBorrower, hasOwner, setRole, navigate])

  const handleRoleSelect = (role) => {
    setSelectedRole(role)
  }

  const handleContinue = () => {
    if (!selectedRole) {
      toast.error('Please select a role')
      return
    }

    setRole(selectedRole)
    navigate(`/${selectedRole}/dashboard`)
    toast.success(`Welcome as ${selectedRole === 'owner' ? 'Owner' : 'Borrower'}!`)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-light via-cream to-white flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-primary mb-2">Welcome to BorrowMate!</h1>
          <p className="text-gray-soft">Choose how you want to use the platform</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Borrower Option - only show if user has borrower role */}
          {hasBorrower && (
            <button
              onClick={() => handleRoleSelect('borrower')}
              className={`card text-left transition-all duration-200 ${
                selectedRole === 'borrower'
                  ? 'ring-4 ring-primary border-2 border-primary'
                  : 'hover:shadow-medium'
              }`}
            >
            <div className="flex items-center gap-4 mb-4">
              <div className={`w-16 h-16 rounded-xl flex items-center justify-center ${
                selectedRole === 'borrower' ? 'bg-primary' : 'bg-primary-light'
              }`}>
                <ShoppingBag 
                  size={32} 
                  className={selectedRole === 'borrower' ? 'text-white' : 'text-primary'} 
                />
              </div>
              <div>
                <h3 className="text-xl font-bold text-charcoal">Borrower</h3>
                <p className="text-sm text-gray-soft">Browse and borrow items</p>
              </div>
            </div>
            <ul className="space-y-2 text-sm text-charcoal">
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Browse available items
              </li>
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Request to borrow items
              </li>
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Participate in biddings
              </li>
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Track borrowing history
              </li>
            </ul>
            </button>
          )}

          {/* Owner Option - only show if user has owner role */}
          {hasOwner && (
            <button
              onClick={() => handleRoleSelect('owner')}
              className={`card text-left transition-all duration-200 ${
                selectedRole === 'owner'
                  ? 'ring-4 ring-primary border-2 border-primary'
                  : 'hover:shadow-medium'
              }`}
            >
            <div className="flex items-center gap-4 mb-4">
              <div className={`w-16 h-16 rounded-xl flex items-center justify-center ${
                selectedRole === 'owner' ? 'bg-primary' : 'bg-primary-light'
              }`}>
                <Package 
                  size={32} 
                  className={selectedRole === 'owner' ? 'text-white' : 'text-primary'} 
                />
              </div>
              <div>
                <h3 className="text-xl font-bold text-charcoal">Owner</h3>
                <p className="text-sm text-gray-soft">Lend and manage items</p>
              </div>
            </div>
            <ul className="space-y-2 text-sm text-charcoal">
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Post items for rent/bidding
              </li>
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Manage your listings
              </li>
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Approve borrow requests
              </li>
              <li className="flex items-center gap-2">
                <span className="text-primary">✓</span>
                Track payments & biddings
              </li>
            </ul>
            </button>
          )}
        </div>

        <div className="text-center">
          <button
            onClick={handleContinue}
            className="btn-primary px-8"
            disabled={!selectedRole}
          >
            Continue as {selectedRole === 'owner' ? 'Owner' : selectedRole === 'borrower' ? 'Borrower' : '...'}
          </button>
          <p className="mt-4 text-sm text-gray-soft">
            You can switch roles anytime from your profile
          </p>
        </div>
      </div>
    </div>
  )
}


