import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import './index.css'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnMount: true,
      refetchOnReconnect: true,
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes - data is fresh for 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes - cache time (formerly cacheTime)
      // Prevent duplicate requests
      networkMode: 'online',
    },
  },
})

// Always wrap with GoogleOAuthProvider (even with empty client ID) to prevent hook errors
// Components will check for client ID before using Google OAuth
const AppWrapper = (
  <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID || 'dummy-client-id'}>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#FCFFF9',
              color: '#1E1E1E',
              borderRadius: '12px',
              border: '1px solid #D9F2E6',
            },
            success: {
              iconTheme: {
                primary: '#1AAA55',
                secondary: '#FCFFF9',
              },
            },
            error: {
              iconTheme: {
                primary: '#dc2626',
                secondary: '#FCFFF9',
              },
            },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  </GoogleOAuthProvider>
)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {AppWrapper}
  </React.StrictMode>,
)


