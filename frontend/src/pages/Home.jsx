import { Link } from 'react-router-dom'
import { 
  Package, 
  Users, 
  Shield, 
  TrendingUp, 
  Clock, 
  Star,
  ArrowRight,
  CheckCircle,
  Sparkles
} from 'lucide-react'
import Logo from '../components/Logo'

export default function Home() {
  const features = [
    {
      icon: <Package className="w-8 h-8" />,
      title: 'Smart Recommendations',
      description: 'AI-powered suggestions based on your department and borrowing history'
    },
    {
      icon: <Shield className="w-8 h-8" />,
      title: 'Trust & Safety',
      description: 'Reputation system ensures reliable lending and borrowing experiences'
    },
    {
      icon: <TrendingUp className="w-8 h-8" />,
      title: 'Trending Items',
      description: 'Discover popular items trending in your campus community'
    },
    {
      icon: <Clock className="w-8 h-8" />,
      title: 'Easy Management',
      description: 'Track your borrows, returns, and requests all in one place'
    },
    {
      icon: <Users className="w-8 h-8" />,
      title: 'Community Driven',
      description: 'Connect with fellow students and build a sharing economy'
    },
    {
      icon: <Star className="w-8 h-8" />,
      title: 'Rating System',
      description: 'Rate and review to help others make informed decisions'
    }
  ]

  const steps = [
    {
      number: '1',
      title: 'Sign Up',
      description: 'Create your account with your CarSU email'
    },
    {
      number: '2',
      title: 'Browse Items',
      description: 'Explore available items or post your own'
    },
    {
      number: '3',
      title: 'Request & Borrow',
      description: 'Request items and connect with owners'
    },
    {
      number: '4',
      title: 'Return & Rate',
      description: 'Return items on time and rate your experience'
    }
  ]

  const stats = [
    { number: '500+', label: 'Active Users' },
    { number: '1,200+', label: 'Items Available' },
    { number: '3,500+', label: 'Successful Borrows' },
    { number: '98%', label: 'Satisfaction Rate' }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-light via-cream to-white">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent"></div>
        <div className="container mx-auto px-4 py-20 md:py-32">
          <div className="max-w-4xl mx-auto text-center">
            {/* Logo */}
            <div className="flex justify-center mb-8">
              <Logo size="large" showText={true} />
            </div>
            
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-full mb-6 shadow-soft">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-charcoal">Campus Exclusive Lending Platform</span>
            </div>
            
            <h1 className="text-5xl md:text-7xl font-bold text-charcoal mb-6 leading-tight">
              Share. Borrow.{' '}
              <span className="text-primary relative">
                Connect.
                <span className="absolute -bottom-2 left-0 right-0 h-3 bg-primary/20 -z-10 rounded-full"></span>
              </span>
            </h1>
            
            <p className="text-xl md:text-2xl text-gray-soft mb-8 max-w-2xl mx-auto">
              BorrowMate - Your trusted campus community for sharing and borrowing items. 
              Connect with fellow CarSU students and build a sustainable sharing economy.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Link
                to="/register"
                className="btn-primary px-8 py-4 text-lg font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center gap-2"
                style={{
                  backgroundColor: '#1AAA55',
                  color: 'white',
                  padding: '16px 32px',
                  borderRadius: '12px',
                  boxShadow: '0 10px 25px rgba(26, 170, 85, 0.3)',
                }}
              >
                Get Started
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                to="/login"
                className="px-8 py-4 text-lg font-semibold rounded-xl border-2 border-primary text-primary hover:bg-primary hover:text-white transition-all duration-300"
                style={{
                  padding: '16px 32px',
                  borderRadius: '12px',
                  border: '2px solid #1AAA55',
                  color: '#1AAA55',
                }}
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-white/50 backdrop-blur-sm py-12 border-y border-primary/10">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-5xl mx-auto">
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-4xl md:text-5xl font-bold text-primary mb-2">{stat.number}</div>
                <div className="text-sm md:text-base text-gray-soft">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="container mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold text-charcoal mb-4">
            Why Choose <span className="text-primary">BorrowMate?</span>
          </h2>
          <p className="text-lg text-gray-soft max-w-2xl mx-auto">
            Everything you need for a seamless campus lending experience
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {features.map((feature, index) => (
            <div
              key={index}
              className="bg-white rounded-2xl p-6 shadow-soft hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1"
              style={{
                borderRadius: '16px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                padding: '24px',
              }}
            >
              <div className="w-16 h-16 bg-primary-light rounded-xl flex items-center justify-center text-primary mb-4" style={{ backgroundColor: '#D9F2E6', borderRadius: '12px' }}>
                {feature.icon}
              </div>
              <h3 className="text-xl font-bold text-charcoal mb-2">{feature.title}</h3>
              <p className="text-gray-soft">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* How It Works Section */}
      <div className="bg-gradient-to-br from-primary-light/50 to-cream/50 py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold text-charcoal mb-4">
              How It <span className="text-primary">Works</span>
            </h2>
            <p className="text-lg text-gray-soft max-w-2xl mx-auto">
              Get started in just a few simple steps
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-8 max-w-6xl mx-auto">
            {steps.map((step, index) => (
              <div key={index} className="relative">
                {index < steps.length - 1 && (
                  <div className="hidden md:block absolute top-12 left-full w-full h-0.5 bg-primary/30 transform -translate-x-1/2 z-0" style={{ width: 'calc(100% - 3rem)' }}></div>
                )}
                <div className="relative bg-white rounded-2xl p-6 text-center shadow-soft hover:shadow-lg transition-all duration-300" style={{ borderRadius: '16px', padding: '24px' }}>
                  <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4" style={{ backgroundColor: '#1AAA55' }}>
                    {step.number}
                  </div>
                  <h3 className="text-xl font-bold text-charcoal mb-2">{step.title}</h3>
                  <p className="text-gray-soft text-sm">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Benefits Section */}
      <div className="container mx-auto px-4 py-20">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-charcoal mb-4">
              Campus <span className="text-primary">Benefits</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-8 shadow-soft" style={{ borderRadius: '16px', padding: '32px' }}>
              <h3 className="text-2xl font-bold text-charcoal mb-4 flex items-center gap-2">
                <CheckCircle className="w-6 h-6 text-primary" />
                For Borrowers
              </h3>
              <ul className="space-y-3 text-gray-soft">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Access items you need without buying</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Save money and reduce waste</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Build trust and reputation</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Connect with campus community</span>
                </li>
              </ul>
            </div>

            <div className="bg-white rounded-2xl p-8 shadow-soft" style={{ borderRadius: '16px', padding: '32px' }}>
              <h3 className="text-2xl font-bold text-charcoal mb-4 flex items-center gap-2">
                <CheckCircle className="w-6 h-6 text-primary" />
                For Owners
              </h3>
              <ul className="space-y-3 text-gray-soft">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Earn from unused items</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Help fellow students</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Build your lending reputation</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <span>Manage items easily</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-gradient-to-r from-primary to-primary-dark py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center text-white">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Ready to Get Started?
            </h2>
            <p className="text-xl mb-8 opacity-90">
              Join hundreds of CarSU students already using BorrowMate
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/register"
                className="bg-white text-primary px-8 py-4 text-lg font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'white',
                  color: '#1AAA55',
                  padding: '16px 32px',
                  borderRadius: '12px',
                }}
              >
                Create Account
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                to="/login"
                className="border-2 border-white text-white px-8 py-4 text-lg font-semibold rounded-xl hover:bg-white/10 transition-all duration-300"
                style={{
                  border: '2px solid white',
                  padding: '16px 32px',
                  borderRadius: '12px',
                }}
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-charcoal text-white py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid md:grid-cols-3 gap-8 mb-8">
              <div>
                <div className="mb-4">
                  <Logo size="default" showText={true} className="text-white" linkToHome={false} />
                </div>
                <p className="text-gray-400">
                  Campus-exclusive lending platform for Caraga State University students.
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Quick Links</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><Link to="/login" className="hover:text-primary transition-colors">Sign In</Link></li>
                  <li><Link to="/register" className="hover:text-primary transition-colors">Sign Up</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Contact</h4>
                <p className="text-gray-400">
                  Caraga State University<br />
                  Butuan City, Philippines
                </p>
              </div>
            </div>
            <div className="border-t border-gray-700 pt-8 text-center text-gray-400">
              <p>&copy; 2025 BorrowMate. All rights reserved.</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

