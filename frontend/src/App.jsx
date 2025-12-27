import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import { useEffect } from 'react'
import { authAPI } from './services/api'

// Layouts
import AuthLayout from './layouts/AuthLayout'
import BorrowerLayout, { BorrowerLayoutWrapper } from './layouts/BorrowerLayout'
import OwnerLayout, { OwnerLayoutWrapper } from './layouts/OwnerLayout'

// Pages
import Home from './pages/Home'

// Auth Pages
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import RoleSelection from './pages/auth/RoleSelection'
import GoogleRoleSelection from './pages/auth/GoogleRoleSelection'
import CompleteAccount from './pages/auth/CompleteAccount'
import ForgotPassword from './pages/auth/ForgotPassword'
import VerifyOtp from './pages/auth/VerifyOtp'
import ResetPassword from './pages/auth/ResetPassword'

// Borrower Pages
import BorrowerDashboard from './pages/borrower/Dashboard'
import BrowseItems from './pages/borrower/BrowseItems'
import ItemDetails from './pages/borrower/ItemDetails'
import BorrowRequests from './pages/borrower/BorrowRequests'
import BiddingRouter from './components/BiddingRouter'
import BorrowHistory from './pages/borrower/BorrowHistory'
import BorrowerMessages from './pages/borrower/Messages'
import Payments from './pages/borrower/Payments'
import Penalties from './pages/borrower/Penalties'

// Owner Pages
import OwnerDashboard from './pages/owner/Dashboard'
import PostItem from './pages/owner/PostItem'
import ManageItems from './pages/owner/ManageItems'
import ApproveRequests from './pages/owner/ApproveRequests'
import ViewBiddings from './pages/owner/ViewBiddings'
import OwnerMessages from './pages/owner/Messages'

// Shared Pages
import CommunityBoard from './pages/shared/CommunityBoard'
import Profile from './pages/shared/Profile'
import Notifications from './pages/shared/Notifications'
import Settings from './pages/shared/Settings'

// Protected Route Component
const ProtectedRoute = ({ children, requiredRole }) => {
  const { isAuthenticated, role } = useAuthStore()
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  
  if (requiredRole && role !== requiredRole) {
    return <Navigate to={role === 'owner' ? '/owner/dashboard' : '/borrower/dashboard'} replace />
  }
  
  return children
}

// Layout Wrapper for Shared Routes
const SharedRouteWrapper = ({ children }) => {
  const { role } = useAuthStore()
  
  if (role === 'owner') {
    return <OwnerLayoutWrapper>{children}</OwnerLayoutWrapper>
  }
  
  return <BorrowerLayoutWrapper>{children}</BorrowerLayoutWrapper>
}

function App() {
  const { setAuth, isAuthenticated } = useAuthStore()

  useEffect(() => {
    // Check if user is already authenticated
    const token = localStorage.getItem('token')
    const user = localStorage.getItem('user')
    const role = localStorage.getItem('role')
    
    if (token && user && !isAuthenticated) {
      // Verify token is still valid and get fresh user data
      authAPI.me()
        .then((response) => {
          // Use fresh user data from API instead of cached localStorage data
          const freshUser = response.data
          // Preserve role from user object if available, otherwise use cached role
          const userRole = freshUser?.role_type?.toLowerCase() === 'both' ? role : 
                          freshUser?.role_type?.toLowerCase() || role
          setAuth(freshUser, token, userRole)
        })
        .catch((error) => {
          console.error('Failed to refresh user data:', error)
          localStorage.clear()
        })
    }
  }, [setAuth, isAuthenticated])

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={
        <AuthLayout>
          <Login />
        </AuthLayout>
      } />
      <Route path="/register" element={<AuthLayout><Register /></AuthLayout>} />
      <Route path="/forgot-password" element={<AuthLayout><ForgotPassword /></AuthLayout>} />
      <Route path="/verify-otp" element={<AuthLayout><VerifyOtp /></AuthLayout>} />
      <Route path="/reset-password" element={<AuthLayout><ResetPassword /></AuthLayout>} />
      <Route path="/select-role" element={<ProtectedRoute><RoleSelection /></ProtectedRoute>} />
      <Route path="/google-role-selection" element={<GoogleRoleSelection />} />
      <Route path="/complete-account" element={<ProtectedRoute><CompleteAccount /></ProtectedRoute>} />

      {/* Borrower Routes */}
      <Route
        path="/borrower"
        element={
          <ProtectedRoute requiredRole="borrower">
            <BorrowerLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/borrower/dashboard" replace />} />
        <Route path="dashboard" element={<BorrowerDashboard />} />
        <Route path="browse" element={<BrowseItems />} />
        <Route path="items/:id" element={<ItemDetails />} />
        <Route path="requests" element={<BorrowRequests />} />
        <Route path="bidding" element={<BiddingRouter />} />
        <Route path="history" element={<BorrowHistory />} />
        <Route path="payments" element={<Payments />} />
        <Route path="messages" element={<BorrowerMessages />} />
        <Route path="penalties" element={<Penalties />} />
      </Route>

      {/* Owner Routes */}
      <Route
        path="/owner"
        element={
          <ProtectedRoute requiredRole="owner">
            <OwnerLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/owner/dashboard" replace />} />
        <Route path="dashboard" element={<OwnerDashboard />} />
        <Route path="post-item" element={<PostItem />} />
        <Route path="items" element={<ManageItems />} />
        <Route path="requests" element={<ApproveRequests />} />
        <Route path="biddings" element={<ViewBiddings />} />
        <Route path="messages" element={<OwnerMessages />} />
      </Route>

      {/* Shared Routes - Wrapped in Layout based on role */}
      <Route
        path="/community"
        element={
          <ProtectedRoute>
            <SharedRouteWrapper>
              <CommunityBoard />
            </SharedRouteWrapper>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <SharedRouteWrapper>
              <Profile />
            </SharedRouteWrapper>
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <SharedRouteWrapper>
              <Notifications />
            </SharedRouteWrapper>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SharedRouteWrapper>
              <Settings />
            </SharedRouteWrapper>
          </ProtectedRoute>
        }
      />

      {/* Default redirect */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App


