import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_DB_PATH = path.resolve(
  __dirname,
  'team-pulse-availability-tracker',
  'backend',
  'team_pulse.db'
);

const FALLBACK_DB_PATH = path.join(os.tmpdir(), 'team_pulse.db');

const SAMPLE_MEMBERS: Array<[string, string, number]> = [
  ['Maya Lin', 'Project Manager', 1],
  ['Ethan Brooks', 'Frontend Developer', 1],
  ['Priya Nair', 'Backend Developer', 0],
  ['Lucas Meyer', 'UI/UX Designer', 1],
  ['Sofia Alvarez', 'Database Engineer', 1],
  ['Noah Kim', 'QA Tester', 0],
  ['Liam Patel', 'Python Developer', 1],
  ['Hannah Chen', 'Software Engineer', 0],
];

interface MemberRecord {
  id: number;
  name: string;
  role: string;
  available: boolean;
}

let activeDbPath = DEFAULT_DB_PATH;

function getDatabasePath(): string {
  return process.env.DATABASE_PATH?.trim() || DEFAULT_DB_PATH;
}

function openDatabase(): DatabaseSync {
  const preferredPath = getDatabasePath();
  try {
    fs.mkdirSync(path.dirname(preferredPath), { recursive: true });
    const db = new DatabaseSync(preferredPath);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
    activeDbPath = preferredPath;
    return db;
  } catch (err) {
    console.warn(
      `Could not open SQLite at ${preferredPath}, falling back to ${FALLBACK_DB_PATH}:`,
      err instanceof Error ? err.message : err
    );
    fs.mkdirSync(path.dirname(FALLBACK_DB_PATH), { recursive: true });
    const db = new DatabaseSync(FALLBACK_DB_PATH);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
    activeDbPath = FALLBACK_DB_PATH;
    return db;
  }
}

function initDatabase(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      available BOOLEAN NOT NULL DEFAULT 0
    );
  `);

  const countRow = db
    .prepare('SELECT COUNT(*) AS count FROM members;')
    .get() as { count: number } | undefined;

  if (!countRow || Number(countRow.count) === 0) {
    const insertStmt = db.prepare(
      'INSERT INTO members (name, role, available) VALUES (?, ?, ?);'
    );
    for (const [name, role, available] of SAMPLE_MEMBERS) {
      insertStmt.run(name, role, available);
    }
  }
}

function serializeMember(row: Record<string, unknown>): MemberRecord {
  return {
    id: Number(row.id),
    name: String(row.name),
    role: String(row.role),
    available: Boolean(row.available),
  };
}

async function startServer() {
  const db = openDatabase();
  initDatabase(db);

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json());

  // Catch malformed JSON bodies cleanly
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON body. Expected application/json.' });
      return;
    }
    next(err);
  });

  const handleHealth = (_req: Request, res: Response) => {
    try {
      const rows = db.prepare('SELECT id FROM members;').all();
      res.status(200).json({
        status: 'ok',
        service: 'team-pulse-backend',
        database: 'connected',
        member_count: rows.length,
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        service: 'team-pulse-backend',
        database: 'error',
        error: error instanceof Error ? error.message : 'Database health check failed',
      });
    }
  };

  const handleGetMembers = (_req: Request, res: Response) => {
    try {
      const rows = db
        .prepare('SELECT id, name, role, available FROM members ORDER BY id ASC;')
        .all() as Array<Record<string, unknown>>;
      res.status(200).json({ members: rows.map(serializeMember) });
    } catch (error) {
      res.status(500).json({
        error: 'Database error while retrieving team members.',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  const handlePatchMember = (req: Request, res: Response) => {
    const rawId = req.params.id;
    const memberId = Number(rawId);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      res.status(400).json({ error: 'Member ID must be a positive integer.' });
      return;
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }

    if (!Object.prototype.hasOwnProperty.call(body, 'available')) {
      res.status(400).json({ error: "Missing required field 'available'." });
      return;
    }

    const availableValue = (body as Record<string, unknown>).available;
    if (typeof availableValue !== 'boolean') {
      res.status(400).json({
        error: "Field 'available' must be a strict boolean (true or false).",
      });
      return;
    }

    try {
      const updateResult = db
        .prepare('UPDATE members SET available = ? WHERE id = ?;')
        .run(availableValue ? 1 : 0, memberId);

      if (updateResult.changes === 0) {
        res.status(404).json({ error: `Team member with id ${memberId} not found.` });
        return;
      }

      const updatedRow = db
        .prepare('SELECT id, name, role, available FROM members WHERE id = ?;')
        .get(memberId) as Record<string, unknown> | undefined;

      if (!updatedRow) {
        res.status(404).json({ error: `Team member with id ${memberId} not found.` });
        return;
      }

      res.status(200).json({ member: serializeMember(updatedRow) });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to persist availability update in database.',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  // Primary routes matching Flask API contract
  app.get('/health', handleHealth);
  app.get('/members', handleGetMembers);
  app.patch('/members/:id', handlePatchMember);

  // Also expose /api/* aliases
  app.get('/api/health', handleHealth);
  app.get('/api/members', handleGetMembers);
  app.patch('/api/members/:id', handlePatchMember);

  const distDir = path.resolve(__dirname, 'dist');
  const useProductionAssets =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.join(distDir, 'index.html'));

  if (!useProductionAssets) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Fallback error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error.' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TEAM PULSE server running on http://0.0.0.0:${PORT} (SQLite: ${activeDbPath})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TEAM PULSE server:', err);
  process.exit(1);
});
