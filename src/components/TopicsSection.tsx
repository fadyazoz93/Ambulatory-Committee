import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  ClipboardList,
  BarChart3,
  Copy,
  History,
  XCircle,
  RotateCcw,
  Settings,
} from 'lucide-react';
import {
  KpiTemplate,
  MonthlyMinute,
  PreviousMonthCandidate,
  TopicItem,
} from '../types/minutes';
import { formatMonthKeyArabic, generateId } from '../utils/months';
import { extractLegacyKpiValue, formatKpiPercentage } from '../utils/storage';
import { AnimatedStatusCheck, StatusBadge } from './MedicalIcons';

interface TopicsSectionProps {
  topics: TopicItem[];
  kpiTemplates: KpiTemplate[];
  performanceIndicators: string[];
  performanceIndicatorValues: Record<string, string>;
  memberNames: string[];
  previousMinute: MonthlyMinute | null;
  isExactPreviousMonth: boolean;
  previousCandidates: PreviousMonthCandidate[];
  onClassifyCandidate: (
    candidate: PreviousMonthCandidate,
    target: 'accomplished' | 'not_accomplished' | 'pending',
  ) => void;
  onAddTopic: (item: TopicItem) => void;
  onUpdateTopic: (item: TopicItem) => void;
  onDeleteTopic: (topicId: string) => void;
  onImportTopicsFromPrevious: () => void;
  onChangePerformanceIndicatorValue: (
    templateId: string,
    templateName: string,
    value: string,
  ) => void;
  onChangePerformanceIndicators: (items: string[]) => void;
  onOpenSettings: () => void;
}

interface TopicFormState {
  editingId: string | null;
  topic: string;
  recommendations: string;
  executionOwner: string;
  timeframe: string;
  followupOwner: string;
}

const TIMEFRAME_PRESETS = ['خلال الاجتماع', 'شهر', 'أسبوعان', 'مستمر', 'ربع سنوي'];

export const TopicsSection: React.FC<TopicsSectionProps> = ({
  topics,
  kpiTemplates,
  performanceIndicators,
  performanceIndicatorValues,
  memberNames,
  previousMinute,
  isExactPreviousMonth,
  previousCandidates,
  onClassifyCandidate,
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
  onImportTopicsFromPrevious,
  onChangePerformanceIndicatorValue,
  onChangePerformanceIndicators,
  onOpenSettings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modalState, setModalState] = useState<TopicFormState | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTopics = useMemo(() => {
    if (!normalizedQuery) return topics;
    return topics.filter(
      (item) =>
        item.topic.toLowerCase().includes(normalizedQuery) ||
        item.recommendations.toLowerCase().includes(normalizedQuery) ||
        item.executionOwner.toLowerCase().includes(normalizedQuery) ||
        (item.timeframe || '').toLowerCase().includes(normalizedQuery) ||
        item.followupOwner.toLowerCase().includes(normalizedQuery),
    );
  }, [topics, normalizedQuery]);

  const previousMonthKey = previousMinute?.monthKey ?? null;
  const previousMonthLabel = previousMonthKey
    ? formatMonthKeyArabic(previousMonthKey)
    : null;
  const hasPreviousTopics = previousCandidates.length > 0;

  const pendingCount = previousCandidates.filter((c) => c.decision === 'pending').length;
  const accomplishedCount = previousCandidates.filter(
    (c) => c.decision === 'accomplished',
  ).length;
  const notAccomplishedCount = previousCandidates.filter(
    (c) => c.decision === 'not_accomplished',
  ).length;

  const openAddModal = () => {
    setModalState({
      editingId: null,
      topic: '',
      recommendations: '',
      executionOwner: '',
      timeframe: 'شهر',
      followupOwner: '',
    });
  };

  const openEditModal = (item: TopicItem) => {
    setModalState({
      editingId: item.id,
      topic: item.topic,
      recommendations: item.recommendations === '—' ? '' : item.recommendations,
      executionOwner: item.executionOwner === '—' ? '' : item.executionOwner,
      timeframe: item.timeframe || 'شهر',
      followupOwner: item.followupOwner === '—' ? '' : item.followupOwner,
    });
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalState || !modalState.topic.trim()) return;

    const payload: TopicItem = {
      id: modalState.editingId || generateId('top'),
      topic: modalState.topic.trim(),
      recommendations: modalState.recommendations.trim() || '—',
      executionOwner: modalState.executionOwner.trim() || '—',
      timeframe: modalState.timeframe.trim() || 'شهر',
      followupOwner: modalState.followupOwner.trim() || '—',
      obstacles: '',
    };

    if (modalState.editingId) {
      onUpdateTopic(payload);
    } else {
      onAddTopic(payload);
    }
    setModalState(null);
  };

  const validKpiTemplates = useMemo(
    () => kpiTemplates.filter((t) => t.name.trim().length > 0),
    [kpiTemplates],
  );

  const templateNameSet = useMemo(
    () => new Set(validKpiTemplates.map((t) => t.name.trim())),
    [validKpiTemplates],
  );

  // Any historical free-text KPI entries that don't correspond to a configured Settings template
  const unmatchedLegacyIndicators = useMemo(
    () =>
      performanceIndicators
        .map((text, index) => ({ text: text.trim(), index }))
        .filter(({ text }) => {
          if (!text) return false;
          const colonIdx = text.indexOf(':');
          if (colonIdx === -1) return true;
          const prefix = text.slice(0, colonIdx).trim();
          return !templateNameSet.has(prefix);
        }),
    [performanceIndicators, templateNameSet],
  );

  const getTemplateDisplayValue = (tpl: KpiTemplate): string => {
    if (Object.prototype.hasOwnProperty.call(performanceIndicatorValues, tpl.id)) {
      return performanceIndicatorValues[tpl.id] ?? '';
    }
    return extractLegacyKpiValue(performanceIndicators, tpl.name);
  };

  const filledTemplatesCount = validKpiTemplates.filter(
    (tpl) => getTemplateDisplayValue(tpl).trim().length > 0,
  ).length;

  const handleDeleteLegacyKpi = (index: number) => {
    onChangePerformanceIndicators(performanceIndicators.filter((_, i) => i !== index));
  };

  return (
    <section
      className="space-y-4 sm:space-y-5"
      aria-label="موضوعات الاجتماع ومؤشرات الأداء"
    >
      {/* Previous Month Topics Review (Accomplished vs Not Accomplished) */}
      {previousMinute && previousMonthLabel && previousCandidates.length > 0 && (
        <div className="bento-card overflow-hidden">
          <div className="px-4 sm:px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] space-y-2">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
                <History className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 min-w-0 flex-1">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  مراجعة موضوعات الاجتماع السابق ({previousMonthLabel})
                </h2>
                <p className="text-xs text-slate-600 leading-5">
                  حدّد لكل موضوع ما تم إنجازه وما لم يتم إنجازه؛ ستظهر الموضوعات المحددة كـ «لم يتم الإنجاز» تلقائياً في المحضر الرسمي تحت عنوان «ما لم يتم إنجازه من الاجتماع السابق» بعنوان الموضوع فقط.
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-metric pt-0.5">
                  <span>
                    {isExactPreviousMonth
                      ? `الشهر السابق مباشرة (${previousMonthLabel})`
                      : `آخر محضر سابق متاح (${previousMonthLabel})`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <StatusBadge
                    tone="warning"
                    label={`بانتظار التحديد: ${pendingCount}`}
                    withIcon={false}
                  />
                  <StatusBadge
                    tone="compliant"
                    label={`تم الإنجاز: ${accomplishedCount}`}
                    withIcon={false}
                  />
                  <StatusBadge
                    tone="critical"
                    label={`لم يتم الإنجاز: ${notAccomplishedCount}`}
                    withIcon={false}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {previousCandidates.map((candidate, index) => {
              const { sourceTopic, origin, decision } = candidate;
              const rowSurface =
                decision === 'accomplished'
                  ? 'bg-[#DCFCE7]/25'
                  : decision === 'not_accomplished'
                    ? 'bg-[#FEE2E2]/25'
                    : 'bg-white';

              return (
                <div
                  key={sourceTopic.id}
                  className={`p-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors duration-200 ${rowSurface}`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-metric font-bold text-slate-700">
                        {index + 1})
                      </span>
                      <span>
                        {origin === 'current'
                          ? `موضوع اجتماع ${previousMonthLabel}`
                          : `مُرحّل غير منجز من ${previousMonthLabel}`}
                      </span>
                      <StatusBadge
                        tone={
                          decision === 'accomplished'
                            ? 'compliant'
                            : decision === 'not_accomplished'
                              ? 'critical'
                              : 'warning'
                        }
                        label={
                          decision === 'accomplished'
                            ? 'تم الإنجاز'
                            : decision === 'not_accomplished'
                              ? 'لم يتم الإنجاز'
                              : 'بانتظار التحديد'
                        }
                      />
                    </div>
                    <p className="text-sm font-bold text-slate-900 leading-snug">
                      {sourceTopic.topic}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onClassifyCandidate(candidate, 'accomplished')}
                      className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                        decision === 'accomplished'
                          ? 'bg-[#10B981] text-white border-[#10B981] shadow-[0_1px_3px_rgba(16,185,129,0.28)]'
                          : 'bg-white text-[#047857] border-[#10B981]/35 hover:bg-[#DCFCE7]/50'
                      }`}
                    >
                      <AnimatedStatusCheck
                        checked={decision === 'accomplished'}
                        size={16}
                        inverted={decision === 'accomplished'}
                      />
                      <span>تم الإنجاز</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onClassifyCandidate(candidate, 'not_accomplished')}
                      className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                        decision === 'not_accomplished'
                          ? 'bg-[#EF4444] text-white border-[#EF4444] shadow-[0_1px_3px_rgba(239,68,68,0.28)]'
                          : 'bg-white text-[#B91C1C] border-[#EF4444]/35 hover:bg-[#FEE2E2]/50'
                      }`}
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>لم يتم الإنجاز</span>
                    </button>

                    {decision !== 'pending' && (
                      <button
                        type="button"
                        onClick={() => onClassifyCandidate(candidate, 'pending')}
                        title="إلغاء التحديد"
                        className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 min-h-[38px] sm:min-h-0 px-2.5 py-2 text-xs font-medium text-slate-600 bg-white sm:bg-transparent border border-[#E2E8F0] sm:border-transparent hover:text-[#EF4444] hover:bg-[#FEE2E2]/50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إلغاء</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Unified Topics & Recommendations Table (exact 5 columns from the uploaded Word minute) */}
      <div className="bento-card overflow-hidden">
        <div className="px-4 sm:px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  موضوعات الاجتماع والقرارات والتوصيات
                </h2>
                <StatusBadge
                  tone="neutral"
                  label={`${topics.length} موضوع`}
                  withIcon={false}
                />
              </div>
              <p className="mt-1 text-xs text-slate-600">
                تظهر عناوين الموضوعات كقائمة مرقمة أعلى المحضر، ثم بكامل تفاصيلها في جدول «الموضوعات والتوصيات» ذي الأعمدة الخمسة.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasPreviousTopics && previousMonthLabel && (
              <button
                type="button"
                onClick={onImportTopicsFromPrevious}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>نسخ من {previousMonthLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.22)]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة موضوع</span>
            </button>
          </div>
        </div>

        {/* Optional Search Strip when topics exist */}
        {topics.length > 3 && (
          <div className="px-4 sm:px-5 py-3 border-b border-[#E2E8F0] bg-white">
            <div className="relative max-w-sm">
              <Search
                className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في الموضوعات أو القرارات أو المسؤولين..."
                className="w-full pr-10 pl-8 py-2 text-xs text-slate-900 bg-[#F1F5F9] border border-transparent rounded-full focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all placeholder:text-slate-500"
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
          </div>
        )}

        {filteredTopics.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {normalizedQuery
                ? 'لا توجد نتائج مطابقة للبحث'
                : 'لم تُضف موضوعات لهذا الاجتماع بعد'}
            </p>
            {!normalizedQuery && (
              <p className="mt-1 text-xs text-slate-500">
                اضغط على «إضافة موضوع» لتسجيل الموضوع والقرار والمسؤول والمدة الزمنية ووسيلة المتابعة.
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Card View */}
            <div className="lg:hidden divide-y divide-[#E2E8F0]">
              {filteredTopics.map((item, idx) => (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5 text-sm font-bold text-slate-900 leading-6 min-w-0 flex-1">
                      <span className="font-metric text-[#0D9488] shrink-0">
                        {idx + 1})
                      </span>
                      <span>{item.topic}</span>
                    </div>

                    <div className="inline-flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        title="تعديل الموضوع"
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-[#0284C7] hover:bg-[#0284C7]/10 rounded-xl transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTopic(item.id)}
                        title="حذف الموضوع"
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-xl transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 bg-[#F8FAFC] rounded-xl text-xs text-slate-700 leading-5">
                    <span className="font-semibold text-slate-500">القرار / التوصية: </span>
                    {item.recommendations}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5">
                      <div className="text-[11px] text-slate-500">المسؤول عن التنفيذ</div>
                      <div className="mt-0.5 font-semibold text-slate-900">
                        {item.executionOwner}
                      </div>
                    </div>
                    <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5">
                      <div className="text-[11px] text-slate-500">المدة الزمنية</div>
                      <div className="mt-0.5 font-semibold text-slate-900">
                        {item.timeframe || 'شهر'}
                      </div>
                    </div>
                    <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5">
                      <div className="text-[11px] text-slate-500">وسيلة المتابعة</div>
                      <div className="mt-0.5 font-semibold text-slate-900">
                        {item.followupOwner}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Exact 5-Column Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-bold text-slate-700">
                    <th className="py-3 px-3.5 min-w-[200px] border-l border-[#E2E8F0] text-center">
                      موضوعات الاجتماع
                    </th>
                    <th className="py-3 px-3.5 min-w-[230px] border-l border-[#E2E8F0] text-center">
                      القرار / التوصية
                    </th>
                    <th className="py-3 px-3 min-w-[150px] border-l border-[#E2E8F0] text-center">
                      المسؤول عن التنفيذ
                    </th>
                    <th className="py-3 px-3 w-28 border-l border-[#E2E8F0] text-center">
                      المدة الزمنية
                    </th>
                    <th className="py-3 px-3 min-w-[180px] border-l border-[#E2E8F0] text-center">
                      وسيلة المتابعة
                    </th>
                    <th className="py-3 px-2.5 w-24 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm align-top">
                  {filteredTopics.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="py-3 px-3.5 font-semibold text-slate-900 leading-6 border-l border-[#E2E8F0]">
                        <div className="flex items-start gap-1.5">
                          <span className="font-metric font-bold text-[#0D9488] shrink-0">
                            {idx + 1})
                          </span>
                          <span>{item.topic}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-slate-700 leading-6 border-l border-[#E2E8F0] whitespace-pre-line">
                        {item.recommendations}
                      </td>
                      <td className="py-3 px-3 text-slate-800 text-center border-l border-[#E2E8F0] whitespace-pre-line">
                        {item.executionOwner}
                      </td>
                      <td className="py-3 px-3 text-slate-800 text-center font-semibold border-l border-[#E2E8F0]">
                        {item.timeframe || 'شهر'}
                      </td>
                      <td className="py-3 px-3 text-slate-800 text-center border-l border-[#E2E8F0] whitespace-pre-line">
                        {item.followupOwner}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="تعديل الموضوع"
                            className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-[#0284C7]/10 rounded-lg transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTopic(item.id)}
                            title="حذف الموضوع"
                            className="p-1.5 text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Performance Indicators ("مؤشرات الأداء") — Percentage-only entry from Settings templates */}
      <div className="bento-card overflow-hidden">
        <div className="px-4 sm:px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0284C7]/10 text-[#0284C7] flex items-center justify-center shrink-0 mt-0.5">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">مؤشرات الأداء</h3>
                <StatusBadge
                  tone={filledTemplatesCount > 0 ? 'compliant' : 'neutral'}
                  label={
                    validKpiTemplates.length > 0
                      ? `مُدخل ${filledTemplatesCount} من ${validKpiTemplates.length}`
                      : `${unmatchedLegacyIndicators.length} مؤشر`
                  }
                  withIcon={false}
                />
              </div>
              <p className="mt-1 text-xs text-slate-600">
                أدخل النسبة المئوية فقط لكل مؤشر معرّف في الإعدادات؛ تُعرض المؤشرات المُدخَلة تلقائياً في المحضر الرسمي.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:text-[#0D9488] hover:border-[#0D9488]/40 border border-[#E2E8F0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
            <span>إدارة المؤشرات في الإعدادات</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {validKpiTemplates.length === 0 ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1]">
              <p className="text-xs text-slate-600 leading-5">
                لم يتم إضافة أسماء مؤشرات الأداء لهذه اللجنة بعد. انتقل إلى «٥. الإعدادات» لإضافة المؤشرات الثابتة مرة واحدة ليظهر لك حقل إدخال النسبة فقط هنا.
              </p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إضافة المؤشرات في الإعدادات</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {validKpiTemplates.map((tpl, idx) => {
                const currentVal = getTemplateDisplayValue(tpl);
                const formattedPreview = formatKpiPercentage(currentVal);
                return (
                  <div
                    key={tpl.id}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      currentVal.trim()
                        ? 'bg-[#F0FDFA]/50 border-[#0D9488]/30'
                        : 'bg-[#F8FAFC]/70 border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <label
                        htmlFor={`kpi-rate-${tpl.id}`}
                        className="flex items-start gap-2 min-w-0 flex-1 text-sm font-bold text-slate-900 leading-snug"
                      >
                        <span className="font-metric text-xs font-bold text-[#0D9488] mt-0.5 shrink-0">
                          {idx + 1})
                        </span>
                        <span className="break-words">{tpl.name}</span>
                      </label>

                      <div className="relative w-28 sm:w-32 shrink-0">
                        <input
                          id={`kpi-rate-${tpl.id}`}
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          value={currentVal}
                          onChange={(e) =>
                            onChangePerformanceIndicatorValue(
                              tpl.id,
                              tpl.name,
                              e.target.value,
                            )
                          }
                          placeholder="59.62"
                          className="w-full pl-7 pr-3 py-2 text-sm font-metric font-bold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] text-center placeholder:font-normal placeholder:text-slate-400"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500"
                        >
                          %
                        </span>
                      </div>
                    </div>

                    {formattedPreview && (
                      <div className="mt-2 pt-2 border-t border-[#E2E8F0]/70 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span className="truncate">
                          في المحضر: <strong className="text-slate-900">{tpl.name} : {formattedPreview}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChangePerformanceIndicatorValue(tpl.id, tpl.name, '')
                          }
                          className="text-slate-400 hover:text-[#EF4444] shrink-0 cursor-pointer"
                          title="مسح النسبة"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {unmatchedLegacyIndicators.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <p className="text-[11px] font-semibold text-slate-500">
                مؤشرات نصية سابقة مسجلة في هذا المحضر:
              </p>
              {unmatchedLegacyIndicators.map(({ text, index }) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-slate-700"
                >
                  <span className="truncate">{text}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteLegacyKpi(index)}
                    title="حذف المؤشر"
                    className="p-1 text-slate-400 hover:text-[#EF4444] rounded-lg cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Topic Modal (Exact 5 fields matching the uploaded Word table) */}
      {modalState && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="topic-modal-title"
        >
          <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden pb-safe">
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
            </div>
            <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <h3 id="topic-modal-title" className="text-base font-bold text-slate-900">
                {modalState.editingId ? 'تعديل موضوع في المحضر' : 'إضافة موضوع جديد إلى المحضر'}
              </h3>
              <button
                type="button"
                onClick={() => setModalState(null)}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
              <div>
                <label
                  htmlFor="modal-topic"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  موضوع الاجتماع <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  id="modal-topic"
                  type="text"
                  required
                  value={modalState.topic}
                  onChange={(e) =>
                    setModalState({ ...modalState, topic: e.target.value })
                  }
                  placeholder="مثال: اعتماد سياسات مكافحة العدوى"
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-rec"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  القرار / التوصية
                </label>
                <textarea
                  id="modal-rec"
                  rows={3}
                  value={modalState.recommendations}
                  onChange={(e) =>
                    setModalState({ ...modalState, recommendations: e.target.value })
                  }
                  placeholder="القرار أو التوصية المعتمدة من اللجنة حول هذا الموضوع..."
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <label
                    htmlFor="modal-exec"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    المسؤول عن التنفيذ
                  </label>
                  <input
                    id="modal-exec"
                    type="text"
                    list="member-suggestions-topics"
                    value={modalState.executionOwner}
                    onChange={(e) =>
                      setModalState({ ...modalState, executionOwner: e.target.value })
                    }
                    placeholder="مثال: المدير المالي / مدير المركز"
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-timeframe"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    المدة الزمنية
                  </label>
                  <input
                    id="modal-timeframe"
                    type="text"
                    list="timeframe-presets-list"
                    value={modalState.timeframe}
                    onChange={(e) =>
                      setModalState({ ...modalState, timeframe: e.target.value })
                    }
                    placeholder="خلال الاجتماع / شهر"
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                  <datalist id="timeframe-presets-list">
                    {TIMEFRAME_PRESETS.map((tf) => (
                      <option key={tf} value={tf} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="modal-follow"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    وسيلة المتابعة
                  </label>
                  <input
                    id="modal-follow"
                    type="text"
                    value={modalState.followupOwner}
                    onChange={(e) =>
                      setModalState({ ...modalState, followupOwner: e.target.value })
                    }
                    placeholder="مثال: خلال المرور / سجل التوقيعات"
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                </div>

                <datalist id="member-suggestions-topics">
                  {memberNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalState(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors cursor-pointer"
                >
                  {modalState.editingId ? 'حفظ التعديلات' : 'إضافة إلى المحضر'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
