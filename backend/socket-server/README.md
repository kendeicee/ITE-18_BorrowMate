# Socket.io Server for BorrowMate

This is a Node.js Socket.io server that provides real-time communication for notifications and messages.

## Setup

1. Install dependencies:
```bash
cd backend/socket-server
npm install
```

2. Set environment variables (optional):
- `FRONTEND_URL`: Frontend URL (default: http://localhost:3000)
- `SOCKET_PORT`: Port for socket server (default: 3001)

3. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## Environment Variables in Laravel

Add to your `.env` file:
```
SOCKET_SERVER_URL=http://localhost:3001
```

## How It Works

The Socket.io server:
- Accepts connections from authenticated users
- Maps user IDs to socket connections
- Provides HTTP endpoints for Laravel to emit events
- Broadcasts events to specific users or multiple users

## HTTP Endpoints

### POST /emit
Emit an event to a specific user:
```json
{
  "event": "new_message",
  "userId": 123,
  "data": { ... }
}
```

### POST /broadcast
Broadcast an event to multiple users:
```json
{
  "event": "new_notification",
  "userIds": [123, 456],
  "data": { ... }
}
```

## Events

### Client -> Server
- `authenticate`: Authenticate with user ID and token

### Server -> Client
- `new_message`: New message received
- `message_sent`: Message sent confirmation
- `new_notification`: New notification received

