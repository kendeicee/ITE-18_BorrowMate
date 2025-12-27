import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGoogleLogin } from '@react-oauth/google'
import { useAuthStore } from '../../store/authStore'
import { authAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, Lock, User, Hash, Building2, Phone } from 'lucide-react'
import { validateRegistrationData, validateCarSUEmail, validateIDNumber, validateFullName, validatePassword, validateContactNumber } from '../../utils/validation'

export default function Register() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [formData, setFormData] = useState({
    id_number: '',
    full_name: '',
    email: '',
    password: '',
    department: '',
    contact_number: '',
    role_type: 'Borrower', // Default to Borrower
  })
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const departments = [
    'College of Engineering and GeoSciences (CEGS)',
    'College of Education (CED)',
    'College of Computing and Information Sciences (CCIS)',
    'College of Forestry and Environmental Sciences (COFES)',
    'College of Agriculture and Agri-Industries (CAA)',
    'College of Mathematics and Natural Sciences (CMNS)',
    'College of Humanities and Social Sciences (CHASS)',
  ]

  const handleGoogleSignUp = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        console.log('Google auth successful, redirecting to role selection')
        // For auth-code flow, we get a code that needs to be exchanged
        // For implicit flow, we get an access_token directly
        // Store the full tokenResponse to handle both cases
        const authData = tokenResponse.code || tokenResponse.access_token
        console.log('Auth data received:', authData ? 'Yes' : 'No')
        console.log('Token response type:', tokenResponse.code ? 'code' : 'access_token')
        
        // Navigate to Google role selection page with auth data
        navigate('/google-role-selection', { 
          state: { 
            googleAuthData: authData,
            tokenResponse: tokenResponse // Store full response for debugging
          } 
        })
      } catch (error) {
        console.error('Google sign up error:', error)
        toast.error('Google sign up failed. Please try again.')
      }
    },
    onError: (error) => {
      console.error('Google OAuth error:', error)
      toast.error('Google sign up failed. Please try again.')
    },
    flow: 'auth-code',
  })


  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})

    // Validate all form data
    const validation = validateRegistrationData(formData)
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
      console.log('Submitting registration:', formData)
      const response = await authAPI.register(formData)
      console.log('Registration response:', response.data)

      const { token, user, role_type } = response.data

      if (!token || !user) {
        console.error('Missing token or user in response:', response.data)
        toast.error('Registration failed: Invalid response from server')
        setLoading(false)
        return
      }

      // Determine the role for navigation
      let selectedRole = null
      if (role_type === 'Borrower') {
        selectedRole = 'borrower'
      } else if (role_type === 'Owner') {
        selectedRole = 'owner'
      } else {
        // If Both, go to role selection page
        setAuth(user, token, null)
        navigate('/select-role')
        toast.success('Registration successful! Please select your role.')
        setLoading(false)
        return
      }

      // Set auth and navigate to appropriate dashboard
      setAuth(user, token, selectedRole)
      navigate(`/${selectedRole}/dashboard`)
      toast.success('Registration successful!')
    } catch (error) {
      console.error('Registration error:', error)
      console.error('Error response:', error.response?.data)
      
      // Handle validation errors from backend
      if (error.response?.status === 422 && error.response?.data?.errors) {
        const backendErrors = error.response.data.errors
        setErrors(backendErrors)
        const firstError = Object.values(backendErrors).flat()[0]
        if (firstError) {
          toast.error(firstError)
        }
      } else {
        const errorMessage = error.response?.data?.message || 
          (error.response?.data?.errors 
            ? Object.values(error.response.data.errors).flat().join(', ')
            : error.message || 'Registration failed. Please try again.')
        toast.error(errorMessage)
      }
    } finally {
      setLoading(false)
    }
  }

  // Real-time validation handlers
  const handleIDNumberChange = (e) => {
    let value = e.target.value.replace(/[^\d]/g, '')
    if (value.length > 3) {
      value = value.slice(0, 3) + '-' + value.slice(3, 8)
    }
    setFormData({ ...formData, id_number: value })
    
    if (value && value.trim() !== '') {
      const validation = validateIDNumber(value)
      if (!validation.isValid) {
        setErrors({ ...errors, id_number: validation.error })
      } else {
        const newErrors = { ...errors }
        delete newErrors.id_number
        setErrors(newErrors)
      }
    } else {
      const newErrors = { ...errors }
      delete newErrors.id_number
      setErrors(newErrors)
    }
  }

  const handleFullNameChange = (e) => {
    const fullName = e.target.value
    setFormData({ ...formData, full_name: fullName })
    
    if (fullName && fullName.trim() !== '') {
      const validation = validateFullName(fullName)
      if (!validation.isValid) {
        setErrors({ ...errors, full_name: validation.error })
      } else {
        const newErrors = { ...errors }
        delete newErrors.full_name
        setErrors(newErrors)
      }
    } else {
      const newErrors = { ...errors }
      delete newErrors.full_name
      setErrors(newErrors)
    }
  }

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

  const handleContactNumberChange = (e) => {
    const contactNumber = e.target.value
    setFormData({ ...formData, contact_number: contactNumber })
    
    if (contactNumber && contactNumber.trim() !== '') {
      const validation = validateContactNumber(contactNumber)
      if (!validation.isValid) {
        setErrors({ ...errors, contact_number: validation.error })
      } else {
        const newErrors = { ...errors }
        delete newErrors.contact_number
        setErrors(newErrors)
      }
    } else {
      const newErrors = { ...errors }
      delete newErrors.contact_number
      setErrors(newErrors)
    }
  }

  const handleDepartmentChange = (e) => {
    const department = e.target.value
    setFormData({ ...formData, department })
    
    if (department && department.trim() !== '') {
      const newErrors = { ...errors }
      delete newErrors.department
      setErrors(newErrors)
    }
  }

  return (
    <div className="w-full" style={{ padding: '0' }}>
      <h2 style={{ fontSize: '22px', fontWeight: 'bold', marginBottom: '8px', color: '#1E1E1E' }}>
        Create Account
      </h2>
      <p style={{ marginBottom: '24px', fontSize: '14px', color: '#666'}}>Join BorrowMate community</p>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* First Row: ID Number and Full Name */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#1E1E1E' }}>
              <Hash size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              ID Number <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="text"
              placeholder="000-00000"
              value={formData.id_number}
              onChange={handleIDNumberChange}
              maxLength={9}
              pattern="\d{3}-\d{5}"
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: errors.id_number ? '2px solid #dc2626' : '2px solid #e5e7eb',
                fontSize: '14px',
              }}
            />
            {errors.id_number && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.id_number}</p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#1E1E1E' }}>
              <User size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              Full Name <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="text"
              placeholder="John Doe"
              value={formData.full_name}
              onChange={handleFullNameChange}
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: errors.full_name ? '2px solid #dc2626' : '2px solid #e5e7eb',
                fontSize: '14px',
              }}
            />
            {errors.full_name && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.full_name}</p>
            )}
          </div>
        </div>

        {/* Second Row: CarSU Email and Password */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#1E1E1E' }}>
              <Mail size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              CarSU Email <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="email"
              placeholder="your.email@carsu.edu.ph"
              value={formData.email}
              onChange={handleEmailChange}
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: errors.email ? '2px solid #dc2626' : '2px solid #e5e7eb',
                fontSize: '14px',
              }}
            />
            {errors.email && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.email}</p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#1E1E1E' }}>
              <Lock size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              Password <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="password"
              placeholder="Minimum 8 characters"
              value={formData.password}
              onChange={handlePasswordChange}
              minLength={8}
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: errors.password ? '2px solid #dc2626' : '2px solid #e5e7eb',
                fontSize: '14px',
              }}
            />
            {errors.password && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.password}</p>
            )}
          </div>
        </div>

        {/* Third Row: Role Type, Department, and Contact Number */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#1E1E1E' }}>
              Register As <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              value={formData.role_type}
              onChange={(e) => setFormData({ ...formData, role_type: e.target.value })}
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: '2px solid #e5e7eb',
                fontSize: '14px',
                backgroundColor: 'white',
                cursor: 'pointer',
              }}
            >
              <option value="Borrower">Borrower</option>
              <option value="Owner">Owner</option>
              <option value="Both">Both</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#1E1E1E' }}>
              <Building2 size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              Department <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <select
              value={formData.department}
              onChange={handleDepartmentChange}
              required
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: errors.department ? '2px solid #dc2626' : '2px solid #e5e7eb',
                fontSize: '14px',
                backgroundColor: 'white',
                cursor: 'pointer',
              }}
            >
              <option value="">Select Department</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            {errors.department && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.department}</p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '14px', fontWeight: '500', color: '#1E1E1E' }}>
              <Phone size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
              Contact Number
            </label>
            <input
              type="tel"
              placeholder="09XX XXX XXXX"
              value={formData.contact_number}
              onChange={handleContactNumberChange}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: errors.contact_number ? '2px solid #dc2626' : '2px solid #e5e7eb',
                fontSize: '14px',
              }}
            />
            {errors.contact_number && (
              <p style={{ marginTop: '4px', fontSize: '12px', color: '#dc2626' }}>{errors.contact_number}</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={loading}
        >
          {loading ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <div className="mt-6">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-soft">Or continue with</span>
          </div>
        </div>

        <button
          onClick={handleGoogleSignUp}
          className="mt-4 w-full btn-secondary flex items-center justify-center gap-2"
          disabled={loading}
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
          Sign up with Google
        </button>
      </div>

      <p className="mt-6 text-center text-sm text-gray-soft">
        Already have an account?{' '}
        <Link to="/login" className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}


