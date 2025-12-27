const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Store user socket connections: userId -> socketId
const userSockets = new Map();

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  // Set a timeout to warn if authentication doesn't happen within 5 seconds
  const authTimeout = setTimeout(() => {
    if (!socket.userId) {
      console.log(`⚠ Warning: Socket ${socket.id} connected but not authenticated after 5 seconds`);
    }
  }, 5000);

  // Authenticate and register user
  socket.on('authenticate', (data) => {
    clearTimeout(authTimeout);
    console.log('Received authenticate event:', data);
    const { userId, token } = data;
    if (userId) {
      const userIdStr = userId.toString();
      
      // Remove old socket mapping if user already connected with different socket
      const existingSocketId = userSockets.get(userIdStr);
      if (existingSocketId && existingSocketId !== socket.id) {
        console.log(`  Removing old socket mapping for user ${userIdStr}: ${existingSocketId}`);
        // Optionally disconnect the old socket
        const oldSocket = io.sockets.sockets.get(existingSocketId);
        if (oldSocket) {
          oldSocket.disconnect();
        }
      }
      
      userSockets.set(userIdStr, socket.id);
      socket.userId = userIdStr;
      console.log(`✓ User ${userIdStr} authenticated, socket: ${socket.id}`);
      console.log(`  Total connected users: ${userSockets.size}`);
      console.log(`  Connected user IDs:`, Array.from(userSockets.keys()));
      
      // Send confirmation back to client
      socket.emit('authenticated', { userId: userIdStr, success: true });
    } else {
      console.log(`✗ Authentication failed: no userId provided`, data);
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    clearTimeout(authTimeout);
    if (socket.userId) {
      userSockets.delete(socket.userId);
      console.log(`User ${socket.userId} disconnected (socket: ${socket.id})`);
      console.log(`  Remaining connected users: ${userSockets.size}`);
      console.log(`  Remaining user IDs:`, Array.from(userSockets.keys()));
    } else {
      console.log(`Socket ${socket.id} disconnected (was not authenticated)`);
    }
  });
});

// HTTP endpoint for Laravel to emit events
app.post('/emit', (req, res) => {
  const { event, userId, data } = req.body;

  if (!event || !userId) {
    return res.status(400).json({ error: 'Event and userId are required' });
  }

  const userIdStr = userId.toString();
  const socketId = userSockets.get(userIdStr);
  
  console.log(`Attempting to emit ${event} to user ${userIdStr}`);
  console.log(`  Connected users:`, Array.from(userSockets.keys()));
  
  if (socketId) {
    io.to(socketId).emit(event, data);
    console.log(`✓ Emitted ${event} to user ${userIdStr} (socket: ${socketId})`);
    res.json({ success: true, message: 'Event emitted', socketId: socketId });
  } else {
    console.log(`✗ User ${userIdStr} not connected, event ${event} not sent`);
    console.log(`  Available user IDs:`, Array.from(userSockets.keys()));
    res.json({ success: false, message: 'User not connected', availableUsers: Array.from(userSockets.keys()) });
  }
});

// Broadcast to multiple users
app.post('/broadcast', (req, res) => {
  const { event, userIds, data } = req.body;

  if (!event || !userIds || !Array.isArray(userIds)) {
    return res.status(400).json({ error: 'Event, userIds array, and data are required' });
  }

  let emittedCount = 0;
  userIds.forEach(userId => {
    const socketId = userSockets.get(userId.toString());
    if (socketId) {
      io.to(socketId).emit(event, data);
      emittedCount++;
    }
  });

  console.log(`Broadcasted ${event} to ${emittedCount}/${userIds.length} users`);
  res.json({ success: true, emittedCount, totalUsers: userIds.length });
});

const PORT = process.env.SOCKET_PORT || 3001;
server.listen(PORT, () => {
  console.log(`Socket.io server running on port ${PORT}`);
});

