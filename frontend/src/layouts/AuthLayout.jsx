import { useLocation } from 'react-router-dom'
import Logo from '../components/Logo'

export default function AuthLayout({ children }) {
  const location = useLocation()
  const isRegisterPage = location.pathname === '/register'
  
  return (
    <div 
      className="min-h-screen bg-gradient-to-br from-primary-light via-cream to-white flex items-center justify-center p-4"
      style={{ 
        minHeight: '100vh', 
        background: 'linear-gradient(to bottom right, #D9F2E6, #FCFFF9, #FFFFFF)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div 
        className="w-full" 
        style={{ 
          width: '100%', 
          maxWidth: isRegisterPage ? '750px' : '28rem' 
        }}
      >
        <div className="text-center mb-8" style={{ textAlign: 'center', marginBottom: isRegisterPage ? '20px' : '32px' }}>
          <div className="flex justify-center mb-4">
            <Logo size="default" showText={true} />
          </div>
          <p className="text-gray-soft" style={{ color: '#666', fontSize: '14px' }}>Campus Lending Platform</p>
        </div>
        <div 
          className="bg-white rounded-xl shadow-soft p-6"
          style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
            padding: isRegisterPage ? '32px' : '24px'
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}


