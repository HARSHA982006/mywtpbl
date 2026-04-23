require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const mongoose = require('mongoose');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH']
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB connection
const mongoUri = process.env.MONGODB_URI;
mongoose.connect(mongoUri).then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Preload menu data if empty
const MenuItem = require('./models/MenuItem');
const preloadMenu = async () => {
  try {
    const count = await MenuItem.countDocuments();
    if (count === 0) {
      const items = [
        // Snacks
        { name: 'Samosa', price: 20, category: 'Snacks', isAvailable: true },
        { name: 'Veg Puff', price: 25, category: 'Snacks', isAvailable: true },
        { name: 'Egg Puff', price: 30, category: 'Snacks', isAvailable: true },
        { name: 'French Fries', price: 60, category: 'Snacks', isAvailable: true },
        // Main Items
        { name: 'Veg Biryani', price: 120, category: 'Main Items', isAvailable: true },
        { name: 'Chicken Biryani', price: 180, category: 'Main Items', isAvailable: true },
        { name: 'Fried Rice', price: 100, category: 'Main Items', isAvailable: true },
        { name: 'Noodles', price: 90, category: 'Main Items', isAvailable: true },
        // Tiffins
        { name: 'Idli (2 pcs)', price: 30, category: 'Tiffins', isAvailable: true },
        { name: 'Dosa', price: 40, category: 'Tiffins', isAvailable: true },
        { name: 'Masala Dosa', price: 60, category: 'Tiffins', isAvailable: true },
        { name: 'Poori', price: 50, category: 'Tiffins', isAvailable: true },
        // Beverages
        { name: 'Tea', price: 10, category: 'Beverages', isAvailable: true },
        { name: 'Coffee', price: 15, category: 'Beverages', isAvailable: true },
        { name: 'Soft Drink', price: 30, category: 'Beverages', isAvailable: true }
      ];
      await MenuItem.insertMany(items);
      console.log('✅ Preloaded menu items');
    }
  } catch (err) {
    console.error('❌ Error preloading menu:', err.message);
  }
};
preloadMenu();

// Routes
const apiRouter = require('./routes/api')(io);
app.use('/api', apiRouter);

// Fallback for SPA (serve appropriate index based on path)
app.get('*', (req, res) => {
  if (req.path.startsWith('/admin')) {
    res.sendFile(path.join(__dirname, 'public', 'admin', 'dashboard.html'));
  } else {
    res.sendFile(path.join(__dirname, 'public', 'user', 'index.html'));
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server listening on port ${PORT}`);
});
