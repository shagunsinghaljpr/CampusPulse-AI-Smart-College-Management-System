import express from 'express';
import { v4 as uuidv4 } from 'uuid';

const categories = new Set(['task', 'reminder', 'study']);

export function createProductivityRouter({ requireAuth, requireRole, requireApprovedFaculty, asyncHandler, appState, persistItem, deletePersistedItem }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('student', 'faculty'), requireApprovedFaculty);

  router.get('/tasks', (req, res) => {
    const data = appState.productivityTasks
      .filter((task) => task.ownerId === req.user.id)
      .sort((left, right) => {
        if (left.isCompleted !== right.isCompleted) return Number(left.isCompleted) - Number(right.isCompleted);
        if (!left.dueAt) return 1;
        if (!right.dueAt) return -1;
        return new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime();
      });
    return res.json({ data });
  });

  router.post('/tasks', asyncHandler(async (req, res) => {
    const result = validateTask(req.body || {});
    if (result.error) return res.status(400).json({ message: result.error });
    const now = new Date().toISOString();
    const task = {
      id: uuidv4(),
      ownerId: req.user.id,
      ownerRole: req.user.role,
      ...result.value,
      isCompleted: false,
      createdAt: now,
      updatedAt: now
    };
    appState.productivityTasks.push(task);
    try {
      await persistItem('productivityTasks', task);
    } catch (error) {
      appState.productivityTasks = appState.productivityTasks.filter((item) => item.id !== task.id);
      throw error;
    }
    return res.status(201).json({ message: 'Task saved.', task });
  }));

  router.patch('/tasks/:id', asyncHandler(async (req, res) => {
    const task = appState.productivityTasks.find((item) => item.id === req.params.id && item.ownerId === req.user.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    const result = validateTask({ ...task, ...req.body }, true);
    if (result.error) return res.status(400).json({ message: result.error });
    const { isCompleted } = req.body || {};
    if (isCompleted !== undefined && typeof isCompleted !== 'boolean') {
      return res.status(400).json({ message: 'Completion status must be true or false.' });
    }
    const previous = { ...task };
    Object.assign(task, result.value, { updatedAt: new Date().toISOString() });
    if (isCompleted !== undefined) task.isCompleted = isCompleted;
    try {
      await persistItem('productivityTasks', task);
    } catch (error) {
      Object.assign(task, previous);
      throw error;
    }
    return res.json({ message: 'Task updated.', task });
  }));

  router.delete('/tasks/:id', asyncHandler(async (req, res) => {
    const task = appState.productivityTasks.find((item) => item.id === req.params.id && item.ownerId === req.user.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    appState.productivityTasks = appState.productivityTasks.filter((item) => item.id !== task.id);
    try {
      await deletePersistedItem('productivityTasks', task.id);
    } catch (error) {
      appState.productivityTasks.push(task);
      throw error;
    }
    return res.json({ message: 'Task removed.' });
  }));

  return router;
}

function validateTask(input, partial = false) {
  const value = {};
  if (!partial || input.title !== undefined) {
    if (typeof input.title !== 'string' || !input.title.trim() || input.title.trim().length > 160) {
      return { error: 'Task title must contain 1 to 160 characters.' };
    }
    value.title = input.title.trim();
  }
  if (!partial || input.notes !== undefined) {
    if (typeof (input.notes ?? '') !== 'string' || String(input.notes ?? '').length > 2000) {
      return { error: 'Task notes must be up to 2,000 characters.' };
    }
    value.notes = String(input.notes ?? '').trim();
  }
  if (!partial || input.category !== undefined) {
    const category = input.category ?? 'task';
    if (!categories.has(category)) return { error: 'Choose task, reminder, or study.' };
    value.category = category;
  }
  if (!partial || input.dueAt !== undefined) {
    const dueAt = input.dueAt ?? null;
    if (dueAt === null || dueAt === '') value.dueAt = null;
    else {
      const parsed = new Date(dueAt);
      if (typeof dueAt !== 'string' || Number.isNaN(parsed.getTime())) return { error: 'Provide a valid due date and time.' };
      value.dueAt = parsed.toISOString();
    }
  }
  return { value };
}
