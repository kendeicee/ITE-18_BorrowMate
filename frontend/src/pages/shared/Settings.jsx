import { useAuthStore } from '../../store/authStore'
import { Settings as SettingsIcon } from 'lucide-react'

export default function Settings() {
  const { user } = useAuthStore()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal mb-2">Settings</h1>
        <p className="text-sm text-gray-soft">Manage your account settings and preferences</p>
      </div>

      <div className="bg-white rounded-lg p-12 text-center shadow-soft">
        <SettingsIcon size={32} className="text-gray-soft mx-auto mb-4" />
        <p className="text-gray-soft text-sm">Settings feature coming soon</p>
      </div>
    </div>
  )
}

