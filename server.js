const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const supabase = require('./db');

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: 'hospital_secret_key_123',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 3600000 }
}));

// Auth Guards
function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
}

async function requireAdmin(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
  const { data: user, error } = await supabase.from('users').select('role').eq('id', req.session.userId).single();
  if (user && user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Forbidden. Admin access required.' });
  }
}

// User Routes
app.post('/api/register', async (req, res) => {
  const { fullname, email, password } = req.body;
  if (!fullname || !email || !password) return res.status(400).json({ error: 'All fields required.' });

  const { data: existing } = await supabase.from('users').select('id').eq('email', email);
  if (existing && existing.length > 0) return res.status(400).json({ error: 'Email already registered.' });

  const hashedPassword = await bcrypt.hash(password, 10);
  const { error } = await supabase.from('users').insert([{ fullname, email, password: hashedPassword }]);

  if (error) return res.status(500).json({ error: 'Registration failed.' });
  res.json({ message: 'Registration successful! You can now log in.' });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });

  const { data: users, error } = await supabase.from('users').select('*').eq('email', email);
  if (error || !users || users.length === 0) return res.status(400).json({ error: 'Invalid credentials.' });

  const user = users[0];
  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(400).json({ error: 'Invalid credentials.' });

  req.session.userId = user.id;
  req.session.userName = user.fullname;
  res.json({ message: 'Login successful!' });
});

app.get('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'Logged out.' }));
});

app.get('/api/me', async (req, res) => {
  if (req.session.userId) {
    const { data: user } = await supabase.from('users').select('role').eq('id', req.session.userId).single();
    res.json({ loggedIn: true, name: req.session.userName, role: user ? user.role : 'user' });
  } else {
    res.json({ loggedIn: false });
  }
});

// Department Routes
app.get('/api/departments', requireAuth, async (req, res) => {
  const { data: depts, error } = await supabase.from('departments').select('id, name, description');
  if (error) return res.status(500).json({ error: 'Failed to fetch departments.' });
  res.json(depts);
});

app.get('/api/departments/:id', requireAuth, async (req, res) => {
  const { data: dept, error } = await supabase.from('departments').select('*').eq('id', req.params.id).single();
  if (error || !dept) return res.status(404).json({ error: 'Department not found.' });
  res.json(dept);
});

// Admin Routes
app.get('/api/admin/users', requireAdmin, async (req, res) => {
  const { data: users, error } = await supabase.from('users').select('id, fullname, email, role, created_at');
  if (error) return res.status(500).json({ error: 'Failed to fetch users.' });
  res.json(users);
});

app.post('/api/admin/departments', requireAdmin, async (req, res) => {
  const { name, description, senior_officer_name, senior_officer_designation, contact_email } = req.body;
  const { error } = await supabase.from('departments').insert([{ name, description, senior_officer_name, senior_officer_designation, contact_email }]);
  if (error) return res.status(500).json({ error: 'Failed to add department.' });
  res.json({ message: 'Department added!' });
});

app.delete('/api/admin/departments/:id', requireAdmin, async (req, res) => {
  const { error } = await supabase.from('departments').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: 'Failed to delete department.' });
  res.json({ message: 'Department deleted.' });
});

app.get('/', (req, res) => res.redirect('/login.html'));

app.listen(3000, () => console.log('Server running at http://localhost:3000'));