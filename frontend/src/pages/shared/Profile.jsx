import { useState, useRef, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { borrowersAPI, ownersAPI, authAPI } from '../../services/api'
import axios from 'axios'
import toast from 'react-hot-toast'
import { 
  User, 
  Mail, 
  Hash, 
  Building2, 
  Phone, 
  Shield, 
  Edit2, 
  Save, 
  X, 
  Lock,
  Calendar,
  Award,
  Star,
  TrendingUp,
  RotateCw,
  Trash2,
  Camera,
  DollarSign
} from 'lucide-react'
import { format } from 'date-fns'

export default function Profile() {
  const { user, role, updateUser, setRole } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const fileInputRef = useRef(null)
  
  const [isEditing, setIsEditing] = useState(false)
  const [isEditingProfilePicture, setIsEditingProfilePicture] = useState(false)
  const [selectedProfilePicture, setSelectedProfilePicture] = useState(null)
  const [profilePicturePreview, setProfilePicturePreview] = useState(null)
  
  const departments = [
    'College of Engineering and GeoSciences (CEGS)',
    'College of Education (CED)',
    'College of Computing and Information Sciences (CCIS)',
    'College of Forestry and Environmental Sciences (COFES)',
    'College of Agriculture and Agri-Industries (CAA)',
    'College of Mathematics and Natural Sciences (CMNS)',
    'College of Humanities and Social Sciences (CHASS)',
  ]

  const [formData, setFormData] = useState({
    id_number: user?.id_number || '',
    full_name: user?.full_name || '',
    department: user?.department || '',
    contact_number: user?.contact_number || '',
    gcash_number: user?.gcash_number || '',
  })

  // Change password state
  const [showChangePasswordForm, setShowChangePasswordForm] = useState(false)
  const [changePasswordData, setChangePasswordData] = useState({
    current_password: '',
    new_password: '',
    new_password_confirmation: '',
  })

  // Delete account state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const isAccountComplete = user?.id_number && user?.department
  const memberSince = user?.date_registered ? format(new Date(user.date_registered), 'MMMM yyyy') : 'January 2025'
  
  // Calculate scores based on role
  const trustScore = user?.trust_score ?? 0
  
  // For owners: use average_rating, total_ratings_count, lending_history_score
  // For borrowers: use trust_score (converted to rating), total_borrows_count, borrowing_history_score
  const rating = role === 'owner' 
    ? parseFloat((user?.average_rating ?? 0).toFixed(1))
    : (user?.trust_score ? parseFloat((user.trust_score / 100 * 5).toFixed(1)) : 0)
  
  const completedTransactions = role === 'owner'
    ? (user?.total_ratings_count ?? 0)
    : (user?.total_borrows_count ?? 0)
  
  const reliability = role === 'owner'
    ? (user?.lending_history_score ?? 0)
    : (user?.borrowing_history_score ?? 0)

  // Get profile image based on current role - each role can have its own profile image
  const profileImage = user?.profile_image || 
    `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.full_name || 'User')}&background=1AAA55&color=fff&size=128`
  
  // Fetch latest user data when component mounts to ensure scores are up-to-date
  useEffect(() => {
    const fetchLatestUserData = async () => {
      try {
        const response = await authAPI.me()
        if (response.data) {
          updateUser(response.data)
        }
      } catch (error) {
        console.warn('Failed to fetch latest user data:', error)
      }
    }
    
    // Only fetch if we have a user
    if (user) {
      fetchLatestUserData()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Run once on mount - updateUser is stable from zustand store
  
  // Debug: Log profile image URL
  useEffect(() => {
    if (user?.profile_image) {
      console.log('Profile image URL:', user.profile_image)
    }
  }, [user?.profile_image])

  const handleProfilePictureChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB')
        return
      }
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file')
        return
      }
      setSelectedProfilePicture(file)
      setProfilePicturePreview(URL.createObjectURL(file))
      setIsEditingProfilePicture(true)
    }
  }

  const handleSaveProfilePicture = async () => {
    if (!selectedProfilePicture) return

    try {
      const formDataObj = new FormData()
      formDataObj.append('profile_image', selectedProfilePicture)
      
      const userId = user?.borrower_id || user?.owner_id
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
      const token = localStorage.getItem('token')
      
      const endpoint = role === 'owner' ? 'owners' : 'borrowers'
      const uploadUrl = `${API_BASE_URL}/${endpoint}/${userId}/upload-profile-image`
      
      const response = await axios.post(
        uploadUrl,
        formDataObj,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json',
            // Don't set Content-Type - let axios set it automatically with boundary for FormData
          },
        }
      )
      
      // Update user with response data
      updateUser(response.data)
      
      // Also refresh user data from API to ensure we have the latest
      try {
        const meResponse = await authAPI.me()
        if (meResponse.data) {
          updateUser(meResponse.data)
        }
      } catch (err) {
        console.warn('Failed to refresh user data after upload:', err)
      }
      
      toast.success('Profile picture updated successfully')
      
      setIsEditingProfilePicture(false)
      setSelectedProfilePicture(null)
      setProfilePicturePreview(null)
      
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      
      queryClient.invalidateQueries([role === 'owner' ? 'owners' : 'borrowers'])
    } catch (error) {
      console.error('Profile picture upload error:', error)
      toast.error(error.response?.data?.message || error.response?.data?.errors?.profile_image?.[0] || 'Failed to update profile picture')
    }
  }

  const handleCancelProfilePicture = () => {
    setSelectedProfilePicture(null)
    setProfilePicturePreview(null)
    setIsEditingProfilePicture(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const updateMutation = useMutation({
    mutationFn: (data) => {
      const endpoint = role === 'owner' ? 'owners' : 'borrowers'
      const api = role === 'owner' ? ownersAPI : borrowersAPI
      return api.update(user?.borrower_id || user?.owner_id, data)
    },
    onSuccess: (response) => {
      toast.success('Profile updated successfully')
      updateUser(response.data)
      setIsEditing(false)
      queryClient.invalidateQueries([role === 'owner' ? 'owners' : 'borrowers'])
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update profile')
    },
  })

  const changePasswordMutation = useMutation({
    mutationFn: (data) => authAPI.changePassword(data),
    onSuccess: () => {
      toast.success('Password changed successfully!')
      setChangePasswordData({ 
        current_password: '', 
        new_password: '', 
        new_password_confirmation: '' 
      })
      setShowChangePasswordForm(false)
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to change password')
    },
  })

  const deleteAccountMutation = useMutation({
    mutationFn: () => {
      const api = role === 'owner' ? ownersAPI : borrowersAPI
      return api.delete(user?.borrower_id || user?.owner_id)
    },
    onSuccess: () => {
      toast.success('Account deleted successfully')
      localStorage.clear()
      navigate('/login')
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to delete account')
    },
  })

  const handleChangePassword = (e) => {
    e.preventDefault()
    
    if (!changePasswordData.current_password) {
      toast.error('Please enter your current password')
      return
    }
    
    if (changePasswordData.new_password.length < 8) {
      toast.error('New password must be at least 8 characters long')
      return
    }
    
    if (changePasswordData.new_password !== changePasswordData.new_password_confirmation) {
      toast.error('New passwords do not match')
      return
    }
    
    if (changePasswordData.current_password === changePasswordData.new_password) {
      toast.error('New password must be different from current password')
      return
    }
    
    changePasswordMutation.mutate({
      current_password: changePasswordData.current_password,
      password: changePasswordData.new_password,
      password_confirmation: changePasswordData.new_password_confirmation,
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    
    if (!isAccountComplete && (formData.id_number || formData.department)) {
      try {
        if (formData.id_number) {
          const idNumberPattern = /^\d{3}-\d{5}$/
          if (!idNumberPattern.test(formData.id_number)) {
            toast.error('ID Number must be in the format: 000-00000 (e.g., 202-12345)')
            return
          }
        }
        
        if (formData.id_number && formData.department) {
          const response = await authAPI.completeAccount({
            id_number: formData.id_number,
            department: formData.department,
            contact_number: formData.contact_number || null,
          })
          updateUser(response.data.user)
          toast.success('Account completed successfully!')
          setIsEditing(false)
          return
        } else {
          toast.error('Please provide both ID Number and Department to complete your account')
          return
        }
      } catch (error) {
        console.error('Complete account error:', error)
        toast.error(error.response?.data?.message || 'Failed to complete account')
        return
      }
    }
    
    updateMutation.mutate(formData)
  }

  const handleCancel = () => {
    setFormData({
      id_number: user?.id_number || '',
      full_name: user?.full_name || '',
      department: user?.department || '',
      contact_number: user?.contact_number || '',
      gcash_number: user?.gcash_number || '',
    })
    setIsEditing(false)
    // Also cancel profile picture editing if active
    if (isEditingProfilePicture) {
      handleCancelProfilePicture()
    }
  }

  const handleRoleSwitch = (newRole) => {
    setRole(newRole)
    toast.success(`Switched to ${newRole === 'owner' ? 'Owner' : 'Borrower'} mode`)
    navigate(newRole === 'owner' ? '/owner/dashboard' : '/borrower/dashboard')
  }

  const handleDeleteAccount = () => {
    if (showDeleteConfirm) {
      deleteAccountMutation.mutate()
    } else {
      setShowDeleteConfirm(true)
    }
  }

  return (
    <div className="space-y-6">
      {/* User Profile Information Section */}
      <div className="bg-white rounded-lg shadow-soft p-6">
        <div className="flex items-start gap-6 mb-6">
          {/* Profile Picture */}
          <div className="relative">
            <div className="w-24 h-24 rounded-full overflow-hidden bg-primary-light flex items-center justify-center">
              <img
                key={user?.profile_image}
                src={profilePicturePreview || profileImage}
                alt={user?.full_name || 'Profile'}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.full_name || 'User')}&background=1AAA55&color=fff&size=128`
                }}
              />
            </div>
            {isEditing && (
              !isEditingProfilePicture ? (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white hover:bg-primary-dark transition-colors shadow-lg"
                >
                  <Camera size={16} />
                </button>
              ) : (
                <div className="absolute bottom-0 right-0 flex gap-1">
                  <button
                    onClick={handleSaveProfilePicture}
                    className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white hover:bg-primary-dark transition-colors shadow-lg"
                  >
                    <Save size={14} />
                  </button>
                  <button
                    onClick={handleCancelProfilePicture}
                    className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center text-white hover:bg-red-600 transition-colors shadow-lg"
                  >
                    <X size={14} />
                  </button>
                </div>
              )
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleProfilePictureChange}
              className="hidden"
            />
          </div>

          {/* User Info */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-xl font-bold text-charcoal">{user?.full_name || 'User'}</h1>
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
                >
                  <Edit2 size={16} />
                  <span>Edit</span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={handleCancel}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <X size={16} />
                  </button>
                  <button
                    onClick={handleSave}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
                    disabled={updateMutation.isLoading}
                  >
                    <Save size={16} />
                    <span>Save</span>
                  </button>
                </div>
              )}
            </div>

            {/* Email */}
            <div className="flex items-center gap-2 mb-3">
              <Mail size={16} className="text-primary" />
              <span className="text-charcoal">{user?.email || ''}</span>
            </div>

            {/* User Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                  <Hash size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-xs text-gray-soft">ID Number</p>
                  {isEditing && !user?.id_number ? (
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
                      className="text-sm font-medium text-charcoal border-b-2 border-gray-200 focus:border-primary focus:outline-none"
                    />
                  ) : (
                    <p className="text-sm font-medium text-charcoal">{user?.id_number || 'Not set'}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                  <Building2 size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-xs text-gray-soft">Department</p>
                  {isEditing ? (
                    <select
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="text-sm font-medium text-charcoal border-b-2 border-gray-200 focus:border-primary focus:outline-none bg-transparent"
                    >
                      <option value="">Select Department</option>
                      {departments.map((dept) => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-sm font-medium text-charcoal">{user?.department || 'Not set'}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                  <Phone size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-xs text-gray-soft">Contact Number</p>
                  {isEditing ? (
                    <input
                      type="text"
                      value={formData.contact_number}
                      onChange={(e) => setFormData({ ...formData, contact_number: e.target.value })}
                      placeholder="09XXXXXXXXX"
                      className="text-sm font-medium text-charcoal border-b-2 border-gray-200 focus:border-primary focus:outline-none"
                    />
                  ) : (
                    <p className="text-sm font-medium text-charcoal">{user?.contact_number || 'Not set'}</p>
                  )}
                </div>
              </div>

              {role === 'owner' && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                    <DollarSign size={18} className="text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-soft">GCash Number</p>
                    {isEditing ? (
                      <input
                        type="text"
                        value={formData.gcash_number}
                        onChange={(e) => setFormData({ ...formData, gcash_number: e.target.value })}
                        placeholder="09XXXXXXXXX"
                        className="text-sm font-medium text-charcoal border-b-2 border-gray-200 focus:border-primary focus:outline-none"
                      />
                    ) : (
                      <p className="text-sm font-medium text-charcoal">{user?.gcash_number || 'Not set'}</p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
                  <Calendar size={18} className="text-primary" />
                </div>
                <div>
                  <p className="text-xs text-gray-soft">Member Since</p>
                  <p className="text-sm font-medium text-charcoal">{memberSince}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Trust Score Section */}
      <div className="bg-white rounded-lg shadow-soft p-4">
        <div className="flex items-center gap-2 mb-4">
          <Shield size={18} className="text-primary" />
          <h2 className="text-lg font-semibold text-charcoal">Trust Score</h2>
        </div>

        <div className="flex items-start gap-6 mb-6">
          <div className="flex-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-soft">Overall Score</span>
              <span className="text-2xl font-bold text-primary">{trustScore} out of 100</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 mb-6">
              <div
                className="h-full bg-primary transition-all duration-500"
                style={{ width: `${Math.min(trustScore, 100)}%` }}
              />
            </div>
            <p className="text-sm text-gray-soft">
              Your trust score is calculated based on your transaction history, ratings from other users, on-time returns, and overall reliability. Maintain a high score to unlock premium features and gain more trust from the community.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-6 border-t border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
              <Star size={18} className="text-primary fill-primary" />
            </div>
            <div>
              <p className="text-xs text-gray-soft">Rating</p>
              <p className="text-lg font-bold text-charcoal">{rating}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-light flex items-center justify-center">
              <TrendingUp size={18} className="text-primary" />
            </div>
            <div>
              <p className="text-xs text-gray-soft">Completed</p>
              <p className="text-lg font-bold text-charcoal">{completedTransactions}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
              <Award size={18} className="text-yellow-600" />
            </div>
            <div>
              <p className="text-xs text-gray-soft">Reliability</p>
              <p className="text-lg font-bold text-charcoal">{reliability}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Role Switching Section */}
      {user?.role_type === 'Both' && (
        <div className="bg-white rounded-lg shadow-soft p-4">
          <div className="flex items-center gap-2 mb-4">
            <RotateCw size={18} className="text-primary" />
            <h2 className="text-lg font-semibold text-charcoal">Role Switching</h2>
          </div>
          <p className="text-sm text-gray-soft mb-6">
            You have access to both Borrower and Owner features. Switch between roles to access different dashboards and functionalities.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div 
              className={`p-5 rounded-lg border-2 cursor-pointer transition-all ${
                role === 'borrower' 
                  ? 'border-primary bg-primary-light' 
                  : 'border-gray-200 bg-white hover:border-primary-light'
              }`}
              onClick={() => handleRoleSwitch('borrower')}
            >
              <h3 className="text-lg font-semibold text-charcoal mb-2">Borrower Mode</h3>
              <p className="text-sm text-gray-soft mb-4">
                Browse and borrow items from other students, participate in bidding, and manage your requests.
              </p>
              {role === 'borrower' && (
                <span className="inline-block px-3 py-1 bg-primary text-white text-xs font-medium rounded-full">
                  Active
                </span>
              )}
            </div>
            <div 
              className={`p-5 rounded-lg border-2 cursor-pointer transition-all ${
                role === 'owner' 
                  ? 'border-primary bg-primary-light' 
                  : 'border-gray-200 bg-white hover:border-primary-light'
              }`}
              onClick={() => handleRoleSwitch('owner')}
            >
              <h3 className="text-lg font-semibold text-charcoal mb-2">Owner Mode</h3>
              <p className="text-sm text-gray-soft mb-4">
                List your items for lending, manage borrow requests, track earnings, and handle biddings.
              </p>
              {role === 'owner' && (
                <span className="inline-block px-3 py-1 bg-primary text-white text-xs font-medium rounded-full">
                  Active
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Account Security Section */}
      <div className="bg-white rounded-lg shadow-soft p-4">
        <div className="flex items-center gap-2 mb-4">
          <Lock size={18} className="text-primary" />
          <h2 className="text-lg font-semibold text-charcoal">Account Security</h2>
        </div>

        <div className="space-y-4">
          {/* Email Verification */}
          <div className="flex items-center justify-between py-4 border-b border-gray-200">
            <div>
              <p className="text-sm font-medium text-charcoal">
                Your @carsu.edu.ph email is verified.
              </p>
            </div>
            <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-medium rounded-full">
              Verified
            </span>
          </div>

          {/* ID Verification */}
          <div className="flex items-center justify-between py-4 border-b border-gray-200">
            <div>
              <p className="text-sm font-medium text-charcoal">
                Your school ID has been verified.
              </p>
            </div>
            <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-medium rounded-full">
              Verified
            </span>
          </div>

          {/* Password */}
          <div className="flex items-center justify-between py-4">
            <div>
              <p className="text-sm font-medium text-charcoal">
                Last changed 2 weeks ago.
              </p>
            </div>
            {!showChangePasswordForm ? (
              <button
                onClick={() => setShowChangePasswordForm(true)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
              >
                <Lock size={16} />
                <span>Change Password</span>
              </button>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-3 w-full max-w-md ml-auto">
                <input
                  type="password"
                  value={changePasswordData.current_password}
                  onChange={(e) => setChangePasswordData({ ...changePasswordData, current_password: e.target.value })}
                  placeholder="Current Password"
                  className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                  required
                />
                <input
                  type="password"
                  value={changePasswordData.new_password}
                  onChange={(e) => setChangePasswordData({ ...changePasswordData, new_password: e.target.value })}
                  placeholder="New Password"
                  className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                  required
                />
                <input
                  type="password"
                  value={changePasswordData.new_password_confirmation}
                  onChange={(e) => setChangePasswordData({ ...changePasswordData, new_password_confirmation: e.target.value })}
                  placeholder="Confirm New Password"
                  className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
                  required
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowChangePasswordForm(false)
                      setChangePasswordData({ current_password: '', new_password: '', new_password_confirmation: '' })
                    }}
                    className="px-4 py-2 border-2 border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
                    disabled={changePasswordMutation.isLoading}
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-white rounded-lg shadow-soft p-4 border-2 border-red-200">
        <h2 className="text-lg font-semibold text-red-600 mb-4">Danger Zone</h2>
        <p className="text-sm text-gray-soft mb-4">
          Once you delete your account, there is no going back. Please be certain.
        </p>
        {showDeleteConfirm ? (
          <div className="flex items-center gap-4">
            <p className="text-sm font-medium text-charcoal">Are you sure you want to delete your account?</p>
            <button
              onClick={() => setShowDeleteConfirm(false)}
              className="px-4 py-2 border-2 border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteAccount}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              disabled={deleteAccountMutation.isLoading}
            >
              <Trash2 size={16} />
              <span>Confirm Delete</span>
            </button>
          </div>
        ) : (
          <button
            onClick={handleDeleteAccount}
            className="flex items-center gap-2 px-4 py-2 border-2 border-red-600 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
          >
            <Trash2 size={16} />
            <span>Delete Account</span>
          </button>
        )}
      </div>
    </div>
  )
}
