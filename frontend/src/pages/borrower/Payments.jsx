import { useState, useMemo, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { paymentsAPI } from '../../services/api'
import { useAuthStore } from '../../store/authStore'
import { format, startOfMonth, isWithinInterval, isAfter } from 'date-fns'
import { CreditCard, Eye, ChevronDown, X } from 'lucide-react'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import toast from 'react-hot-toast'

export default function Payments() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('All Time')
  const [selectedPayment, setSelectedPayment] = useState(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [pendingPayment, setPendingPayment] = useState(null)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('GCash')

  // Check for pending payment from sessionStorage
  useEffect(() => {
    const pending = sessionStorage.getItem('pendingPayment')
    if (pending) {
      try {
        const paymentData = JSON.parse(pending)
        setPendingPayment(paymentData)
        setShowPaymentModal(true)
      } catch (e) {
        console.error('Error parsing pending payment:', e)
        sessionStorage.removeItem('pendingPayment')
      }
    }
  }, [])

  const createPaymentMutation = useMutation({
    mutationFn: async (data) => {
      // Send as JSON since we don't have a file
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_BASE_URL}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json',
        },
        body: JSON.stringify(data),
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Payment failed')
      }
      return response.json()
    },
    onSuccess: () => {
      toast.success('Payment completed successfully!')
      sessionStorage.removeItem('pendingPayment')
      setPendingPayment(null)
      setShowPaymentModal(false)
      queryClient.invalidateQueries(['payments'])
      queryClient.invalidateQueries(['my-requests'])
      navigate('/borrower/requests')
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to process payment')
    },
  })

  const handleProcessPayment = () => {
    if (!pendingPayment) return

    const paymentData = {
      owner_id: pendingPayment.owner_id,
      item_id: pendingPayment.item_id,
      request_id: pendingPayment.request_id,
      amount: pendingPayment.amount,
      payment_method: paymentMethod,
      payment_status: 'Completed',
      date_paid: new Date().toISOString(),
    }

    createPaymentMutation.mutate(paymentData)
  }

  const { data: paymentsData, isLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: () => paymentsAPI.getAll(),
  })

  const payments = paymentsData?.data || []

  // Helper function to determine payment type
  const getPaymentType = (payment) => {
    // This is a placeholder - you may need to adjust based on your business logic
    // You could check payment amount against item rental_fee, deposit_fee, etc.
    if (payment.amount <= 500) return 'Deposit Fee'
    if (payment.amount <= 1000) return 'Rent Fee'
    if (payment.amount <= 2000) return 'Late Fee'
    return 'Damage Fee'
  }

  // Helper function to map payment status to display status
  const getDisplayStatus = (payment) => {
    if (payment.payment_status === 'Completed') return 'Successful'
    if (payment.payment_status === 'Refunded') return 'Refunded'
    if (payment.payment_status === 'Pending') {
      // Check if overdue (pending for more than 7 days)
      if (payment.date_paid) {
        const paymentDate = new Date(payment.date_paid)
        const daysDiff = (new Date() - paymentDate) / (1000 * 60 * 60 * 24)
        if (daysDiff > 7) return 'Overdue'
      }
      return 'Pending'
    }
    return payment.payment_status || 'Pending'
  }

  // Helper function to get status badge variant
  const getStatusVariant = (status) => {
    switch (status) {
      case 'Successful':
        return 'success'
      case 'Pending':
        return 'warning'
      case 'Overdue':
        return 'danger'
      case 'Refunded':
        return 'info'
      default:
        return 'default'
    }
  }

  // Calculate summary statistics
  const summaryStats = useMemo(() => {
    const totalPaid = payments
      .filter(p => p.payment_status === 'Completed')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0)

    const pending = payments
      .filter(p => p.payment_status === 'Pending')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0)

    const thisMonth = payments
      .filter(p => {
        if (p.payment_status !== 'Completed' || !p.date_paid) return false
        const paymentDate = new Date(p.date_paid)
        const monthStart = startOfMonth(new Date())
        return isWithinInterval(paymentDate, { start: monthStart, end: new Date() })
      })
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0)

    return { totalPaid, pending, thisMonth }
  }, [payments])

  // Filter payments
  const filteredPayments = useMemo(() => {
    let filtered = [...payments]

    // Filter by status
    if (statusFilter !== 'All') {
      filtered = filtered.filter(p => {
        const displayStatus = getDisplayStatus(p)
        return displayStatus === statusFilter
      })
    }

    // Filter by date
    if (dateFilter !== 'All Time') {
      const now = new Date()
      filtered = filtered.filter(p => {
        if (!p.date_paid) return false
        const paymentDate = new Date(p.date_paid)
        
        switch (dateFilter) {
          case 'This Month':
            const monthStart = startOfMonth(now)
            return isWithinInterval(paymentDate, { start: monthStart, end: now })
          case 'Last Month':
            const lastMonthStart = startOfMonth(new Date(now.getFullYear(), now.getMonth() - 1, 1))
            const lastMonthEnd = startOfMonth(now)
            return isWithinInterval(paymentDate, { start: lastMonthStart, end: lastMonthEnd })
          case 'Last 3 Months':
            const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1)
            return isAfter(paymentDate, threeMonthsAgo)
          case 'This Year':
            const yearStart = new Date(now.getFullYear(), 0, 1)
            return isAfter(paymentDate, yearStart)
          default:
            return true
        }
      })
    }

    // Sort by date (most recent first)
    return filtered.sort((a, b) => {
      const dateA = a.date_paid ? new Date(a.date_paid) : new Date(0)
      const dateB = b.date_paid ? new Date(b.date_paid) : new Date(0)
      return dateB - dateA
    })
  }, [payments, statusFilter, dateFilter])

  const handleViewDetails = (payment) => {
    setSelectedPayment(payment)
    setShowDetailsModal(true)
  }

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Payments</h1>
        <p className="text-sm text-gray-soft">Manage your payment history and pending transactions</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <p className="text-xs text-gray-soft mb-1">Total Paid</p>
          <p className="text-2xl font-bold text-green-600">
            ₱{summaryStats.totalPaid.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <p className="text-xs text-gray-soft mb-1">Pending</p>
          <p className="text-2xl font-bold text-yellow-600">
            ₱{summaryStats.pending.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
        <div className="bg-white rounded-lg p-4 shadow-soft">
          <p className="text-xs text-gray-soft mb-1">This Month</p>
          <p className="text-2xl font-bold text-blue-600">
            ₱{summaryStats.thisMonth.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
      </div>

      {/* Manage Payment Methods Link */}
      <div>
        <button className="text-primary hover:underline font-medium flex items-center gap-2">
          <CreditCard size={16} />
          Manage Payment Methods
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <span className="text-sm font-medium text-charcoal">Filters:</span>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-soft">Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary bg-white text-charcoal"
          >
            <option value="All">All</option>
            <option value="Successful">Successful</option>
            <option value="Pending">Pending</option>
            <option value="Overdue">Overdue</option>
            <option value="Refunded">Refunded</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-soft">Date:</label>
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary bg-white text-charcoal"
          >
            <option value="All Time">All Time</option>
            <option value="This Month">This Month</option>
            <option value="Last Month">Last Month</option>
            <option value="Last 3 Months">Last 3 Months</option>
            <option value="This Year">This Year</option>
          </select>
        </div>
      </div>

      {/* Payment History Table */}
      <div className="bg-white rounded-lg shadow-soft overflow-hidden">
        <div className="px-4 py-3 border-b-2 border-gray-200">
          <h2 className="text-lg font-semibold text-charcoal">Payment History</h2>
        </div>
        
        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-gray-soft">Loading payments...</p>
          </div>
        ) : filteredPayments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-soft uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-soft uppercase tracking-wider">Item</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-soft uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-soft uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-soft uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-soft uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredPayments.map((payment) => {
                  const displayStatus = getDisplayStatus(payment)
                  const paymentType = getPaymentType(payment)
                  const paymentDate = payment.date_paid ? format(new Date(payment.date_paid), 'MMM d, yyyy') : 'N/A'
                  
                  return (
                    <tr key={payment.payment_id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-charcoal">
                        {paymentType}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-charcoal">
                        {payment.item?.item_name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-soft">
                        {paymentDate}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-charcoal">
                        ₱{parseFloat(payment.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant={getStatusVariant(displayStatus)}>
                          {displayStatus}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleViewDetails(payment)}
                          className="bg-primary hover:bg-primary-dark"
                        >
                          <Eye size={14} className="mr-1" />
                          View Details
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12">
            <CreditCard className="mx-auto mb-4 text-gray-400" size={32} />
            <p className="text-gray-soft text-sm">No payments found</p>
            <p className="text-gray-soft text-xs mt-2">
              {statusFilter !== 'All' || dateFilter !== 'All Time' 
                ? 'Try adjusting your filters'
                : 'Your payment history will appear here'}
            </p>
          </div>
        )}
      </div>

      {/* Pending Payment Modal */}
      <Modal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false)
          sessionStorage.removeItem('pendingPayment')
          setPendingPayment(null)
        }}
        title="Complete Payment"
      >
        {pendingPayment && (
          <div className="space-y-4">
            <div className="bg-primary-light p-4 rounded-lg">
              <h3 className="font-semibold text-charcoal mb-2">{pendingPayment.item_name}</h3>
              <p className="text-2xl font-bold text-primary">
                ₱{parseFloat(pendingPayment.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-primary"
              >
                <option value="GCash">GCash</option>
                <option value="Cash on Pick-up">Cash on Pick-up</option>
              </select>
            </div>

            {paymentMethod === 'GCash' && pendingPayment?.owner_gcash && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm font-medium text-charcoal mb-1">Send payment to:</p>
                <p className="text-lg font-bold text-primary">{pendingPayment.owner_gcash}</p>
                <p className="text-xs text-gray-soft mt-2">
                  Please send the exact amount and keep your receipt for verification.
                </p>
              </div>
            )}

            {paymentMethod === 'GCash' && !pendingPayment?.owner_gcash && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-sm text-yellow-800">
                  ⚠️ Owner has not provided a GCash number. Please contact them directly or choose "Cash on Pick-up".
                </p>
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setShowPaymentModal(false)
                  sessionStorage.removeItem('pendingPayment')
                  setPendingPayment(null)
                }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleProcessPayment}
                disabled={createPaymentMutation.isLoading}
                className="flex-1"
              >
                {createPaymentMutation.isLoading ? 'Processing...' : 'Complete Payment'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Payment Details Modal */}
      <Modal
        isOpen={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Payment Details"
      >
        {selectedPayment && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-soft mb-1">Type</p>
                <p className="text-base font-medium text-charcoal">{getPaymentType(selectedPayment)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-soft mb-1">Item</p>
                <p className="text-base font-medium text-charcoal">{selectedPayment.item?.item_name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-soft mb-1">Date</p>
                <p className="text-base font-medium text-charcoal">
                  {selectedPayment.date_paid ? format(new Date(selectedPayment.date_paid), 'MMM d, yyyy') : 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-soft mb-1">Amount</p>
                <p className="text-base font-medium text-charcoal">
                  ₱{parseFloat(selectedPayment.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-soft mb-1">Status</p>
                <Badge variant={getStatusVariant(getDisplayStatus(selectedPayment))}>
                  {getDisplayStatus(selectedPayment)}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-gray-soft mb-1">Payment Method</p>
                <p className="text-base font-medium text-charcoal">{selectedPayment.payment_method || 'N/A'}</p>
              </div>
            </div>
            {selectedPayment.item?.description && (
              <div>
                <p className="text-sm text-gray-soft mb-1">Item Description</p>
                <p className="text-base text-charcoal">{selectedPayment.item.description}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
