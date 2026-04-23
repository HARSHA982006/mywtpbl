// public/user/app.js
// Vanilla JS for User Website
const socket = io(); // Connect to Socket.io

// DOM Elements
const loginSection = document.getElementById('login-section');
const appSection = document.getElementById('app-section');
const loginForm = document.getElementById('loginForm');
const userHeaderInfo = document.getElementById('user-header-info');
const loggedInNameEl = document.getElementById('logged-in-name');
const logoutBtn = document.getElementById('logout-btn');

const menuContainer = document.getElementById('menu');
const orderForm = document.getElementById('orderForm');
const selectedItemsDiv = document.getElementById('selected-items');
const totalSpan = document.getElementById('total');
const orderDetailsDiv = document.getElementById('order-details');

const activeOrdersSection = document.getElementById('active-orders-section');
const activeOrdersContainer = document.getElementById('active-orders-container');

// State
let menuItems = [];
let selectedItems = [];
let currentUser = null;
let activeOrders = [];

// App Initialization
function init() {
  checkLoginStatus();
}

function checkLoginStatus() {
  const storedUser = localStorage.getItem('myKitchenUser');
  if (storedUser) {
    currentUser = JSON.parse(storedUser);
    loginSection.classList.add('hidden');
    appSection.classList.remove('hidden');
    userHeaderInfo.classList.remove('hidden');
    loggedInNameEl.textContent = currentUser.name;
    
    // Load data
    fetchMenu();
    fetchActiveOrders();
  } else {
    loginSection.classList.remove('hidden');
    appSection.classList.add('hidden');
    userHeaderInfo.classList.add('hidden');
  }
}

// ---------------- Login / Logout ----------------
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('login-name').value.trim();
  const phone = document.getElementById('login-phone').value.trim();
  
  if (!phone) {
    alert('Please enter a phone number to login.');
    return;
  }

  try {
    const res = await fetch('/api/users/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone })
    });
    
    if (res.ok) {
      const user = await res.json();
      localStorage.setItem('myKitchenUser', JSON.stringify(user));
      checkLoginStatus();
    } else {
      const err = await res.json();
      alert('Login failed: ' + (err.error || 'Unknown error'));
    }
  } catch (err) {
    console.error('Login error:', err);
  }
});

logoutBtn.addEventListener('click', (e) => {
  e.preventDefault();
  localStorage.removeItem('myKitchenUser');
  window.location.reload();
});

// ---------------- Menu & Ordering ----------------
async function fetchMenu() {
  try {
    const res = await fetch('/api/menu');
    menuItems = await res.json();
    renderMenu();
  } catch (err) {
    console.error('Failed to fetch menu', err);
  }
}

function renderMenu() {
  const categories = {};
  menuItems.forEach(item => {
    if (!categories[item.category]) categories[item.category] = [];
    categories[item.category].push(item);
  });

  menuContainer.innerHTML = '';
  Object.entries(categories).forEach(([cat, items]) => {
    const catHeader = document.createElement('h3');
    catHeader.textContent = cat;
    catHeader.className = 'category-header';
    menuContainer.appendChild(catHeader);
    const catDiv = document.createElement('div');
    catDiv.className = 'category-grid';
    items.forEach(item => {
      const card = document.createElement('div');
      card.className = 'menu-card';
      card.dataset.id = item._id;
      card.innerHTML = `
        <h3>${item.name}</h3>
        <div class="price">₹${item.price}</div>
        ${item.isAvailable ? '' : '<div class="badge">Unavailable</div>'}
      `;
      if (item.isAvailable) {
        card.addEventListener('click', () => addItemToOrder(item));
      }
      catDiv.appendChild(card);
    });
    menuContainer.appendChild(catDiv);
  });
}

function addItemToOrder(item) {
  const existing = selectedItems.find(i => i.id === item._id);
  if (existing) {
    existing.quantity += 1;
  } else {
    selectedItems.push({ id: item._id, name: item.name, price: item.price, quantity: 1 });
  }
  renderSelectedItems();
  calculateTotal();
}

function renderSelectedItems() {
  selectedItemsDiv.innerHTML = '';
  selectedItems.forEach(i => {
    const div = document.createElement('div');
    div.className = 'selected-item';
    div.innerHTML = `
      <span>${i.name} (₹${i.price}) x ${i.quantity}</span>
      <button data-id="${i.id}" class="remove-btn">✕</button>
    `;
    selectedItemsDiv.appendChild(div);
  });
  selectedItemsDiv.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      selectedItems = selectedItems.filter(i => i.id !== id);
      renderSelectedItems();
      calculateTotal();
    });
  });
}

function calculateTotal() {
  const total = selectedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  totalSpan.textContent = total;
}

orderForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pickupTime = document.getElementById('pickupTime').value;
  
  if (selectedItems.length === 0) {
    alert('Please select at least one item from the menu.');
    return;
  }

  const orderPayload = {
    userId: currentUser._id,
    items: selectedItems.map(i => ({ menuItem: i.id, quantity: i.quantity })),
    totalPrice: parseInt(totalSpan.textContent),
    pickupTime
  };

  try {
    const orderRes = await fetch('/api/orders/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload)
    });
    
    if (orderRes.ok) {
      const orderData = await orderRes.json();
      const itemsList = orderData.items.map(i => `${i.menuItem?.name || 'Unknown Item'} x${i.quantity}`).join('<br>');
      orderDetailsDiv.innerHTML = `
        <h3 style="color: #8f8">Order Placed Successfully! 🎉</h3>
        <div style="text-align: left; margin-top: 10px; line-height: 1.6;">
          <p><strong>Order ID:</strong> ${orderData._id}</p>
          <p><strong>Items:</strong><br>${itemsList}</p>
          <p><strong>Total:</strong> ₹${orderData.totalPrice}</p>
          <p><strong>Pickup Time:</strong> ${orderData.pickupTime}</p>
          <p><strong>Status:</strong> <span class="status-badge status-${orderData.status.toLowerCase()}">${orderData.status}</span></p>
        </div>
      `;
      orderDetailsDiv.classList.remove('hidden');
      
      // Reset
      orderForm.reset();
      selectedItems = [];
      renderSelectedItems();
      calculateTotal();
      
      // Immediately refresh active orders list
      fetchActiveOrders();
    } else {
      const errData = await orderRes.json();
      alert('Order failed: ' + (errData.error || 'Unknown error'));
    }
  } catch (err) {
    console.error('Order creation error', err);
  }
});

// ---------------- Active Orders Tracking ----------------
async function fetchActiveOrders() {
  if (!currentUser) return;
  try {
    const res = await fetch(`/api/orders?userId=${currentUser._id}`);
    const data = await res.json();
    
    // Filter to show only active or today's orders.
    // For now, let's just show Pending / Preparing / Ready
    activeOrders = data.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    renderActiveOrders();
  } catch (err) {
    console.error('Failed to fetch active orders:', err);
  }
}

function renderActiveOrders() {
  // Only show active orders section if there are orders
  if (activeOrders.length === 0) {
    activeOrdersSection.classList.add('hidden');
    return;
  }
  
  activeOrdersSection.classList.remove('hidden');
  activeOrdersContainer.innerHTML = '';
  
  activeOrders.forEach(order => {
    const itemsDesc = order.items.map(i => `${i.menuItem?.name || 'Unknown Item'} x${i.quantity}`).join(', ');
    const card = document.createElement('div');
    card.className = 'active-order-card';
    card.innerHTML = `
      <h4>Order #${order._id.substring(order._id.length-6)}</h4>
      <p><strong>Items:</strong> ${itemsDesc}</p>
      <p><strong>Total:</strong> ₹${order.totalPrice} | <strong>Pickup:</strong> ${order.pickupTime}</p>
      <p style="margin-top: 10px;">
        <strong>Status:</strong> 
        <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span>
      </p>
    `;
    activeOrdersContainer.appendChild(card);
  });
}

// Listen to admin status updates dynamically
socket.on('orderUpdated', (updatedOrder) => {
  const opUserId = updatedOrder.user && updatedOrder.user._id ? updatedOrder.user._id : updatedOrder.user;
  if (currentUser && opUserId === currentUser._id) {
    // Refresh entirely
    fetchActiveOrders();
  }
});

// Start the app logic
init();
