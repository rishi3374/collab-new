import express from 'express';
import Project from '../models/Project.js';

const router = express.Router();

router.get('/', async (req, res) => {
  const projects = await Project.find({ $or: [{ ownerId: req.user.id }, { members: req.user.id }] }).sort({ updatedAt: -1 });
  res.json(projects);
});

router.post('/', async (req, res) => {
  const { name, description, language } = req.body;
  const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  const project = await Project.create({ name, description, language, ownerId: req.user.id, members: [req.user.id], inviteCode });
  res.status(201).json(project);
});

router.post('/:id/join', async (req, res) => {
  const { id } = req.params;
  const proj = await Project.findByIdAndUpdate(id, { $addToSet: { members: req.user.id } }, { new: true });
  if (!proj) return res.status(404).json({ error: 'Not found' });
  res.json(proj);
});

// Ensure and return invite code for a project
router.post('/:id/invite-code', async (req, res) => {
  const { id } = req.params;
  const proj = await Project.findById(id);
  if (!proj) return res.status(404).json({ error: 'Not found' });
  if (!proj.ownerId.equals(req.user.id)) return res.status(403).json({ error: 'Forbidden' });
  if (!proj.inviteCode) {
    proj.inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    await proj.save();
  }
  res.json({ inviteCode: proj.inviteCode });
});

export default router;


