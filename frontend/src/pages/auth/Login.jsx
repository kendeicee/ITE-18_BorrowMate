import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGoogleLogin } from '@react-oauth/google'
import { useAuthStore } from '../../store/authStore'
import { authAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, Lock, LogIn } from 'lucide-react'
import { validateLoginCredentials, validateCarSUEmail, validatePassword } from '../../utils/validation'

// Separate component for Google login button to safely use the hook
function GoogleLoginButton({ onLoadingChange }) {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
  const [showRoleSelection, setShowRoleSelection] = useState(false)
  const [googleAuthData, setGoogleAuthData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  
  const handleGoogleLoginHook = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        console.log('Google login success callback fired', tokenResponse)
        setIsLoading(true)
        onLoadingChange(true)
        // Store auth data
        const authData = tokenResponse.code || tokenResponse.access_token
        console.log('Auth data extracted:', authData ? 'Yes' : 'No', authData?.substring(0, 20))
        
        // Call API to authenticate and get user data
        const response = await authAPI.googleLogin(authData, null)
        const { token, user, owner, is_complete } = response.data
        
        // Store both user and owner data if available
        const userData = user || owner
        if (userData) {
          // Add owner info to user object if both exist
          if (user && owner) {
            userData.hasOwner = true
            userData.hasBorrower = true
          } else if (user) {
            userData.hasBorrower = true
            userData.hasOwner = false
          } else if (owner) {
            userData.hasBorrower = false
            userData.hasOwner = true
          }
        }
        
        // Set auth with token and user data
        setAuth(userData, token, null)
        
        // If account is incomplete, redirect to completion page first
        if (!is_complete) {
          navigate('/complete-account')
          toast.info('Please complete your account information')
          return
        }
        
        // Always redirect to role selection page after Google login
        navigate('/select-role')
        toast.success('Login successful!')
      } catch (error) {
        console.error('Google login error:', error)
        const errorMessage = error.response?.data?.message || 
                            error.response?.data?.error || 
                            error.message || 
                            'Google login failed. Please ensure you use a @carsu.edu.ph email.'
        toast.error(errorMessage)
      } finally {
        setIsLoading(false)
        onLoadingChange(false)
      }
    },
    onError: (error) => {
      console.error('Google login error callback:', error)
      toast.error('Google login failed. Please try again.')
      setIsLoading(false)
      onLoadingChange(false)
    },
    flow: 'auth-code',
  })

  const handleRoleSelectionForGoogle = async (roleType, authDataOverride = null) => {
    const authData = authDataOverride || googleAuthData
    if (!authData) return

    try {
      setIsLoading(true)
      onLoadingChange(true)
      
      // Call API to get user data and token
      const response = await authAPI.googleLogin(authData, null)
      const { token, user, owner, is_complete } = response.data

      // Log in with the selected role
      if (roleType === 'Borrower' && user) {
        setAuth(user, token, 'borrower')
        if (!is_complete) {
          navigate('/complete-account')
          toast.info('Please complete your account information')
          return
        }
        navigate('/borrower/dashboard')
        toast.success('Logged in as Borrower!')
      } else if (roleType === 'Owner' && owner) {
        setAuth(owner, token, 'owner')
        if (!is_complete) {
          navigate('/complete-account')
          toast.info('Please complete your account information')
          return
        }
        navigate('/owner/dashboard')
        toast.success('Logged in as Owner!')
      } else {
        toast.error('Selected role not available for this account')
      }
    } catch (error) {
      console.error('Google login error:', error)
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.error || 
                          error.message || 
                          'Google login failed. Please ensure you use a @carsu.edu.ph email.'
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
      onLoadingChange(false)
      setShowRoleSelection(false)
      setGoogleAuthData(null)
    }
  }

  if (showRoleSelection) {
    return (
      <div className="mt-4 p-4 bg-gray-50 rounded-lg border-2 border-primary" style={{ zIndex: 1000 }}>
        <p className="text-sm font-medium text-charcoal mb-3">Select how you want to sign in:</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleRoleSelectionForGoogle('Borrower')}
            disabled={!!isLoading}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Loading...' : 'Borrower'}
          </button>
          <button
            type="button"
            onClick={() => handleRoleSelectionForGoogle('Owner')}
            disabled={!!isLoading}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Loading...' : 'Owner'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <button
      onClick={handleGoogleLoginHook}
      disabled={!!isLoading}
      className="mt-4 w-full btn-secondary flex items-center justify-center gap-2"
      style={{
        padding: '12px 24px',
        borderRadius: '8px',
        border: '2px solid #e5e7eb',
        backgroundColor: 'white',
        cursor: isLoading ? 'not-allowed' : 'pointer',
        width: '100%',
        fontSize: '16px',
        fontWeight: '500',
        opacity: isLoading ? 0.6 : 1,
      }}
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24">
        <path
          fill="currentColor"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="currentColor"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="currentColor"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="currentColor"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      Sign in with Google
    </button>
  )
}

export default function Login() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'borrower', // Default to borrower
  })
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})

    // Validate form data
    const validation = validateLoginCredentials(formData)
    if (!validation.isValid) {
      setErrors(validation.errors)
      // Show first error as toast
      const firstError = Object.values(validation.errors)[0]
      if (firstError) {
        toast.error(firstError)
      }
      return
    }

    setLoading(true)

    try {
      // Include role in login request
      const loginData = {
        ...formData,
        role: formData.role,
      }
      const response = await authAPI.login(loginData)
      const { token, user, role } = response.data

      // Set auth with the selected role
      setAuth(user, token, role)
      navigate(`/${role}/dashboard`)

      toast.success('Login successful!')
    } catch (error) {
      // Handle different error types
      const errorMessage = error.response?.data?.message || 'Login failed. Please check your credentials.'
      
      // Check if it's an invalid credentials error (wrong email or wrong password)
      if (error.response?.status === 401) {
        if (error.response?.data?.is_google_account) {
          toast.error('This account was created with Google. Please use "Sign in with Google" to log in.')
        } else {
          // Show error for both email and password fields when credentials are invalid
          // This covers: non-existing email, wrong password, or both
          setErrors({
            email: 'Invalid email or password',
            password: 'Invalid email or password'
          })
          toast.error('Invalid email or password. Please check your credentials and try again.')
        }
      } else if (error.response?.status === 422) {
        // Handle validation errors from backend
        const backendErrors = error.response?.data?.errors || {}
        setErrors(backendErrors)
        const firstError = Object.values(backendErrors).flat()[0] || errorMessage
        toast.error(firstError)
      } else {
        toast.error(errorMessage)
      }
    } finally {
      setLoading(false)
    }
  }

  // Real-time validation for email
  const handleEmailChange = (e) => {
    const email = e.target.value
    setFormData({ ...formData, email })
    
    if (email && email.trim() !== '') {
      const validation = validateCarSUEmail(email)
      if (!validation.isValid) {
        setErrors({ ...errors, email: validation.error })
      } else {
        const newErrors = { ...errors }
        delete newErrors.email
        setErrors(newErrors)
      }
    } else {
      const newErrors = { ...errors }
      delete newErrors.email
      setErrors(newErrors)
    }
  }

  // Real-time validation for password
  const handlePasswordChange = (e) => {
    const password = e.target.value
    setFormData({ ...formData, password })
    
    if (password && password.trim() !== '') {
      const validation = validatePassword(password)
      if (!validation.isValid) {
        setErrors({ ...errors, password: validation.error })
      } else {
        const newErrors = { ...errors }
        delete newErrors.password
        setErrors(newErrors)
      }
    } else {
      const newErrors = { ...errors }
      delete newErrors.password
      setErrors(newErrors)
    }
  }

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

  return (
    <div className="w-full" style={{ minHeight: '400px', padding: '20px' }}>
      <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '8px', color: '#1E1E1E' }}>
        Welcome Back
      </h2>
      <p style={{ marginBottom: '20px', fontSize: '13px', color: '#666' }}>Sign in to your BorrowMate account</p>

      <form onSubmit={handleSubmit} style={{ display: 'block', marginTop: '20px' }}>
        <div style={{ marginBottom: '18px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500', color: '#1E1E1E' }}>
            Email Address <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <input
            type="email"
            className="input-field"
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '8px',
              border: errors.email ? '2px solid #dc2626' : '2px solid #e5e7eb',
              fontSize: '14px',
            }}
            placeholder="your.email@carsu.edu.ph"
            value={formData.email}
            onChange={handleEmailChange}
            required
          />
          {errors.email && (
            <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.email}</p>
          )}
        </div>

        <div style={{ marginBottom: '18px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500', color: '#1E1E1E' }}>
            Password <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <input
            type="password"
            className="input-field"
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '8px',
              border: errors.password ? '2px solid #dc2626' : '2px solid #e5e7eb',
              fontSize: '14px',
            }}
            placeholder="Enter your password"
            value={formData.password}
            onChange={handlePasswordChange}
            required
          />
          {errors.password && (
            <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.password}</p>
          )}
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500', color: '#1E1E1E' }}>
            Login As <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <select
            className="input-field"
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            required
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '8px',
              border: errors.role ? '2px solid #dc2626' : '2px solid #e5e7eb',
              fontSize: '14px',
              backgroundColor: 'white',
              cursor: 'pointer',
            }}
          >
            <option value="borrower">Borrower</option>
            <option value="owner">Owner</option>
          </select>
          {errors.role && (
            <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.role}</p>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary w-full"
          style={{
            backgroundColor: '#1AAA55',
            color: 'white',
            padding: '10px 20px',
            borderRadius: '8px',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
            width: '100%',
            fontSize: '14px',
            fontWeight: '500',
          }}
          disabled={loading}
        >
          {loading ? 'Signing in...' : (
            <>
              <LogIn size={18} className="inline mr-2" />
              Sign In
            </>
          )}
        </button>
      </form>

      {googleClientId && (
        <div className="mt-6" style={{ marginTop: '24px' }}>
          <div className="relative" style={{ position: 'relative' }}>
            <div className="absolute inset-0 flex items-center" style={{ position: 'absolute', top: '50%', left: 0, right: 0, display: 'flex', alignItems: 'center' }}>
              <div className="w-full border-t border-gray-200" style={{ width: '100%', borderTop: '1px solid #e5e7eb' }}></div>
            </div>
            <div className="relative flex justify-center text-sm" style={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '14px' }}>
              <span className="px-2 bg-white text-gray-soft" style={{ padding: '0 8px', backgroundColor: 'white', color: '#666' }}>Or continue with</span>
            </div>
          </div>

          <GoogleLoginButton onLoadingChange={setLoading} />
        </div>
      )}

      <div style={{ marginTop: '20px', textAlign: 'center' }}>
        <Link 
          to="/forgot-password" 
          style={{ 
            display: 'block', 
            fontSize: '13px', 
            color: '#1AAA55', 
            fontWeight: '500', 
            textDecoration: 'underline',
            marginBottom: '12px'
          }}
        >
          Forgot Password?
        </Link>
        <p style={{ fontSize: '13px', color: '#666' }}>
          Don't have an account?{' '}
          <Link 
            to="/register" 
            style={{ color: '#1AAA55', fontWeight: '500', textDecoration: 'underline' }}
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  )
}


