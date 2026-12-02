import mongoose from 'mongoose';

// Fail fast instead of queueing Mongoose queries indefinitely when MongoDB is offline.
mongoose.set('bufferCommands', false);

export class DatabaseConfigError extends Error {
  readonly code = 'MONGODB_NOT_CONFIGURED';
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigError';
  }
}

export class DatabaseConnectionError extends Error {
  readonly code: string;
  constructor(message: string, code = 'MONGODB_CONNECTION_ERROR') {
    super(message);
    this.name = 'DatabaseConnectionError';
    this.code = code;
  }
}

// Reused across requests so concurrent API calls share one Mongoose connection pool.
let connectionPromise: Promise<typeof mongoose> | null = null;

mongoose.connection.on('disconnected', () => {
  connectionPromise = null;
});

function safeEncodeComponent(value: string): string {
  try {
    const decoded = decodeURIComponent(value);
    return encodeURIComponent(decoded);
  } catch {
    return encodeURIComponent(value);
  }
}

// Cleans quotes/prefixes and safely URL-encodes Atlas username/password special characters.
function normalizeMongoUri(raw?: string): string {
  if (typeof raw !== 'string') return '';
  let trimmed = raw.trim();
  if (trimmed.startsWith('MONGODB_URI=')) {
    trimmed = trimmed.slice('MONGODB_URI='.length).trim();
  }
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  const schemeMatch = /^(mongodb(?:\+srv)?:\/\/)(.+)$/i.exec(trimmed);
  if (!schemeMatch) {
    return trimmed;
  }

  const scheme = schemeMatch[1];
  const rest = schemeMatch[2];
  const pathStart = rest.search(/[/?#]/);
  const authority = pathStart === -1 ? rest : rest.slice(0, pathStart);
  const suffix = pathStart === -1 ? '' : rest.slice(pathStart);

  const lastAt = authority.lastIndexOf('@');
  if (lastAt === -1) {
    return trimmed;
  }

  const userinfo = authority.slice(0, lastAt);
  const host = authority.slice(lastAt + 1);
  const firstColon = userinfo.indexOf(':');
  if (firstColon === -1) {
    return `${scheme}${safeEncodeComponent(userinfo)}@${host}${suffix}`;
  }

  const rawUser = userinfo.slice(0, firstColon);
  const rawPass = userinfo.slice(firstColon + 1);
  // Keep placeholder intact so placeholder check catches it cleanly
  if (/<(?:db_)?password>|<username>/i.test(userinfo)) {
    return `${scheme}${userinfo}@${host}${suffix}`;
  }

  return `${scheme}${safeEncodeComponent(rawUser)}:${safeEncodeComponent(rawPass)}@${host}${suffix}`;
}

function sanitizeConnectionError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  // Strip any accidental URI credentials if a driver message includes a connection string
  return raw.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, 'mongodb+srv://[redacted]');
}

export function isMongoConfigured(): boolean {
  return normalizeMongoUri(process.env.MONGODB_URI).length > 0;
}

export async function connectToMongo(): Promise<typeof mongoose> {
  const uri = normalizeMongoUri(process.env.MONGODB_URI);
  if (!uri) {
    throw new DatabaseConfigError(
      'MongoDB Atlas is not configured. Set the server-side MONGODB_URI environment variable to enable Prediction History.'
    );
  }

  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    throw new DatabaseConfigError(
      'MONGODB_URI is invalid. It must begin with "mongodb+srv://" or "mongodb://".'
    );
  }

  if (/<(?:db_)?password>|<username>/i.test(uri)) {
    throw new DatabaseConfigError(
      'MONGODB_URI still contains placeholder text (such as <password> or <username>). Replace it with your MongoDB Atlas Database Access credentials.'
    );
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  // If a previous connection dropped (readyState === 0), clear any stale resolved promise.
  if (mongoose.connection.readyState === 0) {
    connectionPromise = null;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 15000,
        maxPoolSize: 10,
      })
      .catch((err) => {
        connectionPromise = null;
        const safeMsg = sanitizeConnectionError(err);

        if (/bad auth|authentication failed|auth failed/i.test(safeMsg)) {
          throw new DatabaseConnectionError(
            'MongoDB Atlas authentication failed. Verify your Database Access username/password in MONGODB_URI (not your Atlas account password) and ensure the user has Read/Write access.',
            'MONGODB_AUTH_ERROR'
          );
        }

        throw new DatabaseConnectionError(
          `Unable to connect to MongoDB Atlas (${safeMsg}). Verify your MONGODB_URI, cluster status, and Atlas Network Access IP allowlist.`
        );
      });
  }

  return connectionPromise;
}
