import { createSeedData } from '../data/seedData';
import {
  AppDataState,
  CenterStats,
  Committee,
  CommitteeSettings,
  MedicalCenter,
  MonthlyMinute,
  TopicItem,
} from '../types/minutes';
import {
  createEmptyMinute,
  formatMeetingNumberArabic,
  formatMonthKeyArabic,
  generateId,
  getDefaultExtraAgendaItems,
} from './months';

const STORAGE_KEY = 'arabic_committee_minutes_v1';
export const DEFAULT_CENTER_ID = 'center_main';

export function normalizeArabicCenterName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

export function createStarterCommitteeForCenter(
  center: MedicalCenter,
  monthKey = '2026-12',
): { committee: Committee; minute: MonthlyMinute } {
  const headerLines = center.organization.trim()
    ? `${center.organization.trim()}\n${center.name.trim()}`
    : center.name.trim();
  const baseCommittee: Committee = {
    id: generateId('comm'),
    centerId: center.id,
    name: 'لجنة مكافحة العدوى',
    organization: headerLines,
    description: `اللجنة الشهرية الخاصة بـ ${center.name.trim()}`,
    createdAt: new Date().toISOString(),
  };
  const committee: Committee = {
    ...baseCommittee,
    settings: {
      ...buildDefaultCommitteeSettings(baseCommittee),
      headerLines,
      approverTitle: `مدير ${center.name.trim()}`,
      meetingWeekday:
        typeof center.meetingWeekday === 'number' ? center.meetingWeekday : null,
      meetingWeekOrdinal: center.meetingWeekOrdinal ?? 'first',
    },
  };
  const minute = createEmptyMinute(committee, monthKey, null);
  return { committee, minute };
}

export function resolvePageTitleTemplate(
  template: string,
  params: { meetingNumberPlain: string; monthYearPlain: string },
): string {
  return template
    .replace(/\{رقم_الاجتماع\}/g, params.meetingNumberPlain)
    .replace(/\{الشهر\}/g, params.monthYearPlain);
}

export function buildDefaultCommitteeSettings(
  committee: Committee,
  latestMinute?: MonthlyMinute,
): CommitteeSettings {
  const existing = committee.settings;
  return {
    headerLines:
      existing?.headerLines ??
      committee.organization ??
      'الإدارة العامة للجان والاجتماعات',
    rightLogoUrl: existing?.rightLogoUrl ?? '',
    leftLogoUrl: existing?.leftLogoUrl ?? '',
    agendaPageTitle: existing?.agendaPageTitle ?? `جدول أعمال ${committee.name}`,
    attendancePageTitle:
      existing?.attendancePageTitle ?? `حضور اجتماع ${committee.name}`,
    meetingPageTitle:
      existing?.meetingPageTitle ??
      `اجتماع ${committee.name} رقم ({رقم_الاجتماع}) لشهر {الشهر}`,
    followupPageTitle: existing?.followupPageTitle ?? '',
    recommendationsHeading:
      existing?.recommendationsHeading ?? 'توصيات الاجتماع الشهري',
    chairpersonTitle: existing?.chairpersonTitle ?? 'رئيس اللجنة',
    chairpersonName:
      existing?.chairpersonName ?? latestMinute?.invitation.chairperson ?? '',
    chairpersonSignatureUrl: existing?.chairpersonSignatureUrl ?? '',
    chairpersonSignatureText: existing?.chairpersonSignatureText ?? '',
    secretaryTitle: existing?.secretaryTitle ?? 'مقرر اللجنة',
    secretaryName:
      existing?.secretaryName ?? latestMinute?.invitation.secretary ?? '',
    secretarySignatureUrl: existing?.secretarySignatureUrl ?? '',
    secretarySignatureText: existing?.secretarySignatureText ?? '',
    approverTitle:
      existing?.approverTitle ??
      latestMinute?.invitation.approverTitle ??
      'مدير عام المستشفى',
    approverName: existing?.approverName ?? '',
    approverSignatureUrl: existing?.approverSignatureUrl ?? '',
    approverSignatureText: existing?.approverSignatureText ?? '',
    meetingWeekday:
      typeof existing?.meetingWeekday === 'number' ? existing.meetingWeekday : null,
    meetingWeekOrdinal: existing?.meetingWeekOrdinal ?? 'first',
    kpiTemplates: Array.isArray(existing?.kpiTemplates)
      ? existing.kpiTemplates.filter(
          (k) => k && typeof k.id === 'string' && typeof k.name === 'string',
        )
      : [],
  };
}

/**
 * Formats a user-entered KPI percentage value cleanly (appends % when a numeric rate has no unit).
 */
export function formatKpiPercentage(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.includes('%') || trimmed.includes('٪')) return trimmed;
  // Append % when the value is numeric (e.g. "59.62" or "85")
  if (/^[\d٠-٩.,+\-\s]+$/.test(trimmed)) {
    return `${trimmed}%`;
  }
  return trimmed;
}

/**
 * Extracts a legacy value from `minute.performanceIndicators` if an entry starts with `templateName : value`.
 */
export function extractLegacyKpiValue(
  performanceIndicators: string[] | undefined,
  templateName: string,
): string {
  const target = templateName.trim();
  if (!target || !Array.isArray(performanceIndicators)) return '';
  for (const entry of performanceIndicators) {
    const trimmed = entry.trim();
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const prefix = trimmed.slice(0, colonIdx).trim();
    if (prefix === target) {
      return trimmed.slice(colonIdx + 1).trim().replace(/[%٪]\s*$/, '').trim();
    }
  }
  return '';
}

export interface ResolvedPerformanceIndicator {
  name: string;
  value: string;
}

/**
 * Resolves all printable performance indicators as structured `{ name, value }` rows
 * combining Settings templates + per-month percentage values + any legacy free-text entries.
 */
export function resolvePerformanceIndicatorRows(
  minute: MonthlyMinute,
  settings: CommitteeSettings,
): ResolvedPerformanceIndicator[] {
  const templates = (settings.kpiTemplates ?? []).filter(
    (t) => t.name.trim().length > 0,
  );
  const valuesMap = minute.performanceIndicatorValues ?? {};
  const legacyList = (minute.performanceIndicators ?? [])
    .map((s) => s.trim())
    .filter(Boolean);

  const matchedLegacyIndices = new Set<number>();
  const rows: ResolvedPerformanceIndicator[] = [];

  for (const tpl of templates) {
    const cleanName = tpl.name.trim();
    let rawVal = (valuesMap[tpl.id] ?? '').trim();

    const legacyMatchIdx = legacyList.findIndex((entry) => {
      const colonIdx = entry.indexOf(':');
      if (colonIdx === -1) return false;
      return entry.slice(0, colonIdx).trim() === cleanName;
    });

    if (legacyMatchIdx !== -1) {
      matchedLegacyIndices.add(legacyMatchIdx);
      if (!rawVal) {
        const entry = legacyList[legacyMatchIdx];
        rawVal = entry.slice(entry.indexOf(':') + 1).trim();
      }
    }

    if (rawVal) {
      rows.push({
        name: cleanName,
        value: formatKpiPercentage(rawVal),
      });
    }
  }

  // Keep any unmatched legacy free-text entries so historical minutes never lose data
  legacyList.forEach((entry, idx) => {
    if (!matchedLegacyIndices.has(idx)) {
      const colonIdx = entry.lastIndexOf(':');
      if (colonIdx !== -1) {
        const namePart = entry.slice(0, colonIdx).trim();
        const valPart = entry.slice(colonIdx + 1).trim();
        rows.push({
          name: namePart || entry,
          value: valPart ? formatKpiPercentage(valPart) : '—',
        });
      } else {
        rows.push({ name: entry, value: '—' });
      }
    }
  });

  return rows;
}

/**
 * Resolves all printable performance indicator lines ("اسم المؤشر : النسبة%").
 */
export function resolveFormattedPerformanceIndicators(
  minute: MonthlyMinute,
  settings: CommitteeSettings,
): string[] {
  return resolvePerformanceIndicatorRows(minute, settings).map((row) =>
    row.value && row.value !== '—' ? `${row.name} : ${row.value}` : row.name,
  );
}

export function normalizeAppDataState(parsed: Partial<AppDataState>): AppDataState {
  const rawCommittees = Array.isArray(parsed.committees) ? parsed.committees : [];
  const rawMinutes = Array.isArray(parsed.minutes) ? parsed.minutes : [];
  const hasExplicitCenters = Array.isArray(parsed.centers);

  let normalizedCenters: MedicalCenter[] = hasExplicitCenters
    ? (parsed.centers as MedicalCenter[])
        .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
        .map((c) => ({
          id: c.id,
          name: c.name.trim(),
          organization: typeof c.organization === 'string' ? c.organization : '',
          description: typeof c.description === 'string' ? c.description : '',
          createdAt: c.createdAt || new Date().toISOString(),
          meetingWeekday:
            typeof c.meetingWeekday === 'number' ? c.meetingWeekday : null,
          meetingWeekOrdinal: c.meetingWeekOrdinal ?? 'first',
        }))
    : [];

  // Legacy migration: if old data had committees without centers, wrap them in a default center
  if (!hasExplicitCenters && rawCommittees.length > 0) {
    normalizedCenters = [
      {
        id: DEFAULT_CENTER_ID,
        name: 'المركز الطبي الرئيسي',
        organization: 'الهيئة العامة للمراكز الطبية والمستشفيات',
        description: 'المركز الطبي الرئيسي للجان والاجتماعات الشهرية.',
        createdAt: new Date().toISOString(),
      },
    ];
  }

  const validCenterIds = new Set(normalizedCenters.map((c) => c.id));
  const fallbackCenterId = normalizedCenters[0]?.id ?? DEFAULT_CENTER_ID;

  const normalizedMinutes: MonthlyMinute[] = rawMinutes.map((m) => {
    const legacyNumPattern = /^\d{1,2}\/\d{4}$/;
    const normalizedMeetingNumber =
      !m.invitation?.meetingNumber ||
      legacyNumPattern.test(m.invitation.meetingNumber.trim())
        ? formatMeetingNumberArabic(m.monthKey)
        : m.invitation.meetingNumber;

    const normalizeTopics = (list: unknown): TopicItem[] =>
      Array.isArray(list)
        ? (list as TopicItem[]).map((t) => ({
            ...t,
            timeframe: t.timeframe || 'مستمر',
          }))
        : [];

    return {
      ...m,
      invitation: {
        ...m.invitation,
        meetingNumber: normalizedMeetingNumber,
        timeText: m.invitation?.timeText || 'الساعة العاشرة صباحاً',
        approverTitle: m.invitation?.approverTitle || 'مدير عام المستشفى',
        extraAgendaItems: Array.isArray(m.invitation?.extraAgendaItems)
          ? m.invitation.extraAgendaItems
          : getDefaultExtraAgendaItems(m.monthKey),
      },
      accomplishedTopics: normalizeTopics(m.accomplishedTopics),
      notAccomplishedTopics: normalizeTopics(m.notAccomplishedTopics),
      currentTopics: normalizeTopics(m.currentTopics),
      performanceIndicators: Array.isArray(m.performanceIndicators)
        ? m.performanceIndicators
        : [],
      performanceIndicatorValues:
        m.performanceIndicatorValues &&
        typeof m.performanceIndicatorValues === 'object' &&
        !Array.isArray(m.performanceIndicatorValues)
          ? m.performanceIndicatorValues
          : {},
      monthlyRecommendations: Array.isArray(m.monthlyRecommendations)
        ? m.monthlyRecommendations
        : [],
      members: Array.isArray(m.members) ? m.members : [],
      skippedPreviousTopicIds: Array.isArray(m.skippedPreviousTopicIds)
        ? m.skippedPreviousTopicIds
        : [],
    };
  });

  const normalizedCommittees: Committee[] = rawCommittees
    .map((c) => {
      const assignedCenterId =
        c.centerId && validCenterIds.has(c.centerId) ? c.centerId : fallbackCenterId;
      const latestForComm = normalizedMinutes
        .filter((m) => m.committeeId === c.id)
        .sort((a, b) => b.monthKey.localeCompare(a.monthKey))[0];
      return {
        ...c,
        centerId: assignedCenterId,
        settings: buildDefaultCommitteeSettings(c, latestForComm),
      };
    })
    .filter((c) => validCenterIds.has(c.centerId));

  const validCommitteeIds = new Set(normalizedCommittees.map((c) => c.id));
  const cleanMinutes = normalizedMinutes.filter((m) =>
    validCommitteeIds.has(m.committeeId),
  );

  return {
    centers: normalizedCenters,
    committees: normalizedCommittees,
    minutes: cleanMinutes,
  };
}

const FACTORY_SEED_CENTER_IDS = new Set(['center_main', 'center_specialty']);
const FACTORY_SEED_COMMITTEE_IDS = new Set([
  'comm_ipc',
  'comm_quality',
  'comm_digital',
]);

/**
 * Reads already-persisted localStorage app data WITHOUT creating starter seed data.
 * Returns null on a fresh browser/device so empty browsers never trigger false recovery prompts.
 */
export function readExistingLocalAppData(): AppDataState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      !Array.isArray(parsed.centers) &&
      (!Array.isArray(parsed.committees) || parsed.committees.length === 0)
    ) {
      return null;
    }
    return normalizeAppDataState(parsed);
  } catch {
    return null;
  }
}

export interface RecoverableLocalCenterSummary {
  localCenterId: string;
  targetRemoteCenterId: string | null;
  name: string;
  committeesCount: number;
  minutesCount: number;
  isMissingCenter: boolean;
}

export interface RecoverableLocalData {
  centers: MedicalCenter[];
  committees: Committee[];
  minutes: MonthlyMinute[];
  summary: RecoverableLocalCenterSummary[];
  totalCommittees: number;
  totalMinutes: number;
}

/**
 * Detects real user-created local centers/committees/minutes stored in browser localStorage
 * that are missing from Turso or have more saved records than the matching cloud center.
 * Automatically remaps any center whose normalized Arabic name already exists in Turso
 * to that remote center's ID so merging never creates duplicate centers.
 */
export function extractRecoverableLocalData(
  localData: AppDataState | null,
  remoteCenters: MedicalCenter[],
  remoteStats: Record<string, CenterStats>,
): RecoverableLocalData | null {
  if (!localData || localData.centers.length === 0) return null;

  const remoteById = new Map<string, MedicalCenter>();
  const remoteByName = new Map<string, MedicalCenter>();
  for (const rc of remoteCenters) {
    remoteById.set(rc.id, rc);
    remoteByName.set(normalizeArabicCenterName(rc.name), rc);
  }

  const remappedCenters: MedicalCenter[] = [];
  const remappedCommittees: Committee[] = [];
  const recoverableMinutes: MonthlyMinute[] = [];
  const summary: RecoverableLocalCenterSummary[] = [];

  for (const localCenter of localData.centers) {
    const localComms = localData.committees.filter(
      (c) => c.centerId === localCenter.id,
    );
    const localCommIds = new Set(localComms.map((c) => c.id));
    const localMins = localData.minutes.filter((m) =>
      localCommIds.has(m.committeeId),
    );

    // Ignore untouched factory sample seed centers
    if (FACTORY_SEED_CENTER_IDS.has(localCenter.id)) {
      const hasCustomCommittee = localComms.some(
        (c) => !FACTORY_SEED_COMMITTEE_IDS.has(c.id),
      );
      const hasCustomMinute = localMins.some(
        (m) =>
          !m.id.startsWith('min_ipc_2026_') &&
          !m.id.startsWith('min_quality_2026_') &&
          !m.id.startsWith('min_digital_2026_'),
      );
      if (!hasCustomCommittee && !hasCustomMinute) {
        continue;
      }
    }

    const remoteMatch =
      remoteById.get(localCenter.id) ??
      remoteByName.get(normalizeArabicCenterName(localCenter.name)) ??
      null;

    if (!remoteMatch) {
      remappedCenters.push(localCenter);
      remappedCommittees.push(...localComms);
      recoverableMinutes.push(...localMins);
      summary.push({
        localCenterId: localCenter.id,
        targetRemoteCenterId: null,
        name: localCenter.name,
        committeesCount: localComms.length,
        minutesCount: localMins.length,
        isMissingCenter: true,
      });
      continue;
    }

    const rStats = remoteStats[remoteMatch.id] ?? {
      centerId: remoteMatch.id,
      committeesCount: 0,
      minutesCount: 0,
    };

    const hasMoreLocalData =
      localComms.length > rStats.committeesCount ||
      localMins.length > rStats.minutesCount;

    if (hasMoreLocalData) {
      // Merge into existing remote center ID to prevent duplicate centers
      remappedCenters.push({
        ...remoteMatch,
        organization: remoteMatch.organization || localCenter.organization,
        description: remoteMatch.description || localCenter.description,
        meetingWeekday:
          typeof remoteMatch.meetingWeekday === 'number'
            ? remoteMatch.meetingWeekday
            : localCenter.meetingWeekday ?? null,
        meetingWeekOrdinal:
          typeof remoteMatch.meetingWeekday === 'number'
            ? remoteMatch.meetingWeekOrdinal ?? 'first'
            : localCenter.meetingWeekOrdinal ?? 'first',
      });
      remappedCommittees.push(
        ...localComms.map((comm) => ({
          ...comm,
          centerId: remoteMatch.id,
        })),
      );
      recoverableMinutes.push(...localMins);
      summary.push({
        localCenterId: localCenter.id,
        targetRemoteCenterId: remoteMatch.id,
        name: localCenter.name,
        committeesCount: localComms.length,
        minutesCount: localMins.length,
        isMissingCenter: false,
      });
    }
  }

  if (summary.length === 0) return null;

  return {
    centers: remappedCenters,
    committees: remappedCommittees,
    minutes: recoverableMinutes,
    summary,
    totalCommittees: remappedCommittees.length,
    totalMinutes: recoverableMinutes.length,
  };
}

export function loadAppData(): AppDataState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = normalizeAppDataState(createSeedData());
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (!parsed || typeof parsed !== 'object') {
      const seed = normalizeAppDataState(createSeedData());
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }

    // If legacy format with 0 committees and no explicit centers array, seed fresh
    if (
      !Array.isArray(parsed.centers) &&
      (!Array.isArray(parsed.committees) || parsed.committees.length === 0)
    ) {
      const seed = normalizeAppDataState(createSeedData());
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }

    return normalizeAppDataState(parsed);
  } catch {
    return normalizeAppDataState(createSeedData());
  }
}

export function saveAppData(data: AppDataState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportAppBackupJson(data: AppDataState): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `committee-minutes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string): string {
  const safe = (value ?? '').replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportMinuteTopicsCsv(minute: MonthlyMinute, committeeName: string): void {
  const header = [
    'القسم',
    'م',
    'الموضوع',
    'الإجراءات',
    'المسؤول عن التنفيذ',
    'مسؤول متابعة التنفيذ',
    'الإطار الزمني',
    'المعوقات',
  ];

  const pushRows = (sectionLabel: string, items: TopicItem[], rows: string[][]) => {
    items.forEach((item, idx) => {
      rows.push([
        sectionLabel,
        String(idx + 1),
        item.topic,
        item.recommendations,
        item.executionOwner,
        item.followupOwner,
        item.timeframe || 'مستمر',
        item.obstacles,
      ]);
    });
  };

  const rows: string[][] = [header];
  pushRows('ما تم إنجازه من الاجتماع السابق', minute.accomplishedTopics, rows);
  pushRows('ما لم يتم إنجازه من الاجتماع السابق', minute.notAccomplishedTopics, rows);
  pushRows('موضوعات الاجتماع الحالي', minute.currentTopics, rows);

  // Prepend UTF-8 BOM so Microsoft Excel displays Arabic text properly
  const csvContent = '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `محضر-${committeeName}-${formatMonthKeyArabic(minute.monthKey)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export interface ArchivedTopicExportRow {
  committeeName: string;
  monthLabel: string;
  categoryLabel: string;
  item: TopicItem;
}

export function exportSelectedTopicsCsv(selectedRows: ArchivedTopicExportRow[]): void {
  const header = [
    'م',
    'اللجنة',
    'الشهر',
    'التصنيف',
    'الموضوع',
    'الإجراءات',
    'المسؤول عن التنفيذ',
    'مسؤول متابعة التنفيذ',
    'الإطار الزمني',
    'المعوقات',
  ];

  const rows: string[][] = [header];
  selectedRows.forEach((entry, idx) => {
    rows.push([
      String(idx + 1),
      entry.committeeName,
      entry.monthLabel,
      entry.categoryLabel,
      entry.item.topic,
      entry.item.recommendations,
      entry.item.executionOwner,
      entry.item.followupOwner,
      entry.item.timeframe || 'مستمر',
      entry.item.obstacles,
    ]);
  });

  const csvContent = '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `موضوعات-مختارة-من-الأرشيف-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
