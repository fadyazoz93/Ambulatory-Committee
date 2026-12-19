import React, { useState } from 'react';
import {
  Plus,
  Calendar,
  Building2,
  Download,
  Upload,
  X,
  Trash2,
  ShieldCheck,
  LogOut,
  Hospital,
  Pencil,
  Check,
} from 'lucide-react';
import {
  Committee,
  MedicalCenter,
  MeetingWeekOrdinal,
  MinuteSummary,
} from '../types/minutes';
import {
  ARABIC_MONTHS,
  ARABIC_WEEKDAYS,
  MEETING_WEEK_ORDINALS,
  formatMonthKeyArabic,
} from '../utils/months';
import { CenterScheduleSelection } from './CenterLoginPage';

interface SidebarProps {
  centers: MedicalCenter[];
  activeCenter: MedicalCenter;
  committees: Committee[];
  selectedCommitteeId: string;
  minuteSummaries: MinuteSummary[];
  selectedMonthKey: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSwitchCenter: (centerId: string) => void;
  onUpdateCenterSchedule: (
    centerId: string,
    schedule: CenterScheduleSelection,
  ) => void;
  onLogoutToCenterLogin: () => void;
  onSelectCommittee: (committeeId: string) => void;
  onAddCommittee: (name: string, organization: string, description: string) => void;
  onEditCommittee: (
    committeeId: string,
    name: string,
    organization: string,
    description: string,
  ) => void;
  onDeleteCommittee: (committeeId: string) => void;
  onSelectMonth: (monthKey: string) => void;
  onDeleteMonth: (minuteId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

const YEAR_OPTIONS = ['2025', '2026', '2027', '2028'];

export const Sidebar: React.FC<SidebarProps> = ({
  centers,
  activeCenter,
  committees,
  selectedCommitteeId,
  minuteSummaries,
  selectedMonthKey,
  mobileOpen,
  onCloseMobile,
  onSwitchCenter,
  onUpdateCenterSchedule,
  onLogoutToCenterLogin,
  onSelectCommittee,
  onAddCommittee,
  onEditCommittee,
  onDeleteCommittee,
  onSelectMonth,
  onDeleteMonth,
  onExportBackup,
  onImportBackup,
}) => {
  const [selectedYear, selectedMonth] = selectedMonthKey.split('-');
  const [pickerYear, setPickerYear] = useState(selectedYear || '2026');
  const [pickerMonth, setPickerMonth] = useState(selectedMonth || '12');

  const [committeeModalMode, setCommitteeModalMode] = useState<'create' | 'edit' | null>(
    null,
  );
  const [editingCommitteeId, setEditingCommitteeId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [confirmDeleteCommittee, setConfirmDeleteCommittee] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingCenterSchedule, setEditingCenterSchedule] = useState(false);
  const [draftWeekday, setDraftWeekday] = useState<number | null>(
    typeof activeCenter.meetingWeekday === 'number'
      ? activeCenter.meetingWeekday
      : null,
  );
  const [draftOrdinal, setDraftOrdinal] = useState<MeetingWeekOrdinal>(
    activeCenter.meetingWeekOrdinal ?? 'first',
  );

  const activeWeekdayLabel =
    typeof activeCenter.meetingWeekday === 'number'
      ? ARABIC_WEEKDAYS.find((d) => d.value === activeCenter.meetingWeekday)?.label ?? null
      : null;
  const activeOrdinalLabel = MEETING_WEEK_ORDINALS.find(
    (o) => o.value === (activeCenter.meetingWeekOrdinal ?? 'first'),
  )?.shortLabel;

  const openCenterScheduleEditor = () => {
    setDraftWeekday(
      typeof activeCenter.meetingWeekday === 'number'
        ? activeCenter.meetingWeekday
        : null,
    );
    setDraftOrdinal(activeCenter.meetingWeekOrdinal ?? 'first');
    setEditingCenterSchedule(true);
  };

  const saveCenterScheduleEditor = () => {
    onUpdateCenterSchedule(activeCenter.id, {
      meetingWeekday: draftWeekday,
      meetingWeekOrdinal: draftOrdinal,
    });
    setEditingCenterSchedule(false);
  };

  const sortedMinutes = [...minuteSummaries].sort((a, b) =>
    b.monthKey.localeCompare(a.monthKey),
  );

  const handleOpenChosenMonth = (e: React.FormEvent) => {
    e.preventDefault();
    const key = `${pickerYear}-${pickerMonth}`;
    onSelectMonth(key);
    onCloseMobile();
  };

  const activeCommittee =
    committees.find((c) => c.id === selectedCommitteeId) ?? committees[0];

  const openCreateCommitteeModal = () => {
    setConfirmDeleteCommittee(false);
    setEditingCommitteeId(null);
    setNewName('');
    setNewOrg('');
    setNewDesc('');
    setCommitteeModalMode('create');
  };

  const openEditCommitteeModal = () => {
    if (!activeCommittee) return;
    setConfirmDeleteCommittee(false);
    setEditingCommitteeId(activeCommittee.id);
    setNewName(activeCommittee.name);
    setNewOrg(activeCommittee.organization ?? '');
    setNewDesc(activeCommittee.description ?? '');
    setCommitteeModalMode('edit');
  };

  const closeCommitteeModal = () => {
    setCommitteeModalMode(null);
    setEditingCommitteeId(null);
  };

  const handleSubmitCommitteeModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (committeeModalMode === 'edit' && editingCommitteeId) {
      onEditCommittee(
        editingCommitteeId,
        newName.trim(),
        newOrg.trim(),
        newDesc.trim(),
      );
    } else {
      onAddCommittee(newName.trim(), newOrg.trim(), newDesc.trim());
    }
    setNewName('');
    setNewOrg('');
    setNewDesc('');
    closeCommitteeModal();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-l border-[#E2E8F0] w-[85vw] max-w-[300px] lg:w-72 select-none">
      {/* Brand Header */}
      <div className="px-4 sm:px-5 h-14 lg:h-16 border-b border-[#E2E8F0] flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#0D9488] text-white flex items-center justify-center shrink-0 shadow-[0_1px_3px_rgba(13,148,136,0.28)]">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="text-base font-bold text-slate-900 whitespace-nowrap truncate">
            محاضر اللجان
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden w-10 h-10 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Medical Center Switcher & Center Management Link */}
      <div className="p-4 border-b border-[#E2E8F0] space-y-2.5 bg-[#F0FDFA]/60">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="center-select"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]"
          >
            <Hospital className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
            <span>المركز الطبي</span>
          </label>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onLogoutToCenterLogin();
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#0D9488] whitespace-nowrap cursor-pointer transition-colors"
            title="العودة لصفحة تسجيل الدخول وإدارة المراكز"
          >
            <LogOut className="w-3 h-3" aria-hidden="true" />
            <span>إدارة / خروج</span>
          </button>
        </div>

        <select
          id="center-select"
          value={activeCenter.id}
          onChange={(e) => {
            setEditingCenterSchedule(false);
            setConfirmDeleteCommittee(false);
            onSwitchCenter(e.target.value);
            onCloseMobile();
          }}
          className="w-full px-3 py-2 text-sm font-bold text-slate-900 bg-white border border-[#0D9488]/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-colors"
        >
          {centers.map((center) => (
            <option key={center.id} value={center.id}>
              {center.name}
            </option>
          ))}
        </select>

        {/* Automatic Monthly Schedule Display & Quick Edit inside Center Card */}
        <div className="pt-1 border-t border-[#0D9488]/15 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 text-slate-600 min-w-0 truncate">
              <Calendar className="w-3 h-3 text-[#0D9488] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {activeWeekdayLabel
                  ? `${activeWeekdayLabel} (${activeOrdinalLabel ?? 'الأول'})`
                  : 'الموعد التلقائي: يدوي'}
              </span>
            </span>
            <button
              type="button"
              onClick={() =>
                editingCenterSchedule
                  ? setEditingCenterSchedule(false)
                  : openCenterScheduleEditor()
              }
              className="inline-flex items-center gap-0.5 font-semibold text-[#0D9488] hover:text-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3 h-3" aria-hidden="true" />
              <span>{editingCenterSchedule ? 'إغلاق' : 'تعديل'}</span>
            </button>
          </div>

          {editingCenterSchedule && (
            <div className="space-y-2 pt-1">
              <select
                aria-label="يوم الاجتماع التلقائي"
                value={typeof draftWeekday === 'number' ? String(draftWeekday) : ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDraftWeekday(raw === '' ? null : Number(raw));
                }}
                className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0D9488]"
              >
                <option value="">يدوي (بدون تحديد تلقائي)</option>
                {ARABIC_WEEKDAYS.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="ترتيب الأسبوع في الشهر"
                value={draftOrdinal}
                disabled={typeof draftWeekday !== 'number'}
                onChange={(e) =>
                  setDraftOrdinal(e.target.value as MeetingWeekOrdinal)
                }
                className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0D9488] disabled:bg-slate-100 disabled:text-slate-400"
              >
                {MEETING_WEEK_ORDINALS.map((ord) => (
                  <option key={ord.value} value={ord.value}>
                    {ord.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingCenterSchedule(false)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-white border border-[#E2E8F0] rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={saveCenterScheduleEditor}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-lg cursor-pointer"
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                  <span>حفظ</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Committee Switcher (Scoped to Active Center) */}
      <div className="p-4 border-b border-[#E2E8F0] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="committee-select"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
            <span>اللجنة النشطة</span>
          </label>
          <button
            type="button"
            onClick={openCreateCommitteeModal}
            className="group inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 nav-icon-interactive" aria-hidden="true" />
            <span>لجنة جديدة</span>
          </button>
        </div>

        <select
          id="committee-select"
          value={selectedCommitteeId}
          onChange={(e) => {
            setConfirmDeleteCommittee(false);
            onSelectCommittee(e.target.value);
          }}
          className="w-full px-3 py-2 text-sm font-semibold text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-colors"
        >
          {committees.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {activeCommittee && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={openEditCommitteeModal}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:text-[#0D9488] hover:border-[#0D9488]/40 border border-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>تعديل اللجنة</span>
            </button>

            <button
              type="button"
              disabled={committees.length <= 1}
              onClick={() => setConfirmDeleteCommittee((prev) => !prev)}
              title={
                committees.length <= 1
                  ? 'يجب بقاء لجنة واحدة على الأقل داخل المركز'
                  : 'حذف اللجنة النشطة وجميع محاضرها'
              }
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 bg-white hover:text-[#DC2626] hover:border-[#FECACA] hover:bg-[#FEF2F2]/60 border border-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:text-slate-600 disabled:hover:bg-white disabled:hover:border-[#E2E8F0]"
            >
              <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>حذف اللجنة</span>
            </button>
          </div>
        )}

        {confirmDeleteCommittee && activeCommittee && committees.length > 1 && (
          <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
            <p className="text-[11px] font-semibold text-[#991B1B] leading-4">
              حذف «{activeCommittee.name}» وجميع محاضرها نهائياً؟
            </p>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteCommittee(false)}
                className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCommittee(activeCommittee.id);
                  setConfirmDeleteCommittee(false);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg whitespace-nowrap cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Month Jump / Create */}
      <form
        onSubmit={handleOpenChosenMonth}
        className="p-4 border-b border-[#E2E8F0] space-y-2.5 bg-[#F8FAFC]/80"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Calendar className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
          <span>اختيار أو إنشاء محضر شهر</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="الشهر"
            value={pickerMonth}
            onChange={(e) => setPickerMonth(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
          >
            {ARABIC_MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            aria-label="السنة"
            value={pickerYear}
            onChange={(e) => setPickerYear(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-metric font-medium text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="w-full px-3 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.2)]"
        >
          فتح المحضر وسحب موضوعات السابق
        </button>
      </form>

      {/* Saved Monthly Minutes List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        <div className="px-2.5 py-1 text-xs font-semibold text-slate-500 flex items-center justify-between">
          <span>سجل محاضر الأشهر</span>
          <span className="font-metric text-slate-700 bg-[#F1F5F9] px-2 py-0.5 rounded-full text-[11px]">
            {sortedMinutes.length}
          </span>
        </div>

        {sortedMinutes.map((min) => {
          const isActive = min.monthKey === selectedMonthKey;
          const isConfirming = confirmDeleteId === min.id;

          return (
            <div
              key={min.id}
              className={`group rounded-xl border transition-all duration-200 ${
                isActive
                  ? 'bg-[#0D9488]/[0.07] border-[#0D9488]/25'
                  : 'bg-transparent border-transparent hover:bg-[#F8FAFC] hover:border-[#E2E8F0]'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5 px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectMonth(min.monthKey);
                    const [y, m] = min.monthKey.split('-');
                    if (y) setPickerYear(y);
                    if (m) setPickerMonth(m);
                    onCloseMobile();
                  }}
                  className="flex-1 text-right min-w-0 cursor-pointer"
                >
                  <div
                    className={`text-sm font-bold truncate ${
                      isActive ? 'text-[#0F766E]' : 'text-slate-900'
                    }`}
                  >
                    {formatMonthKeyArabic(min.monthKey)}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500 font-metric">
                    <span>{min.topicsCount} بند</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{min.meetingNumber}</span>
                  </div>
                </button>

                {sortedMinutes.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDeleteId(isConfirming ? null : min.id)
                    }
                    title="حذف المحضر"
                    className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 p-1.5 text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-lg transition-all cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                  </button>
                )}
              </div>

              {isConfirming && (
                <div className="px-3 pb-2.5 flex items-center justify-between gap-2 text-[11px] border-t border-[#E2E8F0] pt-2">
                  <span className="text-[#B91C1C] font-semibold">حذف هذا المحضر؟</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteMonth(min.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-0.5 bg-[#EF4444] hover:bg-red-600 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      تأكيد
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-0.5 bg-slate-200 text-slate-700 font-medium rounded-lg cursor-pointer"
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

      {/* Local Backup Footer */}
      <div className="p-3 pb-safe border-t border-[#E2E8F0] flex items-center gap-2 bg-[#F8FAFC]/60">
        <button
          type="button"
          onClick={onExportBackup}
          className="group flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:text-[#0D9488] hover:border-[#0D9488]/40 border border-[#E2E8F0] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#0D9488] nav-icon-interactive" aria-hidden="true" />
          <span>نسخة احتياطية</span>
        </button>

        <label className="group flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:text-[#0D9488] hover:border-[#0D9488]/40 border border-[#E2E8F0] rounded-xl transition-colors whitespace-nowrap cursor-pointer">
          <Upload className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#0D9488] nav-icon-interactive" aria-hidden="true" />
          <span>استعادة</span>
          <input
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportBackup(file);
                e.target.value = '';
              }
            }}
          />
        </label>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside className="no-print hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10 h-full shadow-2xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/40 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Create / Edit Committee Modal (Bottom-sheet on mobile, dialog on desktop) */}
      {committeeModalMode !== null && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="committee-modal-title"
        >
          <div className="w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden pb-safe sm:pb-0">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
            </div>
            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <h3 id="committee-modal-title" className="text-base font-bold text-slate-900">
                {committeeModalMode === 'edit' ? 'تعديل بيانات اللجنة' : 'إضافة لجنة جديدة'}
              </h3>
              <button
                type="button"
                onClick={closeCommitteeModal}
                className="w-9 h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitCommitteeModal}
              className="p-5 sm:p-6 space-y-4 overflow-y-auto"
            >
              <div>
                <label
                  htmlFor="comm-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  اسم اللجنة <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  id="comm-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: لجنة الجودة والتطوير المؤسسي"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label
                  htmlFor="comm-org"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  الإدارة / الجهة التابعة لها
                </label>
                <input
                  id="comm-org"
                  type="text"
                  value={newOrg}
                  onChange={(e) => setNewOrg(e.target.value)}
                  placeholder="مثال: الإدارة العامة للجودة وسلامة المرضى"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label
                  htmlFor="comm-desc"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  نبذة عن اختصاص اللجنة (اختياري)
                </label>
                <textarea
                  id="comm-desc"
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="مهام اللجنة الدورية..."
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCommitteeModal}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl whitespace-nowrap cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl whitespace-nowrap cursor-pointer"
                >
                  {committeeModalMode === 'edit' ? 'حفظ التعديلات' : 'إنشاء اللجنة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
