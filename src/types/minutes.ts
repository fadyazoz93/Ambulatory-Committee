export type AttendanceStatus = 'present' | 'apologized' | 'absent';

export type MinuteStatus = 'draft' | 'approved';

export type TopicCategory = 'accomplished' | 'not_accomplished' | 'current';

export type MeetingWeekOrdinal = 'first' | 'second' | 'third' | 'fourth' | 'last';

export type WorkspaceSection =
  | 'members'
  | 'topics'
  | 'print_preview'
  | 'archive'
  | 'settings';

export interface CommitteeMember {
  id: string;
  name: string;
  role: string;
  department: string;
  attendance: AttendanceStatus;
  notes?: string;
  signature?: string;
}

export interface TopicItem {
  id: string;
  topic: string;
  recommendations: string;
  executionOwner: string;
  followupOwner: string;
  timeframe?: string;
  obstacles: string;
  /** References the source TopicItem.id from the previous month if carried over */
  sourceTopicId?: string;
  /** Origin label from previous month (e.g. "موضوع سابق" or "مرحل غير منجز") */
  sourceOrigin?: 'current' | 'not_accomplished';
}

export interface MeetingInvitation {
  meetingNumber: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  /** Human-readable Arabic time phrase, e.g. "الساعة العاشرة صباحاً" */
  timeText?: string;
  location: string;
  invitationText: string;
  chairperson: string;
  secretary: string;
  /** Title shown under "يُعتمد" on the final page, e.g. "مدير عام المستشفى" */
  approverTitle?: string;
  /** Additional agenda rows after items 1-3 (e.g. KPIs, monthly report, any other business) */
  extraAgendaItems?: string[];
}

export interface MonthlyMinute {
  id: string;
  committeeId: string;
  /** Format: YYYY-MM, e.g. "2026-12" */
  monthKey: string;
  status: MinuteStatus;
  invitation: MeetingInvitation;
  members: CommitteeMember[];
  accomplishedTopics: TopicItem[];
  notAccomplishedTopics: TopicItem[];
  currentTopics: TopicItem[];
  /** Performance indicators displayed under "مؤشرات الأداء" in the official minute (legacy free-text) */
  performanceIndicators?: string[];
  /** Percentage/value entries keyed by KpiTemplate.id configured in CommitteeSettings */
  performanceIndicatorValues?: Record<string, string>;
  /** Numbered closing recommendations list ("توصيات الاجتماع الشهري") */
  monthlyRecommendations?: string[];
  /** Source topic IDs explicitly skipped/dismissed during previous-month review */
  skippedPreviousTopicIds: string[];
  updatedAt: string;
}

export interface KpiTemplate {
  id: string;
  name: string;
}

export interface CommitteeSettings {
  headerLines: string;
  rightLogoUrl: string;
  leftLogoUrl: string;
  agendaPageTitle: string;
  attendancePageTitle: string;
  meetingPageTitle: string;
  followupPageTitle: string;
  recommendationsHeading: string;
  chairpersonTitle: string;
  chairpersonName: string;
  chairpersonSignatureUrl: string;
  chairpersonSignatureText: string;
  secretaryTitle: string;
  secretaryName: string;
  secretarySignatureUrl: string;
  secretarySignatureText: string;
  approverTitle: string;
  approverName: string;
  approverSignatureUrl: string;
  approverSignatureText: string;
  /** 0 = Sunday .. 6 = Saturday, or null when date is set manually */
  meetingWeekday?: number | null;
  /** Week occurrence within the month ('last' selects 5th if weekday repeats 5 times, else 4th) */
  meetingWeekOrdinal?: MeetingWeekOrdinal;
  /** Predefined performance indicator names configured in Settings (values entered per month in Topics) */
  kpiTemplates?: KpiTemplate[];
}

export interface MedicalCenter {
  id: string;
  name: string;
  organization: string;
  description: string;
  createdAt: string;
  /** 0 = Sunday .. 6 = Saturday, or null when date is set manually */
  meetingWeekday?: number | null;
  /** Week occurrence within the month ('last' selects 5th if weekday repeats 5 times, else 4th) */
  meetingWeekOrdinal?: MeetingWeekOrdinal;
}

export interface CenterStats {
  centerId: string;
  committeesCount: number;
  minutesCount: number;
}

export interface Committee {
  id: string;
  centerId: string;
  name: string;
  organization: string;
  description: string;
  createdAt: string;
  settings?: CommitteeSettings;
}

export interface AppDataState {
  centers: MedicalCenter[];
  committees: Committee[];
  minutes: MonthlyMinute[];
}

export interface PreviousMonthCandidate {
  sourceTopic: TopicItem;
  origin: 'current' | 'not_accomplished';
  previousMonthKey: string;
  decision: 'pending' | 'accomplished' | 'not_accomplished' | 'skipped';
  mappedTopicId?: string;
}

export interface MinuteSummary {
  id: string;
  committeeId: string;
  monthKey: string;
  meetingNumber: string;
  meetingDate: string;
  topicsCount: number;
  membersCount: number;
  updatedAt: string;
}
