# BorrowMate Frontend

A modern, full-featured React frontend for the BorrowMate campus lending platform.

## 🚀 Features

- **Authentication**: Google OAuth integration with CarSU email validation
- **Role-Based Access**: Switch between Borrower and Owner roles
- **Smart Recommendations**: AI-like recommendations based on course, department, and history
- **Real-Time Bidding**: Live bidding system with outbid alerts
- **Messaging System**: Real-time chat between users
- **Community Board**: Post and respond to unlisted item requests
- **Trust Score System**: Reputation tracking and scoring
- **Payment Integration**: Support for Cash, GCash, and PayMaya with proof upload
- **Notifications**: Real-time notifications for all activities
- **Smart Search**: Advanced filtering and search capabilities

## 🛠️ Tech Stack

- **React 18** with Vite
- **React Router** for navigation
- **TanStack Query** for data fetching
- **Zustand** for state management
- **TailwindCSS** for styling
- **Axios** for API calls
- **React Hot Toast** for notifications
- **Lucide React** for icons
- **Date-fns** for date formatting
- **Google OAuth** for authentication

## 📦 Installation

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the `frontend` directory:
```env
VITE_API_URL=http://localhost:8000/api
VITE_GOOGLE_CLIENT_ID=your_google_client_id_here
```

3. Start the development server:
```bash
npm run dev
```

## 🎨 Design System

### Colors
- **Primary Green**: `#1AAA55`
- **Dark Green**: `#0E6B36`
- **Light Mint**: `#D9F2E6`
- **Cream White**: `#FCFFF9`
- **Deep Charcoal**: `#1E1E1E`
- **Soft Gray**: `#B5C2B9`

### Components
All reusable UI components are located in `src/components/ui/`:
- Button
- Input
- Modal
- Card
- Badge
- Select
- Textarea

## 📁 Project Structure

```
frontend/
├── src/
│   ├── components/        # Reusable components
│   │   ├── ui/            # UI primitives
│   │   ├── ItemCard.jsx
│   │   ├── TrustScore.jsx
│   │   └── PaymentModal.jsx
│   ├── pages/             # Page components
│   │   ├── auth/          # Authentication pages
│   │   ├── borrower/      # Borrower-specific pages
│   │   ├── owner/         # Owner-specific pages
│   │   └── shared/        # Shared pages
│   ├── layouts/           # Layout components
│   ├── services/          # API services
│   ├── store/             # State management
│   ├── App.jsx            # Main app component
│   └── main.jsx           # Entry point
├── public/
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.js
```

## 🔌 API Integration

The frontend integrates with the Laravel backend through the API service layer in `src/services/api.js`. All API calls are configured with:

- Automatic token injection
- Error handling
- Request/response interceptors
- Base URL configuration

## 🎯 Key Features Implementation

### Authentication
- Google OAuth login/register
- Role selection after authentication
- Session persistence
- Protected routes

### Borrower Features
- Browse items with smart filters
- Request to borrow items
- Participate in biddings
- Track borrowing history
- View recommendations
- Real-time outbid alerts

### Owner Features
- Post items (Rental/Free/Bidding)
- Manage item listings
- Approve/reject borrow requests
- View bidding items
- Track payments
- Manage item status

### Shared Features
- Messaging system
- Community board
- Notifications
- Profile management
- Trust score display
- Payment processing

## 🔔 Real-Time Features

- **Bidding**: Polls every 5 seconds for new bids
- **Messages**: Polls every 3 seconds for new messages
- **Notifications**: Polls every 5 seconds for updates
- **Outbid Alerts**: Automatic notifications when outbid

## 📱 Responsive Design

The application is fully responsive and works on:
- Desktop (1920px+)
- Laptop (1024px+)
- Tablet (768px+)
- Mobile (320px+)

## 🚀 Building for Production

```bash
npm run build
```

The build output will be in the `dist/` directory.

## 🔧 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API URL | `http://localhost:8000/api` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID | Required |

## 📝 Notes

- Ensure the Laravel backend is running before starting the frontend
- Google OAuth requires proper configuration in Google Cloud Console
- All API endpoints expect Bearer token authentication
- File uploads (payment proofs) are handled via FormData

## 🤝 Contributing

1. Follow the existing code style
2. Use the provided UI components
3. Maintain responsive design
4. Add proper error handling
5. Update documentation as needed

## 📄 License

This project is part of the BorrowMate system for Caraga State University.

