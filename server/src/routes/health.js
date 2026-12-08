import express from 'express';

export function createHealthRouter({ isMongoConnected, aiConfigured }) {
  const router = express.Router();

  router.get('/', (_req, res) => {
    return res.json({
      ok: true,
      mode: isMongoConnected() ? 'mongodb' : 'demo',
      aiConfigured: aiConfigured(),
      timestamp: new Date().toISOString()
    });
  });

  return router;
}
