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
const SERVER_VERSION = 6;
const DATA_FILE = '/tmp/anime_pixel_legends_accounts.json';
const ADMIN_FILE = '/tmp/anime_pixel_legends_admin.json';
const SERVER_HMAC_SECRET =
  (process.env.SERVER_SIGNING_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

interface StoredAccountEntry {
  accountId: string;
  serverVersion: number;
  updatedAt: number;
  secretHash?: string;
  integritySig?: string;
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

const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizePayload<T>(value: T, depth = 0): T {
  if (depth > 16 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, depth + 1)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_PROTO_KEYS.has(k)) continue;
      out[k] = sanitizePayload(v, depth + 1);
    }
    return out as T;
  }
  return value;
}

function createRateLimiter(windowMs: number, maxRequests: number, label: string) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }, Math.max(windowMs, 60_000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = getClientIp(req) || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({
        error: `Muitas requisições em ${label}. Aguarde ${retrySec}s e tente novamente.`,
      });
      return;
    }
    existing.count += 1;
    next();
  };
}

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

function hashDeviceSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

function verifyDeviceSecret(rawSecret: string, expectedHash: string): boolean {
  if (!rawSecret || !expectedHash) return false;
  const a = Buffer.from(hashDeviceSecret(rawSecret), 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function computeIntegritySig(accountId: string, updatedAt: number, saveState: Record<string, unknown>): string {
  return crypto
    .createHmac('sha256', SERVER_HMAC_SECRET)
    .update(`${accountId}:${updatedAt}:${JSON.stringify(saveState)}`)
    .digest('hex');
}

function verifyIntegritySig(entry: StoredAccountEntry): boolean {
  if (!entry.integritySig) return true; // Legacy entries prior to v6
  const expected = computeIntegritySig(entry.accountId, entry.updatedAt, entry.saveState);
  const a = Buffer.from(entry.integritySig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractDeviceSecret(req: express.Request): string {
  const raw = req.header('X-Device-Secret');
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^[a-fA-F0-9]{32,128}$/.test(trimmed) ? trimmed : '';
}

function isAllowedOrigin(req: express.Request): boolean {
  const origin = req.header('Origin');
  if (!origin) return true; // Same-origin or native fetch without Origin header
  try {
    const parsed = new URL(origin);
    const hostHeader = (req.header('Host') || '').toLowerCase();
    if (hostHeader && parsed.host.toLowerCase() === hostHeader) return true;
    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl && appUrl !== 'MY_APP_URL') {
      try {
        if (new URL(appUrl).origin === parsed.origin) return true;
      } catch {
        // Ignore invalid APP_URL
      }
    }
    if (
      parsed.protocol === 'capacitor:' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function validateSaveStatePayload(raw: unknown): { ok: true; clean: Record<string, unknown> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Payload saveState inválido.' };
  }
  const s = sanitizePayload(raw) as Record<string, unknown>;
  if (!s.resources || typeof s.resources !== 'object' || Array.isArray(s.resources)) {
    return { ok: false, error: 'Recursos inválidos no saveState.' };
  }
  if (!Array.isArray(s.heroes) || !Array.isArray(s.squad) || !s.progress || typeof s.progress !== 'object') {
    return { ok: false, error: 'Estrutura de heróis ou progresso inválida.' };
  }
  if (s.heroes.length === 0 || s.heroes.length > 300) {
    return { ok: false, error: 'Quantidade de heróis fora do limite permitido (1..300).' };
  }
  if (s.squad.length > 6) {
    return { ok: false, error: 'Esquadrão excede o máximo de 6 slots.' };
  }
  if (Array.isArray(s.pets) && s.pets.length > 300) {
    return { ok: false, error: 'Quantidade de mascotes excede o limite (300).' };
  }
  if (Array.isArray(s.gearInventory) && s.gearInventory.length > 400) {
    return { ok: false, error: 'Inventário de equipamentos excede o limite (400).' };
  }
  if (Array.isArray(s.crestInventory) && s.crestInventory.length > 400) {
    return { ok: false, error: 'Inventário de brasões excede o limite (400).' };
  }
  if (Array.isArray(s.discoveredHeroIds) && s.discoveredHeroIds.length > 150) {
    return { ok: false, error: 'Códex de heróis excede o limite (150).' };
  }
  if (Array.isArray(s.discoveredPetIds) && s.discoveredPetIds.length > 100) {
    return { ok: false, error: 'Códex de mascotes excede o limite (100).' };
  }

  const resObj = s.resources as Record<string, unknown>;
  for (const [k, v] of Object.entries(resObj)) {
    if (k === 'fragments') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) {
        return { ok: false, error: 'Fragmentos inválidos.' };
      }
      for (const fv of Object.values(v as Record<string, unknown>)) {
        if (typeof fv !== 'number' || !Number.isFinite(fv) || fv < 0) {
          return { ok: false, error: 'Valor de fragmento inválido.' };
        }
      }
      continue;
    }
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      return { ok: false, error: `Recurso "${k}" precisa ser um número não negativo.` };
    }
  }

  const prog = s.progress as Record<string, unknown>;
  if (
    typeof prog.luckLevel === 'number' &&
    (!Number.isFinite(prog.luckLevel) || prog.luckLevel < 0 || prog.luckLevel > 8)
  ) {
    return { ok: false, error: 'Nível de sorte fora do intervalo permitido (0..8).' };
  }
  if (
    typeof prog.unlockedSquadSlots === 'number' &&
    (!Number.isFinite(prog.unlockedSquadSlots) || prog.unlockedSquadSlots < 4 || prog.unlockedSquadSlots > 6)
  ) {
    return { ok: false, error: 'Slots desbloqueados fora do intervalo permitido (4..6).' };
  }

  return { ok: true, clean: s };
}

function loadDiskAccounts() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredAccountEntry>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (v && typeof v === 'object' && v.saveState && verifyIntegritySig(v)) {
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
      fs.writeFileSync(DATA_FILE, JSON.stringify(obj), { encoding: 'utf8', mode: 0o600 });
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
  app.disable('x-powered-by');
  // Trust single reverse proxy hop (prevents multi-hop X-Forwarded-For IP spoofing)
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);

  // Security Headers (compatible with AI Studio preview iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    next();
  });

  app.use(express.json({ limit: '512kb' }));

  // Malformed JSON / oversized body safeguard
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Corpo JSON malformado.' });
        return;
      }
      if (errType === 'entity.too.large') {
        res.status(413).json({ error: 'Payload excede o limite de segurança (512KB).' });
        return;
      }
    }
    next(err);
  });

  const apiGeneralLimiter = createRateLimiter(60_000, 120, 'API');
  const adminRouteLimiter = createRateLimiter(60_000, 30, 'Admin');
  const guestSaveLimiter = createRateLimiter(60_000, 45, 'Salvamento');

  app.use('/api/', apiGeneralLimiter);

  // Strict Origin check on mutating API calls
  app.use('/api/', (req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isAllowedOrigin(req)) {
      res.status(403).json({ error: 'Origem da requisição não autorizada.' });
      return;
    }
    next();
  });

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
  app.get('/api/admin/status', adminRouteLimiter, (req, res) => {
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
  app.post('/api/admin/claim', adminRouteLimiter, (req, res) => {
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

    const body = sanitizePayload(req.body) as { passcode?: unknown } | null;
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
  app.post('/api/admin/manage-ip', adminRouteLimiter, (req, res) => {
    if (!isIpAdmin(req)) {
      res.status(403).json({ error: 'Acesso negado: seu endereço IP não é Administrador.' });
      return;
    }

    const body = sanitizePayload(req.body) as { action?: unknown; ip?: unknown } | null;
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
  app.post('/api/admin/authorize-action', adminRouteLimiter, (req, res) => {
    if (!isIpAdmin(req)) {
      res.status(403).json({ error: 'Acesso negado: apenas o IP do Administrador pode executar este comando.' });
      return;
    }
    const body = sanitizePayload(req.body) as { action?: unknown } | null;
    const action = typeof body?.action === 'string' ? body.action.slice(0, 60) : 'admin_action';
    res.json({
      ok: true,
      action,
      ip: getClientIp(req),
      authorizedAt: Date.now(),
    });
  });

  app.get('/api/guest-save/:accountId', guestSaveLimiter, (req, res) => {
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
    if (!verifyIntegritySig(entry)) {
      res.status(403).json({ error: 'Assinatura de integridade do save inválida.' });
      return;
    }
    const callerSecret = extractDeviceSecret(req);
    if (entry.secretHash && !verifyDeviceSecret(callerSecret, entry.secretHash)) {
      res.status(403).json({ error: 'Chave do aparelho inválida para esta conta.' });
      return;
    }

    res.json({
      accountId: entry.accountId,
      serverVersion: entry.serverVersion,
      updatedAt: entry.updatedAt,
      saveState: entry.saveState,
    });
  });

  app.put('/api/guest-save/:accountId', guestSaveLimiter, (req, res) => {
    const accountId = req.params.accountId;
    if (!isValidAccountId(accountId)) {
      res.status(400).json({ error: 'ID de conta inválido.' });
      return;
    }
    const body = sanitizePayload(req.body) as { saveState?: unknown; updatedAt?: unknown } | null;
    if (!body) {
      res.status(400).json({ error: 'Dados de salvamento inválidos.' });
      return;
    }

    const validation = validateSaveStatePayload(body.saveState);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const callerSecret = extractDeviceSecret(req);
    const existing = accountStore.get(accountId);
    if (existing?.secretHash && !verifyDeviceSecret(callerSecret, existing.secretHash)) {
      res.status(403).json({ error: 'Não autorizado a sobrescrever os dados de outro aparelho.' });
      return;
    }

    if (accountStore.size >= 500 && !existing) {
      const oldestKey = accountStore.keys().next().value;
      if (oldestKey) accountStore.delete(oldestKey);
    }

    const safeUpdatedAt =
      typeof body.updatedAt === 'number' && Number.isFinite(body.updatedAt) && body.updatedAt > 0
        ? Math.floor(body.updatedAt)
        : Date.now();
    const secretHash = existing?.secretHash || (callerSecret ? hashDeviceSecret(callerSecret) : undefined);
    const integritySig = computeIntegritySig(accountId, safeUpdatedAt, validation.clean);

    const entry: StoredAccountEntry = {
      accountId,
      serverVersion: SERVER_VERSION,
      updatedAt: safeUpdatedAt,
      secretHash,
      integritySig,
      saveState: validation.clean,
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
