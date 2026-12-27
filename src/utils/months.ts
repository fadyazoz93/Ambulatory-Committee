import {
  Committee,
  CommitteeMember,
  MeetingWeekOrdinal,
  MonthlyMinute,
  PreviousMonthCandidate,
  TopicItem,
} from '../types/minutes';

export const ARABIC_MONTHS: { value: string; label: string }[] = [
  { value: '01', label: 'يناير' },
  { value: '02', label: 'فبراير' },
  { value: '03', label: 'مارس' },
  { value: '04', label: 'أبريل' },
  { value: '05', label: 'مايو' },
  { value: '06', label: 'يونيو' },
  { value: '07', label: 'يوليو' },
  { value: '08', label: 'أغسطس' },
  { value: '09', label: 'سبتمبر' },
  { value: '10', label: 'أكتوبر' },
  { value: '11', label: 'نوفمبر' },
  { value: '12', label: 'ديسمبر' },
];

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d);
}

export function formatMeetingNumberArabic(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthNum = Number(monthStr);
  if (!yearStr || !monthNum) return monthKey;
  return `رقم ${toArabicDigits(monthNum)} لعام ${toArabicDigits(yearStr)}`;
}

export function formatMonthKeyArabic(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const found = ARABIC_MONTHS.find((m) => m.value === month);
  if (!found || !year) return monthKey;
  return `${found.label} ${toArabicDigits(year)}`;
}

export function getArabicMonthNameOnly(monthKey: string): string {
  const [, month] = monthKey.split('-');
  const found = ARABIC_MONTHS.find((m) => m.value === month);
  return found?.label ?? monthKey;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  let year = Number(yearStr);
  let month = Number(monthStr);
  if (!year || !month) return monthKey;
  month -= 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getNextMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  let year = Number(yearStr);
  let month = Number(monthStr);
  if (!year || !month) return monthKey;
  month += 1;
  if (month === 13) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatArabicDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [year, month, day] = dateStr.split('-');
  const monthLabel = ARABIC_MONTHS.find((m) => m.value === month)?.label;
  if (!year || !monthLabel || !day) return dateStr;
  return `${Number(day)} ${monthLabel} ${year}`;
}

export function formatSlashDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [year, month, day] = dateStr.split('-');
  if (!year || !month || !day) return dateStr;
  return `${year}/${Number(month)}/${Number(day)}`;
}

export function getMonthNumberPlain(monthKey: string): string {
  const [, month] = monthKey.split('-');
  const num = Number(month);
  return num ? String(num) : monthKey;
}

export function formatMonthYearPlain(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const found = ARABIC_MONTHS.find((m) => m.value === month);
  if (!found || !year) return monthKey;
  return `${found.label} ${year}`;
}

export function getDefaultExtraAgendaItems(monthKey: string): string[] {
  const monthYear = formatMonthYearPlain(monthKey);
  return [
    `مناقشة مؤشرات أداء شهر ${monthYear}`,
    `مناقشة تقرير شهر ${monthYear}`,
    'ما يستجد من أعمال',
  ];
}

export const ARABIC_WEEKDAYS: { value: number; label: string }[] = [
  { value: 6, label: 'السبت' },
  { value: 0, label: 'الأحد' },
  { value: 1, label: 'الإثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
];

export const MEETING_WEEK_ORDINALS: {
  value: MeetingWeekOrdinal;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'first', label: 'الأسبوع الأول', shortLabel: 'الأول' },
  { value: 'second', label: 'الأسبوع الثاني', shortLabel: 'الثاني' },
  { value: 'third', label: 'الأسبوع الثالث', shortLabel: 'الثالث' },
  { value: 'fourth', label: 'الأسبوع الرابع', shortLabel: 'الرابع' },
  {
    value: 'last',
    label: 'الأسبوع الأخير (الرابع أو الخامس)',
    shortLabel: 'الأخير',
  },
];

export function getWeekdayOccurrencesInMonth(
  monthKey: string,
  weekday: number,
): number[] {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(weekday) ||
    weekday < 0 ||
    weekday > 6
  ) {
    return [];
  }

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const firstOccurrence = 1 + ((weekday - firstDayOfWeek + 7) % 7);

  const days: number[] = [];
  for (let d = firstOccurrence; d <= daysInMonth; d += 7) {
    days.push(d);
  }
  return days;
}

export function calculateScheduledMeetingDate(
  monthKey: string,
  weekday?: number | null,
  weekOrdinal?: MeetingWeekOrdinal,
): string | null {
  if (weekday === null || weekday === undefined) return null;
  const occurrences = getWeekdayOccurrencesInMonth(monthKey, weekday);
  if (occurrences.length === 0) return null;

  const ordinal = weekOrdinal ?? 'first';
  let chosenDay: number;
  switch (ordinal) {
    case 'first':
      chosenDay = occurrences[0];
      break;
    case 'second':
      chosenDay = occurrences[1] ?? occurrences[occurrences.length - 1];
      break;
    case 'third':
      chosenDay = occurrences[2] ?? occurrences[occurrences.length - 1];
      break;
    case 'fourth':
      chosenDay = occurrences[3] ?? occurrences[occurrences.length - 1];
      break;
    case 'last':
      chosenDay = occurrences[occurrences.length - 1];
      break;
  }

  const [yearStr, monthStr] = monthKey.split('-');
  return `${yearStr}-${monthStr.padStart(2, '0')}-${String(chosenDay).padStart(2, '0')}`;
}

export function getArabicWeekday(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  const days = [
    'الأحد',
    'الإثنين',
    'الثلاثاء',
    'الأربعاء',
    'الخميس',
    'الجمعة',
    'السبت',
  ];
  return days[date.getDay()] ?? '';
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Finds the previous month's minute for the same committee.
 * First looks for the exact preceding calendar month (YYYY-MM - 1).
 * If none exists, optionally falls back to the latest earlier minute so users
 * can still review carry-over topics even if a month was skipped.
 */
export function findPreviousMinute(
  minutes: MonthlyMinute[],
  committeeId: string,
  currentMonthKey: string,
): { minute: MonthlyMinute | null; isExactPreviousMonth: boolean } {
  const exactPrevKey = getPreviousMonthKey(currentMonthKey);
  const committeeMinutes = minutes.filter((m) => m.committeeId === committeeId);

  const exactMatch = committeeMinutes.find((m) => m.monthKey === exactPrevKey);
  if (exactMatch) {
    return { minute: exactMatch, isExactPreviousMonth: true };
  }

  const earlierMinutes = committeeMinutes
    .filter((m) => m.monthKey < currentMonthKey)
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

  if (earlierMinutes.length > 0) {
    return { minute: earlierMinutes[0], isExactPreviousMonth: false };
  }

  return { minute: null, isExactPreviousMonth: false };
}

/**
 * Normalizes an Arabic/English topic title for reliable duplicate detection.
 */
export function normalizeTopicKey(topicText: string): string {
  return (topicText || '')
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Removes duplicate TopicItem entries (same normalized topic title), keeping the
 * first occurrence (and preserving the richer record if a duplicate has details).
 */
export function deduplicateTopics(topics: TopicItem[]): TopicItem[] {
  const result: TopicItem[] = [];
  const indexByKey = new Map<string, number>();

  for (const item of topics) {
    const key = normalizeTopicKey(item.topic);
    if (!key) {
      result.push(item);
      continue;
    }
    const existingIdx = indexByKey.get(key);
    if (existingIdx === undefined) {
      indexByKey.set(key, result.length);
      result.push(item);
    } else {
      const existing = result[existingIdx];
      const existingScore =
        (existing.recommendations && existing.recommendations !== '—' ? 1 : 0) +
        (existing.executionOwner && existing.executionOwner !== '—' ? 1 : 0) +
        (existing.followupOwner && existing.followupOwner !== '—' ? 1 : 0);
      const incomingScore =
        (item.recommendations && item.recommendations !== '—' ? 1 : 0) +
        (item.executionOwner && item.executionOwner !== '—' ? 1 : 0) +
        (item.followupOwner && item.followupOwner !== '—' ? 1 : 0);
      if (incomingScore > existingScore) {
        result[existingIdx] = item;
      }
    }
  }

  return result;
}

/**
 * Builds the list of reviewable previous-month topics for the current month.
 * Includes both previous month's "currentTopics" and its "notAccomplishedTopics"
 * (deduplicated by normalized topic title so the same topic never appears twice).
 */
export function buildPreviousMonthCandidates(
  currentMinute: MonthlyMinute,
  previousMinute: MonthlyMinute | null,
): PreviousMonthCandidate[] {
  if (!previousMinute) return [];

  const rawSources: {
    topic: PreviousMonthCandidate['sourceTopic'];
    origin: 'current' | 'not_accomplished';
  }[] = [
    ...previousMinute.currentTopics.map((topic) => ({
      topic,
      origin: 'current' as const,
    })),
    ...previousMinute.notAccomplishedTopics.map((topic) => ({
      topic,
      origin: 'not_accomplished' as const,
    })),
  ];

  // Deduplicate by topic id and normalized topic title
  const seenKeys = new Set<string>();
  const sources: typeof rawSources = [];
  for (const entry of rawSources) {
    const key = normalizeTopicKey(entry.topic.topic);
    if (!key) continue;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    sources.push(entry);
  }

  return sources.map(({ topic, origin }) => {
    const topicKey = normalizeTopicKey(topic.topic);

    const inAccomplished = currentMinute.accomplishedTopics.find(
      (t) =>
        t.sourceTopicId === topic.id ||
        (topicKey && normalizeTopicKey(t.topic) === topicKey),
    );
    if (inAccomplished) {
      return {
        sourceTopic: topic,
        origin,
        previousMonthKey: previousMinute.monthKey,
        decision: 'accomplished',
        mappedTopicId: inAccomplished.id,
      };
    }

    const inNotAccomplished = currentMinute.notAccomplishedTopics.find(
      (t) =>
        t.sourceTopicId === topic.id ||
        (topicKey && normalizeTopicKey(t.topic) === topicKey),
    );
    if (inNotAccomplished) {
      return {
        sourceTopic: topic,
        origin,
        previousMonthKey: previousMinute.monthKey,
        decision: 'not_accomplished',
        mappedTopicId: inNotAccomplished.id,
      };
    }

    if (currentMinute.skippedPreviousTopicIds.includes(topic.id)) {
      return {
        sourceTopic: topic,
        origin,
        previousMonthKey: previousMinute.monthKey,
        decision: 'skipped',
      };
    }

    return {
      sourceTopic: topic,
      origin,
      previousMonthKey: previousMinute.monthKey,
      decision: 'pending',
    };
  });
}

export function buildFormalInvitationTemplate(params: {
  committeeName: string;
  organization: string;
  monthKey: string;
  meetingNumber: string;
  date: string;
  startTime: string;
  location: string;
}): string {
  const monthName = getArabicMonthNameOnly(params.monthKey);
  const meetingNumText =
    params.meetingNumber || formatMeetingNumberArabic(params.monthKey);
  const weekday = getArabicWeekday(params.date);
  const formattedDate = formatArabicDate(params.date);
  const dayPhrase = weekday ? `يوم ${weekday} الموافق ${formattedDate}` : `بتاريخ ${formattedDate}`;
  return `السادة أعضاء ${params.committeeName} المحترمين،
تحية طيبة وبعد،،،

يسرنا دعوتكم لحضور الاجتماع الشهري للجنة (${meetingNumText} لاجتماع شهر ${monthName})، والمقرر عقده ${dayPhrase} في تمام الساعة ${toArabicDigits(params.startTime || '10:00')}، وذلك في المكان: ${params.location || 'قاعة الاجتماعات الرئيسية'}.

نأمل التكرم بالحضور في الموعد المحدد لمناقشة موضوعات الاجتماع الموضحة في جدول الأعمال أدناه.
مع خالص التقدير والاحترام.
${params.organization || ''}`.trim();
}

export function createEmptyMinute(
  committee: Committee,
  monthKey: string,
  previousMinute?: MonthlyMinute | null,
): MonthlyMinute {
  const [year, month] = monthKey.split('-');
  const meetingNumber = formatMeetingNumberArabic(monthKey);
  const scheduledDate = calculateScheduledMeetingDate(
    monthKey,
    committee.settings?.meetingWeekday,
    committee.settings?.meetingWeekOrdinal,
  );
  const defaultDate = scheduledDate ?? `${year}-${month}-15`;

  const inheritedMembers: CommitteeMember[] = previousMinute
    ? previousMinute.members.map((m) => ({
        ...m,
        id: generateId('mem'),
        attendance: 'present',
        notes: '',
      }))
    : [
        {
          id: generateId('mem'),
          name: 'رئيس اللجنة',
          role: 'رئيس اللجنة',
          department: 'مدير الإدارة',
          attendance: 'present',
          notes: '',
        },
        {
          id: generateId('mem'),
          name: 'مقرر اللجنة',
          role: 'مقرر اللجنة',
          department: 'منسق اللجان والمتابعة',
          attendance: 'present',
          notes: '',
        },
      ];

  const chairperson =
    committee.settings?.chairpersonName ||
    previousMinute?.invitation.chairperson ||
    inheritedMembers.find((m) => m.role.includes('رئيس'))?.name ||
    '';
  const secretary =
    committee.settings?.secretaryName ||
    previousMinute?.invitation.secretary ||
    inheritedMembers.find((m) => m.role.includes('مقرر'))?.name ||
    '';
  const location = previousMinute?.invitation.location || 'قاعة الاجتماعات';
  const timeText = previousMinute?.invitation.timeText || 'الساعة العاشرة صباحاً';

  return {
    id: generateId('min'),
    committeeId: committee.id,
    monthKey,
    status: 'draft',
    invitation: {
      meetingNumber,
      title: `جدول أعمال ${committee.name} - ${formatMonthKeyArabic(monthKey)}`,
      date: defaultDate,
      startTime: '10:00',
      endTime: '12:00',
      timeText,
      location,
      chairperson,
      secretary,
      approverTitle:
        committee.settings?.approverTitle ||
        previousMinute?.invitation.approverTitle ||
        'مدير عام المستشفى',
      extraAgendaItems: getDefaultExtraAgendaItems(monthKey),
      invitationText: buildFormalInvitationTemplate({
        committeeName: committee.name,
        organization: committee.organization,
        monthKey,
        meetingNumber,
        date: defaultDate,
        startTime: '10:00',
        location,
      }),
    },
    members: inheritedMembers,
    accomplishedTopics: [],
    notAccomplishedTopics: [],
    currentTopics: [],
    monthlyRecommendations: [],
    skippedPreviousTopicIds: [],
    updatedAt: new Date().toISOString(),
  };
}
