import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  Committee,
  MedicalCenter,
  MonthlyMinute,
} from '../src/types/minutes.js';
import {
  deleteCenterInTurso,
  deleteCommitteeInTurso,
  deleteMinuteInTurso,
  fetchArchiveMinutes,
  fetchBootstrapData,
  fetchCentersWithStats,
  fetchMinutesWindow,
  isTursoConfigured,
  restoreFullBackupToTurso,
  upsertCenterInTurso,
  upsertCommitteeInTurso,
  upsertMinuteInTurso,
} from './turso.js';

const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB cap (within Vercel serverless payload limit)
const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const YEAR_REGEX = /^\d{4}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,100}$/;

type ApiRequest = IncomingMessage & {
  body?: unknown;
  query?: Record<string, unknown>;
};

export function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate',
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function getQueryParam(req: ApiRequest, key: string): string | undefined {
  if (req.query && key in req.query) {
    const val = req.query[key];
    if (typeof val === 'string') return val;
    if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  }
  try {
    const parsed = new URL(req.url ?? '/', 'http://localhost');
    const val = parsed.searchParams.get(key);
    return val ?? undefined;
  } catch {
    return undefined;
  }
}

async function readJsonBody<T>(req: ApiRequest): Promise<T> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body) as T;
    }
    return req.body as T;
  }

  return new Promise<T>((resolve, reject) => {
    let raw = '';
    let size = 0;

    req.on('data', (chunk: Buffer | string) => {
      const piece = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      size += Buffer.byteLength(piece, 'utf8');
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      raw += piece;
    });

    req.on('end', () => {
      if (!raw.trim()) {
        resolve({} as T);
        return;
      }
      try {
        resolve(JSON.parse(raw) as T);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', () => {
      reject(new Error('READ_ERROR'));
    });
  });
}

function isValidId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ID_REGEX.test(value);
}

function isValidMonthKey(value: unknown): value is string {
  return typeof value === 'string' && MONTH_KEY_REGEX.test(value);
}

const VALID_ORDINALS = new Set(['first', 'second', 'third', 'fourth', 'last']);

function isValidCenter(value: unknown): value is MedicalCenter {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<MedicalCenter>;
  const validWeekday =
    c.meetingWeekday === undefined ||
    c.meetingWeekday === null ||
    (typeof c.meetingWeekday === 'number' &&
      Number.isInteger(c.meetingWeekday) &&
      c.meetingWeekday >= 0 &&
      c.meetingWeekday <= 6);
  const validOrdinal =
    c.meetingWeekOrdinal === undefined ||
    (typeof c.meetingWeekOrdinal === 'string' &&
      VALID_ORDINALS.has(c.meetingWeekOrdinal));

  return (
    isValidId(c.id) &&
    typeof c.name === 'string' &&
    c.name.trim().length > 0 &&
    c.name.length <= 200 &&
    validWeekday &&
    validOrdinal
  );
}

function isValidCommittee(value: unknown): value is Committee {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<Committee>;
  return (
    isValidId(c.id) &&
    isValidId(c.centerId) &&
    typeof c.name === 'string' &&
    c.name.trim().length > 0 &&
    c.name.length <= 200
  );
}

function isValidMinute(value: unknown): value is MonthlyMinute {
  if (!value || typeof value !== 'object') return false;
  const m = value as Partial<MonthlyMinute>;
  return (
    isValidId(m.id) &&
    isValidId(m.committeeId) &&
    isValidMonthKey(m.monthKey) &&
    Boolean(m.invitation && typeof m.invitation === 'object') &&
    Array.isArray(m.members) &&
    Array.isArray(m.accomplishedTopics) &&
    Array.isArray(m.notAccomplishedTopics) &&
    Array.isArray(m.currentTopics)
  );
}

function handleServerError(res: ServerResponse, err: unknown): void {
  const message = err instanceof Error ? err.message : 'UNKNOWN';
  const lower = message.toLowerCase();
  const rawCode =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const safeLibsqlCode = /^[A-Z0-9_]{2,48}$/.test(rawCode) ? rawCode : undefined;
  const httpStatusMatch = message.match(/\bHTTP status (\d{3})\b/i);
  const httpStatus = httpStatusMatch ? Number(httpStatusMatch[1]) : undefined;

  if (message === 'PAYLOAD_TOO_LARGE') {
    sendJson(res, 413, { error: 'حجم البيانات المرسلة يتجاوز الحد المسموح به' });
    return;
  }
  if (message === 'INVALID_JSON') {
    sendJson(res, 400, { error: 'صيغة البيانات المرسلة غير صالحة' });
    return;
  }
  if (message === 'TURSO_NOT_CONFIGURED') {
    sendJson(res, 503, { error: 'قاعدة بيانات Turso غير مهيأة في متغيرات البيئة' });
    return;
  }

  // Never log tokens or expose raw database URLs/SQL to clients
  console.error('[Turso API Error]:', safeLibsqlCode || 'ERR', message);

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('unauthorized') ||
    lower.includes('forbidden') ||
    lower.includes('jwt') ||
    lower.includes('auth') ||
    (safeLibsqlCode === 'SERVER_ERROR' && lower.includes('token'))
  ) {
    sendJson(res, 500, {
      code: 'TURSO_AUTH_ERROR',
      ...(safeLibsqlCode ? { libsqlCode: safeLibsqlCode } : {}),
      ...(httpStatus ? { httpStatus } : {}),
      error:
        'فشل التحقق من رمز قاعدة البيانات (TURSO_AUTH_TOKEN) — يرجى تجديده وتحديثه في إعدادات Vercel',
    });
    return;
  }

  if (lower.includes('readonly') || lower.includes('read-only') || lower.includes('read only')) {
    sendJson(res, 500, {
      code: 'TURSO_READONLY',
      ...(safeLibsqlCode ? { libsqlCode: safeLibsqlCode } : {}),
      error:
        'رمز الاتصال بـ Turso للقراءة فقط — يرجى إنشاء رمز بصلاحية القراءة والكتابة (Read & Write) وتحديثه في إعدادات Vercel',
    });
    return;
  }

  if (
    httpStatus === 402 ||
    httpStatus === 404 ||
    httpStatus === 429 ||
    lower.includes('402') ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('archived') ||
    lower.includes('suspended') ||
    lower.includes('blocked')
  ) {
    sendJson(res, 500, {
      code: 'TURSO_UNAVAILABLE',
      ...(safeLibsqlCode ? { libsqlCode: safeLibsqlCode } : {}),
      ...(httpStatus ? { httpStatus } : {}),
      error:
        'قاعدة بيانات Turso غير متاحة حالياً أو تم تجاوز حد الاستخدام الشهري — يرجى مراجعة لوحة تحكم Turso',
    });
    return;
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('url_')
  ) {
    sendJson(res, 500, {
      code: 'TURSO_NETWORK_ERROR',
      ...(safeLibsqlCode ? { libsqlCode: safeLibsqlCode } : {}),
      error:
        'تعذر الاتصال بخادم قاعدة بيانات Turso — يرجى التحقق من رابط TURSO_DATABASE_URL في إعدادات Vercel',
    });
    return;
  }

  const structuralHintMatch = message.match(
    /(no such (?:column|table|index|trigger):\s*[a-zA-Z0-9_.-]+|table [a-zA-Z0-9_]+ has no column named [a-zA-Z0-9_]+|syntax error near [^\n]{1,32}|UNIQUE constraint failed:\s*[a-zA-Z0-9_., ]+)/i,
  );
  const safeSqlHint = structuralHintMatch ? structuralHintMatch[1] : undefined;

  sendJson(res, 500, {
    code: 'TURSO_QUERY_ERROR',
    ...(safeLibsqlCode ? { libsqlCode: safeLibsqlCode } : {}),
    ...(httpStatus ? { httpStatus } : {}),
    ...(safeSqlHint ? { sqlHint: safeSqlHint } : {}),
    error: 'تعذر إتمام العملية مع قاعدة البيانات',
  });
}

export async function handleCenters(
  req: ApiRequest,
  res: ServerResponse,
): Promise<void> {
  if (!isTursoConfigured()) {
    if (req.method === 'GET') {
      sendJson(res, 200, { mode: 'local', centers: [], centerStats: [] });
      return;
    }
    sendJson(res, 200, { mode: 'local', saved: false, deleted: false });
    return;
  }

  try {
    if (req.method === 'GET') {
      const result = await fetchCentersWithStats();
      sendJson(res, 200, { mode: 'turso', ...result });
      return;
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const body = await readJsonBody<{
        center?: unknown;
        initialCommittee?: unknown;
        initialMinute?: unknown;
      }>(req);

      if (!isValidCenter(body.center)) {
        sendJson(res, 400, { error: 'بيانات المركز غير مكتملة أو غير صالحة' });
        return;
      }

      let validInitialCommittee: Committee | undefined;
      if (body.initialCommittee !== undefined) {
        if (
          !isValidCommittee(body.initialCommittee) ||
          body.initialCommittee.centerId !== body.center.id
        ) {
          sendJson(res, 400, { error: 'بيانات اللجنة المبدئية غير صالحة' });
          return;
        }
        validInitialCommittee = body.initialCommittee;
      }

      let validInitialMinute: MonthlyMinute | undefined;
      if (body.initialMinute !== undefined) {
        if (
          !isValidMinute(body.initialMinute) ||
          (validInitialCommittee &&
            body.initialMinute.committeeId !== validInitialCommittee.id)
        ) {
          sendJson(res, 400, { error: 'بيانات المحضر المبدئي غير صالحة' });
          return;
        }
        validInitialMinute = body.initialMinute;
      }

      await upsertCenterInTurso(
        body.center,
        validInitialCommittee,
        validInitialMinute,
      );
      sendJson(res, 200, { mode: 'turso', saved: true });
      return;
    }

    if (req.method === 'DELETE') {
      const id = getQueryParam(req, 'id');
      if (!isValidId(id)) {
        sendJson(res, 400, { error: 'معرف المركز غير صالح' });
        return;
      }

      await deleteCenterInTurso(id);
      sendJson(res, 200, { mode: 'turso', deleted: true });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    handleServerError(res, err);
  }
}

export async function handleBootstrap(
  req: ApiRequest,
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  if (!isTursoConfigured()) {
    sendJson(res, 200, { mode: 'local' });
    return;
  }

  try {
    const centerId = getQueryParam(req, 'centerId');
    const committeeId = getQueryParam(req, 'committeeId');
    const monthKey = getQueryParam(req, 'monthKey');
    const includeCenters = getQueryParam(req, 'includeCenters') !== '0';

    if (centerId && !isValidId(centerId)) {
      sendJson(res, 400, { error: 'معرف المركز غير صالح' });
      return;
    }
    if (committeeId && !isValidId(committeeId)) {
      sendJson(res, 400, { error: 'معرف اللجنة غير صالح' });
      return;
    }
    if (monthKey && !isValidMonthKey(monthKey)) {
      sendJson(res, 400, { error: 'صيغة الشهر غير صالحة' });
      return;
    }

    const result = await fetchBootstrapData(
      centerId,
      committeeId,
      monthKey,
      includeCenters,
    );
    sendJson(res, 200, {
      mode: 'turso',
      ...result,
    });
  } catch (err) {
    handleServerError(res, err);
  }
}

export async function handleArchive(
  req: ApiRequest,
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  if (!isTursoConfigured()) {
    sendJson(res, 200, { mode: 'local', minutes: [] });
    return;
  }

  try {
    const centerId = getQueryParam(req, 'centerId');
    const committeeId = getQueryParam(req, 'committeeId');
    const year = getQueryParam(req, 'year');

    if (centerId && centerId !== 'all' && !isValidId(centerId)) {
      sendJson(res, 400, { error: 'معرف المركز غير صالح' });
      return;
    }
    if (committeeId && committeeId !== 'all' && !isValidId(committeeId)) {
      sendJson(res, 400, { error: 'معرف اللجنة غير صالح' });
      return;
    }
    if (year && year !== 'all' && !YEAR_REGEX.test(year)) {
      sendJson(res, 400, { error: 'السنة غير صالحة' });
      return;
    }

    const result = await fetchArchiveMinutes({
      centerId: centerId && centerId !== 'all' ? centerId : undefined,
      committeeId: committeeId && committeeId !== 'all' ? committeeId : undefined,
      year: year && year !== 'all' ? year : undefined,
    });

    sendJson(res, 200, { mode: 'turso', ...result });
  } catch (err) {
    handleServerError(res, err);
  }
}

export async function handleCommittees(
  req: ApiRequest,
  res: ServerResponse,
): Promise<void> {
  if (!isTursoConfigured()) {
    sendJson(res, 200, { mode: 'local', saved: false, deleted: false });
    return;
  }

  try {
    if (req.method === 'POST' || req.method === 'PUT') {
      const body = await readJsonBody<{
        committee?: unknown;
        initialMinute?: unknown;
      }>(req);

      if (!isValidCommittee(body.committee)) {
        sendJson(res, 400, { error: 'بيانات اللجنة غير مكتملة أو غير صالحة' });
        return;
      }

      let validInitialMinute: MonthlyMinute | undefined;
      if (body.initialMinute !== undefined) {
        if (!isValidMinute(body.initialMinute)) {
          sendJson(res, 400, { error: 'بيانات المحضر المبدئي غير صالحة' });
          return;
        }
        validInitialMinute = body.initialMinute;
      }

      await upsertCommitteeInTurso(body.committee, validInitialMinute);
      sendJson(res, 200, { mode: 'turso', saved: true });
      return;
    }

    if (req.method === 'DELETE') {
      const id = getQueryParam(req, 'id');
      if (!isValidId(id)) {
        sendJson(res, 400, { error: 'معرف اللجنة غير صالح' });
        return;
      }

      await deleteCommitteeInTurso(id);
      sendJson(res, 200, { mode: 'turso', deleted: true });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    handleServerError(res, err);
  }
}

export async function handleMinutes(
  req: ApiRequest,
  res: ServerResponse,
): Promise<void> {
  if (!isTursoConfigured()) {
    if (req.method === 'GET') {
      sendJson(res, 200, { mode: 'local', minutes: [] });
      return;
    }
    sendJson(res, 200, { mode: 'local', saved: false });
    return;
  }

  try {
    if (req.method === 'GET') {
      const committeeId = getQueryParam(req, 'committeeId');
      const monthKey = getQueryParam(req, 'monthKey');
      const includeSummaries = getQueryParam(req, 'includeSummaries') === '1';

      if (!isValidId(committeeId)) {
        sendJson(res, 400, { error: 'معرف اللجنة مطلوب وصالح' });
        return;
      }
      if (monthKey && !isValidMonthKey(monthKey)) {
        sendJson(res, 400, { error: 'صيغة الشهر غير صالحة' });
        return;
      }

      const result = await fetchMinutesWindow(committeeId, monthKey, includeSummaries);
      sendJson(res, 200, { mode: 'turso', ...result });
      return;
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const body = await readJsonBody<{ minute?: unknown }>(req);
      if (!isValidMinute(body.minute)) {
        sendJson(res, 400, { error: 'بيانات المحضر غير مكتملة أو غير صالحة' });
        return;
      }

      await upsertMinuteInTurso(body.minute);
      sendJson(res, 200, { mode: 'turso', saved: true });
      return;
    }

    if (req.method === 'DELETE') {
      const id = getQueryParam(req, 'id');
      if (!isValidId(id)) {
        sendJson(res, 400, { error: 'معرف المحضر غير صالح' });
        return;
      }

      await deleteMinuteInTurso(id);
      sendJson(res, 200, { mode: 'turso', deleted: true });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    handleServerError(res, err);
  }
}

export async function handleBackup(
  req: ApiRequest,
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  if (!isTursoConfigured()) {
    sendJson(res, 200, { mode: 'local', applied: false });
    return;
  }

  try {
    const body = await readJsonBody<{
      centers?: unknown;
      committees?: unknown;
      minutes?: unknown;
      seedIfEmptyOnly?: unknown;
      mergeMode?: unknown;
    }>(req);

    if (
      !Array.isArray(body.centers) ||
      !Array.isArray(body.committees) ||
      !Array.isArray(body.minutes) ||
      body.centers.length > 200 ||
      body.committees.length > 500 ||
      body.minutes.length > 4000
    ) {
      sendJson(res, 400, { error: 'بيانات النسخة الاحتياطية غير صالحة' });
      return;
    }

    const validCenters: MedicalCenter[] = [];
    for (const c of body.centers) {
      if (!isValidCenter(c)) {
        sendJson(res, 400, { error: 'أحد المراكز في النسخة الاحتياطية غير صالح' });
        return;
      }
      validCenters.push(c);
    }

    const validCommittees: Committee[] = [];
    for (const c of body.committees) {
      if (!isValidCommittee(c)) {
        sendJson(res, 400, { error: 'إحدى اللجان في النسخة الاحتياطية غير صالحة' });
        return;
      }
      validCommittees.push(c);
    }

    const validMinutes: MonthlyMinute[] = [];
    for (const m of body.minutes) {
      if (!isValidMinute(m)) {
        sendJson(res, 400, { error: 'أحد المحاضر في النسخة الاحتياطية غير صالح' });
        return;
      }
      validMinutes.push(m);
    }

    const result = await restoreFullBackupToTurso(
      validCenters,
      validCommittees,
      validMinutes,
      body.seedIfEmptyOnly === true,
      body.mergeMode === true,
    );
    sendJson(res, 200, { mode: 'turso', ...result });
  } catch (err) {
    handleServerError(res, err);
  }
}
