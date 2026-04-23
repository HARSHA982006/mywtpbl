// public/admin/admin.js
// Admin dashboard client script with safety checks
const socket = io(); // Connect to Socket.io

const ordersBody = document.getElementById('orders-body');
const totalOrdersEl = document.getElementById('total-orders');
const totalRevenueEl = document.getElementById('total-revenue');
const mostOrderedEl = document.getElementById('most-ordered');
const ordersPerCategoryEl = document.getElementById('orders-per-category');

let orders = [];

// Fetch all orders initially
async function fetchOrders() {
  try {
    const res = await fetch('/api/orders');
    const data = await res.json();
    orders = data;
    renderOrders();
    computeAnalytics();
  } catch (err) {
    console.error('Failed to fetch orders', err);
  }
}

function renderOrders() {
  ordersBody.innerHTML = '';
  orders.forEach((order, idx) => {
    const userName = order.user?.name || 'Unknown';
    const userPhone = order.user?.phone || '-';
    const itemsDesc = order.items?.map(i => `${i.menuItem?.name || 'Item'} x${i.quantity}`).join(', ') || '';
    const status = order.status || 'Pending';
    const next = nextStatus(status);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${userName}<br/><small>${userPhone}</small></td>
      <td>${itemsDesc}</td>
      <td>₹${order.totalPrice || 0}</td>
      <td>${order.pickupTime || ''}</td>
      <td><span class="status-badge status-${status.toLowerCase()}">${status}</span></td>
      <td>${next ? `<button class="btn-primary" data-id="${order._id}" data-next="${next}">Mark ${next}</button>` : ''}</td>
    `;
    ordersBody.appendChild(tr);
  });
  // Attach listeners to status buttons
  document.querySelectorAll('.btn-primary[data-id]').forEach(btn => {
    btn.addEventListener('click', () => updateStatus(btn.dataset.id, btn.dataset.next));
  });
}

function nextStatus(current) {
  if (current === 'Pending') return 'Preparing';
  if (current === 'Preparing') return 'Ready';
  return '';
}

async function updateStatus(orderId, newStatus) {
  try {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
    if (!res.ok) throw new Error('Failed');
    // Server will broadcast update; no need to refetch here.
  } catch (err) {
    console.error('Status update error', err);
  }
}

// Socket.io listeners for real‑time updates
socket.on('newOrder', (order) => {
  orders.push(order);
  renderOrders();
  computeAnalytics();
});

socket.on('orderUpdated', (updated) => {
  const idx = orders.findIndex(o => o._id === updated._id);
  if (idx !== -1) orders[idx] = updated;
  renderOrders();
  computeAnalytics();
});

function computeAnalytics() {
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todaysOrders = orders.filter(o => new Date(o.createdAt) >= startOfDay);
  totalOrdersEl.textContent = `Total Orders: ${orders.length}`;
  const revenue = orders.filter(o => o.status === 'Ready').reduce((sum, o) => sum + (o.totalPrice || 0), 0); // Revenue from ready orders only
  totalRevenueEl.textContent = `Revenue: ₹${revenue}`;
  const itemCount = {};
  orders.forEach(o => {
    (o.items || []).forEach(i => {
      const name = i.menuItem?.name || 'Item';
      itemCount[name] = (itemCount[name] || 0) + i.quantity;
    });
  });
  const most = Object.entries(itemCount).sort((a,b)=>b[1]-a[1])[0];
  mostOrderedEl.textContent = most ? `Most Ordered: ${most[0]} (${most[1]})` : 'Most Ordered: N/A';
  const catCount = {};
  orders.forEach(o => {
    (o.items || []).forEach(i => {
      const cat = i.menuItem?.category || 'Other';
      catCount[cat] = (catCount[cat] || 0) + i.quantity;
    });
  });
  const catStr = Object.entries(catCount).map(([c, v]) => `${c}: ${v}`).join(', ');
  ordersPerCategoryEl.textContent = `Orders per Category: ${catStr || 'N/A'}`;
}

// Initial load
fetchOrders();
