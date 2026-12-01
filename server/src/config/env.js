const LOCAL_CLIENT_URL = 'http://localhost:4173';
const DEVELOPMENT_JWT_SECRET = 'campuspulse-demo-secret';

function validateClientUrl(value) {
  if (!value) {
    throw new Error('CLIENT_URL must be set to the HTTPS origin of the deployed frontend.');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('CLIENT_URL must be a valid HTTPS origin, for example https://campus.example.com.');
  }

  if (
    url.protocol !== 'https:' ||
    !url.hostname ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error('CLIENT_URL must be an HTTPS origin without a path, credentials, query, or fragment.');
  }
  return url.origin;
}

function validateMongoUri(value) {
  if (!value || !/^mongodb(?:\+srv)?:\/\//i.test(value)) {
    throw new Error('MONGO_URI must be a MongoDB connection URI in production.');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('MONGO_URI must be a valid MongoDB connection URI.');
  }

  if (!url.hostname || url.pathname.length < 2) {
    throw new Error('MONGO_URI must include a MongoDB host and database name.');
  }
  if (
    (url.protocol === 'mongodb+srv:' && url.searchParams.get('tls') === 'false') ||
    (url.protocol === 'mongodb:' &&
      url.searchParams.get('tls') !== 'true' &&
      url.searchParams.get('ssl') !== 'true')
  ) {
    throw new Error('MONGO_URI must use TLS in production (mongodb+srv or tls=true).');
  }
  return value;
}

function validateInitialAdmin(env) {
  const email = String(env.INITIAL_ADMIN_EMAIL || '').trim();
  const password = env.INITIAL_ADMIN_PASSWORD || '';
  if (Boolean(email) !== Boolean(password)) {
    throw new Error('Set both INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD, or leave both unset.');
  }
  if (email || password) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
      throw new Error('INITIAL_ADMIN_EMAIL must be valid and INITIAL_ADMIN_PASSWORD must be 12 to 128 characters.');
    }
  }
}

export function loadServerConfig(env = process.env) {
  const port = env.PORT === undefined || env.PORT === '' ? 5001 : Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const isProduction = env.NODE_ENV === 'production';
  const jwtSecret = env.JWT_SECRET || (isProduction ? '' : DEVELOPMENT_JWT_SECRET);
  const mongoUri = String(env.MONGO_URI || '').trim();
  let clientUrl = String(env.CLIENT_URL || '').trim();

  if (isProduction) {
    if (jwtSecret.length < 32 || new Set(jwtSecret).size < 12) {
      throw new Error('JWT_SECRET must be at least 32 characters and contain at least 12 distinct characters in production.');
    }
    validateMongoUri(mongoUri);
    clientUrl = validateClientUrl(clientUrl);
    validateInitialAdmin(env);
  } else {
    clientUrl ||= LOCAL_CLIENT_URL;
  }

  return { port, isProduction, jwtSecret, mongoUri, clientUrl };
}
