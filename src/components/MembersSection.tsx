import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Trash2,
  Copy,
  Pencil,
  Check,
  X,
  Calendar,
  Loader2,
} from 'lucide-react';
import {
  Committee,
  CommitteeMember,
  MeetingInvitation,
  MinuteSummary,
  MonthlyMinute,
} from '../types/minutes';
import {
  calculateScheduledMeetingDate,
  formatArabicDate,
  formatMeetingNumberArabic,
  formatMonthKeyArabic,
  formatSlashDate,
  generateId,
  getArabicWeekday,
} from '../utils/months';

interface MembersSectionProps {
  committee: Committee;
  minute: MonthlyMinute;
  previousMonthKey: string | null;
  availableMonthSummaries: MinuteSummary[];
  onChangeInvitation: (updated: MeetingInvitation) => void;
  onChangeMembers: (members: CommitteeMember[]) => void;
  onImportMembersFromMonth: (
    sourceMonthKey: string,
    mode: 'replace' | 'merge',
  ) => Promise<void> | void;
}

export const MembersSection: React.FC<MembersSectionProps> = ({
  committee,
  minute,
  previousMonthKey,
  availableMonthSummaries,
  onChangeInvitation,
  onChangeMembers,
  onImportMembersFromMonth,
}) => {
  const { invitation, members, monthKey } = minute;

  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [signature, setSignature] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<CommitteeMember | null>(null);

  const importableMonths = useMemo(
    () =>
      availableMonthSummaries.filter(
        (s) => s.monthKey !== monthKey && s.membersCount > 0,
      ),
    [availableMonthSummaries, monthKey],
  );

  const defaultImportMonth = useMemo(() => {
    if (
      previousMonthKey &&
      importableMonths.some((s) => s.monthKey === previousMonthKey)
    ) {
      return previousMonthKey;
    }
    return importableMonths[0]?.monthKey ?? '';
  }, [importableMonths, previousMonthKey]);

  const [selectedImportMonth, setSelectedImportMonth] = useState(defaultImportMonth);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (!importableMonths.some((s) => s.monthKey === selectedImportMonth)) {
      setSelectedImportMonth(defaultImportMonth);
    }
  }, [defaultImportMonth, importableMonths, selectedImportMonth]);

  const handleTriggerImport = async () => {
    if (!selectedImportMonth || isImporting) return;
    setIsImporting(true);
    try {
      await onImportMembersFromMonth(
        selectedImportMonth,
        members.length > 0 ? importMode : 'replace',
      );
    } finally {
      setIsImporting(false);
    }
  };

  const autoMeetingNumber = formatMeetingNumberArabic(monthKey);
  const scheduledDate = calculateScheduledMeetingDate(
    monthKey,
    committee.settings?.meetingWeekday,
    committee.settings?.meetingWeekOrdinal,
  );
  const weekday = getArabicWeekday(invitation.date);
  const formattedDate = formatArabicDate(invitation.date);
  const slashDate = formatSlashDate(invitation.date);

  const updateInvitationField = <K extends keyof MeetingInvitation>(
    key: K,
    value: MeetingInvitation[K],
  ) => {
    onChangeInvitation({
      ...invitation,
      [key]: value,
    });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const newMember: CommitteeMember = {
      id: generateId('mem'),
      name: trimmedName,
      role: 'عضو',
      department: department.trim() || '—',
      attendance: 'present',
      signature: signature.trim(),
    };
    onChangeMembers([...members, newMember]);
    setName('');
    setDepartment('');
    setSignature('');
  };

  const handleDelete = (id: string) => {
    onChangeMembers(members.filter((m) => m.id !== id));
  };

  const startEdit = (member: CommitteeMember) => {
    setEditingId(member.id);
    setEditDraft({ ...member });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft(null);
  };

  const saveEdit = () => {
    if (!editDraft || !editDraft.name.trim()) return;
    onChangeMembers(
      members.map((m) =>
        m.id === editDraft.id
          ? {
              ...editDraft,
              name: editDraft.name.trim(),
              department: editDraft.department.trim() || '—',
              signature: editDraft.signature?.trim() || '',
            }
          : m,
      ),
    );
    setEditingId(null);
    setEditDraft(null);
  };

  return (
    <section
      className="space-y-4 sm:space-y-5"
      aria-label="بيانات الاجتماع وأعضاء اللجنة"
    >
      {/* Compact Meeting Info (Meeting Number & Date) matching the single-page official minute */}
      <div className="bento-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              بيانات الاجتماع — {committee.name}
            </h2>
          </div>
          <span className="font-metric text-xs font-semibold text-slate-500">
            {formatMonthKeyArabic(monthKey)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="meeting-number-input"
                className="text-xs font-semibold text-slate-700"
              >
                رقم الاجتماع
              </label>
              {invitation.meetingNumber !== autoMeetingNumber && (
                <button
                  type="button"
                  onClick={() =>
                    updateInvitationField('meetingNumber', autoMeetingNumber)
                  }
                  className="text-[11px] font-semibold text-[#0D9488] hover:underline cursor-pointer"
                >
                  تلقائي ({autoMeetingNumber})
                </button>
              )}
            </div>
            <input
              id="meeting-number-input"
              type="text"
              value={invitation.meetingNumber}
              onChange={(e) =>
                updateInvitationField('meetingNumber', e.target.value)
              }
              placeholder={autoMeetingNumber}
              className="w-full px-3 py-2 text-sm font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="meeting-date-input"
                className="text-xs font-semibold text-slate-700"
              >
                تاريخ الاجتماع
              </label>
              {scheduledDate && invitation.date !== scheduledDate && (
                <button
                  type="button"
                  onClick={() => updateInvitationField('date', scheduledDate)}
                  className="text-[11px] font-semibold text-[#0D9488] hover:underline cursor-pointer font-metric"
                >
                  تلقائي ({formatSlashDate(scheduledDate)})
                </button>
              )}
            </div>
            <input
              id="meeting-date-input"
              type="date"
              value={invitation.date}
              onChange={(e) => updateInvitationField('date', e.target.value)}
              className="w-full px-3 py-2 text-sm font-metric text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
            {invitation.date && (
              <p className="mt-1 text-[11px] text-slate-500">
                {weekday ? `${weekday} · ` : ''}
                {formattedDate}
              </p>
            )}
          </div>
        </div>

        {/* Live Opening Line Preview */}
        <p className="px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 leading-6">
          انه في يوم {weekday || '..........'} الموافق{' '}
          <span dir="ltr" className="inline-block font-mono-num text-slate-900">
            {slashDate}
          </span>{' '}
          م تم انعقاد اجتماع {committee.name} بحضور السادة الاعضاء الاتى ذكرهم :
        </p>
      </div>

      {/* Members Header & Import From Any Month */}
      <div className="bento-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            أعضاء اللجنة الحاضرون (الاسم · الوظيفة · التوقيع)
          </h2>
          <span className="font-metric text-xs font-semibold text-[#0F766E] bg-[#0D9488]/10 px-2.5 py-0.5 rounded-full">
            {members.length} عضو
          </span>
        </div>

        {importableMonths.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="import-members-month" className="sr-only">
              اختر الشهر للاستيراد منه
            </label>
            <select
              id="import-members-month"
              value={selectedImportMonth}
              onChange={(e) => setSelectedImportMonth(e.target.value)}
              disabled={isImporting}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-800 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] cursor-pointer"
            >
              {importableMonths.map((item) => (
                <option key={item.id} value={item.monthKey}>
                  {formatMonthKeyArabic(item.monthKey)} ({item.membersCount} عضو)
                </option>
              ))}
            </select>

            {members.length > 0 && (
              <select
                aria-label="طريقة الاستيراد"
                value={importMode}
                onChange={(e) =>
                  setImportMode(e.target.value as 'replace' | 'merge')
                }
                disabled={isImporting}
                className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488] cursor-pointer"
              >
                <option value="replace">استبدال القائمة</option>
                <option value="merge">دمج بدون تكرار</option>
              </select>
            )}

            <button
              type="button"
              onClick={() => void handleTriggerImport()}
              disabled={!selectedImportMonth || isImporting}
              className="group inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isImporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D9488]" aria-hidden="true" />
              ) : (
                <Copy
                  className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#0D9488] nav-icon-interactive"
                  aria-hidden="true"
                />
              )}
              <span>{isImporting ? 'جارٍ الاستيراد...' : 'استيراد الأعضاء'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Add Member Form (3 columns matching the Word attendees table) */}
      <form onSubmit={handleAddMember} className="bento-card p-5 space-y-4">
        <div className="text-sm font-bold text-slate-900">إضافة عضو إلى جدول الحضور</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
          <div className="lg:col-span-4">
            <label
              htmlFor="mem-name"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              الاسم
            </label>
            <input
              id="mem-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: د/ عمرو فتحي احمد"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="mem-dept"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              الوظيفة
            </label>
            <input
              id="mem-dept"
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="مثال: المدير الطبي / مشرف التمريض"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="mem-sig"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              التوقيع (اختياري)
            </label>
            <input
              id="mem-sig"
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="للتوقيع اليدوي"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="lg:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer h-[38px]"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة عضو</span>
            </button>
          </div>
        </div>
      </form>

      {/* Members List: Mobile Touch Cards + Desktop 3-Column Table */}
      <div className="bento-card overflow-hidden">
        {members.length === 0 ? (
          <div className="p-8 sm:p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              لم يتم تسجيل أعضاء للجنة في هذا المحضر بعد
            </p>
            <p className="mt-1 text-xs text-slate-500">
              أضف أعضاء اللجنة من النموذج أعلاه أو استورد قائمة الأعضاء من أي شهر آخر.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#E2E8F0]">
              {members.map((member, index) => {
                const isEditing = editingId === member.id && editDraft !== null;
                if (isEditing && editDraft) {
                  return (
                    <div key={member.id} className="p-4 bg-[#0D9488]/[0.05] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0D9488]">
                          تعديل بيانات العضو #{index + 1}
                        </span>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D9488] rounded-lg cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>حفظ</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={editDraft.name}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, name: e.target.value })
                        }
                        placeholder="الاسم"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                      />
                      <input
                        type="text"
                        value={editDraft.department}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, department: e.target.value })
                        }
                        placeholder="الوظيفة"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                      />
                      <input
                        type="text"
                        value={editDraft.signature || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, signature: e.target.value })
                        }
                        placeholder="التوقيع (اختياري)"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                      />
                    </div>
                  );
                }

                return (
                  <div key={member.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-metric text-xs font-bold text-[#0D9488] shrink-0">
                            {index + 1}.
                          </span>
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {member.name}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-600 pr-5">
                          {member.department}
                        </div>
                        {member.signature && (
                          <div className="mt-1 pr-5 text-xs text-slate-500">
                            التوقيع:{' '}
                            <span className="font-semibold text-slate-800">
                              {member.signature}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(member)}
                          title="تعديل العضو"
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-xl transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(member.id)}
                          title="حذف العضو"
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-xl transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop 3-Column Table (الاسم | الوظيفة | التوقيع) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4 w-12 text-center">م</th>
                    <th className="py-3.5 px-4">الاسم</th>
                    <th className="py-3.5 px-4">الوظيفة</th>
                    <th className="py-3.5 px-4 w-48 text-center">التوقيع</th>
                    <th className="py-3.5 px-4 w-24 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {members.map((member, index) => {
                    const isEditing = editingId === member.id && editDraft !== null;
                    if (isEditing && editDraft) {
                      return (
                        <tr key={member.id} className="bg-[#0D9488]/[0.05]">
                          <td className="py-2.5 px-4 text-center font-metric text-xs text-slate-500">
                            {index + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={editDraft.name}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, name: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0D9488]"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={editDraft.department}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, department: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0D9488]"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={editDraft.signature || ''}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, signature: e.target.value })
                              }
                              placeholder="التوقيع"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-lg text-center focus:outline-none focus:border-[#0D9488]"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={saveEdit}
                                title="حفظ التعديل"
                                className="p-1.5 text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                title="إلغاء"
                                className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr
                        key={member.id}
                        className="hover:bg-[#F8FAFC] transition-colors"
                      >
                        <td className="py-3 px-4 text-center font-metric text-xs text-slate-500">
                          {index + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {member.name}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{member.department}</td>
                        <td className="py-3 px-4 text-center">
                          {member.signature ? (
                            <span className="text-sm font-medium text-slate-800">
                              {member.signature}
                            </span>
                          ) : (
                            <span
                              className="inline-block w-32 border-b border-dashed border-slate-300 align-middle"
                              aria-label="مساحة التوقيع"
                            />
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(member)}
                              title="تعديل العضو"
                              className="p-1.5 text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10 rounded-lg transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(member.id)}
                              title="حذف العضو"
                              className="p-1.5 text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
