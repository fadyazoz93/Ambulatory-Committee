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
} from 'lucide-react';
import { TopicItem } from '../types/minutes';
import { formatMonthKeyArabic, generateId } from '../utils/months';
import { StatusBadge } from './MedicalIcons';

interface TopicsSectionProps {
  topics: TopicItem[];
  performanceIndicators: string[];
  memberNames: string[];
  previousMonthKey: string | null;
  hasPreviousTopics: boolean;
  onAddTopic: (item: TopicItem) => void;
  onUpdateTopic: (item: TopicItem) => void;
  onDeleteTopic: (topicId: string) => void;
  onImportTopicsFromPrevious: () => void;
  onChangePerformanceIndicators: (items: string[]) => void;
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
  performanceIndicators,
  memberNames,
  previousMonthKey,
  hasPreviousTopics,
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
  onImportTopicsFromPrevious,
  onChangePerformanceIndicators,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modalState, setModalState] = useState<TopicFormState | null>(null);
  const [newKpiText, setNewKpiText] = useState('');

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

  const handleAddKpi = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKpiText.trim();
    if (!trimmed) return;
    onChangePerformanceIndicators([...performanceIndicators, trimmed]);
    setNewKpiText('');
  };

  const handleUpdateKpi = (index: number, value: string) => {
    const next = [...performanceIndicators];
    next[index] = value;
    onChangePerformanceIndicators(next);
  };

  const handleDeleteKpi = (index: number) => {
    onChangePerformanceIndicators(performanceIndicators.filter((_, i) => i !== index));
  };

  return (
    <section
      className="space-y-4 sm:space-y-5"
      aria-label="موضوعات الاجتماع ومؤشرات الأداء"
    >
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
            {hasPreviousTopics && previousMonthKey && (
              <button
                type="button"
                onClick={onImportTopicsFromPrevious}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>استيراد من {formatMonthKeyArabic(previousMonthKey)}</span>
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

      {/* Performance Indicators ("مؤشرات الأداء") matching the uploaded Word minute */}
      <div className="bento-card overflow-hidden">
        <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0284C7]/10 text-[#0284C7] flex items-center justify-center shrink-0 mt-0.5">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">مؤشرات الأداء</h3>
              <StatusBadge
                tone="neutral"
                label={`${performanceIndicators.length} مؤشر`}
                withIcon={false}
              />
            </div>
            <p className="mt-1 text-xs text-slate-600">
              تظهر تحت قسم «مؤشرات الأداء» مباشرة في المعاينة والطباعة الرسمية (مثال: معدل الالتزام بغسيل الأيدي : 59.62%).
            </p>
          </div>
        </div>

        <div className="p-5 space-y-3">
          {performanceIndicators.length === 0 ? (
            <p className="text-xs text-slate-500">
              لا توجد مؤشرات أداء مضافة لهذا الشهر بعد.
            </p>
          ) : (
            <div className="space-y-2">
              {performanceIndicators.map((kpi, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-7 text-center font-metric text-xs font-bold text-slate-600 shrink-0">
                    {idx + 1})
                  </span>
                  <input
                    type="text"
                    value={kpi}
                    onChange={(e) => handleUpdateKpi(idx, e.target.value)}
                    className="flex-1 px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteKpi(idx)}
                    title="حذف المؤشر"
                    className="p-2 text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-xl cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleAddKpi}
            className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-[#E2E8F0]"
          >
            <input
              type="text"
              value={newKpiText}
              onChange={(e) => setNewKpiText(e.target.value)}
              placeholder="مثال: معدل الالتزام بغسيل الأيدي : 59.62%"
              className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إضافة مؤشر</span>
            </button>
          </form>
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
