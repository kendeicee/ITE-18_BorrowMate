import { useState, useEffect } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Lock, ArrowLeft, CheckCircle } from 'lucide-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'

export default function ResetPassword() {
  const location = useLocation()
  const navigate = useNavigate()
  const email = location.state?.email || ''
  const resetToken = location.state?.resetToken || ''
  const [formData, setFormData] = useState({
    password: '',
    password_confirmation: '',
  })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!email || !resetToken) {
      toast.error('Invalid reset session')
      navigate('/forgot-password')
    }
  }, [email, resetToken, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (formData.password.length < 8) {
      toast.error('Password must be at least 8 characters long')
      return
    }

    if (formData.password !== formData.password_confirmation) {
      toast.error('Passwords do not match')
      return
    }

    setLoading(true)

    try {
      await authAPI.resetPassword({
        email,
        reset_token: resetToken,
        password: formData.password,
        password_confirmation: formData.password_confirmation,
      })
      setSuccess(true)
      toast.success('Password reset successfully!')
      
      // Redirect to login after 2 seconds
      setTimeout(() => {
        navigate('/login')
      }, 2000)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to reset password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="w-full max-w-md mx-auto" style={{ minHeight: '400px', padding: '20px' }}>
        <div className="text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-charcoal mb-2">Password Reset Successful!</h2>
          <p className="text-gray-soft mb-6">
            Your password has been reset successfully. You can now log in with your new password.
          </p>
          <Button
            variant="primary"
            onClick={() => navigate('/login')}
            className="w-full"
          >
            Go to Login
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md mx-auto" style={{ minHeight: '400px', padding: '20px' }}>
      <div className="mb-6">
        <Link to="/verify-otp" className="text-sm text-gray-soft hover:text-primary flex items-center gap-2 mb-4">
          <ArrowLeft size={16} />
          Back
        </Link>
        <h2 className="text-2xl font-bold text-charcoal mb-2">Reset Password</h2>
        <p className="text-gray-soft">
          Enter your new password below.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="New Password"
          icon={Lock}
          type="password"
          value={formData.password}
          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
          placeholder="At least 8 characters"
          required
          minLength={8}
        />

        <Input
          label="Confirm New Password"
          icon={Lock}
          type="password"
          value={formData.password_confirmation}
          onChange={(e) => setFormData({ ...formData, password_confirmation: e.target.value })}
          placeholder="Confirm your password"
          required
        />

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          loading={loading}
        >
          Reset Password
        </Button>
      </form>
    </div>
  )
}

