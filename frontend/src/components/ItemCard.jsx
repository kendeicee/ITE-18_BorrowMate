import { Link } from 'react-router-dom'
import { Package, Calendar, DollarSign, MapPin } from 'lucide-react'
import { format } from 'date-fns'

export default function ItemCard({ item, showOwner = false }) {
  const getStatusColor = (status) => {
    const colors = {
      'Available': 'bg-green-100 text-green-700',
      'Borrowed': 'bg-yellow-100 text-yellow-700',
      'Bidding': 'bg-purple-100 text-purple-700',
      'Unavailable': 'bg-red-100 text-red-700',
    }
    return colors[status] || 'bg-gray-100 text-gray-700'
  }

  return (
    <Link
      to={`/borrower/items/${item.item_id}`}
      className="card hover:scale-[1.02] transition-all duration-200 block"
    >
      <div className="relative mb-4">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.item_name}
            className="w-full h-48 object-cover rounded-lg"
          />
        ) : (
          <div className="w-full h-48 bg-primary-light rounded-lg flex items-center justify-center">
            <Package size={48} className="text-primary" />
          </div>
        )}
        <span className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
          {item.status}
        </span>
      </div>

      <h3 className="text-lg font-semibold text-charcoal mb-2 line-clamp-2">
        {item.item_name}
      </h3>

      {item.description && (
        <p className="text-sm text-gray-soft mb-4 line-clamp-2">
          {item.description}
        </p>
      )}

      <div className="space-y-2">
        {item.category && (
          <div className="flex items-center gap-2 text-sm text-gray-soft">
            <Package size={16} />
            <span>{item.category.category_name}</span>
          </div>
        )}

        {item.rental_fee && (
          <div className="flex items-center gap-2 text-sm font-medium text-primary">
            <DollarSign size={16} />
            <span>₱{parseFloat(item.rental_fee).toFixed(2)}/day</span>
          </div>
        )}

        {item.min_bid_price && (
          <div className="flex items-center gap-2 text-sm font-medium text-purple-600">
            <DollarSign size={16} />
            <span>Starting bid: ₱{parseFloat(item.min_bid_price).toFixed(2)}</span>
          </div>
        )}

        {item.duration_days && (
          <div className="flex items-center gap-2 text-sm text-gray-soft">
            <Calendar size={16} />
            <span>Max {item.duration_days} days</span>
          </div>
        )}

        {showOwner && item.owner && (
          <div className="flex items-center gap-2 text-sm text-gray-soft">
            <MapPin size={16} />
            <span>{item.owner.full_name}</span>
          </div>
        )}

        {item.date_posted && (
          <div className="text-xs text-gray-soft mt-2">
            Posted {format(new Date(item.date_posted), 'MMM d, yyyy')}
          </div>
        )}
      </div>
    </Link>
  )
}


