import { Award, TrendingUp } from 'lucide-react'

export default function TrustScore({ score = 0, reputationLevel = 'New' }) {
  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600'
    if (score >= 60) return 'text-yellow-600'
    if (score >= 40) return 'text-orange-600'
    return 'text-red-600'
  }

  const getReputationBadge = (level) => {
    const badges = {
      'New': { color: 'bg-gray-200 text-gray-700', label: 'New' },
      'Trusted': { color: 'bg-primary-light text-primary', label: 'Trusted' },
      'Elite': { color: 'bg-primary text-white', label: 'Elite' },
      'Master': { color: 'bg-primary-dark text-white', label: 'Master' },
    }
    return badges[level] || badges['New']
  }

  const badge = getReputationBadge(reputationLevel)

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-charcoal flex items-center gap-2">
          <Award className="text-primary" size={20} />
          Trust Score
        </h3>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${badge.color}`}>
          {badge.label}
        </span>
      </div>
      
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-soft">Current Score</span>
            <span className={`text-2xl font-bold ${getScoreColor(score)}`}>
              {score}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                score >= 80 ? 'bg-primary' :
                score >= 60 ? 'bg-yellow-500' :
                score >= 40 ? 'bg-orange-500' : 'bg-red-500'
              }`}
              style={{ width: `${Math.min(score, 100)}%` }}
            />
          </div>
        </div>
        
        <div className="flex items-center gap-2 text-sm text-gray-soft">
          <TrendingUp size={16} />
          <span>Earn points by returning items on time</span>
        </div>
      </div>
    </div>
  )
}


