import { createClient, type Client, type InStatement } from '@libsql/client/web';
import type {
  CenterStats,
  Committee,
  CommitteeSettings,
  MedicalCenter,
  MinuteSummary,
  MonthlyMinute,
} from '../src/types/minutes.js';

const DEFAULT_CENTER_ID = 'center_main';

/**
 * Schema version stored in standard table `_schema_meta` (1 PK row read on cold start,
 * 0 reads once cached in warm serverless memory — avoids PRAGMA user_version restrictions on Turso Cloud).
 */
const SCHEMA_VERSION = 5;

let cachedClient: Client | null = null;
let cachedClientKey = '';
let schemaReadyPromise: Promise<void> | null = null;

function stripWrappingQuotes(raw: string | undefined): string {
  if (!raw) return '';
  let clean = raw.trim();
  if (
    (clean.startsWith('"') && clean.endsWith('"')) ||
    (clean.startsWith("'") && clean.endsWith("'"))
  ) {
    clean = clean.slice(1, -1).trim();
  }
  return clean;
}

function getTursoEnv(): { url: string; authToken?: string } | null {
  const url = stripWrappingQuotes(process.env.TURSO_DATABASE_URL);
  const rawToken = stripWrappingQuotes(process.env.TURSO_AUTH_TOKEN);
  const authToken = rawToken ? rawToken.replace(/\s+/g, '') : undefined;
  if (!url) return null;
  if (
    !url.startsWith('libsql://') &&
    !url.startsWith('https://') &&
    !url.startsWith('http://') &&
    !url.startsWith('wss://') &&
    !url.startsWith('ws://')
  ) {
    return null;
  }
  return { url, authToken };
}

export function isTursoConfigured(): boolean {
  return getTursoEnv() !== null;
}

export function getTursoClient(): Client {
  const env = getTursoEnv();
  if (!env) {
    throw new Error('TURSO_NOT_CONFIGURED');
  }

  const key = `${env.url}::${env.authToken ? 'auth' : 'noauth'}`;
  if (cachedClient && cachedClientKey === key) {
    return cachedClient;
  }

  cachedClient = createClient({
    url: env.url,
    authToken: env.authToken,
  });
  cachedClientKey = key;
  schemaReadyPromise = null;
  return cachedClient;
}

const BASE_SCHEMA_STATEMENTS: InStatement[] = [
  `CREATE TABLE IF NOT EXISTS _schema_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS centers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    organization TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    meeting_weekday INTEGER,
    meeting_week_ordinal TEXT NOT NULL DEFAULT 'first',
    committees_count INTEGER NOT NULL DEFAULT 0,
    minutes_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS committees (
    id TEXT PRIMARY KEY,
    center_id TEXT NOT NULL DEFAULT 'center_main',
    name TEXT NOT NULL,
    organization TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    settings_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (center_id) REFERENCES centers(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS monthly_minutes (
    id TEXT PRIMARY KEY,
    center_id TEXT NOT NULL DEFAULT 'center_main',
    committee_id TEXT NOT NULL,
    month_key TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    meeting_number TEXT NOT NULL DEFAULT '',
    meeting_date TEXT NOT NULL DEFAULT '',
    topics_count INTEGER NOT NULL DEFAULT 0,
    members_count INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (committee_id) REFERENCES committees(id) ON DELETE CASCADE
  )`,
];

/**
 * Tuned covering and composite indexes designed specifically to minimize Turso row reads:
 * - Drops redundant/non-covering legacy indexes so SQLite avoids double-lookups and write bloat.
 * - Covering index on `centers` serves the entire login directory + counters in 1 index read/center.
 * - Covering index on `committees` serves all center committees in 1 index read/committee (0 table lookups).
 * - Unique composite index on `monthly_minutes (committee_id, month_key DESC)` serves LIMIT 2 windows & upserts.
 * - Covering index `idx_minutes_committee_summary` serves sidebar/archive summaries without touching `payload_json`.
 * - Composite index `idx_minutes_center_month` serves center-scoped archives & cascade deletes with 0 JOINs and 0 temp sorts.
 */
const INDEX_MIGRATION_STATEMENTS: InStatement[] = [
  `DROP INDEX IF EXISTS idx_centers_created_at`,
  `DROP INDEX IF EXISTS idx_committees_created_at`,
  `DROP INDEX IF EXISTS idx_committees_center_id`,
  `DROP INDEX IF EXISTS idx_minutes_month_key_desc`,
  `CREATE INDEX IF NOT EXISTS idx_centers_list_covering
    ON centers (
      created_at ASC,
      id,
      name,
      organization,
      description,
      meeting_weekday,
      meeting_week_ordinal,
      committees_count,
      minutes_count
    )`,
  `CREATE INDEX IF NOT EXISTS idx_committees_center_covering
    ON committees (
      center_id,
      created_at ASC,
      id,
      name,
      organization,
      description,
      settings_json
    )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_minutes_committee_month
    ON monthly_minutes (committee_id, month_key DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_minutes_committee_summary
    ON monthly_minutes (
      committee_id,
      month_key DESC,
      id,
      meeting_number,
      meeting_date,
      topics_count,
      members_count,
      updated_at
    )`,
  `CREATE INDEX IF NOT EXISTS idx_minutes_center_month
    ON monthly_minutes (center_id, month_key DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_minutes_month_key_desc
    ON monthly_minutes (month_key DESC)`,
];

/**
 * O(1) counter-maintenance triggers on `centers` so login/bootstrap never scans
 * `committees` or `monthly_minutes` to compute `COUNT(*)`.
 */
const TRIGGER_MIGRATION_STATEMENTS: InStatement[] = [
  `DROP TRIGGER IF EXISTS trg_committees_after_insert`,
  `DROP TRIGGER IF EXISTS trg_committees_after_delete`,
  `DROP TRIGGER IF EXISTS trg_committees_after_update_center`,
  `DROP TRIGGER IF EXISTS trg_minutes_after_insert`,
  `DROP TRIGGER IF EXISTS trg_minutes_after_delete`,
  `DROP TRIGGER IF EXISTS trg_minutes_after_update_center`,
  `CREATE TRIGGER trg_committees_after_insert
    AFTER INSERT ON committees
    BEGIN
      UPDATE centers
      SET committees_count = committees_count + 1
      WHERE id = NEW.center_id;
    END`,
  `CREATE TRIGGER trg_committees_after_delete
    AFTER DELETE ON committees
    BEGIN
      UPDATE centers
      SET committees_count = MAX(0, committees_count - 1)
      WHERE id = OLD.center_id;
    END`,
  `CREATE TRIGGER trg_committees_after_update_center
    AFTER UPDATE OF center_id ON committees
    WHEN OLD.center_id != NEW.center_id
    BEGIN
      UPDATE centers
      SET committees_count = MAX(0, committees_count - 1)
      WHERE id = OLD.center_id;
      UPDATE centers
      SET committees_count = committees_count + 1
      WHERE id = NEW.center_id;
      UPDATE monthly_minutes
      SET center_id = NEW.center_id
      WHERE committee_id = NEW.id;
    END`,
  `CREATE TRIGGER trg_minutes_after_insert
    AFTER INSERT ON monthly_minutes
    BEGIN
      UPDATE centers
      SET minutes_count = minutes_count + 1
      WHERE id = NEW.center_id;
    END`,
  `CREATE TRIGGER trg_minutes_after_delete
    AFTER DELETE ON monthly_minutes
    BEGIN
      UPDATE centers
      SET minutes_count = MAX(0, minutes_count - 1)
      WHERE id = OLD.center_id;
    END`,
  `CREATE TRIGGER trg_minutes_after_update_center
    AFTER UPDATE OF center_id ON monthly_minutes
    WHEN OLD.center_id != NEW.center_id
    BEGIN
      UPDATE centers
      SET minutes_count = MAX(0, minutes_count - 1)
      WHERE id = OLD.center_id;
      UPDATE centers
      SET minutes_count = minutes_count + 1
      WHERE id = NEW.center_id;
    END`,
];

const RECONCILE_CENTER_COUNTERS_SQL = `UPDATE centers
  SET
    committees_count = (SELECT COUNT(*) FROM committees c WHERE c.center_id = centers.id),
    minutes_count = (SELECT COUNT(*) FROM monthly_minutes m WHERE m.center_id = centers.id)`;

async function ensureColumnExists(
  client: Client,
  tableName: 'centers' | 'committees' | 'monthly_minutes',
  columnName: string,
  columnDefinition: string,
  existingColumns: Set<string> | null,
): Promise<void> {
  if (existingColumns && existingColumns.has(columnName)) {
    return;
  }
  try {
    await client.execute(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('duplicate column') || msg.includes('already exists')) {
      return;
    }
    throw err;
  }
}

async function readTableColumns(
  client: Client,
  tableName: 'centers' | 'committees' | 'monthly_minutes',
): Promise<Set<string> | null> {
  try {
    const info = await client.execute(`PRAGMA table_info(${tableName})`);
    const cols = new Set<string>();
    for (const row of info.rows) {
      const rec = row as unknown as Record<string | number, unknown>;
      const colName = rec.name ?? rec[1];
      if (typeof colName === 'string' && colName.length > 0) {
        cols.add(colName);
      }
    }
    return cols.size > 0 ? cols : null;
  } catch {
    return null;
  }
}

async function runOptionalStatement(
  client: Client,
  stmt: InStatement,
  label: string,
): Promise<void> {
  try {
    await client.execute(stmt);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Turso optional migration skipped: ${label}]:`, msg);
  }
}

export async function ensureTursoSchema(force = false): Promise<void> {
  if (schemaReadyPromise && !force) {
    return schemaReadyPromise;
  }

  const client = getTursoClient();
  schemaReadyPromise = (async () => {
    try {
      // Fast-path: 1 PK row read on standard `_schema_meta` table (no PRAGMA needed on migrated DBs)
      if (!force) {
        try {
          const metaRes = await client.execute({
            sql: `SELECT value FROM _schema_meta WHERE key = 'schema_version'`,
            args: [],
          });
          const firstRow = metaRes.rows[0] as unknown as Record<string, unknown> | undefined;
          const currentVersion = Number(firstRow?.value ?? 0) || 0;
          if (currentVersion >= SCHEMA_VERSION) {
            return;
          }
        } catch {
          // `_schema_meta` does not exist yet — proceed with idempotent migration below
        }
      }

      // 1. Ensure base tables exist individually (never bundled with PRAGMAs)
      for (const stmt of BASE_SCHEMA_STATEMENTS) {
        await client.execute(stmt);
      }

      // 2. Complete column migrations across all 3 tables so legacy Turso DBs never hit missing-column errors
      const [centerCols, commCols, minCols] = await Promise.all([
        readTableColumns(client, 'centers'),
        readTableColumns(client, 'committees'),
        readTableColumns(client, 'monthly_minutes'),
      ]);

      const centerColumns: [string, string][] = [
        ['name', `TEXT NOT NULL DEFAULT ''`],
        ['organization', `TEXT NOT NULL DEFAULT ''`],
        ['description', `TEXT NOT NULL DEFAULT ''`],
        ['meeting_weekday', `INTEGER`],
        ['meeting_week_ordinal', `TEXT NOT NULL DEFAULT 'first'`],
        ['committees_count', `INTEGER NOT NULL DEFAULT 0`],
        ['minutes_count', `INTEGER NOT NULL DEFAULT 0`],
        ['created_at', `TEXT NOT NULL DEFAULT ''`],
        ['updated_at', `TEXT NOT NULL DEFAULT ''`],
      ];
      for (const [col, def] of centerColumns) {
        await ensureColumnExists(client, 'centers', col, def, centerCols);
      }

      const committeeColumns: [string, string][] = [
        ['center_id', `TEXT NOT NULL DEFAULT 'center_main'`],
        ['name', `TEXT NOT NULL DEFAULT ''`],
        ['organization', `TEXT NOT NULL DEFAULT ''`],
        ['description', `TEXT NOT NULL DEFAULT ''`],
        ['settings_json', `TEXT`],
        ['created_at', `TEXT NOT NULL DEFAULT ''`],
        ['updated_at', `TEXT NOT NULL DEFAULT ''`],
      ];
      for (const [col, def] of committeeColumns) {
        await ensureColumnExists(client, 'committees', col, def, commCols);
      }

      const minuteColumns: [string, string][] = [
        ['center_id', `TEXT NOT NULL DEFAULT 'center_main'`],
        ['committee_id', `TEXT NOT NULL DEFAULT ''`],
        ['month_key', `TEXT NOT NULL DEFAULT ''`],
        ['status', `TEXT NOT NULL DEFAULT 'draft'`],
        ['meeting_number', `TEXT NOT NULL DEFAULT ''`],
        ['meeting_date', `TEXT NOT NULL DEFAULT ''`],
        ['topics_count', `INTEGER NOT NULL DEFAULT 0`],
        ['members_count', `INTEGER NOT NULL DEFAULT 0`],
        ['payload_json', `TEXT NOT NULL DEFAULT '{}'`],
        ['updated_at', `TEXT NOT NULL DEFAULT ''`],
      ];
      for (const [col, def] of minuteColumns) {
        await ensureColumnExists(client, 'monthly_minutes', col, def, minCols);
      }

      // 3. If legacy committees exist without any center rows, register default center automatically
      try {
        const [existingCenter, existingCommittee] = await Promise.all([
          client.execute(`SELECT id FROM centers LIMIT 1`),
          client.execute(`SELECT id FROM committees LIMIT 1`),
        ]);
        if (existingCenter.rows.length === 0 && existingCommittee.rows.length > 0) {
          const now = new Date().toISOString();
          await client.execute({
            sql: `INSERT OR IGNORE INTO centers (
                    id, name, organization, description, created_at, updated_at
                  ) VALUES (?, ?, ?, ?, ?, ?)`,
            args: [
              DEFAULT_CENTER_ID,
              'المركز الطبي الرئيسي',
              'الهيئة العامة للمراكز الطبية والمستشفيات',
              'المركز الطبي الرئيسي للجان والاجتماعات الشهرية.',
              now,
              now,
            ],
          });
          await client.execute({
            sql: `UPDATE committees SET center_id = ? WHERE center_id IS NULL OR center_id = ''`,
            args: [DEFAULT_CENTER_ID],
          });
        }
      } catch (err) {
        console.warn('[Turso legacy center backfill skipped]:', err instanceof Error ? err.message : String(err));
      }

      // 4. Deduplicate any legacy duplicate (committee_id, month_key) rows before creating the unique index
      await runOptionalStatement(
        client,
        `DELETE FROM monthly_minutes
         WHERE EXISTS (
           SELECT 1
           FROM monthly_minutes m2
           WHERE m2.committee_id = monthly_minutes.committee_id
             AND m2.month_key = monthly_minutes.month_key
             AND (
               m2.updated_at > monthly_minutes.updated_at
               OR (m2.updated_at = monthly_minutes.updated_at AND m2.rowid > monthly_minutes.rowid)
             )
         )`,
        'dedup_monthly_minutes',
      );

      // 5. Backfill monthly_minutes.center_id and reconcile exact center counters
      await runOptionalStatement(
        client,
        {
          sql: `UPDATE monthly_minutes
                SET center_id = COALESCE(
                  (SELECT c.center_id FROM committees c WHERE c.id = monthly_minutes.committee_id),
                  ?
                )
                WHERE center_id IS NULL
                   OR center_id = ''
                   OR center_id != COALESCE(
                     (SELECT c.center_id FROM committees c WHERE c.id = monthly_minutes.committee_id),
                     ?
                   )`,
          args: [DEFAULT_CENTER_ID, DEFAULT_CENTER_ID],
        },
        'backfill_minutes_center_id',
      );
      await runOptionalStatement(client, RECONCILE_CENTER_COUNTERS_SQL, 'reconcile_counters');

      // 6. Execute index DDL individually & resiliently so no optional covering index can break startup
      for (let i = 0; i < INDEX_MIGRATION_STATEMENTS.length; i += 1) {
        await runOptionalStatement(client, INDEX_MIGRATION_STATEMENTS[i], `index_${i}`);
      }

      // 7. Install O(1) counter triggers individually & resiliently
      for (let i = 0; i < TRIGGER_MIGRATION_STATEMENTS.length; i += 1) {
        await runOptionalStatement(client, TRIGGER_MIGRATION_STATEMENTS[i], `trigger_${i}`);
      }

      // 8. Run ANALYZE best-effort standalone
      await runOptionalStatement(client, `ANALYZE`, 'analyze');

      // 9. Persist schema version in standard table
      await runOptionalStatement(
        client,
        {
          sql: `INSERT INTO _schema_meta (key, value) VALUES ('schema_version', ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          args: [String(SCHEMA_VERSION)],
        },
        'save_schema_version',
      );
    } catch (err) {
      schemaReadyPromise = null;
      throw err;
    }
  })();

  return schemaReadyPromise;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapCenterRow(row: Record<string, unknown>): MedicalCenter {
  const rawWeekday = row.meeting_weekday;
  const parsedWeekday =
    rawWeekday === null || rawWeekday === undefined || rawWeekday === ''
      ? null
      : Number(rawWeekday);
  const validWeekday =
    parsedWeekday !== null &&
    Number.isInteger(parsedWeekday) &&
    parsedWeekday >= 0 &&
    parsedWeekday <= 6
      ? parsedWeekday
      : null;
  const rawOrdinal = String(row.meeting_week_ordinal ?? 'first');
  const validOrdinal =
    rawOrdinal === 'first' ||
    rawOrdinal === 'second' ||
    rawOrdinal === 'third' ||
    rawOrdinal === 'fourth' ||
    rawOrdinal === 'last'
      ? rawOrdinal
      : 'first';

  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    organization: String(row.organization ?? ''),
    description: String(row.description ?? ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    meetingWeekday: validWeekday,
    meetingWeekOrdinal: validOrdinal,
  };
}

function mapCommitteeRow(row: Record<string, unknown>): Committee {
  const settings = safeJsonParse<CommitteeSettings | undefined>(
    row.settings_json,
    undefined,
  );
  return {
    id: String(row.id),
    centerId: String(row.center_id || DEFAULT_CENTER_ID),
    name: String(row.name ?? ''),
    organization: String(row.organization ?? ''),
    description: String(row.description ?? ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    ...(settings ? { settings } : {}),
  };
}

function mapMinuteRow(row: Record<string, unknown>): MonthlyMinute | null {
  const payload = safeJsonParse<Partial<MonthlyMinute> | null>(row.payload_json, null);
  if (!payload || !payload.invitation) return null;

  return {
    id: String(row.id),
    committeeId: String(row.committee_id),
    monthKey: String(row.month_key),
    status: row.status === 'approved' ? 'approved' : 'draft',
    invitation: payload.invitation,
    members: Array.isArray(payload.members) ? payload.members : [],
    accomplishedTopics: Array.isArray(payload.accomplishedTopics)
      ? payload.accomplishedTopics
      : [],
    notAccomplishedTopics: Array.isArray(payload.notAccomplishedTopics)
      ? payload.notAccomplishedTopics
      : [],
    currentTopics: Array.isArray(payload.currentTopics) ? payload.currentTopics : [],
    performanceIndicators: Array.isArray(payload.performanceIndicators)
      ? payload.performanceIndicators
      : [],
    performanceIndicatorValues:
      payload.performanceIndicatorValues &&
      typeof payload.performanceIndicatorValues === 'object' &&
      !Array.isArray(payload.performanceIndicatorValues)
        ? (payload.performanceIndicatorValues as Record<string, string>)
        : {},
    monthlyRecommendations: Array.isArray(payload.monthlyRecommendations)
      ? payload.monthlyRecommendations
      : [],
    skippedPreviousTopicIds: Array.isArray(payload.skippedPreviousTopicIds)
      ? payload.skippedPreviousTopicIds
      : [],
    updatedAt: String(row.updated_at ?? payload.updatedAt ?? new Date().toISOString()),
  };
}

function mapSummaryRow(row: Record<string, unknown>): MinuteSummary {
  return {
    id: String(row.id),
    committeeId: String(row.committee_id),
    monthKey: String(row.month_key),
    meetingNumber: String(row.meeting_number ?? ''),
    meetingDate: String(row.meeting_date ?? ''),
    topicsCount: Number(row.topics_count ?? 0),
    membersCount: Number(row.members_count ?? 0),
    updatedAt: String(row.updated_at ?? ''),
  };
}

function buildCenterUpsertStatement(center: MedicalCenter): InStatement {
  const now = new Date().toISOString();
  const weekday =
    typeof center.meetingWeekday === 'number' &&
    Number.isInteger(center.meetingWeekday) &&
    center.meetingWeekday >= 0 &&
    center.meetingWeekday <= 6
      ? center.meetingWeekday
      : null;
  const ordinal = center.meetingWeekOrdinal ?? 'first';

  return {
    sql: `INSERT INTO centers (
      id, name, organization, description, meeting_weekday, meeting_week_ordinal, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      organization = excluded.organization,
      description = excluded.description,
      meeting_weekday = excluded.meeting_weekday,
      meeting_week_ordinal = excluded.meeting_week_ordinal,
      updated_at = excluded.updated_at`,
    args: [
      center.id,
      center.name,
      center.organization ?? '',
      center.description ?? '',
      weekday,
      ordinal,
      center.createdAt || now,
      now,
    ],
  };
}

function buildMinuteUpsertStatement(
  minute: MonthlyMinute,
  knownCenterId?: string,
): InStatement {
  const topicsCount =
    minute.accomplishedTopics.length +
    minute.notAccomplishedTopics.length +
    minute.currentTopics.length;
  const membersCount = minute.members.length;
  const payloadJson = JSON.stringify({
    invitation: minute.invitation,
    members: minute.members,
    accomplishedTopics: minute.accomplishedTopics,
    notAccomplishedTopics: minute.notAccomplishedTopics,
    currentTopics: minute.currentTopics,
    performanceIndicators: minute.performanceIndicators ?? [],
    performanceIndicatorValues: minute.performanceIndicatorValues ?? {},
    monthlyRecommendations: minute.monthlyRecommendations ?? [],
    skippedPreviousTopicIds: minute.skippedPreviousTopicIds ?? [],
  });
  const updatedAt = minute.updatedAt || new Date().toISOString();
  const status = minute.status === 'approved' ? 'approved' : 'draft';

  if (knownCenterId) {
    return {
      sql: `INSERT INTO monthly_minutes (
        id, center_id, committee_id, month_key, status, meeting_number, meeting_date,
        topics_count, members_count, payload_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(committee_id, month_key) DO UPDATE SET
        id = excluded.id,
        center_id = excluded.center_id,
        status = excluded.status,
        meeting_number = excluded.meeting_number,
        meeting_date = excluded.meeting_date,
        topics_count = excluded.topics_count,
        members_count = excluded.members_count,
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at`,
      args: [
        minute.id,
        knownCenterId,
        minute.committeeId,
        minute.monthKey,
        status,
        minute.invitation.meetingNumber ?? '',
        minute.invitation.date ?? '',
        topicsCount,
        membersCount,
        payloadJson,
        updatedAt,
      ],
    };
  }

  // Derive center_id authoritatively from committees PK so clients cannot spoof center ownership
  return {
    sql: `INSERT INTO monthly_minutes (
      id, center_id, committee_id, month_key, status, meeting_number, meeting_date,
      topics_count, members_count, payload_json, updated_at
    ) VALUES (
      ?,
      COALESCE((SELECT center_id FROM committees WHERE id = ?), ?),
      ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
    ON CONFLICT(committee_id, month_key) DO UPDATE SET
      id = excluded.id,
      center_id = excluded.center_id,
      status = excluded.status,
      meeting_number = excluded.meeting_number,
      meeting_date = excluded.meeting_date,
      topics_count = excluded.topics_count,
      members_count = excluded.members_count,
      payload_json = excluded.payload_json,
      updated_at = excluded.updated_at`,
    args: [
      minute.id,
      minute.committeeId,
      DEFAULT_CENTER_ID,
      minute.committeeId,
      minute.monthKey,
      status,
      minute.invitation.meetingNumber ?? '',
      minute.invitation.date ?? '',
      topicsCount,
      membersCount,
      payloadJson,
      updatedAt,
    ],
  };
}

function buildCommitteeUpsertStatement(committee: Committee): InStatement {
  const now = new Date().toISOString();
  return {
    sql: `INSERT INTO committees (
      id, center_id, name, organization, description, settings_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      center_id = excluded.center_id,
      name = excluded.name,
      organization = excluded.organization,
      description = excluded.description,
      settings_json = excluded.settings_json,
      updated_at = excluded.updated_at`,
    args: [
      committee.id,
      committee.centerId || DEFAULT_CENTER_ID,
      committee.name,
      committee.organization ?? '',
      committee.description ?? '',
      committee.settings ? JSON.stringify(committee.settings) : null,
      committee.createdAt || now,
      now,
    ],
  };
}

/**
 * Single covering-index query over `centers` (`idx_centers_list_covering`).
 * Reads ONLY 1 index entry per center (0 table lookups, 0 committees/minutes scans).
 */
export async function fetchCentersWithStats(): Promise<{
  centers: MedicalCenter[];
  centerStats: CenterStats[];
}> {
  await ensureTursoSchema();
  const client = getTursoClient();

  let centersRes;
  try {
    centersRes = await client.execute(
      `SELECT id, name, organization, description, meeting_weekday, meeting_week_ordinal,
              committees_count, minutes_count, created_at
       FROM centers
       ORDER BY created_at ASC, id ASC`,
    );
  } catch {
    await ensureTursoSchema(true);
    try {
      centersRes = await client.execute(
        `SELECT id, name, organization, description, meeting_weekday, meeting_week_ordinal,
                committees_count, minutes_count, created_at
         FROM centers
         ORDER BY created_at ASC, id ASC`,
      );
    } catch {
      centersRes = await client.execute(`SELECT * FROM centers ORDER BY id ASC`);
    }
  }

  const centers: MedicalCenter[] = [];
  const centerStats: CenterStats[] = [];

  for (const r of centersRes.rows) {
    const row = r as unknown as Record<string, unknown>;
    const center = mapCenterRow(row);
    centers.push(center);
    centerStats.push({
      centerId: center.id,
      committeesCount: Number(row.committees_count ?? 0),
      minutesCount: Number(row.minutes_count ?? 0),
    });
  }

  return { centers, centerStats };
}

/**
 * Low-read bootstrap scoped to a medical center:
 * - When `requestedCenterId` is omitted, reads ONLY `centers` via `idx_centers_list_covering`.
 * - When `requestedCenterId` is provided with `includeCenters = false`, skips re-scanning all centers
 *   and does a single-row PK lookup on `centers` + covering-index read on that center's `committees`
 *   + covering-index summaries + `LIMIT 2` full minutes for the active committee.
 */
export async function fetchBootstrapData(
  requestedCenterId?: string,
  requestedCommitteeId?: string,
  requestedMonthKey?: string,
  includeCenters = true,
): Promise<{
  centers?: MedicalCenter[];
  centerStats?: CenterStats[];
  committees: Committee[];
  minutes: MonthlyMinute[];
  summaries: MinuteSummary[];
  totalMinutesCount: number;
  activeCenterId: string | null;
  activeCommitteeId: string | null;
}> {
  await ensureTursoSchema();
  const client = getTursoClient();

  let centers: MedicalCenter[] | undefined;
  let centerStats: CenterStats[] | undefined;
  let targetCenterId: string | null = null;
  let totalMinutesCount = 0;

  if (!requestedCenterId) {
    const directory = await fetchCentersWithStats();
    return {
      centers: directory.centers,
      centerStats: directory.centerStats,
      committees: [],
      minutes: [],
      summaries: [],
      totalMinutesCount: 0,
      activeCenterId: null,
      activeCommitteeId: null,
    };
  }

  let committees: Committee[] = [];

  if (includeCenters) {
    const [directoryRes, committeesRes] = await client.batch(
      [
        `SELECT id, name, organization, description, meeting_weekday, meeting_week_ordinal,
                committees_count, minutes_count, created_at
         FROM centers
         ORDER BY created_at ASC, id ASC`,
        {
          sql: `SELECT id, center_id, name, organization, description, settings_json, created_at
                FROM committees
                WHERE center_id = ?
                ORDER BY created_at ASC, id ASC`,
          args: [requestedCenterId],
        },
      ],
      'read',
    );

    centers = [];
    centerStats = [];
    for (const r of directoryRes.rows) {
      const row = r as unknown as Record<string, unknown>;
      const c = mapCenterRow(row);
      const minsCount = Number(row.minutes_count ?? 0);
      centers.push(c);
      centerStats.push({
        centerId: c.id,
        committeesCount: Number(row.committees_count ?? 0),
        minutesCount: minsCount,
      });
      if (c.id === requestedCenterId) {
        targetCenterId = c.id;
        totalMinutesCount = minsCount;
      }
    }

    if (!targetCenterId) {
      return {
        centers,
        centerStats,
        committees: [],
        minutes: [],
        summaries: [],
        totalMinutesCount: 0,
        activeCenterId: null,
        activeCommitteeId: null,
      };
    }

    committees = committeesRes.rows.map((r) =>
      mapCommitteeRow(r as unknown as Record<string, unknown>),
    );
  } else {
    // Fast login path: client already holds centers list -> 1-row PK lookup + covering committees scan
    const [centerRowRes, committeesRes] = await client.batch(
      [
        {
          sql: `SELECT id, committees_count, minutes_count
                FROM centers
                WHERE id = ?`,
          args: [requestedCenterId],
        },
        {
          sql: `SELECT id, center_id, name, organization, description, settings_json, created_at
                FROM committees
                WHERE center_id = ?
                ORDER BY created_at ASC, id ASC`,
          args: [requestedCenterId],
        },
      ],
      'read',
    );

    const centerRow = centerRowRes.rows[0] as unknown as Record<string, unknown> | undefined;
    if (!centerRow) {
      return {
        committees: [],
        minutes: [],
        summaries: [],
        totalMinutesCount: 0,
        activeCenterId: null,
        activeCommitteeId: null,
      };
    }

    targetCenterId = String(centerRow.id);
    totalMinutesCount = Number(centerRow.minutes_count ?? 0);
    centerStats = [
      {
        centerId: targetCenterId,
        committeesCount: Number(centerRow.committees_count ?? 0),
        minutesCount: totalMinutesCount,
      },
    ];
    committees = committeesRes.rows.map((r) =>
      mapCommitteeRow(r as unknown as Record<string, unknown>),
    );
  }

  if (committees.length === 0) {
    return {
      ...(centers ? { centers } : {}),
      ...(centerStats ? { centerStats } : {}),
      committees: [],
      minutes: [],
      summaries: [],
      totalMinutesCount,
      activeCenterId: targetCenterId,
      activeCommitteeId: null,
    };
  }

  const targetCommittee =
    (requestedCommitteeId
      ? committees.find((c) => c.id === requestedCommitteeId)
      : undefined) ?? committees[0];

  const batchQueries: InStatement[] = [
    // Uses COVERING INDEX idx_minutes_committee_summary (0 table lookups, 0 temp sort)
    {
      sql: `SELECT id, committee_id, month_key, meeting_number, meeting_date,
                   topics_count, members_count, updated_at
            FROM monthly_minutes
            WHERE committee_id = ?
            ORDER BY month_key DESC`,
      args: [targetCommittee.id],
    },
    // Uses UNIQUE INDEX idx_minutes_committee_month (reads at most 2 rows)
    requestedMonthKey
      ? {
          sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
                FROM monthly_minutes
                WHERE committee_id = ? AND month_key <= ?
                ORDER BY month_key DESC
                LIMIT 2`,
          args: [targetCommittee.id, requestedMonthKey],
        }
      : {
          sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
                FROM monthly_minutes
                WHERE committee_id = ?
                ORDER BY month_key DESC
                LIMIT 2`,
          args: [targetCommittee.id],
        },
  ];

  const [summariesRes, activeMinutesRes] = await client.batch(batchQueries, 'read');

  const summaries = summariesRes.rows.map((r) =>
    mapSummaryRow(r as unknown as Record<string, unknown>),
  );
  const minutes = activeMinutesRes.rows
    .map((r) => mapMinuteRow(r as unknown as Record<string, unknown>))
    .filter((m): m is MonthlyMinute => m !== null);

  return {
    ...(centers ? { centers } : {}),
    ...(centerStats ? { centerStats } : {}),
    committees,
    minutes,
    summaries,
    totalMinutesCount: Math.max(totalMinutesCount, summaries.length),
    activeCenterId: targetCenterId,
    activeCommitteeId: targetCommittee.id,
  };
}

export async function fetchMinutesWindow(
  committeeId: string,
  monthKey?: string,
  includeSummaries = false,
): Promise<{
  minutes: MonthlyMinute[];
  summaries?: MinuteSummary[];
}> {
  await ensureTursoSchema();
  const client = getTursoClient();

  const windowQuery: InStatement = monthKey
    ? {
        sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
              FROM monthly_minutes
              WHERE committee_id = ? AND month_key <= ?
              ORDER BY month_key DESC
              LIMIT 2`,
        args: [committeeId, monthKey],
      }
    : {
        sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
              FROM monthly_minutes
              WHERE committee_id = ?
              ORDER BY month_key DESC
              LIMIT 2`,
        args: [committeeId],
      };

  if (!includeSummaries) {
    const res = await client.execute(windowQuery);
    const minutes = res.rows
      .map((r) => mapMinuteRow(r as unknown as Record<string, unknown>))
      .filter((m): m is MonthlyMinute => m !== null);
    return { minutes };
  }

  const [windowRes, summariesRes] = await client.batch(
    [
      windowQuery,
      {
        sql: `SELECT id, committee_id, month_key, meeting_number, meeting_date,
                     topics_count, members_count, updated_at
              FROM monthly_minutes
              WHERE committee_id = ?
              ORDER BY month_key DESC`,
        args: [committeeId],
      },
    ],
    'read',
  );

  return {
    minutes: windowRes.rows
      .map((r) => mapMinuteRow(r as unknown as Record<string, unknown>))
      .filter((m): m is MonthlyMinute => m !== null),
    summaries: summariesRes.rows.map((r) =>
      mapSummaryRow(r as unknown as Record<string, unknown>),
    ),
  };
}

/**
 * Index-driven Archive fetch with ZERO JOINs and ZERO temporary B-tree sorts:
 * - `(committee_id, month_key DESC)` via `idx_minutes_committee_month`
 * - `(center_id, month_key DESC)` via `idx_minutes_center_month`
 * - `(month_key DESC)` via `idx_minutes_month_key_desc`
 */
export async function fetchArchiveMinutes(filters?: {
  centerId?: string;
  committeeId?: string;
  year?: string;
}): Promise<{ committees?: Committee[]; minutes: MonthlyMinute[] }> {
  await ensureTursoSchema();
  const client = getTursoClient();

  const centerId = filters?.centerId?.trim();
  const committeeId = filters?.committeeId?.trim();
  const year = filters?.year?.trim();

  let statement: InStatement;
  if (centerId && committeeId && year) {
    statement = {
      sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
            FROM monthly_minutes
            WHERE committee_id = ? AND +center_id = ? AND month_key >= ? AND month_key <= ?
            ORDER BY month_key DESC`,
      args: [committeeId, centerId, `${year}-01`, `${year}-12`],
    };
  } else if (centerId && committeeId) {
    statement = {
      sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
            FROM monthly_minutes
            WHERE committee_id = ? AND +center_id = ?
            ORDER BY month_key DESC`,
      args: [committeeId, centerId],
    };
  } else if (centerId && year) {
    statement = {
      sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
            FROM monthly_minutes
            WHERE center_id = ? AND month_key >= ? AND month_key <= ?
            ORDER BY month_key DESC`,
      args: [centerId, `${year}-01`, `${year}-12`],
    };
  } else if (centerId) {
    statement = {
      sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
            FROM monthly_minutes
            WHERE center_id = ?
            ORDER BY month_key DESC`,
      args: [centerId],
    };
  } else if (committeeId && year) {
    statement = {
      sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
            FROM monthly_minutes
            WHERE committee_id = ? AND month_key >= ? AND month_key <= ?
            ORDER BY month_key DESC`,
      args: [committeeId, `${year}-01`, `${year}-12`],
    };
  } else if (committeeId) {
    statement = {
      sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
            FROM monthly_minutes
            WHERE committee_id = ?
            ORDER BY month_key DESC`,
      args: [committeeId],
    };
  } else if (year) {
    statement = {
      sql: `SELECT id, committee_id, month_key, status, payload_json, updated_at
            FROM monthly_minutes
            WHERE month_key >= ? AND month_key <= ?
            ORDER BY month_key DESC`,
      args: [`${year}-01`, `${year}-12`],
    };
  } else {
    // Full export across all centers (includes committees for complete backup)
    const [committeesRes, minutesRes] = await client.batch(
      [
        `SELECT id, center_id, name, organization, description, settings_json, created_at
         FROM committees
         ORDER BY center_id ASC, created_at ASC, id ASC`,
        `SELECT id, committee_id, month_key, status, payload_json, updated_at
         FROM monthly_minutes
         ORDER BY month_key DESC`,
      ],
      'read',
    );
    return {
      committees: committeesRes.rows.map((r) =>
        mapCommitteeRow(r as unknown as Record<string, unknown>),
      ),
      minutes: minutesRes.rows
        .map((r) => mapMinuteRow(r as unknown as Record<string, unknown>))
        .filter((m): m is MonthlyMinute => m !== null),
    };
  }

  const res = await client.execute(statement);
  return {
    minutes: res.rows
      .map((r) => mapMinuteRow(r as unknown as Record<string, unknown>))
      .filter((m): m is MonthlyMinute => m !== null),
  };
}

export async function upsertCenterInTurso(
  center: MedicalCenter,
  initialCommittee?: Committee,
  initialMinute?: MonthlyMinute,
): Promise<void> {
  await ensureTursoSchema();
  const client = getTursoClient();

  const statements: InStatement[] = [buildCenterUpsertStatement(center)];
  if (initialCommittee) {
    statements.push(buildCommitteeUpsertStatement(initialCommittee));
  }
  if (initialMinute) {
    statements.push(buildMinuteUpsertStatement(initialMinute, center.id));
  }

  if (statements.length === 1) {
    await client.execute(statements[0]);
    return;
  }

  await client.batch(statements, 'write');
}

/**
 * Permanently deletes a medical center and ALL data belonging to it atomically
 * using direct indexed deletes (`idx_minutes_center_month`, `idx_committees_center_covering`, PK).
 */
export async function deleteCenterInTurso(centerId: string): Promise<void> {
  await ensureTursoSchema();
  const client = getTursoClient();

  await client.batch(
    [
      {
        sql: `DELETE FROM monthly_minutes WHERE center_id = ?`,
        args: [centerId],
      },
      {
        sql: `DELETE FROM committees WHERE center_id = ?`,
        args: [centerId],
      },
      {
        sql: `DELETE FROM centers WHERE id = ?`,
        args: [centerId],
      },
    ],
    'write',
  );
}

export async function upsertCommitteeInTurso(
  committee: Committee,
  initialMinute?: MonthlyMinute,
): Promise<void> {
  await ensureTursoSchema();
  const client = getTursoClient();

  if (initialMinute) {
    await client.batch(
      [
        buildCommitteeUpsertStatement(committee),
        buildMinuteUpsertStatement(
          initialMinute,
          committee.centerId || DEFAULT_CENTER_ID,
        ),
      ],
      'write',
    );
    return;
  }

  await client.execute(buildCommitteeUpsertStatement(committee));
}

/**
 * Permanently deletes a committee and all of its monthly minutes atomically
 * using indexed deletes (`idx_minutes_committee_month` and PK).
 * Counter triggers on `monthly_minutes` and `committees` update `centers` automatically.
 */
export async function deleteCommitteeInTurso(committeeId: string): Promise<void> {
  await ensureTursoSchema();
  const client = getTursoClient();

  await client.batch(
    [
      {
        sql: `DELETE FROM monthly_minutes WHERE committee_id = ?`,
        args: [committeeId],
      },
      {
        sql: `DELETE FROM committees WHERE id = ?`,
        args: [committeeId],
      },
    ],
    'write',
  );
}

export async function upsertMinuteInTurso(minute: MonthlyMinute): Promise<void> {
  await ensureTursoSchema();
  const client = getTursoClient();
  await client.execute(buildMinuteUpsertStatement(minute));
}

export async function deleteMinuteInTurso(minuteId: string): Promise<void> {
  await ensureTursoSchema();
  const client = getTursoClient();
  await client.execute({
    sql: `DELETE FROM monthly_minutes WHERE id = ?`,
    args: [minuteId],
  });
}

export async function restoreFullBackupToTurso(
  centers: MedicalCenter[],
  committees: Committee[],
  minutes: MonthlyMinute[],
  seedIfEmptyOnly = false,
  mergeMode = false,
): Promise<{ applied: boolean }> {
  await ensureTursoSchema();
  const client = getTursoClient();

  if (seedIfEmptyOnly) {
    const [existingCenter, existingComm] = await client.batch(
      [
        `SELECT id FROM centers LIMIT 1`,
        `SELECT id FROM committees LIMIT 1`,
      ],
      'read',
    );
    if (existingCenter.rows.length > 0 || existingComm.rows.length > 0) {
      return { applied: false };
    }
  }

  const committeeCenterMap = new Map<string, string>();
  for (const committee of committees) {
    committeeCenterMap.set(committee.id, committee.centerId || DEFAULT_CENTER_ID);
  }

  const statements: InStatement[] = [];
  if (!seedIfEmptyOnly && !mergeMode) {
    statements.push(`DELETE FROM monthly_minutes`);
    statements.push(`DELETE FROM committees`);
    statements.push(`DELETE FROM centers`);
  }

  for (const center of centers) {
    statements.push(buildCenterUpsertStatement(center));
  }
  for (const committee of committees) {
    statements.push(buildCommitteeUpsertStatement(committee));
  }
  for (const minute of minutes) {
    statements.push(
      buildMinuteUpsertStatement(
        minute,
        committeeCenterMap.get(minute.committeeId) ?? DEFAULT_CENTER_ID,
      ),
    );
  }

  if (statements.length > 0) {
    statements.push(RECONCILE_CENTER_COUNTERS_SQL);
    await client.batch(statements, 'write');
    await runOptionalStatement(client, `ANALYZE`, 'restore_analyze');
  }

  return { applied: true };
}
