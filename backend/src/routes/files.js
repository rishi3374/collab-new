import express from 'express';
import File from '../models/File.js';

const router = express.Router();

// List files for a project
router.get('/api/projects/:projectId/files', async (req, res) => {
  const { projectId } = req.params;
  const files = await File.find({ projectId }).sort({ updatedAt: -1 });
  res.json(files.map(f => ({
    id: f._id.toString(),
    projectId: f.projectId?.toString?.() || String(f.projectId),
    name: f.name,
    language: f.language,
    content: f.content,
    updatedAt: f.updatedAt,
    createdAt: f.createdAt,
  })));
});

// Create a file
router.post('/api/projects/:projectId/files', async (req, res) => {
  const { projectId } = req.params;
  const { name, language, content } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name required' });
  const doc = await File.create({ projectId, name, language, content: content || '' });
  res.status(201).json({
    id: doc._id.toString(),
    projectId,
    name: doc.name,
    language: doc.language,
    content: doc.content,
    updatedAt: doc.updatedAt,
    createdAt: doc.createdAt,
  });
});

// Update a file (name/content/language)
router.patch('/api/files/:fileId', async (req, res) => {
  const { fileId } = req.params;
  const { name, content, language } = req.body || {};
  const updated = await File.findByIdAndUpdate(
    fileId,
    { $set: { ...(name !== undefined ? { name } : {}), ...(content !== undefined ? { content } : {}), ...(language !== undefined ? { language } : {}) } },
    { new: true }
  );
  if (!updated) return res.status(404).json({ error: 'Not found' });
  res.json({
    id: updated._id.toString(),
    projectId: updated.projectId?.toString?.() || String(updated.projectId),
    name: updated.name,
    language: updated.language,
    content: updated.content,
    updatedAt: updated.updatedAt,
    createdAt: updated.createdAt,
  });
});

// Delete a file
router.delete('/api/files/:fileId', async (req, res) => {
  const { fileId } = req.params;
  const found = await File.findByIdAndDelete(fileId);
  if (!found) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

export default router;
