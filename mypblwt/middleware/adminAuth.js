// middleware/adminAuth.js
// Simple token‑based admin check
module.exports = (req, res, next) => {
  const token = req.headers['x-admin-token'];
  // In a real app, use env variable or proper auth. Here we use a hard‑coded token.
  const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'admin-secret';
  if (token === ADMIN_TOKEN) {
    next();
  } else {
    res.status(403).json({ error: 'Forbidden: admin token required' });
  }
};
