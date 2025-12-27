import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { authAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Hash, Building2, Phone, AlertCircle } from 'lucide-react'

export default function CompleteAccount() {
  const navigate = useNavigate()
  const { user, updateUser } = useAuthStore()
  const [formData, setFormData] = useState({
    id_number: '',
    department: '',
    contact_number: '',
  })
  const [loading, setLoading] = useState(false)

  const departments = [
    'College of Engineering and GeoSciences (CEGS)',
    'College of Education (CED)',
    'College of Computing and Information Sciences (CCIS)',
    'College of Forestry and Environmental Sciences (COFES)',
    'College of Agriculture and Agri-Industries (CAA)',
    'College of Mathematics and Natural Sciences (CMNS)',
    'College of Humanities and Social Sciences (CHASS)',
  ]

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Validate ID number format (000-00000)
      const idNumberPattern = /^\d{3}-\d{5}$/
      if (!idNumberPattern.test(formData.id_number)) {
        toast.error('ID Number must be in the format: 000-00000 (e.g., 202-12345)')
        setLoading(false)
        return
      }

      if (!formData.department) {
        toast.error('Please select a department')
        setLoading(false)
        return
      }

      console.log('Submitting complete account:', formData)
      const response = await authAPI.completeAccount(formData)
      console.log('Complete account response:', response.data)
      
      if (response.data && response.data.user) {
        updateUser(response.data.user)
        toast.success('Account completed successfully!')
        
        // Navigate based on role
        const roleType = response.data.user.role_type || user?.role_type
        if (roleType === 'Both') {
          navigate('/select-role')
        } else {
          const role = roleType?.toLowerCase() || 'borrower'
          navigate(`/${role}/dashboard`)
        }
      } else {
        toast.error('Invalid response from server')
      }
    } catch (error) {
      console.error('Complete account error:', error)
      console.error('Error response:', error.response?.data)
      const errorMessage = error.response?.data?.message || 
        (error.response?.data?.errors 
          ? Object.values(error.response.data.errors).flat().join(', ')
          : error.message || 'Failed to complete account. Please try again.')
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-light via-cream to-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-lg p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-yellow-100 rounded-full mb-4">
            <AlertCircle className="w-8 h-8 text-yellow-600" />
          </div>
          <h2 className="text-2xl font-bold text-charcoal mb-2">Complete Your Account</h2>
          <p className="text-gray-soft text-sm">
            Your account is incomplete. Please provide the following information to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-2 text-sm font-medium text-charcoal">
              <Hash size={14} className="inline mr-1" />
              ID Number <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              placeholder="000-00000"
              value={formData.id_number}
              onChange={(e) => {
                let value = e.target.value.replace(/[^\d]/g, '')
                if (value.length > 3) {
                  value = value.slice(0, 3) + '-' + value.slice(3, 8)
                }
                setFormData({ ...formData, id_number: value })
              }}
              maxLength={9}
              required
              className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-charcoal">
              <Building2 size={14} className="inline mr-1" />
              Department <span className="text-red-600">*</span>
            </label>
            <select
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              required
              className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary bg-white"
            >
              <option value="">Select Department</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-charcoal">
              <Phone size={14} className="inline mr-1" />
              Contact Number
            </label>
            <input
              type="tel"
              placeholder="09XX XXX XXXX"
              value={formData.contact_number}
              onChange={(e) => setFormData({ ...formData, contact_number: e.target.value })}
              className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-white py-2 px-4 rounded-lg font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Completing...' : 'Complete Account'}
          </button>
        </form>
      </div>
    </div>
  )
}

