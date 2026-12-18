import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  Committee,
  MeetingInvitation,
  MonthlyMinute,
  PreviousMonthCandidate,
} from '../types/minutes';
import {
  calculateScheduledMeetingDate,
  formatArabicDate,
  formatMeetingNumberArabic,
  formatSlashDate,
  getArabicMonthNameOnly,
  getArabicWeekday,
  getDefaultExtraAgendaItems,
} from '../utils/months';
import { AgendaSheetTable } from './AgendaSheetTable';
import { PreviousMonthReview } from './PreviousMonthReview';

interface InvitationSectionProps {
  committee: Committee;
  minute: MonthlyMinute;
  previousMinute: MonthlyMinute | null;
  isExactPreviousMonth: boolean;
  previousCandidates: PreviousMonthCandidate[];
  onChangeInvitation: (updated: MeetingInvitation) => void;
  onClassifyCandidate: (
    candidate: PreviousMonthCandidate,
    target: 'accomplished' | 'not_accomplished' | 'skipped' | 'pending',
    overrides?: { recommendations?: string; obstacles?: string },
  ) => void;
  onQuickAddCurrentTopic: (topicTitle: string) => void;
  onSelectMonth: (monthKey: string) => void;
}

export const InvitationSection: React.FC<InvitationSectionProps> = ({
  committee,
  minute,
  previousMinute,
  isExactPreviousMonth,
  previousCandidates,
  onChangeInvitation,
  onClassifyCandidate,
  onQuickAddCurrentTopic,
  onSelectMonth,
}) => {
  const { invitation, monthKey } = minute;
  const [quickTopicTitle, setQuickTopicTitle] = useState('');
  const [newExtraAgenda, setNewExtraAgenda] = useState('');

  const autoMeetingNumber = formatMeetingNumberArabic(monthKey);
  const scheduledDate = calculateScheduledMeetingDate(
    monthKey,
    committee.settings?.meetingWeekday,
    committee.settings?.meetingWeekOrdinal,
  );
  const monthNameOnly = getArabicMonthNameOnly(monthKey);
  const weekday = getArabicWeekday(invitation.date);
  const formattedDate = formatArabicDate(invitation.date);

  const extraAgendaItems =
    Array.isArray(invitation.extraAgendaItems) && invitation.extraAgendaItems.length > 0
      ? invitation.extraAgendaItems
      : getDefaultExtraAgendaItems(monthKey);

  const updateField = <K extends keyof MeetingInvitation>(
    key: K,
    value: MeetingInvitation[K],
  ) => {
    onChangeInvitation({
      ...invitation,
      [key]: value,
    });
  };

  const handleUpdateExtraItem = (index: number, value: string) => {
    const next = [...extraAgendaItems];
    next[index] = value;
    updateField('extraAgendaItems', next);
  };

  const handleRemoveExtraItem = (index: number) => {
    const next = extraAgendaItems.filter((_, i) => i !== index);
    updateField('extraAgendaItems', next);
  };

  const handleAddExtraItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newExtraAgenda.trim();
    if (!trimmed) return;
    updateField('extraAgendaItems', [...extraAgendaItems, trimmed]);
    setNewExtraAgenda('');
  };

  const handleResetDefaultExtraItems = () => {
    updateField('extraAgendaItems', getDefaultExtraAgendaItems(monthKey));
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTopicTitle.trim();
    if (!trimmed) return;
    onQuickAddCurrentTopic(trimmed);
    setQuickTopicTitle('');
  };

  return (
    <section className="space-y-4 sm:space-y-5" aria-label="الدعوة وجدول أعمال اللجنة">
      {/* Live Official Agenda Table matching the user's exact reference layout */}
      <div className="bento-card p-4 sm:p-6">
        <div className="overflow-x-auto">
          <AgendaSheetTable
            committee={committee}
            minute={minute}
            previousMonthKey={previousMinute?.monthKey}
            showSelectedSubItems={true}
          />
        </div>
      </div>

      {/* Interactive Previous-Month Topics Selection (Feeds items 1 & 2 automatically) */}
      <PreviousMonthReview
        currentMonthKey={monthKey}
        previousMinute={previousMinute}
        isExactPreviousMonth={isExactPreviousMonth}
        candidates={previousCandidates}
        onClassifyCandidate={onClassifyCandidate}
        onSelectMonth={onSelectMonth}
      />

      {/* Editable Agenda Fields: Meeting Number, Date, Time, Location, Agenda Items */}
      <div className="bento-card p-4 sm:p-6 space-y-6">
        <div className="text-sm font-bold text-slate-900 pb-3 border-b border-[#E2E8F0]">
          تعديل بيانات الدعوة وجدول الأعمال
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="inv-number" className="text-xs font-semibold text-slate-700">
                رقم الاجتماع
              </label>
              {invitation.meetingNumber !== autoMeetingNumber && (
                <button
                  type="button"
                  onClick={() => updateField('meetingNumber', autoMeetingNumber)}
                  className="text-[11px] font-semibold text-[#0D9488] hover:underline cursor-pointer"
                >
                  تلقائي ({autoMeetingNumber})
                </button>
              )}
            </div>
            <input
              id="inv-number"
              type="text"
              value={invitation.meetingNumber}
              onChange={(e) => updateField('meetingNumber', e.target.value)}
              placeholder={autoMeetingNumber}
              className="w-full px-3 py-2 text-sm font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="inv-date" className="text-xs font-semibold text-slate-700">
                التاريخ
              </label>
              {scheduledDate && invitation.date !== scheduledDate && (
                <button
                  type="button"
                  onClick={() => updateField('date', scheduledDate)}
                  className="text-[11px] font-semibold text-[#0D9488] hover:underline cursor-pointer font-metric"
                >
                  تلقائي ({formatSlashDate(scheduledDate)})
                </button>
              )}
            </div>
            <input
              id="inv-date"
              type="date"
              value={invitation.date}
              onChange={(e) => updateField('date', e.target.value)}
              className="w-full px-3 py-2 text-sm font-metric text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
            {invitation.date && (
              <p className="mt-1 text-[11px] text-slate-500">
                {weekday ? `${weekday} · ` : ''}
                {formattedDate}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="inv-time-text"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              الوقت
            </label>
            <input
              id="inv-time-text"
              type="text"
              value={invitation.timeText ?? ''}
              onChange={(e) => updateField('timeText', e.target.value)}
              placeholder="الساعة العاشرة صباحاً"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div>
            <label
              htmlFor="inv-location"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              المكان
            </label>
            <input
              id="inv-location"
              type="text"
              value={invitation.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="قاعة الاجتماعات"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>
        </div>

        {/* Quick Add Current Month Topic (Item 3) */}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">
            إضافة موضوع جديد ضمن البند (3. موضوعات اجتماع شهر {monthNameOnly})
          </div>
          <form onSubmit={handleQuickAddSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={quickTopicTitle}
              onChange={(e) => setQuickTopicTitle(e.target.value)}
              placeholder="اكتب موضوعاً جديداً ليُضاف في جدول الأعمال وفي جدول موضوعات الاجتماع الحالي..."
              className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إضافة موضوع للاجتماع</span>
            </button>
          </form>
        </div>

        {/* Editable Extra Standard Agenda Items (Items 4, 5, 6...) */}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                البنود الإضافية الثابتة في جدول الأعمال (بنود 4، 5، 6...)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                مثل مناقشة مؤشرات الأداء ومناقشة التقرير الشهري وما يستجد من أعمال.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaultExtraItems}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#0D9488] cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>استعادة البنود الافتراضية للشهر</span>
            </button>
          </div>

          <div className="space-y-2">
            {extraAgendaItems.map((itemText, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-7 text-center font-metric text-xs font-bold text-slate-500 shrink-0">
                  {idx + 4}.
                </span>
                <input
                  type="text"
                  value={itemText}
                  onChange={(e) => handleUpdateExtraItem(idx, e.target.value)}
                  className="flex-1 px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveExtraItem(idx)}
                  title="حذف البند"
                  className="p-2 text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/50 rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddExtraItem} className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              type="text"
              value={newExtraAgenda}
              onChange={(e) => setNewExtraAgenda(e.target.value)}
              placeholder="إضافة بند إضافي جديد في جدول الأعمال..."
              className="flex-1 px-3.5 py-2 text-xs text-slate-900 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:border-[#0D9488]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold text-[#0D9488] bg-[#0D9488]/10 hover:bg-[#0D9488]/15 rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إضافة بند</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
