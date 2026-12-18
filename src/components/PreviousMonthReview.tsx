import React, { useState } from 'react';
import {
  XCircle,
  RotateCcw,
  CalendarClock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { MonthlyMinute, PreviousMonthCandidate } from '../types/minutes';
import { formatMonthKeyArabic, getPreviousMonthKey } from '../utils/months';
import { AnimatedStatusCheck, StatusBadge } from './MedicalIcons';

interface PreviousMonthReviewProps {
  currentMonthKey: string;
  previousMinute: MonthlyMinute | null;
  isExactPreviousMonth: boolean;
  candidates: PreviousMonthCandidate[];
  onClassifyCandidate: (
    candidate: PreviousMonthCandidate,
    target: 'accomplished' | 'not_accomplished' | 'skipped' | 'pending',
    overrides?: { recommendations?: string; obstacles?: string },
  ) => void;
  onSelectMonth: (monthKey: string) => void;
}

export const PreviousMonthReview: React.FC<PreviousMonthReviewProps> = ({
  currentMonthKey,
  previousMinute,
  isExactPreviousMonth,
  candidates,
  onClassifyCandidate,
  onSelectMonth,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<
    Record<string, { recommendations: string; obstacles: string }>
  >({});

  const expectedPrevKey = getPreviousMonthKey(currentMonthKey);
  const expectedPrevLabel = formatMonthKeyArabic(expectedPrevKey);

  const pendingCount = candidates.filter((c) => c.decision === 'pending').length;
  const accomplishedCount = candidates.filter((c) => c.decision === 'accomplished').length;
  const notAccomplishedCount = candidates.filter(
    (c) => c.decision === 'not_accomplished',
  ).length;

  const getDraft = (candidate: PreviousMonthCandidate) => {
    return (
      noteDrafts[candidate.sourceTopic.id] || {
        recommendations: candidate.sourceTopic.recommendations,
        obstacles: candidate.sourceTopic.obstacles,
      }
    );
  };

  const updateDraft = (
    topicId: string,
    field: 'recommendations' | 'obstacles',
    value: string,
    fallback: { recommendations: string; obstacles: string },
  ) => {
    setNoteDrafts((prev) => ({
      ...prev,
      [topicId]: {
        ...(prev[topicId] || fallback),
        [field]: value,
      },
    }));
  };

  if (!previousMinute) {
    return (
      <div id="previous-month-review" className="bento-card p-6 text-center">
        <div className="w-11 h-11 rounded-2xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center mx-auto">
          <CalendarClock className="w-5 h-5" aria-hidden="true" />
        </div>
        <h3 className="mt-3 text-sm font-bold text-slate-900">
          لا يوجد محضر سابق مسجل لشهر {expectedPrevLabel}
        </h3>
        <p className="mt-1 text-xs text-slate-600 leading-5 max-w-lg mx-auto">
          عند تسجيل موضوعات في محضر شهر سابق، ستظهر هنا تلقائياً لتحديد ما تم إنجازه وما لم
          يتم إنجازه وإدراجه مباشرة في الدعوة وجداول المحضر.
        </p>
        <div className="mt-4">
          <button
            type="button"
            onClick={() => onSelectMonth(expectedPrevKey)}
            className="px-4 py-2 text-xs font-semibold text-[#0D9488] bg-[#0D9488]/10 hover:bg-[#0D9488]/15 rounded-xl transition-colors cursor-pointer"
          >
            إنشاء محضر {expectedPrevLabel} أولاً
          </button>
        </div>
      </div>
    );
  }

  const prevLabel = formatMonthKeyArabic(previousMinute.monthKey);

  return (
    <div id="previous-month-review" className="bento-card overflow-hidden">
      <div className="px-4 sm:px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-900 leading-snug">
            قائمة موضوعات الاجتماع السابق ({prevLabel}) — حدّد حالة كل بند لإدراجه في الدعوة والمحضر
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-metric">
            <span>
              {isExactPreviousMonth
                ? `الشهر السابق مباشرة (${prevLabel})`
                : `آخر محضر سابق متاح (${prevLabel})`}
            </span>
            <span aria-hidden="true">·</span>
            <span>الإجمالي: {candidates.length}</span>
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

        <button
          type="button"
          onClick={() => onSelectMonth(previousMinute.monthKey)}
          className="w-full sm:w-auto min-h-[40px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          فتح محضر {prevLabel}
        </button>
      </div>

      {candidates.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-600">
          لا توجد موضوعات مسجلة في محضر {prevLabel} لترحيلها.
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0]">
          {candidates.map((candidate, index) => {
            const { sourceTopic, origin, decision } = candidate;
            const isExpanded = expandedId === sourceTopic.id;
            const draft = getDraft(candidate);

            const rowSurface =
              decision === 'accomplished'
                ? 'bg-[#DCFCE7]/25'
                : decision === 'not_accomplished'
                  ? 'bg-[#FEE2E2]/25'
                  : 'bg-white';

            return (
              <div
                key={sourceTopic.id}
                className={`p-4 sm:px-5 transition-colors duration-200 ${rowSurface}`}
              >
                <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-metric font-bold text-slate-700">
                        {index + 1}.
                      </span>
                      <span>
                        {origin === 'current'
                          ? `موضوع اجتماع ${prevLabel}`
                          : `مُرحّل غير منجز من ${prevLabel}`}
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

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        <strong className="font-semibold text-slate-500">التنفيذ:</strong>{' '}
                        {sourceTopic.executionOwner || '—'}
                      </span>
                      <span>
                        <strong className="font-semibold text-slate-500">المتابعة:</strong>{' '}
                        {sourceTopic.followupOwner || '—'}
                      </span>
                      {sourceTopic.obstacles && (
                        <span>
                          <strong className="font-semibold text-slate-500">المعوقات:</strong>{' '}
                          {sourceTopic.obstacles}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Selection Controls with Animated Checkmark */}
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full xl:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onClassifyCandidate(candidate, 'accomplished', {
                          recommendations: draft.recommendations,
                          obstacles:
                            noteDrafts[sourceTopic.id]?.obstacles ??
                            'لا توجد معوقات (تم التنفيذ)',
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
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
                      onClick={() =>
                        onClassifyCandidate(candidate, 'not_accomplished', {
                          recommendations: draft.recommendations,
                          obstacles: draft.obstacles,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                        decision === 'not_accomplished'
                          ? 'bg-[#EF4444] text-white border-[#EF4444] shadow-[0_1px_3px_rgba(239,68,68,0.28)]'
                          : 'bg-white text-[#B91C1C] border-[#EF4444]/35 hover:bg-[#FEE2E2]/50'
                      }`}
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>لم يتم الإنجاز</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : sourceTopic.id)}
                      className={`inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] hover:border-slate-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        decision === 'pending' ? 'col-span-2 sm:col-span-1' : ''
                      }`}
                    >
                      <span>تعديل الملاحظات</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>

                    {decision !== 'pending' && (
                      <button
                        type="button"
                        onClick={() => onClassifyCandidate(candidate, 'pending')}
                        title="إلغاء التحديد"
                        className="inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-0 px-2.5 py-2 text-xs font-medium text-slate-600 bg-white sm:bg-transparent border border-[#E2E8F0] sm:border-transparent hover:text-[#EF4444] hover:bg-[#FEE2E2]/50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إلغاء</span>
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        تحديث التوصية / الإجراءات
                      </label>
                      <textarea
                        rows={2}
                        value={draft.recommendations}
                        onChange={(e) =>
                          updateDraft(
                            sourceTopic.id,
                            'recommendations',
                            e.target.value,
                            draft,
                          )
                        }
                        className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        تحديث المعوقات
                      </label>
                      <textarea
                        rows={2}
                        value={draft.obstacles}
                        onChange={(e) =>
                          updateDraft(sourceTopic.id, 'obstacles', e.target.value, draft)
                        }
                        className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                      />
                    </div>
                    <div className="md:col-span-2 grid grid-cols-1 sm:flex sm:flex-wrap items-center sm:justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClassifyCandidate(candidate, 'accomplished', draft);
                          setExpandedId(null);
                        }}
                        className="min-h-[42px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl cursor-pointer transition-colors"
                      >
                        حفظ كـ «تم الإنجاز»
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClassifyCandidate(candidate, 'not_accomplished', draft);
                          setExpandedId(null);
                        }}
                        className="min-h-[42px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold text-white bg-[#EF4444] hover:bg-red-600 rounded-xl cursor-pointer transition-colors"
                      >
                        حفظ كـ «لم يتم الإنجاز»
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
