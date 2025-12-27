import { useAuthStore } from '../../store/authStore'
import { AlertCircle } from 'lucide-react'

export default function Penalties() {
  const { user } = useAuthStore()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Penalties</h1>
        <p className="text-sm text-gray-soft">View your penalty history and outstanding fees</p>
      </div>

      <div className="bg-white rounded-lg p-12 text-center shadow-soft">
        <AlertCircle size={32} className="text-gray-soft mx-auto mb-4" />
        <p className="text-gray-soft text-sm">No penalties at this time</p>
      </div>
    </div>
  )
}

