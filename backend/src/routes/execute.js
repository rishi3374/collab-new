import express from 'express';

const router = express.Router();

// Lazy cache of runtimes from Piston
let runtimes = null;
let lastRuntimesFetch = 0;
const RUNTIMES_TTL_MS = 5 * 60 * 1000;

async function getRuntimes() {
  const now = Date.now();
  if (runtimes && now - lastRuntimesFetch < RUNTIMES_TTL_MS) return runtimes;
  const res = await fetch('https://emkc.org/api/v2/piston/runtimes');
  if (!res.ok) throw new Error('Failed to fetch runtimes');
  runtimes = await res.json();
  lastRuntimesFetch = now;
  return runtimes;
}

function filenameForLanguage(lang) {
  const lower = (lang || '').toLowerCase();
  // Some runtimes require specific filenames (e.g., Java class must match filename)
  if (lower === 'java') return 'Main.java';
  const ext = extForLanguage(lower);
  return `main.${ext}`;
}

function extForLanguage(lang) {
  const m = {
    javascript: 'js', node: 'js', js: 'js',
    typescript: 'ts', ts: 'ts',
    python: 'py', py: 'py',
    java: 'java',
    cpp: 'cpp', 'c++': 'cpp',
    c: 'c',
    go: 'go',
    php: 'php',
    ruby: 'rb',
    rust: 'rs',
    kotlin: 'kt',
    swift: 'swift',
    csharp: 'cs', 'c#': 'cs',
    bash: 'sh', shell: 'sh',
  };
  return m[lang?.toLowerCase?.()] || 'txt';
}

function selectRuntime(all, lang) {
  // Try exact, then includes, then alias map
  const aliases = {
    js: 'javascript', node: 'javascript', 'c++': 'cpp', csharp: 'csharp', ts: 'typescript', py: 'python'
  };
  const target = (aliases[lang] || lang).toLowerCase();
  let match = all.find(r => r.language.toLowerCase() === target);
  if (!match) match = all.find(r => r.language.toLowerCase().includes(target));
  if (!match && target === 'typescript') match = all.find(r => r.language.toLowerCase().includes('typescript'));
  if (!match && target === 'javascript') match = all.find(r => r.language.toLowerCase().includes('javascript'));
  return match;
}

router.post('/', async (req, res) => {
  try {
    const { language, code, stdin } = req.body || {};
    if (!language || typeof code !== 'string') return res.status(400).json({ error: 'language and code required' });

    const all = await getRuntimes();
    const rt = selectRuntime(all, language);
    if (!rt) return res.status(400).json({ error: `Unsupported language: ${language}` });

    const filename = filenameForLanguage(rt.language);
    const payload = {
      language: rt.language,
      version: rt.version,
      files: [{ name: filename, content: code }],
      stdin: typeof stdin === 'string' ? stdin : '',
      args: [],
      compile_timeout: 10000,
      run_timeout: 10000,
      compile_memory_limit: -1,
      run_memory_limit: -1,
    };

    const execRes = await fetch('https://emkc.org/api/v2/piston/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await execRes.json();
    if (!execRes.ok) return res.status(500).json({ error: 'Execution failed', details: data });

    // Normalize output
    const out = `${data.run?.stdout || ''}${data.run?.stderr || ''}`.trimEnd();
    return res.json({ output: out, language: rt.language, version: rt.version });
  } catch (err) {
    return res.status(500).json({ error: 'Executor error', message: err.message });
  }
});

export default router;
