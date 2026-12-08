import express from 'express';

export function createAdminSystemRouter({
  requireAuth,
  requireRole,
  appState,
  isMongoConnected,
  aiConfigured,
  startedAt,
  errorMonitor
}) {
  const router = express.Router();

  router.get('/system', requireAuth, requireRole('admin'), (req, res) => {
    const mongoConnected = Boolean(isMongoConnected());
    return res.json({
      data: {
        api: { status: 'operational', startedAt: startedAt.toISOString(), uptimeSeconds: Math.floor(process.uptime()) },
        database: {
          connected: mongoConnected,
          mode: mongoConnected ? 'mongodb' : 'demo',
          persistent: mongoConnected
        },
        gemini: { configured: Boolean(aiConfigured()) },
        errors: {
          countSinceRestart: errorMonitor.count,
          auditPersistenceFailures: errorMonitor.auditPersistenceFailures,
          recent: errorMonitor.recent.slice(0, 10)
        },
        audit: {
          entriesLoaded: (appState.adminAuditLogs || []).length,
          persistent: mongoConnected
        },
        checkedAt: new Date().toISOString()
      }
    });
  });

  router.get('/audit-logs', requireAuth, requireRole('admin'), (req, res) => {
    const limit = req.query.limit === undefined ? 25 : Number(req.query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ message: 'Audit log limit must be an integer from 1 to 100.' });
    }

    const data = [...(appState.adminAuditLogs || [])]
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      .slice(0, limit)
      .map((entry) => ({
        id: entry.id,
        actorId: entry.actorId,
        action: entry.action,
        resource: entry.resource,
        statusCode: entry.statusCode,
        createdAt: entry.createdAt
      }));
    return res.json({ data });
  });

  return router;
}
