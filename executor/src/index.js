import 'dotenv/config';
import express from 'express';

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

// Placeholder: this will dispatch to language-specific Docker runners
app.post('/run', async (req, res) => {
  const { language, code } = req.body || {};
  if (!language || !code) return res.status(400).json({ error: 'language and code required' });
  // TODO: Implement dockerized execution with limits
  return res.json({ output: `Execution for ${language} is queued.` });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Executor listening on :${PORT}`));


