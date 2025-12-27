import { io } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.isConnecting = false;
    this.currentUserId = null;
  }

  connect() {
    // Set connecting flag IMMEDIATELY to prevent race conditions
    if (this.isConnecting) {
      console.log('Socket connection already in progress, skipping');
      return;
    }

    // If already connected and socket is valid, don't reconnect
    if (this.socket?.connected) {
      const { user } = useAuthStore.getState();
      const userId = user?.borrower_id || user?.owner_id || user?.user_id;
      if (userId === this.currentUserId) {
        console.log('Socket already connected for user', userId, '- skipping reconnection');
        return;
      } else {
        // User changed, disconnect old connection
        this.disconnect();
      }
    }

    // Set connecting flag BEFORE any async operations
    this.isConnecting = true;

    // Disconnect existing socket if any
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    const { user } = useAuthStore.getState();
    if (!user) {
      this.isConnecting = false; // Reset flag if we can't connect
      console.warn('Cannot connect socket: user not authenticated');
      return;
    }

    // Get user ID - prefer borrower_id, fallback to owner_id or user_id
    const userId = user.borrower_id || user.owner_id || user.user_id;
    if (!userId) {
      this.isConnecting = false; // Reset flag if we can't connect
      console.warn('Cannot connect socket: user ID not found', user);
      return;
    }

    // Store current user ID to prevent duplicate connections
    this.currentUserId = userId;

    console.log('Connecting socket for user:', userId);

    this.socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      this.isConnected = true;
      this.isConnecting = false;
      console.log('✓ Socket connected:', this.socket.id, 'for user:', userId);
      
      // Authenticate with user ID immediately after connection
      const token = localStorage.getItem('token');
      this.socket.emit('authenticate', {
        userId: userId.toString(),
        token: token,
      });
      
      console.log('→ Socket authentication sent for user:', userId.toString());
    });
    
    // Listen for authentication confirmation
    this.socket.on('authenticated', (data) => {
      console.log('✓ Socket authenticated successfully:', data);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      this.isConnected = false;
      this.isConnecting = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('✗ Socket connection error:', error);
      this.isConnected = false;
      this.isConnecting = false;
    });
  }

  disconnect() {
    if (this.socket) {
      console.log('Disconnecting socket');
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.isConnecting = false;
      this.currentUserId = null;
    }
  }

  on(event, callback) {
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  off(event, callback) {
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  emit(event, data) {
    if (this.socket && this.isConnected) {
      this.socket.emit(event, data);
    }
  }
}

// Singleton instance
const socketService = new SocketService();

export default socketService;

