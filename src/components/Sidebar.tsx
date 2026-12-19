import React, { useEffect, useRef, useState } from 'react';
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
  GripVertical,
  Move,
  PanelLeft,
  PanelRight,
  PanelRightClose,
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

type SidebarMode = 'docked-right' | 'docked-left' | 'floating';

interface SidebarLayoutState {
  mode: SidebarMode;
  width: number;
  x: number;
  y: number;
  height: number;
}

const SIDEBAR_LAYOUT_KEY = 'committee_sidebar_layout_v1';
const MIN_SIDEBAR_WIDTH = 240;
const MAX_SIDEBAR_WIDTH = 440;
const DEFAULT_SIDEBAR_WIDTH = 288;
const MIN_FLOATING_HEIGHT = 380;
const EDGE_SNAP_THRESHOLD = 42;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function loadSidebarLayout(): SidebarLayoutState {
  const fallbackHeight =
    typeof window !== 'undefined' ? Math.min(700, Math.max(460, window.innerHeight - 40)) : 640;
  const fallbackX =
    typeof window !== 'undefined' ? Math.max(16, window.innerWidth - DEFAULT_SIDEBAR_WIDTH - 20) : 24;
  const defaults: SidebarLayoutState = {
    mode: 'docked-right',
    width: DEFAULT_SIDEBAR_WIDTH,
    x: fallbackX,
    y: 20,
    height: fallbackHeight,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_LAYOUT_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SidebarLayoutState>;
    const mode: SidebarMode =
      parsed.mode === 'docked-left' || parsed.mode === 'floating'
        ? parsed.mode
        : 'docked-right';
    const width = clamp(
      typeof parsed.width === 'number' ? parsed.width : DEFAULT_SIDEBAR_WIDTH,
      MIN_SIDEBAR_WIDTH,
      MAX_SIDEBAR_WIDTH,
    );
    const maxHeight = Math.max(MIN_FLOATING_HEIGHT, window.innerHeight - 24);
    const height = clamp(
      typeof parsed.height === 'number' ? parsed.height : fallbackHeight,
      MIN_FLOATING_HEIGHT,
      maxHeight,
    );
    const maxX = Math.max(12, window.innerWidth - width - 12);
    const maxY = Math.max(12, window.innerHeight - Math.min(height, 140) - 12);
    const x = clamp(typeof parsed.x === 'number' ? parsed.x : fallbackX, 12, maxX);
    const y = clamp(typeof parsed.y === 'number' ? parsed.y : 20, 12, maxY);
    return { mode, width, x, y, height };
  } catch {
    return defaults;
  }
}

interface SidebarProps {
  centers: MedicalCenter[];
  activeCenter: MedicalCenter;
  committees: Committee[];
  selectedCommitteeId: string;
  minuteSummaries: MinuteSummary[];
  selectedMonthKey: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  desktopCollapsed: boolean;
  onToggleDesktopCollapsed: () => void;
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
  desktopCollapsed,
  onToggleDesktopCollapsed,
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

  // Desktop free-move, dock side, and resize state
  const [layout, setLayout] = useState<SidebarLayoutState>(() => loadSidebarLayout());
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [snapPreview, setSnapPreview] = useState<'right' | 'left' | null>(null);
  const desktopPanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_LAYOUT_KEY, JSON.stringify(layout));
    } catch {
      // Ignore storage quota errors
    }
  }, [layout]);

  // Keep floating panel inside viewport on browser window resize
  useEffect(() => {
    const handleWindowResize = () => {
      setLayout((prev) => {
        if (prev.mode !== 'floating') return prev;
        const maxWidth = Math.min(MAX_SIDEBAR_WIDTH, window.innerWidth - 24);
        const width = clamp(prev.width, MIN_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, maxWidth));
        const maxHeight = Math.max(MIN_FLOATING_HEIGHT, window.innerHeight - 24);
        const height = clamp(prev.height, MIN_FLOATING_HEIGHT, maxHeight);
        const x = clamp(prev.x, 12, Math.max(12, window.innerWidth - width - 12));
        const y = clamp(prev.y, 12, Math.max(12, window.innerHeight - 120));
        if (
          width === prev.width &&
          height === prev.height &&
          x === prev.x &&
          y === prev.y
        ) {
          return prev;
        }
        return { ...prev, width, height, x, y };
      });
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, []);

  const handleFloatToggle = () => {
    setLayout((prev) => {
      if (prev.mode === 'floating') {
        return { ...prev, mode: 'docked-right' };
      }
      const rect = desktopPanelRef.current?.getBoundingClientRect();
      const height = Math.min(
        Math.max(MIN_FLOATING_HEIGHT, window.innerHeight - 64),
        700,
      );
      const x = rect
        ? clamp(rect.left - (prev.mode === 'docked-right' ? 24 : -24), 16, window.innerWidth - prev.width - 16)
        : Math.max(16, window.innerWidth - prev.width - 28);
      return {
        ...prev,
        mode: 'floating',
        x,
        y: 28,
        height,
      };
    });
  };

  const handleDockSide = (side: 'docked-right' | 'docked-left') => {
    setLayout((prev) => ({ ...prev, mode: side }));
  };

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only primary mouse/pen/touch button on desktop, and ignore button clicks inside header
    if (e.button !== 0 || window.innerWidth < 1024) return;
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;

    const panelRect = desktopPanelRef.current?.getBoundingClientRect();
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const initialLeft = panelRect ? panelRect.left : layout.x;
    const initialTop = panelRect ? Math.max(12, panelRect.top) : layout.y;
    const startWidth = layout.width;
    const startHeight =
      layout.mode === 'floating'
        ? layout.height
        : Math.min(Math.max(MIN_FLOATING_HEIGHT, window.innerHeight - 48), 720);
    let hasDetached = layout.mode === 'floating';
    let latestSnap: 'right' | 'left' | null = null;

    const onPointerMove = (moveEvt: PointerEvent) => {
      const dx = moveEvt.clientX - startClientX;
      const dy = moveEvt.clientY - startClientY;

      if (!hasDetached && Math.hypot(dx, dy) < 6) {
        return;
      }
      if (!hasDetached) {
        hasDetached = true;
      }

      setIsDragging(true);
      const maxX = Math.max(8, window.innerWidth - startWidth - 8);
      const maxY = Math.max(8, window.innerHeight - 80);
      const nextX = clamp(initialLeft + dx, 8, maxX);
      const nextY = clamp(initialTop + dy, 8, maxY);

      if (moveEvt.clientX >= window.innerWidth - EDGE_SNAP_THRESHOLD) {
        latestSnap = 'right';
      } else if (moveEvt.clientX <= EDGE_SNAP_THRESHOLD) {
        latestSnap = 'left';
      } else {
        latestSnap = null;
      }
      setSnapPreview(latestSnap);

      setLayout((prev) => ({
        ...prev,
        mode: 'floating',
        x: nextX,
        y: nextY,
        height: prev.mode === 'floating' ? prev.height : startHeight,
      }));
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setIsDragging(false);
      setSnapPreview(null);
      if (latestSnap === 'right') {
        setLayout((prev) => ({ ...prev, mode: 'docked-right' }));
      } else if (latestSnap === 'left') {
        setLayout((prev) => ({ ...prev, mode: 'docked-left' }));
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const startResize = (
    edge: 'left' | 'right' | 'bottom',
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startWidth = layout.width;
    const startX = layout.x;
    const startHeight = layout.height;
    const currentMode = layout.mode;

    setIsResizing(true);

    const onPointerMove = (moveEvt: PointerEvent) => {
      const dx = moveEvt.clientX - startClientX;
      const dy = moveEvt.clientY - startClientY;

      setLayout((prev) => {
        if (edge === 'bottom' && currentMode === 'floating') {
          const maxH = Math.max(MIN_FLOATING_HEIGHT, window.innerHeight - prev.y - 12);
          return {
            ...prev,
            height: clamp(startHeight + dy, MIN_FLOATING_HEIGHT, maxH),
          };
        }

        if (edge === 'left') {
          const nextWidth = clamp(
            startWidth - dx,
            MIN_SIDEBAR_WIDTH,
            MAX_SIDEBAR_WIDTH,
          );
          if (currentMode === 'floating') {
            const widthDelta = nextWidth - startWidth;
            const nextX = clamp(
              startX - widthDelta,
              8,
              Math.max(8, window.innerWidth - nextWidth - 8),
            );
            return { ...prev, width: nextWidth, x: nextX };
          }
          return { ...prev, width: nextWidth };
        }

        // edge === 'right'
        const nextWidth = clamp(
          startWidth + dx,
          MIN_SIDEBAR_WIDTH,
          MAX_SIDEBAR_WIDTH,
        );
        return { ...prev, width: nextWidth };
      });
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setIsResizing(false);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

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

  const renderSidebarContent = (isDesktop: boolean) => (
    <div
      className={`flex flex-col h-full bg-white select-none ${
        isDesktop
          ? layout.mode === 'floating'
            ? 'w-full rounded-2xl overflow-hidden border border-[#CBD5E1] shadow-[0_18px_48px_rgba(15,23,42,0.18)]'
            : layout.mode === 'docked-left'
              ? 'w-full border-r border-[#E2E8F0]'
              : 'w-full border-l border-[#E2E8F0]'
          : 'w-[85vw] max-w-[300px] border-l border-[#E2E8F0]'
      }`}
    >
      {/* Brand Header (Draggable on desktop to move sidebar freely) */}
      <div
        onPointerDown={isDesktop ? handleHeaderPointerDown : undefined}
        title={isDesktop ? 'اسحب الشريط لتحريك القائمة بحرية في أي مكان' : undefined}
        className={`px-3.5 sm:px-4 h-14 lg:h-16 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0 ${
          isDesktop
            ? `cursor-grab active:cursor-grabbing ${
                layout.mode === 'floating' ? 'bg-[#F0FDFA]/80' : 'bg-white'
              }`
            : 'bg-white'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isDesktop && (
            <GripVertical
              className="w-4 h-4 text-slate-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <div className="w-8 h-8 rounded-xl bg-[#0D9488] text-white flex items-center justify-center shrink-0 shadow-[0_1px_3px_rgba(13,148,136,0.28)]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-bold text-slate-900 whitespace-nowrap truncate">
            محاضر اللجان
          </span>
        </div>

        {/* Desktop free-move / dock / collapse controls */}
        {isDesktop ? (
          <div className="flex items-center gap-0.5 shrink-0">
            {layout.mode === 'floating' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleDockSide('docked-right')}
                  title="تثبيت القائمة يميناً"
                  aria-label="تثبيت القائمة يميناً"
                  className="w-7 h-7 inline-flex items-center justify-center text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg cursor-pointer transition-colors"
                >
                  <PanelRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDockSide('docked-left')}
                  title="تثبيت القائمة يساراً"
                  aria-label="تثبيت القائمة يساراً"
                  className="w-7 h-7 inline-flex items-center justify-center text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg cursor-pointer transition-colors"
                >
                  <PanelLeft className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleFloatToggle}
                  title="تحريك القائمة بحرية (نافذة عائمة)"
                  aria-label="تحريك القائمة بحرية"
                  className="w-7 h-7 inline-flex items-center justify-center text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg cursor-pointer transition-colors"
                >
                  <Move className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDockSide(
                      layout.mode === 'docked-right' ? 'docked-left' : 'docked-right',
                    )
                  }
                  title={
                    layout.mode === 'docked-right'
                      ? 'نقل القائمة إلى اليسار'
                      : 'نقل القائمة إلى اليمين'
                  }
                  aria-label={
                    layout.mode === 'docked-right'
                      ? 'نقل القائمة إلى اليسار'
                      : 'نقل القائمة إلى اليمين'
                  }
                  className="w-7 h-7 inline-flex items-center justify-center text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg cursor-pointer transition-colors"
                >
                  {layout.mode === 'docked-right' ? (
                    <PanelLeft className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRight className="w-3.5 h-3.5" />
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onToggleDesktopCollapsed}
              title="إخفاء القائمة الجانبية"
              aria-label="إخفاء القائمة الجانبية"
              className="w-7 h-7 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
            >
              <PanelRightClose className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden w-10 h-10 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Unified Smoothly Scrollable Sidebar Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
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
      <div className="p-3 space-y-1.5">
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
      </div>

      {/* Local Backup Footer */}
      <div className="p-3 pb-safe border-t border-[#E2E8F0] flex items-center gap-2 bg-[#F8FAFC]/60 shrink-0">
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
      {/* Edge Snap Drop Zone Visual Hint while dragging */}
      {isDragging && snapPreview && (
        <div
          aria-hidden="true"
          className={`no-print hidden lg:block fixed top-3 bottom-3 w-12 z-30 rounded-2xl border-2 border-dashed border-[#0D9488] bg-[#0D9488]/10 pointer-events-none transition-all ${
            snapPreview === 'right' ? 'right-3' : 'left-3'
          }`}
        />
      )}

      {/* Desktop Sidebar (Docked Right / Docked Left / Freely Floating & Resizable) */}
      {!desktopCollapsed &&
        (layout.mode === 'floating' ? (
          <aside
            ref={desktopPanelRef}
            aria-label="القائمة الجانبية العائمة"
            style={{
              left: `${layout.x}px`,
              top: `${layout.y}px`,
              width: `${layout.width}px`,
              height: `${layout.height}px`,
            }}
            className={`no-print hidden lg:flex fixed z-40 ${
              isDragging || isResizing ? 'select-none' : ''
            }`}
          >
            {renderSidebarContent(true)}

            {/* Left Resize Edge */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="تغيير عرض القائمة من اليسار"
              onPointerDown={(e) => startResize('left', e)}
              className="absolute inset-y-3 left-0 w-2 -translate-x-1/2 cursor-ew-resize hover:bg-[#0D9488]/30 rounded-full transition-colors"
            />
            {/* Right Resize Edge */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="تغيير عرض القائمة من اليمين"
              onPointerDown={(e) => startResize('right', e)}
              className="absolute inset-y-3 right-0 w-2 translate-x-1/2 cursor-ew-resize hover:bg-[#0D9488]/30 rounded-full transition-colors"
            />
            {/* Bottom Resize Edge */}
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="تغيير ارتفاع القائمة"
              onPointerDown={(e) => startResize('bottom', e)}
              className="absolute inset-x-4 bottom-0 h-2 translate-y-1/2 cursor-ns-resize hover:bg-[#0D9488]/30 rounded-full transition-colors"
            />
          </aside>
        ) : (
          <aside
            ref={desktopPanelRef}
            aria-label="القائمة الجانبية"
            style={{ width: `${layout.width}px` }}
            className={`no-print hidden lg:block shrink-0 h-screen sticky top-0 relative ${
              layout.mode === 'docked-left' ? 'lg:order-last' : ''
            } ${isResizing ? 'select-none' : ''}`}
          >
            {renderSidebarContent(true)}

            {/* Inner Edge Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="تغيير عرض القائمة الجانبية"
              title="اسحب لتغيير عرض القائمة الجانبية"
              onPointerDown={(e) =>
                startResize(layout.mode === 'docked-right' ? 'left' : 'right', e)
              }
              className={`absolute inset-y-0 w-1.5 cursor-ew-resize hover:bg-[#0D9488]/40 active:bg-[#0D9488]/60 transition-colors z-20 ${
                layout.mode === 'docked-right' ? 'left-0' : 'right-0'
              }`}
            />
          </aside>
        ))}

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10 h-full shadow-2xl">
            {renderSidebarContent(false)}
          </div>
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
