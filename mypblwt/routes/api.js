const express = require('express');
const router = express.Router();

// Import models
const User = require('../models/User');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const adminAuth = require('../middleware/adminAuth');
module.exports = (io) => {
  // GET /api/menu - fetch all menu items
  router.get('/menu', async (req, res) => {
    try {
      const items = await MenuItem.find();
      res.json(items);
    } catch (err) {
      console.error('Error fetching menu:', err);
      res.status(500).json({ error: 'Failed to fetch menu' });
    }
  });

  // POST /api/menu/add - admin adds a new menu item
  router.post('/menu/add', adminAuth, async (req, res) => {
    const { name, price, category, isAvailable } = req.body;
    try {
      const newItem = await MenuItem.create({ name, price, category, isAvailable });
      res.status(201).json(newItem);
    } catch (err) {
      console.error('Error adding menu item:', err);
      res.status(500).json({ error: 'Failed to add menu item' });
    }
  });

  // POST /api/users/create - create a user (simple name/phone)
  router.post('/users/create', async (req, res) => {
    const { name, phone } = req.body;
    try {
      const user = await User.create({ name, phone });
      res.status(201).json(user);
    } catch (err) {
      console.error('Error creating user:', err);
      res.status(500).json({ error: 'Failed to create user' });
    }
  });

  // POST /api/users/login - login or create user by phone
  router.post('/users/login', async (req, res) => {
    const { name, phone } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required' });
    try {
      let user = await User.findOne({ phone });
      if (!user) {
        if (!name) return res.status(400).json({ error: 'Name is required for new users' });
        user = await User.create({ name, phone });
        res.status(201).json(user);
      } else {
        res.json(user);
      }
    } catch (err) {
      console.error('Error logging in:', err);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  // POST /api/orders/create - place a new order
  router.post('/orders/create', async (req, res) => {
    const { userId, items, totalPrice, pickupTime } = req.body;
    try {
      const order = await Order.create({ user: userId, items, totalPrice, pickupTime });
      // Populate references for real‑time broadcast and response
      const populatedOrder = await Order.findById(order._id)
        .populate('user', 'name phone')
        .populate('items.menuItem', 'name price category');
      // Emit real‑time event to admin dashboard
      io.emit('newOrder', populatedOrder);
      res.status(201).json(populatedOrder);
    } catch (err) {
      console.error('Error creating order:', err);
      res.status(500).json({ error: 'Failed to create order' });
    }
  });

  // GET /api/orders - admin fetches all orders
  router.get('/orders', async (req, res) => {
    try {
      const orders = await Order.find()
        .populate('user', 'name phone')
        .populate('items.menuItem', 'name price category');
      res.json(orders);
    } catch (err) {
      console.error('Error fetching orders:', err);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // PATCH /api/orders/:id/status - update order status
  router.patch('/orders/:id/status', async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!['Pending', 'Preparing', 'Ready'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value' });
    }
    try {
      const order = await Order.findByIdAndUpdate(id, { status }, { new: true })
        .populate('user', 'name phone')
        .populate('items.menuItem', 'name price category');
      io.emit('orderUpdated', order);
      res.json(order);
    } catch (err) {
      console.error('Error updating order status:', err);
      res.status(500).json({ error: 'Failed to update status' });
    }
  });
// ---------- New Admin Routes (protected) ----------
// Update an existing menu item
router.post('/menu/update', adminAuth, async (req, res) => {
  const { id, name, price, category, isAvailable } = req.body;
  try {
    const updated = await MenuItem.findByIdAndUpdate(id, { name, price, category, isAvailable }, { new: true });
    res.json(updated);
  } catch (err) {
    console.error('Error updating menu item:', err);
    res.status(500).json({ error: 'Failed to update menu item' });
  }
});

// Delete a menu item
router.delete('/menu/:id', adminAuth, async (req, res) => {
  try {
    await MenuItem.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting menu item:', err);
    res.status(500).json({ error: 'Failed to delete menu item' });
  }
});

// Get popular items (most ordered today)
router.get('/menu/popular', async (req, res) => {
  try {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const orders = await Order.find({ createdAt: { $gte: start } }).populate('items.menuItem');
    const countMap = {};
    orders.forEach(o => {
      o.items.forEach(i => {
        const name = i.menuItem.name;
        countMap[name] = (countMap[name] || 0) + i.quantity;
      });
    });
    const popular = Object.entries(countMap).sort((a, b) => b[1] - a[1]).map(([name, qty]) => ({ name, qty }));
    res.json(popular);
  } catch (err) {
    console.error('Error fetching popular items:', err);
    res.status(500).json({ error: 'Failed to fetch popular items' });
  }
});

// Get orders for a specific user (or all)
router.get('/orders', async (req, res) => {
  const { userId } = req.query;
  try {
    let query = {};
    if (userId) query.user = userId;
    const orders = await Order.find(query)
      .populate('user', 'name phone')
      .populate('items.menuItem', 'name price category');
    res.json(orders);
  } catch (err) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Export today's orders as CSV
router.get('/orders/export', adminAuth, async (req, res) => {
  try {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const orders = await Order.find({ createdAt: { $gte: start } })
      .populate('user', 'name phone')
      .populate('items.menuItem', 'name price category');
    let csv = 'OrderID,UserName,Phone,Items,TotalPrice,Status,PickupTime,CreatedAt\n';
    orders.forEach(o => {
      const itemsStr = o.items.map(i => `${i.menuItem.name}(${i.quantity})`).join('|');
      csv += `${o._id},${o.user?.name || ''},${o.user?.phone || ''},"${itemsStr}",${o.totalPrice},${o.status},${o.pickupTime},${o.createdAt}\n`;
    });
    res.setHeader('Content-Type', 'text/csv');
    res.send(csv);
  } catch (err) {
    console.error('Error exporting CSV:', err);
    res.status(500).json({ error: 'Failed to export orders' });
  }
});
  return router;
};
