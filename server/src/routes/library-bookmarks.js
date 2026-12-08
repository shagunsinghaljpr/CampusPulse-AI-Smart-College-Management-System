import express from 'express';
import { v4 as uuidv4 } from 'uuid';

export function createLibraryBookmarksRouter({ requireAuth, requireRole, asyncHandler, appState, persistItem, deletePersistedItem }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('student'));

  router.get('/', (req, res) => {
    const data = appState.libraryBookmarks
      .filter((bookmark) => bookmark.studentId === req.user.id)
      .map((bookmark) => ({ ...bookmark, item: appState.libraryItems.find((item) => item.id === bookmark.itemId) || null }));
    return res.json({ data });
  });

  router.post('/', asyncHandler(async (req, res) => {
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
    if (!itemId) return res.status(400).json({ message: 'Choose a library item to bookmark.' });
    const item = appState.libraryItems.find((entry) => entry.id === itemId);
    if (!item) return res.status(404).json({ message: 'Library item not found.' });
    if (appState.libraryBookmarks.some((bookmark) => bookmark.studentId === req.user.id && bookmark.itemId === itemId)) {
      return res.status(409).json({ message: 'This library item is already bookmarked.' });
    }
    const bookmark = { id: uuidv4(), studentId: req.user.id, itemId, createdAt: new Date().toISOString() };
    appState.libraryBookmarks.push(bookmark);
    try {
      await persistItem('libraryBookmarks', bookmark);
    } catch (error) {
      appState.libraryBookmarks = appState.libraryBookmarks.filter((entry) => entry.id !== bookmark.id);
      if (error?.code === 11000) return res.status(409).json({ message: 'This library item is already bookmarked.' });
      throw error;
    }
    return res.status(201).json({ message: 'Library item bookmarked.', bookmark: { ...bookmark, item } });
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const bookmark = appState.libraryBookmarks.find((entry) => entry.id === req.params.id && entry.studentId === req.user.id);
    if (!bookmark) return res.status(404).json({ message: 'Bookmark not found.' });
    appState.libraryBookmarks = appState.libraryBookmarks.filter((entry) => entry.id !== bookmark.id);
    try {
      await deletePersistedItem('libraryBookmarks', bookmark.id);
    } catch (error) {
      appState.libraryBookmarks.push(bookmark);
      throw error;
    }
    return res.json({ message: 'Bookmark removed.' });
  }));

  return router;
}
