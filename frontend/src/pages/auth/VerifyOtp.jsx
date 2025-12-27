import { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Shield, ArrowLeft } from 'lucide-react'
import Button from '../../components/ui/Button'

export default function VerifyOtp() {
  const location = useLocation()
  const navigate = useNavigate()
  const email = location.state?.email || ''
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const inputRefs = useRef([])

  useEffect(() => {
    if (!email) {
      toast.error('Email address required')
      navigate('/forgot-password')
    }
  }, [email, navigate])

  const handleOtpChange = (index, value) => {
    if (value.length > 1) return // Only allow single digit
    
    const newOtp = [...otp]
    newOtp[index] = value.replace(/[^0-9]/g, '')
    setOtp(newOtp)

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6)
    const newOtp = [...otp]
    for (let i = 0; i < 6; i++) {
      newOtp[i] = pastedData[i] || ''
    }
    setOtp(newOtp)
    if (pastedData.length === 6) {
      inputRefs.current[5]?.focus()
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const otpString = otp.join('')
    
    if (otpString.length !== 6) {
      toast.error('Please enter the complete 6-digit OTP')
      return
    }

    setLoading(true)

    try {
      const response = await authAPI.verifyPasswordResetOtp({ email, otp: otpString })
      toast.success('OTP verified successfully!')
      navigate('/reset-password', { 
        state: { 
          email, 
          resetToken: response.data.reset_token 
        } 
      })
    } catch (error) {
      toast.error(error.response?.data?.message || 'Invalid OTP. Please try again.')
      // Clear OTP on error
      setOtp(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto" style={{ minHeight: '400px', padding: '20px' }}>
      <div className="mb-6">
        <Link to="/forgot-password" className="text-sm text-gray-soft hover:text-primary flex items-center gap-2 mb-4">
          <ArrowLeft size={16} />
          Back
        </Link>
        <div className="text-center mb-4">
          <div className="w-16 h-16 bg-primary-light rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-2xl font-bold text-charcoal mb-2">Enter OTP</h2>
          <p className="text-gray-soft">
            We sent a 6-digit code to <strong>{email}</strong>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex justify-center gap-3">
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => (inputRefs.current[index] = el)}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleOtpChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className="w-12 h-14 text-center text-2xl font-bold border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
              style={{ fontSize: '24px' }}
            />
          ))}
        </div>

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          loading={loading}
        >
          Verify OTP
        </Button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-gray-soft">
          Didn't receive the code?{' '}
          <button
            onClick={() => navigate('/forgot-password', { state: { email } })}
            className="text-primary hover:underline"
          >
            Resend OTP
          </button>
        </p>
      </div>
    </div>
  )
}

