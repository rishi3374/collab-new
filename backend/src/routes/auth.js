import express from 'express';
import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { signJwt } from '../lib/auth.js';

const router = express.Router();

router.post('/register', async (req, res) => {
  const { email, name, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ error: 'Email already used' });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ email, name, passwordHash });
  const token = signJwt({ id: user._id.toString(), email });
  res.json({ token, user: { id: user._id, email, name } });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = signJwt({ id: user._id.toString(), email });
  res.json({ token, user: { id: user._id, email, name: user.name } });
});

export default router;


