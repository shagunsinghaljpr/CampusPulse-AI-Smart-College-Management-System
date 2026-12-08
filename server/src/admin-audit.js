import { v4 as uuidv4 } from 'uuid';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createAdminAuditMiddleware({ appState, persistItem, errorMonitor }) {
  return (req, res, next) => {
    if (!MUTATING_METHODS.has(req.method)) return next();

    const sendJson = res.json.bind(res);
    let auditRecorded = false;
    res.json = (body) => {
      res.json = sendJson;
      const actor = req.user;
      if (auditRecorded || actor?.role !== 'admin') return sendJson(body);
      auditRecorded = true;

      const segments = req.path.split('/').filter(Boolean);
      const apiSegments = segments[0] === 'api' ? segments.slice(1) : segments;
      const resource = (apiSegments[0] === 'admin' ? apiSegments[1] : apiSegments[0]) || 'admin';
      const entry = {
        id: uuidv4(),
        actorId: actor.id,
        action: req.method,
        resource: String(resource).slice(0, 80),
        statusCode: res.statusCode,
        createdAt: new Date().toISOString()
      };

      appState.adminAuditLogs = appState.adminAuditLogs || [];
      appState.adminAuditLogs.unshift(entry);
      Promise.resolve(persistItem('adminAuditLogs', entry))
        .catch(() => {
          errorMonitor.auditPersistenceFailures += 1;
        })
        .finally(() => sendJson(body));
      return res;
    };

    return next();
  };
}
