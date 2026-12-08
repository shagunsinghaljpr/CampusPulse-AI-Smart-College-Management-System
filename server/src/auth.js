import jwt from 'jsonwebtoken';

const VALID_ROLES = new Set(['student', 'faculty', 'admin']);

export function findUserByLoginIdentifier(users, identifier) {
  const normalized = String(identifier || '').trim().toLowerCase();
  if (!normalized || !Array.isArray(users)) return null;

  return users.find((user) => [
    user.email,
    user.studentId,
    user.enrollmentNumber,
    user.rollNo,
    user.applicationId
  ].some((value) => typeof value === 'string' && value.toLowerCase() === normalized)) || null;
}

export function createLoginHandler({ findUser, comparePassword, createToken, sanitizeUser }) {
  return (req, res) => {
    const { email, password } = req.body;

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = findUser(email.trim());
    if (!user || !VALID_ROLES.has(user.role) || typeof user.passwordHash !== 'string') {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    let valid = false;
    try {
      valid = comparePassword(password, user.passwordHash);
    } catch {
      valid = false;
    }
    if (!valid) return res.status(401).json({ message: 'Invalid credentials.' });

    if (user.isActive === false) {
      return res.status(403).json({ message: 'This account has been deactivated. Contact an administrator.' });
    }

    if (user.role === 'faculty' && user.facultyStatus !== 'approved') {
      return res.status(403).json({
        message: user.facultyStatus === 'rejected'
          ? 'Your faculty registration was rejected. Contact the administrator.'
          : 'Your faculty account is awaiting administrator approval.'
      });
    }

    const token = createToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  };
}

export function createRequireAuth({ jwtSecret, findUserById }) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (!token) return res.status(401).json({ message: 'Authentication required.' });

    try {
      const payload = jwt.verify(token, jwtSecret);
      if (typeof payload.id !== 'string') {
        return res.status(401).json({ message: 'Invalid or expired token.' });
      }
      const user = findUserById(payload.id);
      if (!user) return res.status(401).json({ message: 'Invalid or expired token.' });
      if (user.isActive === false) {
        return res.status(403).json({ message: 'This account has been deactivated. Contact an administrator.' });
      }
      req.user = { id: user.id, email: user.email, role: user.role };
      return next();
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }
  };
}

export function createRequireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to access this resource.' });
    }
    return next();
  };
}
