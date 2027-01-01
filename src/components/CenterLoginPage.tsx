import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  LogIn,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  AlertTriangle,
  X,
  ArrowLeft,
  Calendar,
  Pencil,
  Check,
  RefreshCw,
  CloudUpload,
  Download,
} from 'lucide-react';
import {
  CenterStats,
  MedicalCenter,
  MeetingWeekOrdinal,
} from '../types/minutes';
import {
  normalizeArabicCenterName,
  RecoverableLocalData,
} from '../utils/storage';
import {
  ARABIC_WEEKDAYS,
  MEETING_WEEK_ORDINALS,
  calculateScheduledMeetingDate,
  formatArabicDate,
  formatMonthKeyArabic,
  getArabicWeekday,
  getNextMonthKey,
  getWeekdayOccurrencesInMonth,
  toArabicDigits,
} from '../utils/months';

export interface CenterScheduleSelection {
  meetingWeekday: number | null;
  meetingWeekOrdinal: MeetingWeekOrdinal;
}

interface CenterLoginPageProps {
  centers: MedicalCenter[];
  centerStats: Record<string, CenterStats>;
  referenceMonthKey: string;
  isLoadingCenter: boolean;
  onLoginCenter: (
    centerId: string,
    scheduleOverride?: CenterScheduleSelection,
  ) => void;
  onAddCenter: (
    name: string,
    organization: string,
    description: string,
    loginAfterCreate: boolean,
    schedule?: CenterScheduleSelection,
  ) => void;
  onUpdateCenterSchedule: (
    centerId: string,
    schedule: CenterScheduleSelection,
  ) => void;
  onDeleteCenter: (centerId: string) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  recoverableLocalData?: RecoverableLocalData | null;
  isRecoveringLocal?: boolean;
  onRecoverLocalData?: () => void;
  onExportLocalBackup?: () => void;
  onDismissLocalRecovery?: () => void;
}

function formatCenterScheduleLabel(center: MedicalCenter): string | null {
  if (typeof center.meetingWeekday !== 'number') return null;
  const day = ARABIC_WEEKDAYS.find((d) => d.value === center.meetingWeekday);
  if (!day) return null;
  const ord = MEETING_WEEK_ORDINALS.find(
    (o) => o.value === (center.meetingWeekOrdinal ?? 'first'),
  );
  return `${day.label} (${ord?.label ?? 'الأسبوع الأول'})`;
}

export const CenterLoginPage: React.FC<CenterLoginPageProps> = ({
  centers,
  centerStats,
  referenceMonthKey,
  isLoadingCenter,
  onLoginCenter,
  onAddCenter,
  onUpdateCenterSchedule,
  onDeleteCenter,
  onRefresh,
  isRefreshing = false,
  recoverableLocalData = null,
  isRecoveringLocal = false,
  onRecoverLocalData,
  onExportLocalBackup,
  onDismissLocalRecovery,
}) => {
  const [loginName, setLoginName] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Automatic monthly meeting schedule inside the Center Login card
  const [loginWeekday, setLoginWeekday] = useState<number | null>(null);
  const [loginWeekOrdinal, setLoginWeekOrdinal] =
    useState<MeetingWeekOrdinal>('first');

  const [directoryQuery, setDirectoryQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline schedule editor on each Center card
  const [editingScheduleCenterId, setEditingScheduleCenterId] = useState<string | null>(
    null,
  );
  const [editWeekday, setEditWeekday] = useState<number | null>(null);
  const [editWeekOrdinal, setEditWeekOrdinal] =
    useState<MeetingWeekOrdinal>('first');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newCenterName, setNewCenterName] = useState('');
  const [newCenterOrg, setNewCenterOrg] = useState('');
  const [newCenterDesc, setNewCenterDesc] = useState('');
  const [newCenterWeekday, setNewCenterWeekday] = useState<number | null>(null);
  const [newCenterOrdinal, setNewCenterOrdinal] =
    useState<MeetingWeekOrdinal>('first');
  const [addError, setAddError] = useState<string | null>(null);

  const normalizedInput = normalizeArabicCenterName(loginName);

  const exactMatchedCenter = useMemo(() => {
    if (!normalizedInput) return null;
    return (
      centers.find((c) => normalizeArabicCenterName(c.name) === normalizedInput) ?? null
    );
  }, [centers, normalizedInput]);

  // Sync login card schedule selectors whenever the user selects or matches an existing center
  useEffect(() => {
    if (!exactMatchedCenter) return;
    setLoginWeekday(
      typeof exactMatchedCenter.meetingWeekday === 'number'
        ? exactMatchedCenter.meetingWeekday
        : null,
    );
    setLoginWeekOrdinal(exactMatchedCenter.meetingWeekOrdinal ?? 'first');
  }, [exactMatchedCenter]);

  const suggestedCenters = useMemo(() => {
    if (!normalizedInput) return centers;
    return centers.filter(
      (c) =>
        normalizeArabicCenterName(c.name).includes(normalizedInput) ||
        normalizeArabicCenterName(c.organization).includes(normalizedInput),
    );
  }, [centers, normalizedInput]);

  const filteredDirectory = useMemo(() => {
    const q = normalizeArabicCenterName(directoryQuery);
    if (!q) return centers;
    return centers.filter(
      (c) =>
        normalizeArabicCenterName(c.name).includes(q) ||
        normalizeArabicCenterName(c.organization).includes(q) ||
        normalizeArabicCenterName(c.description).includes(q),
    );
  }, [centers, directoryQuery]);

  const totalCommittees = useMemo(
    () =>
      centers.reduce(
        (acc, c) => acc + (centerStats[c.id]?.committeesCount ?? 0),
        0,
      ),
    [centers, centerStats],
  );

  const totalMinutes = useMemo(
    () =>
      centers.reduce(
        (acc, c) => acc + (centerStats[c.id]?.minutesCount ?? 0),
        0,
      ),
    [centers, centerStats],
  );

  // Live preview of the automatic monthly meeting date in the Center Login card
  const hasLoginSchedule =
    typeof loginWeekday === 'number' && loginWeekday >= 0 && loginWeekday <= 6;
  const currentMonthScheduledDate = hasLoginSchedule
    ? calculateScheduledMeetingDate(
        referenceMonthKey,
        loginWeekday,
        loginWeekOrdinal,
      )
    : null;
  const nextMonthKey = getNextMonthKey(referenceMonthKey);
  const nextMonthScheduledDate = hasLoginSchedule
    ? calculateScheduledMeetingDate(nextMonthKey, loginWeekday, loginWeekOrdinal)
    : null;
  const currentMonthOccurrencesCount = hasLoginSchedule
    ? getWeekdayOccurrencesInMonth(referenceMonthKey, loginWeekday as number).length
    : 0;
  const nextMonthOccurrencesCount = hasLoginSchedule
    ? getWeekdayOccurrencesInMonth(nextMonthKey, loginWeekday as number).length
    : 0;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = loginName.trim();
    if (!trimmed) {
      setLoginError('يرجى كتابة اسم المركز الطبي أو اختياره من القائمة.');
      return;
    }

    const schedulePayload: CenterScheduleSelection = {
      meetingWeekday: loginWeekday,
      meetingWeekOrdinal: loginWeekOrdinal,
    };

    if (exactMatchedCenter) {
      setLoginError(null);
      onLoginCenter(exactMatchedCenter.id, schedulePayload);
      return;
    }

    if (suggestedCenters.length === 1) {
      setLoginError(null);
      onLoginCenter(suggestedCenters[0].id, schedulePayload);
      return;
    }

    setLoginError(
      'لم يتم العثور على مركز مسجل بهذا الاسم. يمكنك اختياره من القائمة أو إنشاؤه كمركز جديد أدناه.',
    );
  };

  const handleQuickCreateAndEnter = () => {
    const trimmed = loginName.trim();
    if (!trimmed) return;
    setLoginError(null);
    onAddCenter(trimmed, '', '', true, {
      meetingWeekday: loginWeekday,
      meetingWeekOrdinal: loginWeekOrdinal,
    });
  };

  const handleOpenAddModal = (prefillName = '') => {
    setNewCenterName(prefillName);
    setNewCenterOrg('');
    setNewCenterDesc('');
    setNewCenterWeekday(loginWeekday);
    setNewCenterOrdinal(loginWeekOrdinal);
    setAddError(null);
    setShowAddModal(true);
  };

  const handleAddCenterSubmit = (e: React.FormEvent, loginAfterCreate: boolean) => {
    e.preventDefault();
    const trimmed = newCenterName.trim();
    if (!trimmed) {
      setAddError('اسم المركز الطبي مطلوب.');
      return;
    }
    const duplicate = centers.find(
      (c) => normalizeArabicCenterName(c.name) === normalizeArabicCenterName(trimmed),
    );
    if (duplicate) {
      setAddError(`يوجد مركز مسجل بالفعل باسم «${duplicate.name}».`);
      return;
    }
    setAddError(null);
    onAddCenter(
      trimmed,
      newCenterOrg.trim(),
      newCenterDesc.trim(),
      loginAfterCreate,
      {
        meetingWeekday: newCenterWeekday,
        meetingWeekOrdinal: newCenterOrdinal,
      },
    );
    setNewCenterName('');
    setNewCenterOrg('');
    setNewCenterDesc('');
    setNewCenterWeekday(null);
    setNewCenterOrdinal('first');
    setShowAddModal(false);
  };

  const handleStartEditCenterSchedule = (center: MedicalCenter) => {
    if (editingScheduleCenterId === center.id) {
      setEditingScheduleCenterId(null);
      return;
    }
    setConfirmDeleteId(null);
    setEditingScheduleCenterId(center.id);
    setEditWeekday(
      typeof center.meetingWeekday === 'number' ? center.meetingWeekday : null,
    );
    setEditWeekOrdinal(center.meetingWeekOrdinal ?? 'first');
  };

  const handleSaveCenterSchedule = (centerId: string) => {
    const nextSchedule: CenterScheduleSelection = {
      meetingWeekday: editWeekday,
      meetingWeekOrdinal: editWeekOrdinal,
    };
    onUpdateCenterSchedule(centerId, nextSchedule);
    if (exactMatchedCenter?.id === centerId) {
      setLoginWeekday(nextSchedule.meetingWeekday);
      setLoginWeekOrdinal(nextSchedule.meetingWeekOrdinal);
    }
    setEditingScheduleCenterId(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Clean Single-Row Top Bar */}
      <header className="glass-header sticky top-0 z-30 border-b border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0D9488] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-base font-bold text-slate-900 whitespace-nowrap truncate">
              محاضر اللجان الشهرية للمراكز الطبية
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="تحديث البيانات"
                title="تحديث قائمة المراكز والبيانات"
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-4 h-4 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">تحديث</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>إضافة مركز طبي</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12">
        <div className="mb-8 space-y-2 max-w-2xl">
          <h1
            className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            تسجيل الدخول وإدارة المراكز الطبية
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            سجّل الدخول باسم المركز الطبي وحدّد موعد الاجتماع الشهري التلقائي للجنة لعرض لجانه ومحاضره وأرشيفه بشكل مستقل تماماً، مع إمكانية التبديل بين المراكز أو إضافة وحذف المراكز في أي وقت.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 font-metric tabular-nums">
            <span>{toArabicDigits(centers.length)} مراكز مسجلة</span>
            <span aria-hidden="true">·</span>
            <span>{toArabicDigits(totalCommittees)} لجان</span>
            <span aria-hidden="true">·</span>
            <span>{toArabicDigits(totalMinutes)} محاضر محفوظة</span>
          </div>
        </div>

        {/* Non-destructive Local-to-Cloud Recovery Banner (shown only on devices with unsynced local centers/minutes) */}
        {recoverableLocalData && recoverableLocalData.summary.length > 0 && onRecoverLocalData && (
          <section
            aria-label="استرجاع البيانات المحفوظة على هذا الجهاز"
            className="mb-6 bg-[#F0FDFA] border border-[#99F6E4] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0D9488] text-white flex items-center justify-center shrink-0 mt-0.5">
                <CloudUpload className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-2 min-w-0">
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    تم العثور على بيانات محفوظة على هذا الجهاز لم تُرفع بعد إلى السحابة
                  </h2>
                  <p className="text-xs text-slate-700 leading-5">
                    يمكنك استرجاعها ودمجها فوراً في قاعدة البيانات دون حذف أي مركز حالي، لتظهر تلقائياً على سطح المكتب والهاتف معاً:
                  </p>
                </div>

                <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                  {recoverableLocalData.summary.map((item) => (
                    <li
                      key={item.localCenterId}
                      className="inline-flex items-center gap-1.5 text-slate-800 font-semibold"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#0D9488] shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                      <span className="text-slate-500 font-normal font-metric tabular-nums">
                        ({toArabicDigits(item.committeesCount)} لجان ·{' '}
                        {toArabicDigits(item.minutesCount)} محاضر)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-end lg:self-center">
              <button
                type="button"
                disabled={isRecoveringLocal}
                onClick={onRecoverLocalData}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <CloudUpload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isRecoveringLocal
                    ? 'جارٍ الاسترجاع والمزامنة...'
                    : 'استرجاع ومزامنة الآن'}
                </span>
              </button>

              {onExportLocalBackup && (
                <button
                  type="button"
                  disabled={isRecoveringLocal}
                  onClick={onExportLocalBackup}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#CBD5E1] hover:border-[#0D9488]/40 hover:text-[#0D9488] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>نسخة احتياطية</span>
                </button>
              )}

              {onDismissLocalRecovery && (
                <button
                  type="button"
                  disabled={isRecoveringLocal}
                  onClick={onDismissLocalRecovery}
                  aria-label="إخفاء رسالة الاسترجاع"
                  className="min-h-[42px] px-2.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  إخفاء
                </button>
              )}
            </div>
          </section>
        )}

        {/* 2-Column Balanced Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Primary Column: Login by Center Name + Automatic Monthly Schedule */}
          <section
            aria-label="تسجيل الدخول باسم المركز"
            className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6"
          >
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-slate-900">
                  الدخول إلى المركز الطبي
                </h2>
                <p className="text-xs text-slate-500 leading-5">
                  اكتب اسم المركز الطبي وحدّد موعد الاجتماع الشهري التلقائي ليُطبّق على محاضر لجان المركز.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-5">
                <div className="relative space-y-1.5">
                  <label
                    htmlFor="center-login-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    اسم المركز الطبي <span className="text-[#EF4444]">*</span>
                  </label>
                  <div className="relative">
                    <Building2
                      className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="center-login-input"
                      type="text"
                      autoComplete="off"
                      value={loginName}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => {
                        window.setTimeout(() => setShowSuggestions(false), 160);
                      }}
                      onChange={(e) => {
                        setLoginName(e.target.value);
                        setLoginError(null);
                        setShowSuggestions(true);
                      }}
                      placeholder="مثال: المركز الطبي الرئيسي"
                      className="w-full pr-10 pl-9 py-2.5 text-sm font-medium text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-colors"
                    />
                    {loginName && (
                      <button
                        type="button"
                        onClick={() => {
                          setLoginName('');
                          setLoginError(null);
                        }}
                        aria-label="مسح الاسم"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Interactive Center Suggestions */}
                  {showSuggestions && suggestedCenters.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="المراكز المطابقة"
                      className="absolute z-20 inset-x-0 top-full mt-1.5 bg-white border border-[#E2E8F0] rounded-xl shadow-lg max-h-52 overflow-y-auto divide-y divide-[#F1F5F9]"
                    >
                      {suggestedCenters.map((c) => {
                        const stats = centerStats[c.id];
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setLoginName(c.name);
                              setLoginWeekday(
                                typeof c.meetingWeekday === 'number'
                                  ? c.meetingWeekday
                                  : null,
                              );
                              setLoginWeekOrdinal(c.meetingWeekOrdinal ?? 'first');
                              setLoginError(null);
                              setShowSuggestions(false);
                            }}
                            className="w-full px-3.5 py-2.5 text-right hover:bg-[#F8FAFC] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 truncate">
                                {c.name}
                              </div>
                              {c.organization && (
                                <div className="text-[11px] text-slate-500 truncate">
                                  {c.organization}
                                </div>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 font-metric tabular-nums shrink-0">
                              {toArabicDigits(stats?.committeesCount ?? 0)} لجان
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Automatic Monthly Meeting Schedule (inside Center Login Card) */}
                <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Calendar
                        className="w-4 h-4 text-[#0D9488] shrink-0"
                        aria-hidden="true"
                      />
                      <span>موعد الاجتماع الشهري التلقائي للجنة</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-5">
                      حدّد اليوم وترتيب الأسبوع ليُحتسب تاريخ الاجتماع تلقائياً في كل شهر (خيار «الأخير» يختار الأسبوع الخامس عند تكرار اليوم ٥ مرات).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="login-schedule-weekday"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        يوم الاجتماع
                      </label>
                      <select
                        id="login-schedule-weekday"
                        value={hasLoginSchedule ? String(loginWeekday) : ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setLoginWeekday(raw === '' ? null : Number(raw));
                        }}
                        className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                      >
                        <option value="">يدوي (بدون تحديد تلقائي)</option>
                        {ARABIC_WEEKDAYS.map((day) => (
                          <option key={day.value} value={day.value}>
                            {day.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="login-schedule-ordinal"
                        className="block text-[11px] font-semibold text-slate-700"
                      >
                        ترتيب الأسبوع في الشهر
                      </label>
                      <select
                        id="login-schedule-ordinal"
                        value={loginWeekOrdinal}
                        disabled={!hasLoginSchedule}
                        onChange={(e) =>
                          setLoginWeekOrdinal(e.target.value as MeetingWeekOrdinal)
                        }
                        className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        {MEETING_WEEK_ORDINALS.map((ord) => (
                          <option key={ord.value} value={ord.value}>
                            {ord.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {hasLoginSchedule && currentMonthScheduledDate && (
                    <div className="pt-1 space-y-1 text-xs leading-5">
                      <div className="text-[#0F766E] font-semibold">
                        موعد {formatMonthKeyArabic(referenceMonthKey)}:{' '}
                        <span className="font-metric tabular-nums text-slate-900 font-bold">
                          {getArabicWeekday(currentMonthScheduledDate)} ·{' '}
                          {formatArabicDate(currentMonthScheduledDate)}
                        </span>
                        {currentMonthOccurrencesCount === 5 && (
                          <span className="mr-1.5 text-[11px] text-[#0D9488] font-medium">
                            (يتكرر {toArabicDigits(5)} مرات)
                          </span>
                        )}
                      </div>
                      {nextMonthScheduledDate && (
                        <div className="text-slate-500">
                          الشهر التالي ({formatMonthKeyArabic(nextMonthKey)}):{' '}
                          <span className="font-metric tabular-nums font-semibold text-slate-700">
                            {getArabicWeekday(nextMonthScheduledDate)} ·{' '}
                            {formatArabicDate(nextMonthScheduledDate)}
                          </span>
                          {nextMonthOccurrencesCount === 5 && (
                            <span className="mr-1.5 text-[11px] text-[#0D9488]">
                              (يتكرر {toArabicDigits(5)} مرات)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Live match hint or quick-create action */}
                {normalizedInput && exactMatchedCenter && (
                  <p className="text-xs text-[#0F766E] font-medium">
                    تم التعرف على المركز «{exactMatchedCenter.name}» — اضغط دخول لفتح جميع لجانه ومحاضره.
                  </p>
                )}

                {normalizedInput && !exactMatchedCenter && suggestedCenters.length === 0 && (
                  <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-2.5">
                    <p className="text-xs text-slate-700 leading-5">
                      المركز <span className="font-bold text-slate-900">«{loginName.trim()}»</span> غير مسجل بعد في التطبيق.
                    </p>
                    <button
                      type="button"
                      disabled={isLoadingCenter}
                      onClick={handleQuickCreateAndEnter}
                      className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-white border border-[#0D9488]/40 hover:bg-[#F0FDFA] rounded-xl transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        إنشاء المركز «{loginName.trim()}» والدخول إليه مباشرة
                      </span>
                    </button>
                  </div>
                )}

                {loginError && (
                  <p role="alert" className="text-xs font-medium text-[#DC2626]">
                    {loginError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isLoadingCenter || centers.length === 0}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isLoadingCenter ? 'جارٍ تحميل بيانات المركز...' : 'دخول إلى المركز'}
                  </span>
                </button>
              </form>
            </div>

            <div className="pt-5 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                تريد تسجيل مركز طبي جديد ببيانات كاملة؟
              </span>
              <button
                type="button"
                onClick={() => handleOpenAddModal(loginName.trim())}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إضافة مركز جديد</span>
              </button>
            </div>
          </section>

          {/* Secondary Column: Registered Centers Directory & Delete Management */}
          <section
            aria-label="قائمة المراكز المسجلة"
            className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  المراكز الطبية المسجلة
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  اختر أي مركز للدخول الفوري أو احذف المركز لإزالة كافة لجانه ومحاضره نهائياً.
                </p>
              </div>

              {centers.length > 2 && (
                <div className="relative sm:w-56 shrink-0">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={directoryQuery}
                    onChange={(e) => setDirectoryQuery(e.target.value)}
                    placeholder="بحث عن مركز..."
                    className="w-full pr-8 pl-3 py-1.5 text-xs text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:border-[#0D9488]"
                  />
                </div>
              )}
            </div>

            {centers.length === 0 ? (
              <div className="flex-1 p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#F1F5F9] text-slate-500 flex items-center justify-center">
                  <Building2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <h3 className="text-sm font-bold text-slate-900">
                    لا توجد مراكز طبية مسجلة حالياً
                  </h3>
                  <p className="text-xs text-slate-500 leading-5">
                    أضف أول مركز طبي للبدء في إنشاء لجانه وإعداد محاضر الاجتماعات الشهرية الخاصة به.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenAddModal()}
                  className="mt-1 inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>إضافة أول مركز طبي</span>
                </button>
              </div>
            ) : filteredDirectory.length === 0 ? (
              <div className="flex-1 p-8 text-center text-xs text-slate-500">
                لا توجد مراكز مطابقة لعبارة البحث «{directoryQuery}».
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] flex-1 overflow-y-auto">
                {filteredDirectory.map((center) => {
                  const stats = centerStats[center.id] ?? {
                    centerId: center.id,
                    committeesCount: 0,
                    minutesCount: 0,
                  };
                  const scheduleLabel = formatCenterScheduleLabel(center);
                  const centerScheduledDate =
                    typeof center.meetingWeekday === 'number'
                      ? calculateScheduledMeetingDate(
                          referenceMonthKey,
                          center.meetingWeekday,
                          center.meetingWeekOrdinal ?? 'first',
                        )
                      : null;
                  const isConfirming = confirmDeleteId === center.id;
                  const isEditingSchedule = editingScheduleCenterId === center.id;
                  const hasEditSchedule =
                    typeof editWeekday === 'number' &&
                    editWeekday >= 0 &&
                    editWeekday <= 6;
                  const editCurrentPreview = hasEditSchedule
                    ? calculateScheduledMeetingDate(
                        referenceMonthKey,
                        editWeekday,
                        editWeekOrdinal,
                      )
                    : null;
                  const editNextPreview = hasEditSchedule
                    ? calculateScheduledMeetingDate(
                        nextMonthKey,
                        editWeekday,
                        editWeekOrdinal,
                      )
                    : null;

                  return (
                    <div
                      key={center.id}
                      className="px-6 py-4 hover:bg-[#F8FAFC]/80 transition-colors space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
                            <Building2 className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <h3 className="text-sm font-bold text-slate-900 truncate">
                              {center.name}
                            </h3>
                            {center.organization && (
                              <p className="text-xs text-slate-600 truncate">
                                {center.organization}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-metric tabular-nums">
                              <span>{toArabicDigits(stats.committeesCount)} لجان</span>
                              <span aria-hidden="true">·</span>
                              <span>{toArabicDigits(stats.minutesCount)} محاضر محفوظة</span>
                            </div>

                            {/* Automatic Monthly Meeting Schedule Display on the Center Card */}
                            <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                              <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                                <Calendar
                                  className="w-3.5 h-3.5 text-[#0D9488] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>موعد الاجتماع التلقائي:</span>
                              </span>
                              {scheduleLabel ? (
                                <span className="font-semibold text-[#0F766E]">
                                  {scheduleLabel}
                                  {centerScheduledDate && (
                                    <span className="text-slate-500 font-metric tabular-nums font-normal">
                                      {' '}
                                      · {formatArabicDate(centerScheduledDate)}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  يدوي (غير محدد)
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleStartEditCenterSchedule(center)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] whitespace-nowrap cursor-pointer transition-colors mr-1"
                              >
                                <Pencil className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  {isEditingSchedule ? 'إغلاق التعديل' : 'تعديل الموعد'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            disabled={isLoadingCenter}
                            onClick={() => onLoginCenter(center.id)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>دخول</span>
                            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingScheduleCenterId(null);
                              setConfirmDeleteId(isConfirming ? null : center.id);
                            }}
                            aria-label={`حذف ${center.name}`}
                            title="حذف المركز وجميع بياناته"
                            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-white border border-[#E2E8F0] hover:bg-[#FEF2F2] hover:border-[#FCA5A5] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>

                      {/* Inline Schedule Editor inside the Center Card */}
                      {isEditingSchedule && (
                        <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              تعديل موعد الاجتماع الشهري التلقائي — {center.name}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label
                                htmlFor={`card-weekday-${center.id}`}
                                className="block text-[11px] font-semibold text-slate-700"
                              >
                                يوم الاجتماع
                              </label>
                              <select
                                id={`card-weekday-${center.id}`}
                                value={hasEditSchedule ? String(editWeekday) : ''}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setEditWeekday(raw === '' ? null : Number(raw));
                                }}
                                className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                              >
                                <option value="">يدوي (بدون تحديد تلقائي)</option>
                                {ARABIC_WEEKDAYS.map((day) => (
                                  <option key={day.value} value={day.value}>
                                    {day.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label
                                htmlFor={`card-ordinal-${center.id}`}
                                className="block text-[11px] font-semibold text-slate-700"
                              >
                                ترتيب الأسبوع في الشهر
                              </label>
                              <select
                                id={`card-ordinal-${center.id}`}
                                value={editWeekOrdinal}
                                disabled={!hasEditSchedule}
                                onChange={(e) =>
                                  setEditWeekOrdinal(
                                    e.target.value as MeetingWeekOrdinal,
                                  )
                                }
                                className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                              >
                                {MEETING_WEEK_ORDINALS.map((ord) => (
                                  <option key={ord.value} value={ord.value}>
                                    {ord.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {hasEditSchedule && editCurrentPreview && (
                            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-semibold text-[#0F766E]">
                                {formatMonthKeyArabic(referenceMonthKey)}:{' '}
                                <span className="font-metric tabular-nums text-slate-900">
                                  {getArabicWeekday(editCurrentPreview)} ·{' '}
                                  {formatArabicDate(editCurrentPreview)}
                                </span>
                              </span>
                              {editNextPreview && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {formatMonthKeyArabic(nextMonthKey)}:{' '}
                                    <span className="font-metric tabular-nums font-semibold text-slate-800">
                                      {getArabicWeekday(editNextPreview)} ·{' '}
                                      {formatArabicDate(editNextPreview)}
                                    </span>
                                  </span>
                                </>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingScheduleCenterId(null)}
                              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl whitespace-nowrap cursor-pointer"
                            >
                              إلغاء
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveCenterSchedule(center.id)}
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl whitespace-nowrap cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>حفظ الموعد</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {isConfirming && (
                        <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2 text-xs text-[#991B1B]">
                            <AlertTriangle
                              className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="space-y-0.5 leading-5">
                              <p className="font-bold">
                                تأكيد حذف «{center.name}» نهائياً؟
                              </p>
                              <p>
                                سيتم حذف هذا المركز وكل ما يختص به (
                                {toArabicDigits(stats.committeesCount)} لجان و
                                {toArabicDigits(stats.minutesCount)} محاضر) ولا يمكن استرجاعها بعد الحذف.
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCenter(center.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                            >
                              تأكيد الحذف النهائي
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Add Center Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-center-modal-title"
        >
          <div className="w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden pb-safe sm:pb-0">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
            </div>

            <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <h3
                id="add-center-modal-title"
                className="text-base font-bold text-slate-900"
              >
                إضافة مركز طبي جديد
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-9 h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => handleAddCenterSubmit(e, true)}
              className="p-5 sm:p-6 space-y-4 overflow-y-auto"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="new-center-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  اسم المركز الطبي <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  id="new-center-name"
                  type="text"
                  required
                  value={newCenterName}
                  onChange={(e) => {
                    setNewCenterName(e.target.value);
                    setAddError(null);
                  }}
                  placeholder="مثال: مركز طب الأسرة التخصصي"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-center-org"
                  className="block text-xs font-semibold text-slate-700"
                >
                  الجهة / الهيئة التابع لها (اختياري)
                </label>
                <input
                  id="new-center-org"
                  type="text"
                  value={newCenterOrg}
                  onChange={(e) => setNewCenterOrg(e.target.value)}
                  placeholder="مثال: مديرية الشؤون الصحية / الهيئة العامة للمستشفيات"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label
                    htmlFor="modal-schedule-weekday"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    يوم الاجتماع التلقائي
                  </label>
                  <select
                    id="modal-schedule-weekday"
                    value={
                      typeof newCenterWeekday === 'number'
                        ? String(newCenterWeekday)
                        : ''
                    }
                    onChange={(e) => {
                      const raw = e.target.value;
                      setNewCenterWeekday(raw === '' ? null : Number(raw));
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                  >
                    <option value="">يدوي (بدون تحديد)</option>
                    {ARABIC_WEEKDAYS.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="modal-schedule-ordinal"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    ترتيب الأسبوع
                  </label>
                  <select
                    id="modal-schedule-ordinal"
                    value={newCenterOrdinal}
                    disabled={typeof newCenterWeekday !== 'number'}
                    onChange={(e) =>
                      setNewCenterOrdinal(e.target.value as MeetingWeekOrdinal)
                    }
                    className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] disabled:bg-[#F8FAFC] disabled:text-slate-400 disabled:cursor-not-allowed"
                  >
                    {MEETING_WEEK_ORDINALS.map((ord) => (
                      <option key={ord.value} value={ord.value}>
                        {ord.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-center-desc"
                  className="block text-xs font-semibold text-slate-700"
                >
                  وصف مختصر (اختياري)
                </label>
                <textarea
                  id="new-center-desc"
                  rows={2}
                  value={newCenterDesc}
                  onChange={(e) => setNewCenterDesc(e.target.value)}
                  placeholder="نبذة مختصرة عن المركز أو فروعه..."
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              {addError && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {addError}
                </p>
              )}

              <div className="pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={(e) => handleAddCenterSubmit(e, false)}
                  className="min-h-[42px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl whitespace-nowrap cursor-pointer"
                >
                  إضافة للقائمة فقط
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl whitespace-nowrap cursor-pointer"
                >
                  إنشاء المركز والدخول
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
