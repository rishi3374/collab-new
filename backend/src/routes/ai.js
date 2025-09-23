import express from 'express';

const router = express.Router();

router.post('/suggest', async (req, res) => {
  const { language, code, cursor } = req.body || {};
  // TODO: integrate an LLM provider (OpenAI/Anthropic/Ollama) here
  // For now return a stub suggestion
  return res.json([{ text: '// ai suggestion here' }]);
});

router.post('/review', async (req, res) => {
  const { language, code } = req.body || {};
  // Return example issues found
  return res.json({ issues: [
    'Avoid using eval/Function constructor in production code.',
    'Consider handling potential null/undefined values.',
  ]});
});

router.post('/docs', async (req, res) => {
  const { language, code, selection } = req.body || {};
  // Produce simple JSDoc style comment
  const docs = `/**\n * Auto-generated docs\n * Language: ${language}\n * Summary: ${selection ? selection.slice(0,80) : 'N/A'}\n */`;
  return res.json({ docs });
});

export default router;
