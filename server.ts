import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SERVER_VERSION = 5;
const DATA_FILE = '/tmp/anime_pixel_legends_accounts.json';
const ADMIN_FILE = '/tmp/anime_pixel_legends_admin.json';

interface StoredAccountEntry {
  accountId: string;
  serverVersion: number;
  updatedAt: number;
  saveState: Record<string, unknown>;
}

interface AdminConfigFile {
  allowedIps: string[];
  passcodeHash: string | null;
}

const accountStore = new Map<string, StoredAccountEntry>();
let adminConfig: AdminConfigFile = {
  allowedIps: [],
  passcodeHash: null,
};
const claimFailures = new Map<string, { count: number; resetAt: number }>();

function normalizeIp(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let ip = raw.split(',')[0].trim();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  if (ip === '::1') {
    ip = '127.0.0.1';
  }
  return ip;
}

function isValidIpString(ip: string): boolean {
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip);
}

function maskIp(ip: string): string {
  if (!ip) return 'desconhecido';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.***.***.${parts[3]}`;
    }
  }
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]}:***:${parts[parts.length - 1]}`;
    }
  }
  return '***';
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derivedBuf = crypto.scryptSync(passcode, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function verifyEnvPasscode(passcode: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(passcode).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function loadDiskAccounts() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredAccountEntry>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (v && typeof v === 'object' && v.saveState) {
        accountStore.set(k, v);
      }
    });
  } catch {
    // Ignore corrupt cache file on boot
  }
}

function loadAdminConfig() {
  try {
    if (fs.existsSync(ADMIN_FILE)) {
      const raw = fs.readFileSync(ADMIN_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AdminConfigFile>;
      if (Array.isArray(parsed.allowedIps)) {
        adminConfig.allowedIps = Array.from(
          new Set(parsed.allowedIps.map((x) => normalizeIp(x)).filter(isValidIpString))
        );
      }
      if (typeof parsed.passcodeHash === 'string' && parsed.passcodeHash.includes(':')) {
        adminConfig.passcodeHash = parsed.passcodeHash;
      }
    }
  } catch {
    // Ignore corrupt admin config on boot
  }
}

function saveAdminConfig() {
  try {
    fs.writeFileSync(ADMIN_FILE, JSON.stringify(adminConfig), { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Non-fatal in ephemeral containers
  }
}

function getEffectiveAllowedIps(): string[] {
  const envRaw = process.env.ADMIN_ALLOWED_IPS || '';
  const envIps = envRaw
    .split(',')
    .map((x) => normalizeIp(x))
    .filter(isValidIpString);
  return Array.from(new Set([...adminConfig.allowedIps, ...envIps]));
}

function getClientIp(req: express.Request): string {
  return normalizeIp(req.ip || req.socket.remoteAddress);
}

function isIpAdmin(req: express.Request): boolean {
  const clientIp = getClientIp(req);
  if (!clientIp) return false;
  return getEffectiveAllowedIps().includes(clientIp);
}

let flushTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleFlushAccounts() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      const obj: Record<string, StoredAccountEntry> = {};
      let count = 0;
      for (const [k, v] of accountStore.entries()) {
        if (count >= 500) break;
        obj[k] = v;
        count += 1;
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(obj), 'utf8');
    } catch {
      // Non-fatal in ephemeral containers
    }
  }, 800);
}

function isValidAccountId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,80}$/.test(id);
}

async function startServer() {
  loadDiskAccounts();
  loadAdminConfig();

  const app = express();
  app.set('trust proxy', true);
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      serverVersion: SERVER_VERSION,
      accountsCached: accountStore.size,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  app.get('/api/server-version', (_req, res) => {
    res.json({
      serverVersion: SERVER_VERSION,
      minSupportedVersion: 1,
      updatedAt: Date.now(),
    });
  });

  // IP-Gated Admin Status (never leaks full allowlist to unauthorized IPs)
  app.get('/api/admin/status', (req, res) => {
    const clientIp = getClientIp(req);
    const allowedIps = getEffectiveAllowedIps();
    const isAdmin = Boolean(clientIp && allowedIps.includes(clientIp));
    const hasPasscode = Boolean(process.env.ADMIN_PASSCODE || adminConfig.passcodeHash);
    const needsFirstSetup = !hasPasscode && allowedIps.length === 0;

    res.json({
      isAdmin,
      needsFirstSetup,
      currentIpMasked: maskIp(clientIp),
      currentIp: isAdmin || needsFirstSetup ? clientIp : undefined,
      allowedIps: isAdmin ? allowedIps : undefined,
      allowedIpsCount: allowedIps.length,
    });
  });

  // Authorize caller's current IP via first-time Admin Passcode setup or existing Passcode
  app.post('/api/admin/claim', (req, res) => {
    const clientIp = getClientIp(req);
    if (!isValidIpString(clientIp)) {
      res.status(400).json({ error: 'Não foi possível identificar um endereço IP válido.' });
      return;
    }

    const now = Date.now();
    const failEntry = claimFailures.get(clientIp);
    if (failEntry && failEntry.resetAt > now && failEntry.count >= 6) {
      res.status(429).json({
        error: 'Muitas tentativas incorretas. Aguarde alguns minutos antes de tentar novamente.',
      });
      return;
    }

    const body = req.body as { passcode?: unknown } | null;
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'A senha de Administrador precisa ter entre 6 e 128 caracteres.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const existingAllowed = getEffectiveAllowedIps();
    const needsFirstSetup = !envPasscode && !adminConfig.passcodeHash && existingAllowed.length === 0;

    let verified = false;
    if (needsFirstSetup) {
      adminConfig.passcodeHash = hashPasscode(passcode);
      verified = true;
    } else if (envPasscode) {
      verified = verifyEnvPasscode(passcode, envPasscode);
    } else if (adminConfig.passcodeHash) {
      verified = verifyPasscodeHash(passcode, adminConfig.passcodeHash);
    }

    if (!verified) {
      const nextCount = failEntry && failEntry.resetAt > now ? failEntry.count + 1 : 1;
      claimFailures.set(clientIp, { count: nextCount, resetAt: now + 5 * 60 * 1000 });
      res.status(403).json({ error: 'Senha de Administrador incorreta para este servidor.' });
      return;
    }

    claimFailures.delete(clientIp);
    if (!adminConfig.allowedIps.includes(clientIp)) {
      adminConfig.allowedIps.push(clientIp);
    }
    saveAdminConfig();

    const updatedAllowed = getEffectiveAllowedIps();
    res.json({
      ok: true,
      isAdmin: true,
      currentIp: clientIp,
      allowedIps: updatedAllowed,
    });
  });

  // Add or remove authorized admin IPs (only callable from an already authorized IP)
  app.post('/api/admin/manage-ip', (req, res) => {
    if (!isIpAdmin(req)) {
      res.status(403).json({ error: 'Acesso negado: seu endereço IP não é Administrador.' });
      return;
    }

    const body = req.body as { action?: unknown; ip?: unknown } | null;
    const action = body?.action;
    const targetIp = normalizeIp(typeof body?.ip === 'string' ? body.ip : '');
    if ((action !== 'add' && action !== 'remove') || !isValidIpString(targetIp)) {
      res.status(400).json({ error: 'Endereço IP inválido.' });
      return;
    }

    if (action === 'add') {
      if (!adminConfig.allowedIps.includes(targetIp)) {
        adminConfig.allowedIps.push(targetIp);
      }
    } else {
      adminConfig.allowedIps = adminConfig.allowedIps.filter((ip) => ip !== targetIp);
    }
    saveAdminConfig();

    res.json({
      ok: true,
      allowedIps: getEffectiveAllowedIps(),
      isAdmin: isIpAdmin(req),
    });
  });

  // Server-side IP verification checkpoint before executing privileged admin tools
  app.post('/api/admin/authorize-action', (req, res) => {
    if (!isIpAdmin(req)) {
      res.status(403).json({ error: 'Acesso negado: apenas o IP do Administrador pode executar este comando.' });
      return;
    }
    const body = req.body as { action?: unknown } | null;
    const action = typeof body?.action === 'string' ? body.action.slice(0, 60) : 'admin_action';
    res.json({
      ok: true,
      action,
      ip: getClientIp(req),
      authorizedAt: Date.now(),
    });
  });

  app.get('/api/guest-save/:accountId', (req, res) => {
    const accountId = req.params.accountId;
    if (!isValidAccountId(accountId)) {
      res.status(400).json({ error: 'ID de conta inválido.' });
      return;
    }
    const entry = accountStore.get(accountId);
    if (!entry) {
      res.status(404).json({ error: 'Conta ainda não salva neste servidor.' });
      return;
    }
    res.json(entry);
  });

  app.put('/api/guest-save/:accountId', (req, res) => {
    const accountId = req.params.accountId;
    if (!isValidAccountId(accountId)) {
      res.status(400).json({ error: 'ID de conta inválido.' });
      return;
    }
    const body = req.body as { saveState?: Record<string, unknown>; updatedAt?: number } | null;
    if (!body || !body.saveState || typeof body.saveState !== 'object') {
      res.status(400).json({ error: 'Dados de salvamento inválidos.' });
      return;
    }

    if (accountStore.size >= 500 && !accountStore.has(accountId)) {
      const oldestKey = accountStore.keys().next().value;
      if (oldestKey) accountStore.delete(oldestKey);
    }

    const entry: StoredAccountEntry = {
      accountId,
      serverVersion: SERVER_VERSION,
      updatedAt: typeof body.updatedAt === 'number' ? body.updatedAt : Date.now(),
      saveState: body.saveState,
    };
    accountStore.set(accountId, entry);
    scheduleFlushAccounts();

    res.json({
      ok: true,
      serverVersion: SERVER_VERSION,
      updatedAt: entry.updatedAt,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Anime Pixel Ultimate server running on http://0.0.0.0:${PORT} (v${SERVER_VERSION})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
