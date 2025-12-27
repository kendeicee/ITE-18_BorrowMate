import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, ArrowLeft } from 'lucide-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const response = await authAPI.requestPasswordReset({ email })
      let message = response.data.message || 'OTP sent to your email'
      
      // If OTP is included in response (development mode), show it
      if (response.data.otp) {
        message += `\n\nOTP: ${response.data.otp}\n\n(Development mode - OTP shown for testing)`
        console.log('OTP for testing:', response.data.otp)
      }
      
      toast.success(message, { duration: response.data.otp ? 10000 : 3000 })
      setOtpSent(true)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send OTP. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleContinue = () => {
    navigate('/verify-otp', { state: { email } })
  }

  if (otpSent) {
    return (
      <div className="w-full max-w-md mx-auto" style={{ minHeight: '400px', padding: '20px' }}>
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Mail className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-charcoal mb-2">Check Your Email</h2>
          <p className="text-gray-soft">
            We've sent a 6-digit OTP to <strong>{email}</strong>
          </p>
          <p className="text-sm text-gray-soft mt-2">
            The OTP will expire in 10 minutes.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleContinue}
          className="w-full"
        >
          Continue to Verify OTP
        </Button>

        <div className="mt-4 text-center">
          <button
            onClick={() => setOtpSent(false)}
            className="text-sm text-primary hover:underline"
          >
            Change email address
          </button>
        </div>

        <div className="mt-6 text-center">
          <Link to="/login" className="text-sm text-gray-soft hover:text-primary flex items-center justify-center gap-2">
            <ArrowLeft size={16} />
            Back to Login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md mx-auto" style={{ minHeight: '400px', padding: '20px' }}>
      <div className="mb-6">
        <Link to="/login" className="text-sm text-gray-soft hover:text-primary flex items-center gap-2 mb-4">
          <ArrowLeft size={16} />
          Back to Login
        </Link>
        <h2 className="text-2xl font-bold text-charcoal mb-2">Forgot Password?</h2>
        <p className="text-gray-soft">
          Enter your email address and we'll send you an OTP to reset your password.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email Address"
          icon={Mail}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your.email@carsu.edu.ph"
          required
        />

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          loading={loading}
        >
          Send OTP
        </Button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-gray-soft">
          Remember your password?{' '}
          <Link to="/login" className="text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

