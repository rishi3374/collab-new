import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import mongoose from 'mongoose';
import { Server as SocketIOServer } from 'socket.io';
import Redis from 'ioredis';

import authRouter from './routes/auth.js';
import projectsRouter from './routes/projects.js';
import executeRouter from './routes/execute.js';
import aiRouter from './routes/ai.js';
import filesRouter from './routes/files.js';
import { authMiddleware, socketAuth } from './lib/auth.js';
import { registerRealtimeHandlers } from './realtime/handlers.js';

const app = express();
// CORS: if a specific allowlist is provided, use it; otherwise reflect the request origin
const allowlist = process.env.CORS_ORIGIN?.split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: allowlist && allowlist.length > 0 ? allowlist : true,
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRouter);
app.use('/api/projects', authMiddleware, projectsRouter);
app.use('/api/execute', executeRouter);
app.use('/api/ai', aiRouter);
app.use(filesRouter);

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: process.env.CORS_ORIGIN?.split(',') || '*', credentials: true },
});

// Redis (optional)
let redis = null;
if (process.env.REDIS_URL) {
  redis = new Redis(process.env.REDIS_URL);
}

io.use(socketAuth);
io.on('connection', (socket) => registerRealtimeHandlers({ io, socket, redis }));

const PORT = process.env.PORT || 4000;
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017/collabo';

async function start() {
  await mongoose.connect(MONGO_URL);
  server.listen(PORT, () => console.log(`Backend listening on :${PORT}`));
}

start().catch((err) => {
  console.error('Fatal startup error', err);
  process.exit(1);
});


