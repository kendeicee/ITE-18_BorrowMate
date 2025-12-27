import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { authAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Package, ShoppingBag, Users, ArrowLeft } from 'lucide-react'

export default function GoogleRoleSelection() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setAuth } = useAuthStore()
  const [selectedRole, setSelectedRole] = useState(null)
  const [loading, setLoading] = useState(false)
  
  // Get Google auth data from location state
  const googleAuthData = location.state?.googleAuthData

  useEffect(() => {
    // If no Google auth data, redirect back to register
    if (!googleAuthData) {
      toast.error('Authentication data missing. Please try again.')
      navigate('/register')
    }
  }, [googleAuthData, navigate])

  const handleContinue = async () => {
    if (!selectedRole) {
      toast.error('Please select a role')
      return
    }

    if (!googleAuthData) {
      toast.error('Authentication data missing. Please try again.')
      navigate('/register')
      return
    }

    try {
      setLoading(true)
      console.log('Sending Google login request with role:', selectedRole)
      const response = await authAPI.googleLogin(googleAuthData, selectedRole)
      console.log('Google login response:', response.data)
      
      const { token, user, owner, is_new_user, is_complete } = response.data

      if (!token || !user) {
        console.error('Missing token or user in response')
        toast.error('Registration failed: Invalid response from server')
        return
      }

      // Set auth and navigate based on role
      if (user.role_type === 'Both') {
        setAuth(user, token, null)
        navigate('/select-role')
      } else {
        const role = user.role_type?.toLowerCase() || 'borrower'
        setAuth(user, token, role)
        navigate(`/${role}/dashboard`)
      }

      // Show warning toast about incomplete account
      toast.success('Account created successfully!', {
        icon: '⚠️',
        duration: 4000,
      })
      toast('Please complete your profile information to use all features', {
        duration: 5000,
      })
    } catch (error) {
      console.error('Google sign up error:', error)
      console.error('Error response:', error.response?.data)
      console.error('Error details:', error.response?.data?.details)
      let errorMessage = error.response?.data?.message || 
                          error.response?.data?.error_description ||
                          error.response?.data?.error || 
                          error.message || 
                          'Google sign up failed. Please ensure you use a @carsu.edu.ph email.'
      
      // If it's an invalid_grant error, suggest trying again
      if (error.response?.data?.error === 'invalid_grant' || 
          errorMessage.includes('expired') || 
          errorMessage.includes('already been used')) {
        errorMessage = 'The authorization code has expired. Please click "Sign up with Google" again to get a new code.'
      }
      
      toast.error(errorMessage)
      
      // If it's a 500 error, show more details in console
      if (error.response?.status === 500) {
        console.error('Server error details:', error.response?.data)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleBack = () => {
    navigate('/register')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-light via-cream to-white flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-primary mb-2">Choose Your Role</h1>
          <p className="text-gray-soft">Select how you want to use BorrowMate</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-8">
          {/* Borrower Option */}
          <div
            className={`bg-white rounded-xl p-6 cursor-pointer transition-all border-2 ${
              selectedRole === 'Borrower'
                ? 'border-primary shadow-lg scale-105'
                : 'border-gray-200 hover:border-primary-light'
            }`}
            onClick={() => setSelectedRole('Borrower')}
          >
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
                  selectedRole === 'Borrower' ? 'bg-primary text-white' : 'bg-primary-light text-primary'
                }`}
              >
                <Package className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-semibold text-charcoal mb-2">Borrower</h3>
              <p className="text-sm text-gray-soft">
                Borrow items from other users in the community
              </p>
            </div>
          </div>

          {/* Owner Option */}
          <div
            className={`bg-white rounded-xl p-6 cursor-pointer transition-all border-2 ${
              selectedRole === 'Owner'
                ? 'border-primary shadow-lg scale-105'
                : 'border-gray-200 hover:border-primary-light'
            }`}
            onClick={() => setSelectedRole('Owner')}
          >
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
                  selectedRole === 'Owner' ? 'bg-primary text-white' : 'bg-primary-light text-primary'
                }`}
              >
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-semibold text-charcoal mb-2">Owner</h3>
              <p className="text-sm text-gray-soft">
                Lend your items to others in the community
              </p>
            </div>
          </div>

          {/* Both Option */}
          <div
            className={`bg-white rounded-xl p-6 cursor-pointer transition-all border-2 ${
              selectedRole === 'Both'
                ? 'border-primary shadow-lg scale-105'
                : 'border-gray-200 hover:border-primary-light'
            }`}
            onClick={() => setSelectedRole('Both')}
          >
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
                  selectedRole === 'Both' ? 'bg-primary text-white' : 'bg-primary-light text-primary'
                }`}
              >
                <Users className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-semibold text-charcoal mb-2">Both</h3>
              <p className="text-sm text-gray-soft">
                Borrow and lend items - full access to all features
              </p>
            </div>
          </div>
        </div>

        <div className="flex gap-4 justify-center">
          <button
            onClick={handleBack}
            className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
            disabled={loading}
          >
            <ArrowLeft className="w-4 h-4 inline mr-2" />
            Back
          </button>
          <button
            onClick={handleContinue}
            disabled={!selectedRole || loading}
            className="px-6 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating Account...' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  )
}

