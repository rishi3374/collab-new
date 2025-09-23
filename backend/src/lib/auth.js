import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

export function signJwt(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyJwt(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const user = token ? verifyJwt(token) : null;
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  req.user = user;
  next();
}

export function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token;
  const user = token ? verifyJwt(token) : null;
  if (!user) {
    // Allow guest sessions for realtime collab if no token is provided.
    // Guests are limited to socket-based features; HTTP routes remain protected.
    socket.user = { id: `guest_${Math.random().toString(36).slice(2)}`, role: 'guest' };
    return next();
  }
  socket.user = user;
  next();
}


