import React, { useMemo, useState } from 'react';
import {
  Archive,
  Search,
  X,
  Pencil,
  Eye,
  Download,
  Trash2,
  Plus,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Layers,
  Calendar,
  MapPin,
  Users,
  ArrowLeft,
  CheckSquare,
  Square,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Committee,
  MeetingInvitation,
  MonthlyMinute,
  TopicCategory,
  TopicItem,
  WorkspaceSection,
} from '../types/minutes';
import {
  formatMeetingNumberArabic,
  formatMonthKeyArabic,
  formatSlashDate,
} from '../utils/months';
import { exportSelectedTopicsCsv } from '../utils/storage';
import { AnimatedStatusCheck, SemanticTone, StatusBadge } from './MedicalIcons';

interface ArchiveSectionProps {
  centerName?: string;
  committees: Committee[];
  minutes: MonthlyMinute[];
  activeCommitteeId: string;
  activeMinute: MonthlyMinute;
  memberNames: string[];
  onOpenMinute: (
    committeeId: string,
    monthKey: string,
    targetSection: WorkspaceSection,
  ) => void;
  onUpdateArchivedInvitation: (minuteId: string, invitation: MeetingInvitation) => void;
  onUpdateArchivedTopic: (
    minuteId: string,
    fromCategory: TopicCategory,
    updatedTopic: TopicItem,
    toCategory: TopicCategory,
  ) => void;
  onDeleteArchivedTopic: (
    minuteId: string,
    category: TopicCategory,
    topicId: string,
  ) => void;
  onDeleteArchivedMinute: (minuteId: string) => void;
  onInsertTopicsIntoActiveMinute: (
    topics: TopicItem[],
    targetCategory: TopicCategory,
  ) => void;
  onNotify: (msg: string) => void;
}

type ArchiveViewMode = 'minutes' | 'topics';

interface FlattenedArchivedTopic {
  uniqueKey: string;
  minuteId: string;
  committeeId: string;
  committeeName: string;
  monthKey: string;
  monthLabel: string;
  meetingNumber: string;
  category: TopicCategory;
  item: TopicItem;
}

const CATEGORY_META: Record<
  TopicCategory,
  { label: string; shortLabel: string; tone: SemanticTone }
> = {
  accomplished: {
    label: 'ما تم إنجازه من السابق',
    shortLabel: 'تم الإنجاز',
    tone: 'compliant',
  },
  not_accomplished: {
    label: 'ما لم يتم إنجازه من السابق',
    shortLabel: 'لم يتم الإنجاز',
    tone: 'critical',
  },
  current: {
    label: 'موضوعات الاجتماع',
    shortLabel: 'موضوع اجتماع',
    tone: 'neutral',
  },
};

export const ArchiveSection: React.FC<ArchiveSectionProps> = ({
  centerName,
  committees,
  minutes,
  activeCommitteeId,
  activeMinute,
  memberNames,
  onOpenMinute,
  onUpdateArchivedInvitation,
  onUpdateArchivedTopic,
  onDeleteArchivedTopic,
  onDeleteArchivedMinute,
  onInsertTopicsIntoActiveMinute,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<ArchiveViewMode>('minutes');
  const [committeeFilter, setCommitteeFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [minuteFilter, setMinuteFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TopicCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick inline edit state for archived minutes
  const [expandedMinuteId, setExpandedMinuteId] = useState<string | null>(null);
  const [editingMinuteMetaId, setEditingMinuteMetaId] = useState<string | null>(null);
  const [metaDraft, setMetaDraft] = useState<MeetingInvitation | null>(null);
  const [confirmDeleteMinuteId, setConfirmDeleteMinuteId] = useState<string | null>(null);

  // Standalone topics selection state
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [insertTargetCategory, setInsertTargetCategory] =
    useState<TopicCategory>('current');
  const [recentlyInsertedKeys, setRecentlyInsertedKeys] = useState<Record<string, boolean>>(
    {},
  );

  // Modal state for editing any archived topic directly
  const [editingTopicContext, setEditingTopicContext] = useState<{
    minuteId: string;
    monthLabel: string;
    committeeName: string;
    originalCategory: TopicCategory;
    targetCategory: TopicCategory;
    item: TopicItem;
  } | null>(null);

  const committeeMap = useMemo(() => {
    const map = new Map<string, Committee>();
    committees.forEach((c) => map.set(c.id, c));
    return map;
  }, [committees]);

  const minutesCountByCommittee = useMemo(() => {
    const counts = new Map<string, number>();
    minutes.forEach((m) => {
      counts.set(m.committeeId, (counts.get(m.committeeId) ?? 0) + 1);
    });
    return counts;
  }, [minutes]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    minutes.forEach((m) => {
      const y = m.monthKey.split('-')[0];
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [minutes]);

  const sortedMinutes = useMemo(
    () => [...minutes].sort((a, b) => b.monthKey.localeCompare(a.monthKey)),
    [minutes],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Filtered saved minutes list
  const filteredMinutes = useMemo(() => {
    return sortedMinutes.filter((m) => {
      if (committeeFilter !== 'all' && m.committeeId !== committeeFilter) return false;
      if (yearFilter !== 'all' && !m.monthKey.startsWith(`${yearFilter}-`)) return false;
      if (!normalizedQuery) return true;

      const commName = committeeMap.get(m.committeeId)?.name ?? '';
      const monthLabel = formatMonthKeyArabic(m.monthKey);
      const allTopics = [
        ...m.accomplishedTopics,
        ...m.notAccomplishedTopics,
        ...m.currentTopics,
      ];
      const minuteText = [
        commName,
        monthLabel,
        m.invitation.meetingNumber,
        m.invitation.location,
        m.invitation.chairperson,
        m.invitation.secretary,
        ...allTopics.map(
          (t) =>
            `${t.topic} ${t.recommendations} ${t.executionOwner} ${t.followupOwner} ${t.obstacles}`,
        ),
      ]
        .join(' ')
        .toLowerCase();

      return minuteText.includes(normalizedQuery);
    });
  }, [sortedMinutes, committeeFilter, yearFilter, normalizedQuery, committeeMap]);

  // All standalone topics flattened from every saved minute
  const allFlattenedTopics = useMemo<FlattenedArchivedTopic[]>(() => {
    const list: FlattenedArchivedTopic[] = [];
    sortedMinutes.forEach((m) => {
      const commName = committeeMap.get(m.committeeId)?.name ?? 'لجنة';
      const monthLabel = formatMonthKeyArabic(m.monthKey);
      const meetingNumber =
        m.invitation.meetingNumber || formatMeetingNumberArabic(m.monthKey);

      const pushGroup = (category: TopicCategory, items: TopicItem[]) => {
        items.forEach((item) => {
          list.push({
            uniqueKey: `${m.id}::${category}::${item.id}`,
            minuteId: m.id,
            committeeId: m.committeeId,
            committeeName: commName,
            monthKey: m.monthKey,
            monthLabel,
            meetingNumber,
            category,
            item,
          });
        });
      };

      pushGroup('current', m.currentTopics);
      pushGroup('not_accomplished', m.notAccomplishedTopics);
      pushGroup('accomplished', m.accomplishedTopics);
    });
    return list;
  }, [sortedMinutes, committeeMap]);

  const filteredStandaloneTopics = useMemo(() => {
    return allFlattenedTopics.filter((entry) => {
      if (committeeFilter !== 'all' && entry.committeeId !== committeeFilter) return false;
      if (yearFilter !== 'all' && !entry.monthKey.startsWith(`${yearFilter}-`)) {
        return false;
      }
      if (minuteFilter !== 'all' && entry.minuteId !== minuteFilter) return false;
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (!normalizedQuery) return true;

      const haystack = [
        entry.committeeName,
        entry.monthLabel,
        entry.meetingNumber,
        entry.item.topic,
        entry.item.recommendations,
        entry.item.executionOwner,
        entry.item.followupOwner,
        entry.item.timeframe ?? '',
        entry.item.obstacles,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [
    allFlattenedTopics,
    committeeFilter,
    yearFilter,
    minuteFilter,
    categoryFilter,
    normalizedQuery,
  ]);

  const activeMonthLabel = formatMonthKeyArabic(activeMinute.monthKey);

  const selectedEntries = useMemo(() => {
    const selectedSet = new Set(selectedKeys);
    return allFlattenedTopics.filter((e) => selectedSet.has(e.uniqueKey));
  }, [allFlattenedTopics, selectedKeys]);

  const allVisibleSelected =
    filteredStandaloneTopics.length > 0 &&
    filteredStandaloneTopics.every((e) => selectedKeys.includes(e.uniqueKey));

  const toggleSelectTopic = (uniqueKey: string) => {
    setSelectedKeys((prev) =>
      prev.includes(uniqueKey)
        ? prev.filter((k) => k !== uniqueKey)
        : [...prev, uniqueKey],
    );
  };

  const handleToggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredStandaloneTopics.map((e) => e.uniqueKey));
      setSelectedKeys((prev) => prev.filter((k) => !visibleSet.has(k)));
    } else {
      const merged = new Set([
        ...selectedKeys,
        ...filteredStandaloneTopics.map((e) => e.uniqueKey),
      ]);
      setSelectedKeys(Array.from(merged));
    }
  };

  const markKeysInserted = (keys: string[]) => {
    setRecentlyInsertedKeys((prev) => {
      const next = { ...prev };
      keys.forEach((k) => {
        next[k] = true;
      });
      return next;
    });
  };

  const handleInsertSelected = () => {
    if (selectedEntries.length === 0) return;
    onInsertTopicsIntoActiveMinute(
      selectedEntries.map((e) => e.item),
      insertTargetCategory,
    );
    markKeysInserted(selectedEntries.map((e) => e.uniqueKey));
    setSelectedKeys([]);
  };

  const handleInsertSingle = (entry: FlattenedArchivedTopic) => {
    onInsertTopicsIntoActiveMinute([entry.item], insertTargetCategory);
    markKeysInserted([entry.uniqueKey]);
  };

  const handleExportSelectedCsv = () => {
    if (selectedEntries.length === 0) return;
    exportSelectedTopicsCsv(
      selectedEntries.map((e) => ({
        committeeName: e.committeeName,
        monthLabel: e.monthLabel,
        categoryLabel: CATEGORY_META[e.category].label,
        item: e.item,
      })),
    );
    onNotify(`تم تصدير ${selectedEntries.length} موضوع مختار بصيغة CSV`);
  };

  const startMetaEdit = (minute: MonthlyMinute) => {
    setEditingMinuteMetaId(minute.id);
    setMetaDraft({ ...minute.invitation });
    setExpandedMinuteId(minute.id);
  };

  const saveMetaEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMinuteMetaId || !metaDraft) return;
    onUpdateArchivedInvitation(editingMinuteMetaId, metaDraft);
    setEditingMinuteMetaId(null);
    setMetaDraft(null);
  };

  const handleSaveTopicModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTopicContext || !editingTopicContext.item.topic.trim()) return;
    onUpdateArchivedTopic(
      editingTopicContext.minuteId,
      editingTopicContext.originalCategory,
      {
        ...editingTopicContext.item,
        topic: editingTopicContext.item.topic.trim(),
        recommendations: editingTopicContext.item.recommendations.trim() || '—',
        executionOwner: editingTopicContext.item.executionOwner.trim() || '—',
        followupOwner: editingTopicContext.item.followupOwner.trim() || '—',
        timeframe: editingTopicContext.item.timeframe?.trim() || 'مستمر',
        obstacles: editingTopicContext.item.obstacles.trim(),
      },
      editingTopicContext.targetCategory,
    );
    setEditingTopicContext(null);
  };

  return (
    <section className="space-y-4 sm:space-y-5" aria-label="أرشيف المحاضر والموضوعات">
      {/* Page Header & View Mode Switcher */}
      <div className="bento-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
              <Archive className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0D9488]">
                {centerName ? `أرشيف ${centerName}` : 'أرشيف اللجان'} · المحاضر المحفوظة ومكتبة الموضوعات المنفردة
              </p>
              <h2 className="mt-0.5 text-lg sm:text-xl font-bold text-slate-900">
                أرشيف المحاضر والموضوعات
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                استعرض جميع المحاضر المحفوظة وعدّل بياناتها وموضوعاتها مباشرة، أو اعرض الموضوعات
                منفردة لاختيار ما تحتاجه وإدراجه في محضر {activeMonthLabel}.
              </p>
            </div>
          </div>

          {/* Primary Segmented Mode Switcher */}
          <div
            role="tablist"
            aria-label="طريقة عرض الأرشيف"
            className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'minutes'}
              onClick={() => setViewMode('minutes')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'minutes'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>المحاضر المحفوظة</span>
              <span className="font-metric text-[11px] px-1.5 py-0.5 rounded-full bg-[#F1F5F9] text-slate-700">
                {minutes.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'topics'}
              onClick={() => setViewMode('topics')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'topics'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>الموضوعات منفردة</span>
              <span className="font-metric text-[11px] px-1.5 py-0.5 rounded-full bg-[#0D9488]/12 text-[#0F766E]">
                {allFlattenedTopics.length}
              </span>
            </button>
          </div>
        </div>

        {/* Unified Filter & Search Toolbar */}
        <div className="pt-3.5 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3">
          {/* Pill Search */}
          <div className="relative sm:col-span-2 lg:col-span-5">
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                viewMode === 'minutes'
                  ? 'ابحث في المحاضر بالشهر أو رقم الاجتماع أو الموضوع...'
                  : 'ابحث في الموضوعات المنفردة أو الإجراءات أو المسؤولين...'
              }
              className="w-full pr-10 pl-8 py-2 text-xs text-slate-900 bg-[#F1F5F9] border border-transparent rounded-full focus:bg-white focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 transition-all placeholder:text-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Committee Filter */}
          <div className="lg:col-span-3">
            <select
              aria-label="تصفية حسب اللجنة"
              value={committeeFilter}
              onChange={(e) => {
                setCommitteeFilter(e.target.value);
                setMinuteFilter('all');
              }}
              className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
            >
              <option value="all">جميع اللجان ({committees.length})</option>
              {committees.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.id === activeCommitteeId ? ' (الحالية)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Year Filter */}
          <div className="lg:col-span-2">
            <select
              aria-label="تصفية حسب السنة"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setMinuteFilter('all');
              }}
              className="w-full px-3 py-2 text-xs font-metric font-semibold text-slate-800 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
            >
              <option value="all">كل السنوات</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  سنة {y}
                </option>
              ))}
            </select>
          </div>

          {/* Category or Conditional Quick Clear */}
          {viewMode === 'topics' ? (
            <div className="lg:col-span-2">
              <select
                aria-label="تصفية حسب التصنيف"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'all' | TopicCategory)
                }
                className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
              >
                <option value="all">كل التصنيفات</option>
                <option value="current">موضوعات الاجتماع</option>
                <option value="accomplished">ما تم إنجازه</option>
                <option value="not_accomplished">ما لم يتم إنجازه</option>
              </select>
            </div>
          ) : (
            (committeeFilter !== 'all' || yearFilter !== 'all' || searchQuery) && (
              <div className="lg:col-span-2 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setCommitteeFilter('all');
                    setYearFilter('all');
                    setSearchQuery('');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-[#F8FAFC] border border-[#E2E8F0] hover:text-[#0D9488] hover:border-[#0D9488]/40 rounded-xl transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>مسح الفلاتر</span>
                </button>
              </div>
            )
          )}
        </div>

        {/* Extra Minute filter when in Standalone Topics Mode */}
        {viewMode === 'topics' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label htmlFor="archive-minute-filter" className="font-semibold text-slate-600">
                تصفية حسب محضر محدد:
              </label>
              <select
                id="archive-minute-filter"
                value={minuteFilter}
                onChange={(e) => setMinuteFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
              >
                <option value="all">جميع المحاضر ({sortedMinutes.length})</option>
                {sortedMinutes
                  .filter(
                    (m) =>
                      (committeeFilter === 'all' || m.committeeId === committeeFilter) &&
                      (yearFilter === 'all' || m.monthKey.startsWith(`${yearFilter}-`)),
                  )
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {committeeMap.get(m.committeeId)?.name ?? 'لجنة'} —{' '}
                      {formatMonthKeyArabic(m.monthKey)}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">إدراج المختار في جدول:</span>
              <select
                aria-label="الجدول المستهدف للإدراج في المحضر الحالي"
                value={insertTargetCategory}
                onChange={(e) =>
                  setInsertTargetCategory(e.target.value as TopicCategory)
                }
                className="px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#0D9488]/30 rounded-xl focus:outline-none focus:border-[#0D9488]"
              >
                <option value="current">موضوعات اجتماع {activeMonthLabel}</option>
                <option value="accomplished">ما تم إنجازه ({activeMonthLabel})</option>
                <option value="not_accomplished">
                  ما لم يتم إنجازه ({activeMonthLabel})
                </option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          MODE 1: SAVED MINUTES ARCHIVE (المحاضر المحفوظة مع إمكانية التعديل)
         ===================================================================== */}
      {viewMode === 'minutes' && (
        <div className="space-y-3 sm:space-y-4">
          {filteredMinutes.length === 0 ? (
            <div className="bento-card p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center mx-auto">
                <Archive className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                لا توجد محاضر مطابقة لخيارات البحث الحالية
              </p>
              <p className="text-xs text-slate-500">
                جرّب تغيير اللجنة أو السنة أو مسح عبارة البحث لعرض جميع المحاضر المحفوظة.
              </p>
            </div>
          ) : (
            filteredMinutes.map((minute) => {
              const comm = committeeMap.get(minute.committeeId);
              const commName = comm?.name ?? 'لجنة';
              const monthLabel = formatMonthKeyArabic(minute.monthKey);
              const meetingNumber =
                minute.invitation.meetingNumber ||
                formatMeetingNumberArabic(minute.monthKey);
              const isCurrentOpen = minute.id === activeMinute.id;
              const isExpanded = expandedMinuteId === minute.id;
              const isEditingMeta = editingMinuteMetaId === minute.id && metaDraft !== null;
              const isConfirmingDelete = confirmDeleteMinuteId === minute.id;
              const canDelete = (minutesCountByCommittee.get(minute.committeeId) ?? 0) > 1;

              const totalTopics =
                minute.accomplishedTopics.length +
                minute.notAccomplishedTopics.length +
                minute.currentTopics.length;

              const groupedTopics: { category: TopicCategory; items: TopicItem[] }[] = [
                { category: 'current', items: minute.currentTopics },
                { category: 'accomplished', items: minute.accomplishedTopics },
                { category: 'not_accomplished', items: minute.notAccomplishedTopics },
              ];

              return (
                <article
                  key={minute.id}
                  className={`bento-card overflow-hidden transition-colors ${
                    isCurrentOpen ? 'border-[#0D9488]/50' : ''
                  }`}
                >
                  {/* Card Summary Header */}
                  <div className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3.5">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-[#0D9488]">{commName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-metric font-semibold text-slate-700">
                            {meetingNumber}
                          </span>
                          {isCurrentOpen && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#0F766E]">
                                مفتوح حالياً
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                          محضر شهر {monthLabel}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5 font-metric">
                            <Calendar
                              className="w-3.5 h-3.5 text-[#0D9488]"
                              aria-hidden="true"
                            />
                            <span dir="ltr">{formatSlashDate(minute.invitation.date)}</span>
                            <span>
                              ({minute.invitation.timeText || minute.invitation.startTime})
                            </span>
                          </span>
                          {minute.invitation.location && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin
                                className="w-3.5 h-3.5 text-[#0284C7]"
                                aria-hidden="true"
                              />
                              <span>{minute.invitation.location}</span>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1.5 font-metric">
                            <Users
                              className="w-3.5 h-3.5 text-slate-500"
                              aria-hidden="true"
                            />
                            <span>{minute.members.length} عضو</span>
                          </span>
                        </div>
                      </div>

                      {/* Topic Counts Summary */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0 font-metric">
                        <StatusBadge
                          tone="neutral"
                          label={`إجمالي البنود: ${totalTopics}`}
                          withIcon={false}
                        />
                        <StatusBadge
                          tone="compliant"
                          label={`منجز: ${minute.accomplishedTopics.length}`}
                          withIcon={false}
                        />
                        <StatusBadge
                          tone="critical"
                          label={`غير منجز: ${minute.notAccomplishedTopics.length}`}
                          withIcon={false}
                        />
                      </div>
                    </div>

                    {/* Action Bar (Responsive 2-col on Mobile, flex on Desktop) */}
                    <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenMinute(minute.committeeId, minute.monthKey, 'invitation')
                        }
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>فتح المحضر للتعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isExpanded) {
                            setExpandedMinuteId(null);
                            setEditingMinuteMetaId(null);
                          } else {
                            setExpandedMinuteId(minute.id);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#0D9488]/30 hover:bg-[#CCFBF1]/50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{isExpanded ? 'إخفاء التفاصيل' : 'عرض وتعديل سريع'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('topics');
                          setCommitteeFilter(minute.committeeId);
                          setMinuteFilter(minute.id);
                          setCategoryFilter('all');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0284C7]/40 hover:text-[#0284C7] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>الموضوعات منفردة ({totalTopics})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenMinute(
                            minute.committeeId,
                            minute.monthKey,
                            'print_preview',
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>معاينة وطباعة</span>
                      </button>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteMinuteId(
                              isConfirmingDelete ? null : minute.id,
                            )
                          }
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-white border border-[#E2E8F0] hover:bg-[#FEE2E2]/50 hover:border-[#EF4444]/40 rounded-xl transition-colors whitespace-nowrap cursor-pointer sm:mr-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>

                    {isConfirmingDelete && (
                      <div className="p-3 bg-[#FEE2E2]/40 border border-[#EF4444]/30 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#991B1B]">
                          هل تريد حذف محضر {monthLabel} ({commName}) نهائياً من الأرشيف؟
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteArchivedMinute(minute.id);
                              setConfirmDeleteMinuteId(null);
                            }}
                            className="px-3 py-1.5 bg-[#EF4444] hover:bg-red-600 text-white font-semibold rounded-lg cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMinuteId(null)}
                            className="px-3 py-1.5 bg-white border border-[#E2E8F0] text-slate-700 font-semibold rounded-lg cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Expanded Inline View & Direct Edit Drawer */}
                  {isExpanded && (
                    <div className="border-t border-[#E2E8F0] bg-[#F8FAFC]/80 p-4 sm:p-5 space-y-4">
                      {/* Quick Metadata Edit Bar */}
                      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-900">
                            بيانات الاجتماع الأساسية
                          </h4>
                          {!isEditingMeta && (
                            <button
                              type="button"
                              onClick={() => startMetaEdit(minute)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>تعديل البيانات هنا</span>
                            </button>
                          )}
                        </div>

                        {isEditingMeta && metaDraft ? (
                          <form onSubmit={saveMetaEdit} className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  رقم الاجتماع
                                </label>
                                <input
                                  type="text"
                                  value={metaDraft.meetingNumber}
                                  onChange={(e) =>
                                    setMetaDraft({
                                      ...metaDraft,
                                      meetingNumber: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  التاريخ
                                </label>
                                <input
                                  type="date"
                                  value={metaDraft.date}
                                  onChange={(e) =>
                                    setMetaDraft({
                                      ...metaDraft,
                                      date: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs font-metric text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  الوقت
                                </label>
                                <input
                                  type="text"
                                  value={metaDraft.timeText ?? ''}
                                  onChange={(e) =>
                                    setMetaDraft({
                                      ...metaDraft,
                                      timeText: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  المكان
                                </label>
                                <input
                                  type="text"
                                  value={metaDraft.location}
                                  onChange={(e) =>
                                    setMetaDraft({
                                      ...metaDraft,
                                      location: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  رئيس اللجنة
                                </label>
                                <input
                                  type="text"
                                  value={metaDraft.chairperson}
                                  onChange={(e) =>
                                    setMetaDraft({
                                      ...metaDraft,
                                      chairperson: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  مقرر اللجنة
                                </label>
                                <input
                                  type="text"
                                  value={metaDraft.secretary}
                                  onChange={(e) =>
                                    setMetaDraft({
                                      ...metaDraft,
                                      secretary: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMinuteMetaId(null);
                                  setMetaDraft(null);
                                }}
                                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-[#E2E8F0] rounded-xl cursor-pointer"
                              >
                                إلغاء
                              </button>
                              <button
                                type="submit"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>حفظ التعديلات</span>
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-700">
                            <div>
                              <span className="text-slate-500 font-semibold">
                                رئيس اللجنة:{' '}
                              </span>
                              <span>{minute.invitation.chairperson || '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">
                                مقرر اللجنة:{' '}
                              </span>
                              <span>{minute.invitation.secretary || '—'}</span>
                            </div>
                            <div>
                              <span className="text-slate-500 font-semibold">
                                التوصيات الختامية:{' '}
                              </span>
                              <span className="font-metric">
                                {minute.monthlyRecommendations?.length ?? 0} توصية
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Topics Inside This Archived Minute (Inline Edit & Quick Copy) */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-800">
                          موضوعات هذا المحضر ({totalTopics})
                        </h4>

                        {totalTopics === 0 ? (
                          <p className="text-xs text-slate-500 bg-white border border-[#E2E8F0] rounded-xl p-4 text-center">
                            لا توجد موضوعات مسجلة في هذا المحضر بعد.
                          </p>
                        ) : (
                          groupedTopics
                            .filter((g) => g.items.length > 0)
                            .map((group) => (
                              <div
                                key={group.category}
                                className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
                              >
                                <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                                  <span className="text-xs font-bold text-slate-800">
                                    {CATEGORY_META[group.category].label}
                                  </span>
                                  <span className="font-metric text-[11px] font-semibold text-slate-500">
                                    {group.items.length} بند
                                  </span>
                                </div>
                                <div className="divide-y divide-[#E2E8F0]">
                                  {group.items.map((item, idx) => (
                                    <div
                                      key={item.id}
                                      className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                                    >
                                      <div className="space-y-1 min-w-0 flex-1">
                                        <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                                          <span className="font-metric text-[#0D9488] ml-1">
                                            {idx + 1}.
                                          </span>
                                          {item.topic}
                                        </p>
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                          <strong className="font-semibold text-slate-500">
                                            الإجراءات:{' '}
                                          </strong>
                                          {item.recommendations}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                                          <span>التنفيذ: {item.executionOwner || '—'}</span>
                                          <span>المتابعة: {item.followupOwner || '—'}</span>
                                          <span>الزمن: {item.timeframe || 'مستمر'}</span>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onInsertTopicsIntoActiveMinute(
                                              [item],
                                              'current',
                                            )
                                          }
                                          title={`نسخ وإدراج في محضر ${activeMonthLabel}`}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#0D9488]/30 hover:bg-[#CCFBF1]/60 rounded-lg cursor-pointer transition-colors"
                                        >
                                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>إدراج بالحالي</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingTopicContext({
                                              minuteId: minute.id,
                                              monthLabel,
                                              committeeName: commName,
                                              originalCategory: group.category,
                                              targetCategory: group.category,
                                              item: { ...item },
                                            })
                                          }
                                          title="تعديل الموضوع"
                                          className="w-8 h-8 inline-flex items-center justify-center text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onDeleteArchivedTopic(
                                              minute.id,
                                              group.category,
                                              item.id,
                                            )
                                          }
                                          title="حذف الموضوع"
                                          className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/50 rounded-lg cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* =====================================================================
          MODE 2: STANDALONE TOPICS LIBRARY & PICKER (الموضوعات منفردة للاختيار منها)
         ===================================================================== */}
      {viewMode === 'topics' && (
        <div className="space-y-3 sm:space-y-4">
          {/* Selection & Bulk Action Bar */}
          <div className="bento-card p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={handleToggleSelectAllVisible}
                disabled={filteredStandaloneTopics.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors disabled:opacity-45 cursor-pointer"
              >
                {allVisibleSelected ? (
                  <CheckSquare className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" aria-hidden="true" />
                )}
                <span>
                  {allVisibleSelected
                    ? 'إلغاء تحديد الظاهر'
                    : `تحديد كل الظاهر (${filteredStandaloneTopics.length})`}
                </span>
              </button>

              <span className="font-metric text-slate-600">
                المعروض:{' '}
                <strong className="text-slate-900">
                  {filteredStandaloneTopics.length}
                </strong>{' '}
                موضوع
              </span>

              {selectedEntries.length > 0 && (
                <StatusBadge
                  tone="compliant"
                  label={`تم اختيار ${selectedEntries.length} موضوع`}
                  withIcon={false}
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
              {selectedEntries.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedKeys([])}
                    className="min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl cursor-pointer"
                  >
                    إلغاء الاختيار
                  </button>
                  <button
                    type="button"
                    onClick={handleExportSelectedCsv}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>تصدير المختار (CSV)</span>
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={selectedEntries.length === 0}
                onClick={handleInsertSelected}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.22)]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>
                  إدراج المختار ({selectedEntries.length}) في محضر {activeMonthLabel}
                </span>
              </button>
            </div>
          </div>

          {/* Standalone Topics Cards */}
          {filteredStandaloneTopics.length === 0 ? (
            <div className="bento-card p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center mx-auto">
                <Layers className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                لا توجد موضوعات مطابقة لخيارات التصفية
              </p>
              <p className="text-xs text-slate-500">
                غيّر اللجنة أو التصنيف أو عبارة البحث لعرض جميع الموضوعات المنفردة.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredStandaloneTopics.map((entry, idx) => {
                const isSelected = selectedKeys.includes(entry.uniqueKey);
                const wasInserted = Boolean(recentlyInsertedKeys[entry.uniqueKey]);
                const catMeta = CATEGORY_META[entry.category];

                return (
                  <div
                    key={entry.uniqueKey}
                    className={`bento-card p-4 sm:p-5 transition-all duration-200 ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#F0FDFA]/60'
                        : 'hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Animated Checkbox Button */}
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={`اختيار الموضوع: ${entry.item.topic}`}
                        onClick={() => toggleSelectTopic(entry.uniqueKey)}
                        className="mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0 hover:bg-[#0D9488]/10 transition-colors cursor-pointer"
                      >
                        <AnimatedStatusCheck checked={isSelected} size={20} />
                      </button>

                      {/* Topic Details */}
                      <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-metric font-bold text-slate-700">
                            {idx + 1}.
                          </span>
                          <span className="font-semibold text-[#0D9488]">
                            {entry.committeeName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-metric font-medium text-slate-700">
                            {entry.monthLabel} ({entry.meetingNumber})
                          </span>
                          <StatusBadge
                            tone={catMeta.tone}
                            label={catMeta.shortLabel}
                            withIcon={false}
                          />
                          {wasInserted && (
                            <span className="text-[11px] font-semibold text-[#047857]">
                              ✓ أُدرج في المحضر الحالي
                            </span>
                          )}
                        </div>

                        <h3
                          onClick={() => toggleSelectTopic(entry.uniqueKey)}
                          className="text-sm sm:text-base font-bold text-slate-900 leading-snug cursor-pointer"
                        >
                          {entry.item.topic}
                        </h3>

                        <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-slate-700 leading-relaxed">
                          <span className="font-semibold text-slate-500">
                            الإجراءات:{' '}
                          </span>
                          <span>{entry.item.recommendations}</span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600">
                          <div>
                            <span className="block text-[11px] text-slate-400">
                              المسؤول عن التنفيذ
                            </span>
                            <span className="font-semibold text-slate-800">
                              {entry.item.executionOwner || '—'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-400">
                              مسؤول متابعة التنفيذ
                            </span>
                            <span className="font-semibold text-slate-800">
                              {entry.item.followupOwner || '—'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-400">
                              الإطار الزمني
                            </span>
                            <span className="font-semibold text-slate-800">
                              {entry.item.timeframe || 'مستمر'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-400">
                              المعوقات
                            </span>
                            <span className="font-medium text-slate-700">
                              {entry.item.obstacles || 'لا توجد'}
                            </span>
                          </div>
                        </div>

                        {/* Individual Topic Actions */}
                        <div className="pt-2.5 border-t border-[#E2E8F0] grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleInsertSingle(entry)}
                            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>إدراج في محضر {activeMonthLabel}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setEditingTopicContext({
                                minuteId: entry.minuteId,
                                monthLabel: entry.monthLabel,
                                committeeName: entry.committeeName,
                                originalCategory: entry.category,
                                targetCategory: entry.category,
                                item: { ...entry.item },
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>تعديل الموضوع</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onOpenMinute(entry.committeeId, entry.monthKey, 'topics')
                            }
                            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0284C7]/40 hover:text-[#0284C7] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>فتح المحضر الأصلي</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Edit Archived Topic Modal (Bottom-sheet on mobile, dialog on desktop) */}
      {editingTopicContext && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-edit-topic-title"
        >
          <div className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden pb-safe sm:pb-0">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
            </div>

            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0D9488] truncate">
                  {editingTopicContext.committeeName} · محضر{' '}
                  {editingTopicContext.monthLabel}
                </p>
                <h3
                  id="archive-edit-topic-title"
                  className="text-base font-bold text-slate-900"
                >
                  تعديل الموضوع المحفوظ في الأرشيف
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTopicContext(null)}
                className="w-9 h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer shrink-0"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveTopicModal}
              className="p-5 sm:p-6 space-y-4 overflow-y-auto"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  التصنيف داخل المحضر
                </label>
                <select
                  value={editingTopicContext.targetCategory}
                  onChange={(e) =>
                    setEditingTopicContext({
                      ...editingTopicContext,
                      targetCategory: e.target.value as TopicCategory,
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                >
                  <option value="current">موضوعات الاجتماع</option>
                  <option value="accomplished">ما تم إنجازه من السابق</option>
                  <option value="not_accomplished">ما لم يتم إنجازه من السابق</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  الموضوع <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingTopicContext.item.topic}
                  onChange={(e) =>
                    setEditingTopicContext({
                      ...editingTopicContext,
                      item: { ...editingTopicContext.item, topic: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  الإجراءات / التوصيات
                </label>
                <textarea
                  rows={3}
                  value={editingTopicContext.item.recommendations}
                  onChange={(e) =>
                    setEditingTopicContext({
                      ...editingTopicContext,
                      item: {
                        ...editingTopicContext.item,
                        recommendations: e.target.value,
                      },
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    المسؤول عن التنفيذ
                  </label>
                  <input
                    type="text"
                    list="archive-member-names"
                    value={editingTopicContext.item.executionOwner}
                    onChange={(e) =>
                      setEditingTopicContext({
                        ...editingTopicContext,
                        item: {
                          ...editingTopicContext.item,
                          executionOwner: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    مسؤول متابعة التنفيذ
                  </label>
                  <input
                    type="text"
                    list="archive-member-names"
                    value={editingTopicContext.item.followupOwner}
                    onChange={(e) =>
                      setEditingTopicContext({
                        ...editingTopicContext,
                        item: {
                          ...editingTopicContext.item,
                          followupOwner: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    الإطار الزمني
                  </label>
                  <input
                    type="text"
                    value={editingTopicContext.item.timeframe ?? ''}
                    onChange={(e) =>
                      setEditingTopicContext({
                        ...editingTopicContext,
                        item: { ...editingTopicContext.item, timeframe: e.target.value },
                      })
                    }
                    placeholder="مستمر / شهر"
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
              </div>

              <datalist id="archive-member-names">
                {memberNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  المعوقات
                </label>
                <textarea
                  rows={2}
                  value={editingTopicContext.item.obstacles}
                  onChange={(e) =>
                    setEditingTopicContext({
                      ...editingTopicContext,
                      item: { ...editingTopicContext.item, obstacles: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTopicContext(null)}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] sm:min-h-0 px-5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
