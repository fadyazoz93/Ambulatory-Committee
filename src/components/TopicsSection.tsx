import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  ArrowLeftRight,
  X,
  CheckCircle2,
  AlertCircle,
  ClipboardList,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import { TopicCategory, TopicItem } from '../types/minutes';
import { generateId } from '../utils/months';
import { StatusBadge } from './MedicalIcons';

interface TopicsSectionProps {
  accomplishedTopics: TopicItem[];
  notAccomplishedTopics: TopicItem[];
  currentTopics: TopicItem[];
  monthlyRecommendations: string[];
  memberNames: string[];
  onAddTopic: (category: TopicCategory, item: TopicItem) => void;
  onUpdateTopic: (category: TopicCategory, item: TopicItem) => void;
  onDeleteTopic: (category: TopicCategory, topicId: string) => void;
  onMoveBetweenPreviousStatus: (
    fromCategory: 'accomplished' | 'not_accomplished',
    topicId: string,
  ) => void;
  onChangeMonthlyRecommendations: (items: string[]) => void;
  onExtractRecommendations: () => void;
}

interface TopicFormState {
  category: TopicCategory;
  editingId: string | null;
  topic: string;
  recommendations: string;
  executionOwner: string;
  followupOwner: string;
  timeframe: string;
  obstacles: string;
  sourceTopicId?: string;
  sourceOrigin?: 'current' | 'not_accomplished';
}

const TIMEFRAME_PRESETS = ['مستمر', 'شهر', 'خلال الاجتماع', 'أسبوعان', 'ربع سنوي'];

const SECTION_META: Record<
  TopicCategory,
  {
    orderLabel: string;
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyHint: string;
    iconBg: string;
    iconColor: string;
    headerBg: string;
    badgeTone: 'compliant' | 'critical' | 'neutral';
  }
> = {
  accomplished: {
    orderLabel: '1 / 3',
    title: 'ما تم إنجازه من الاجتماع السابق',
    subtitle: 'الموضوعات المُنجزة من الاجتماع السابق وإجراءاتها ومسؤولي التنفيذ والمتابعة.',
    emptyTitle: 'لا توجد موضوعات مُنجزة مضافة حتى الآن',
    emptyHint:
      'حدّد البنود المنجزة من قائمة موضوعات الشهر السابق في شاشة الدعوة أو أضف بنداً مباشرة.',
    iconBg: 'bg-[#DCFCE7]',
    iconColor: 'text-[#10B981]',
    headerBg: 'bg-[#DCFCE7]/30',
    badgeTone: 'compliant',
  },
  not_accomplished: {
    orderLabel: '2 / 3',
    title: 'ما لم يتم إنجازه من الاجتماع السابق',
    subtitle:
      'الموضوعات غير المكتملة من الاجتماع السابق مع توثيق الإجراءات والإطار الزمني والمعوقات (تُرحّل تلقائياً للشهر القادم).',
    emptyTitle: 'لا توجد موضوعات غير منجزة مسجلة',
    emptyHint:
      'حدّد البنود غير المنجزة من قائمة موضوعات الشهر السابق في شاشة الدعوة لتظهر هنا.',
    iconBg: 'bg-[#FEE2E2]',
    iconColor: 'text-[#EF4444]',
    headerBg: 'bg-[#FEE2E2]/30',
    badgeTone: 'critical',
  },
  current: {
    orderLabel: '3 / 3',
    title: 'موضوعات الاجتماع الحالي',
    subtitle:
      'الموضوعات الجديدة المدرجة على جدول أعمال هذا الشهر (ستظهر تلقائياً للمراجعة عند فتح محضر الشهر القادم).',
    emptyTitle: 'لم تُضف موضوعات جديدة للاجتماع الحالي بعد',
    emptyHint: 'أضف موضوعات جدول أعمال هذا الشهر وإجراءاتها ومسؤوليها وإطارها الزمني.',
    iconBg: 'bg-[#0284C7]/10',
    iconColor: 'text-[#0284C7]',
    headerBg: 'bg-[#F8FAFC]',
    badgeTone: 'neutral',
  },
};

export const TopicsSection: React.FC<TopicsSectionProps> = ({
  accomplishedTopics,
  notAccomplishedTopics,
  currentTopics,
  monthlyRecommendations,
  memberNames,
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
  onMoveBetweenPreviousStatus,
  onChangeMonthlyRecommendations,
  onExtractRecommendations,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const [activeFilter, setActiveFilter] = useState<'all' | TopicCategory>('all');
  const [modalState, setModalState] = useState<TopicFormState | null>(null);
  const [newRecText, setNewRecText] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filterList = (items: TopicItem[]) => {
    if (!normalizedQuery) return items;
    return items.filter(
      (item) =>
        item.topic.toLowerCase().includes(normalizedQuery) ||
        item.recommendations.toLowerCase().includes(normalizedQuery) ||
        item.executionOwner.toLowerCase().includes(normalizedQuery) ||
        item.followupOwner.toLowerCase().includes(normalizedQuery) ||
        (item.timeframe || '').toLowerCase().includes(normalizedQuery) ||
        item.obstacles.toLowerCase().includes(normalizedQuery),
    );
  };

  const filteredAccomplished = useMemo(
    () => filterList(accomplishedTopics),
    [accomplishedTopics, normalizedQuery],
  );
  const filteredNotAccomplished = useMemo(
    () => filterList(notAccomplishedTopics),
    [notAccomplishedTopics, normalizedQuery],
  );
  const filteredCurrent = useMemo(
    () => filterList(currentTopics),
    [currentTopics, normalizedQuery],
  );

  const openAddModal = (category: TopicCategory) => {
    setModalState({
      category,
      editingId: null,
      topic: '',
      recommendations: '',
      executionOwner: '',
      followupOwner: '',
      timeframe: 'مستمر',
      obstacles: '',
    });
  };

  const openEditModal = (category: TopicCategory, item: TopicItem) => {
    setModalState({
      category,
      editingId: item.id,
      topic: item.topic,
      recommendations: item.recommendations,
      executionOwner: item.executionOwner,
      followupOwner: item.followupOwner,
      timeframe: item.timeframe || 'مستمر',
      obstacles: item.obstacles,
      sourceTopicId: item.sourceTopicId,
      sourceOrigin: item.sourceOrigin,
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
      followupOwner: modalState.followupOwner.trim() || '—',
      timeframe: modalState.timeframe.trim() || 'مستمر',
      obstacles: modalState.obstacles.trim(),
      sourceTopicId: modalState.sourceTopicId,
      sourceOrigin: modalState.sourceOrigin,
    };

    if (modalState.editingId) {
      onUpdateTopic(modalState.category, payload);
    } else {
      onAddTopic(modalState.category, payload);
    }
    setModalState(null);
  };

  const handleAddRecommendation = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRecText.trim();
    if (!trimmed) return;
    onChangeMonthlyRecommendations([...monthlyRecommendations, trimmed]);
    setNewRecText('');
  };

  const handleUpdateRecommendation = (index: number, value: string) => {
    const next = [...monthlyRecommendations];
    next[index] = value;
    onChangeMonthlyRecommendations(next);
  };

  const handleDeleteRecommendation = (index: number) => {
    onChangeMonthlyRecommendations(monthlyRecommendations.filter((_, i) => i !== index));
  };

  const allSections: {
    category: TopicCategory;
    items: TopicItem[];
    totalCount: number;
  }[] = [
    {
      category: 'accomplished',
      items: filteredAccomplished,
      totalCount: accomplishedTopics.length,
    },
    {
      category: 'not_accomplished',
      items: filteredNotAccomplished,
      totalCount: notAccomplishedTopics.length,
    },
    {
      category: 'current',
      items: filteredCurrent,
      totalCount: currentTopics.length,
    },
  ];

  const sectionsToRender = allSections.filter(
    (s) => activeFilter === 'all' || activeFilter === s.category,
  );

  const totalTopicsCount =
    accomplishedTopics.length + notAccomplishedTopics.length + currentTopics.length;

  return (
    <section className="space-y-4 sm:space-y-5" aria-label="جداول موضوعات المحضر والتوصيات">
      {/* Compact Toolbar: Filter Tabs + Search + Primary Add CTA */}
      <div className="bento-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl self-start">
            {(
              [
                { key: 'all', label: `الكل (${totalTopicsCount})` },
                { key: 'accomplished', label: `ما تم إنجازه (${accomplishedTopics.length})` },
                {
                  key: 'not_accomplished',
                  label: `ما لم يتم إنجازه (${notAccomplishedTopics.length})`,
                },
                { key: 'current', label: `الاجتماع الحالي (${currentTopics.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 font-metric cursor-pointer ${
                  activeFilter === tab.key
                    ? 'bg-white text-[#0D9488] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في الموضوعات أو المسؤولين..."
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

            <button
              type="button"
              onClick={() => openAddModal('current')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.22)]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة موضوع</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3 Structured 6-Column Tables matching the official template */}
      <div className="space-y-4 sm:space-y-5">
        {sectionsToRender.map(({ category, items, totalCount }) => {
          const meta = SECTION_META[category];
          const IconComp =
            category === 'accomplished'
              ? CheckCircle2
              : category === 'not_accomplished'
                ? AlertCircle
                : ClipboardList;

          return (
            <div key={category} className="bento-card overflow-hidden">
              <div
                className={`px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${meta.headerBg}`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl ${meta.iconBg} ${meta.iconColor} flex items-center justify-center shrink-0 mt-0.5`}
                  >
                    <IconComp className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{meta.title}</h3>
                      <StatusBadge
                        tone={meta.badgeTone}
                        label={`${totalCount} بند`}
                        withIcon={false}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{meta.subtitle}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openAddModal(category)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0D9488] bg-white hover:bg-[#0D9488]/[0.06] border border-[#0D9488]/30 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>إضافة بند</span>
                </button>
              </div>

              {items.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    {normalizedQuery
                      ? 'لا توجد نتائج مطابقة للبحث في هذا الجدول'
                      : meta.emptyTitle}
                  </p>
                  {!normalizedQuery && (
                    <p className="mt-1 text-xs text-slate-500">{meta.emptyHint}</p>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile & Tablet Card View (No cramped horizontal scrolling) */}
                  <div className="lg:hidden divide-y divide-[#E2E8F0]">
                    {items.map((item, idx) => (
                      <div key={item.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start gap-1.5 text-sm font-bold text-slate-900 leading-6">
                              <span className="font-metric text-[#0D9488] shrink-0">
                                {idx + 1}.
                              </span>
                              <span>{item.topic}</span>
                            </div>
                            {item.sourceTopicId && (
                              <p className="mt-0.5 pr-4 text-[11px] text-slate-500">
                                مُرحّل من محضر الشهر السابق
                              </p>
                            )}
                          </div>

                          <div className="inline-flex items-center gap-0.5 shrink-0">
                            {(category === 'accomplished' ||
                              category === 'not_accomplished') && (
                              <button
                                type="button"
                                onClick={() =>
                                  onMoveBetweenPreviousStatus(category, item.id)
                                }
                                title={
                                  category === 'accomplished'
                                    ? 'نقل إلى ما لم يتم إنجازه'
                                    : 'نقل إلى ما تم إنجازه'
                                }
                                className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-xl transition-colors cursor-pointer"
                              >
                                <ArrowLeftRight className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(category, item)}
                              title="تعديل البند"
                              className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-[#0284C7] hover:bg-[#0284C7]/10 rounded-xl transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTopic(category, item.id)}
                              title="حذف البند"
                              className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-xl transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="p-3 bg-[#F8FAFC] rounded-xl text-xs text-slate-700 leading-5">
                          <span className="font-semibold text-slate-500">الإجراءات: </span>
                          {item.recommendations}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5">
                            <div className="text-[11px] text-slate-500">المسؤول عن التنفيذ</div>
                            <div className="mt-0.5 font-semibold text-slate-900">
                              {item.executionOwner}
                            </div>
                          </div>
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5">
                            <div className="text-[11px] text-slate-500">متابعة التنفيذ</div>
                            <div className="mt-0.5 font-semibold text-slate-900">
                              {item.followupOwner}
                            </div>
                          </div>
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5">
                            <div className="text-[11px] text-slate-500">الإطار الزمني</div>
                            <div className="mt-0.5 font-semibold text-slate-900">
                              {item.timeframe || 'مستمر'}
                            </div>
                          </div>
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5">
                            <div className="text-[11px] text-slate-500">المعوقات</div>
                            <div className="mt-0.5 font-medium text-slate-700">
                              {item.obstacles || '—'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Full 6-Column Table */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-bold text-slate-700">
                          <th className="py-3 px-3.5 min-w-[210px] border-l border-[#E2E8F0] text-center">
                            الموضوع
                          </th>
                          <th className="py-3 px-3.5 min-w-[220px] border-l border-[#E2E8F0] text-center">
                            الإجراءات
                          </th>
                          <th className="py-3 px-3 min-w-[140px] border-l border-[#E2E8F0] text-center">
                            المسؤول عن التنفيذ
                          </th>
                          <th className="py-3 px-3 min-w-[140px] border-l border-[#E2E8F0] text-center">
                            مسؤول متابعة التنفيذ
                          </th>
                          <th className="py-3 px-3 w-28 border-l border-[#E2E8F0] text-center">
                            الإطار الزمني
                          </th>
                          <th className="py-3 px-3 min-w-[150px] border-l border-[#E2E8F0] text-center">
                            المعوقات
                          </th>
                          <th className="py-3 px-2.5 w-24 text-center">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] text-sm align-top">
                        {items.map((item, idx) => (
                          <tr
                            key={item.id}
                            className="hover:bg-[#F8FAFC] transition-colors"
                          >
                            <td className="py-3 px-3.5 font-semibold text-slate-900 leading-6 border-l border-[#E2E8F0]">
                              <div className="flex items-start gap-1.5">
                                <span className="font-metric font-bold text-[#0D9488] shrink-0">
                                  {idx + 1}.
                                </span>
                                <span>{item.topic}</span>
                              </div>
                              {item.sourceTopicId && (
                                <p className="mt-1 mr-4 text-[11px] font-medium text-slate-500">
                                  مُرحّل من محضر الشهر السابق
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-3.5 text-slate-700 leading-6 border-l border-[#E2E8F0]">
                              {item.recommendations}
                            </td>
                            <td className="py-3 px-3 text-slate-800 text-center border-l border-[#E2E8F0]">
                              {item.executionOwner}
                            </td>
                            <td className="py-3 px-3 text-slate-800 text-center border-l border-[#E2E8F0]">
                              {item.followupOwner}
                            </td>
                            <td className="py-3 px-3 text-slate-800 text-center font-semibold border-l border-[#E2E8F0]">
                              {item.timeframe || 'مستمر'}
                            </td>
                            <td className="py-3 px-3 text-slate-600 leading-6 border-l border-[#E2E8F0]">
                              {item.obstacles || '—'}
                            </td>
                            <td className="py-3 px-2 text-center">
                              <div className="inline-flex items-center gap-0.5">
                                {(category === 'accomplished' ||
                                  category === 'not_accomplished') && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onMoveBetweenPreviousStatus(category, item.id)
                                    }
                                    title={
                                      category === 'accomplished'
                                        ? 'نقل إلى ما لم يتم إنجازه'
                                        : 'نقل إلى ما تم إنجازه'
                                    }
                                    className="p-1.5 text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <ArrowLeftRight className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditModal(category, item)}
                                  title="تعديل البند"
                                  className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-[#0284C7]/10 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTopic(category, item.id)}
                                  title="حذف البند"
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
          );
        })}
      </div>

      {/* Closing Monthly Recommendations List ("توصيات الاجتماع الشهري") */}
      <div className="bento-card overflow-hidden">
        <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
              <ListOrdered className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  توصيات الاجتماع الشهري (الصفحة الختامية للمحضر)
                </h3>
                <StatusBadge
                  tone="neutral"
                  label={`${monthlyRecommendations.length} توصية`}
                  withIcon={false}
                />
              </div>
              <p className="mt-1 text-xs text-slate-600">
                قائمة التوصيات المرقمة التي تظهر في نهاية المحضر فوق توقيع مقرر اللجنة واعتماد
                الإدارة.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExtractRecommendations}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0D9488] bg-[#0D9488]/10 hover:bg-[#0D9488]/15 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>استخلاص التوصيات من موضوعات الاجتماع</span>
          </button>
        </div>

        <div className="p-5 space-y-3">
          {monthlyRecommendations.length === 0 ? (
            <p className="text-xs text-slate-500">
              لا توجد توصيات ختامية مضافة بعد. يمكنك الضغط على «استخلاص التوصيات» أو كتابة
              التوصيات أدناه.
            </p>
          ) : (
            <div className="space-y-2">
              {monthlyRecommendations.map((rec, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-7 text-center font-metric text-xs font-bold text-slate-600 shrink-0">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={rec}
                    onChange={(e) => handleUpdateRecommendation(idx, e.target.value)}
                    className="flex-1 px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteRecommendation(idx)}
                    title="حذف التوصية"
                    className="p-2 text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-xl cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleAddRecommendation}
            className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-[#E2E8F0]"
          >
            <input
              type="text"
              value={newRecText}
              onChange={(e) => setNewRecText(e.target.value)}
              placeholder="اكتب توصية جديدة لإضافتها إلى توصيات الاجتماع الشهري..."
              className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إضافة توصية</span>
            </button>
          </form>
        </div>
      </div>

      {/* Add / Edit Topic Modal (Bottom Sheet on Mobile, Centered Dialog on Desktop) */}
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
              <div>
                <h3 id="topic-modal-title" className="text-base font-bold text-slate-900">
                  {modalState.editingId ? 'تعديل بند في المحضر' : 'إضافة بند جديد إلى المحضر'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  القسم: {SECTION_META[modalState.category].title}
                </p>
              </div>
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
              {!modalState.editingId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    تصنيف البند داخل المحضر
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { key: 'accomplished', label: 'ما تم إنجازه (السابق)' },
                        { key: 'not_accomplished', label: 'ما لم يتم إنجازه (السابق)' },
                        { key: 'current', label: 'موضوع الاجتماع الحالي' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setModalState({ ...modalState, category: opt.key })
                        }
                        className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors text-center cursor-pointer ${
                          modalState.category === opt.key
                            ? 'bg-[#0D9488] text-white border-[#0D9488]'
                            : 'bg-white text-slate-700 border-[#E2E8F0] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="modal-topic"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  الموضوع <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  id="modal-topic"
                  type="text"
                  required
                  value={modalState.topic}
                  onChange={(e) =>
                    setModalState({ ...modalState, topic: e.target.value })
                  }
                  placeholder="اكتب عنوان الموضوع بوضوح..."
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-rec"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  الإجراءات / التوصيات
                </label>
                <textarea
                  id="modal-rec"
                  rows={3}
                  value={modalState.recommendations}
                  onChange={(e) =>
                    setModalState({ ...modalState, recommendations: e.target.value })
                  }
                  placeholder="الإجراءات أو التوصيات المعتمدة من اللجنة حول هذا الموضوع..."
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
                    placeholder="اختر أو اكتب..."
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-follow"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    مسؤول متابعة التنفيذ
                  </label>
                  <input
                    id="modal-follow"
                    type="text"
                    list="member-suggestions-topics"
                    value={modalState.followupOwner}
                    onChange={(e) =>
                      setModalState({ ...modalState, followupOwner: e.target.value })
                    }
                    placeholder="اختر أو اكتب..."
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-timeframe"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    الإطار الزمني
                  </label>
                  <input
                    id="modal-timeframe"
                    type="text"
                    list="timeframe-presets-list"
                    value={modalState.timeframe}
                    onChange={(e) =>
                      setModalState({ ...modalState, timeframe: e.target.value })
                    }
                    placeholder="مستمر / شهر"
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                  />
                  <datalist id="timeframe-presets-list">
                    {TIMEFRAME_PRESETS.map((tf) => (
                      <option key={tf} value={tf} />
                    ))}
                  </datalist>
                </div>

                <datalist id="member-suggestions-topics">
                  {memberNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="modal-obs"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  المعوقات
                </label>
                <textarea
                  id="modal-obs"
                  rows={2}
                  value={modalState.obstacles}
                  onChange={(e) =>
                    setModalState({ ...modalState, obstacles: e.target.value })
                  }
                  placeholder="اذكر المعوقات إن وجدت أو اتركه فارغاً..."
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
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
                  {modalState.editingId ? 'حفظ التعديلات' : 'إضافة إلى الجدول'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
