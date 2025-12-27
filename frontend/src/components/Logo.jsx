import { Link, useLocation } from 'react-router-dom'
import { useState } from 'react'

export default function Logo({ size = 'default', showText = true, className = '', linkToHome = true }) {
  const location = useLocation()
  const [imageError, setImageError] = useState(false)
  
  const sizes = {
    small: { icon: 24, text: 'text-xl' },
    default: { icon: 32, text: 'text-2xl' },
    large: { icon: 48, text: 'text-4xl' },
  }

  const currentSize = sizes[size] || sizes.default

  // SVG Logo (fallback/placeholder)
  const SVGLogo = (
    <svg
      width={currentSize.icon}
      height={currentSize.icon}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="50" cy="50" r="45" fill="#1AAA55" />
      <path
        d="M30 50 L45 65 L70 35"
        stroke="white"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )

  const LogoContent = (
    <div className={`flex items-center gap-2 ${className}`} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div className="relative" style={{ position: 'relative' }}>
        {!imageError ? (
          <img 
            src="/logo.png" 
            alt="BorrowMate Logo" 
            style={{ 
              height: `${currentSize.icon}px`, 
              width: 'auto',
              display: 'block'
            }}
            onError={() => setImageError(true)}
          />
        ) : (
          SVGLogo
        )}
      </div>
      {showText && (
        <span 
          className={`font-bold ${currentSize.text}`} 
          style={{ 
            color: className.includes('text-white') ? 'white' : '#1AAA55',
            fontWeight: 'bold'
          }}
        >
          BorrowMate
        </span>
      )}
    </div>
  )

  // Don't make it a link on homepage or auth pages, or if linkToHome is false
  const isPublicPage = location.pathname === '/' || location.pathname === '/login' || location.pathname === '/register'
  
  if (!linkToHome || isPublicPage) {
    return LogoContent
  }

  return <Link to="/" style={{ textDecoration: 'none' }}>{LogoContent}</Link>
}

