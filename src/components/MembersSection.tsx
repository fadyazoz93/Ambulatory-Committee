import React, { useState } from 'react';
import { UserPlus, Trash2, Copy, Pencil, Check, X } from 'lucide-react';
import { CommitteeMember } from '../types/minutes';
import { formatMonthKeyArabic, generateId } from '../utils/months';

interface MembersSectionProps {
  members: CommitteeMember[];
  previousMonthKey: string | null;
  hasPreviousMembers: boolean;
  onChangeMembers: (members: CommitteeMember[]) => void;
  onImportFromPreviousMonth: () => void;
}

const ROLE_PRESETS = ['رئيس اللجنة', 'نائب الرئيس', 'مقرر اللجنة', 'عضو', 'عضو استشاري'];

export const MembersSection: React.FC<MembersSectionProps> = ({
  members,
  previousMonthKey,
  hasPreviousMembers,
  onChangeMembers,
  onImportFromPreviousMonth,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('عضو');
  const [department, setDepartment] = useState('');
  const [signature, setSignature] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<CommitteeMember | null>(null);

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const newMember: CommitteeMember = {
      id: generateId('mem'),
      name: trimmedName,
      role: role.trim() || 'عضو',
      department: department.trim() || '—',
      attendance: 'present',
      signature: signature.trim(),
    };
    onChangeMembers([...members, newMember]);
    setName('');
    setRole('عضو');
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
              role: editDraft.role.trim() || 'عضو',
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
    <section className="space-y-4 sm:space-y-5" aria-label="أعضاء اللجنة وكشف الحضور">
      <div className="bento-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            أعضاء اللجنة وكشف الحضور
          </h2>
          <span className="font-metric text-xs font-semibold text-[#0F766E] bg-[#0D9488]/10 px-2.5 py-0.5 rounded-full">
            {members.length} عضو
          </span>
        </div>

        {hasPreviousMembers && previousMonthKey && (
          <button
            type="button"
            onClick={onImportFromPreviousMonth}
            className="group inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Copy
              className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#0D9488] nav-icon-interactive"
              aria-hidden="true"
            />
            <span>استيراد أعضاء {formatMonthKeyArabic(previousMonthKey)}</span>
          </button>
        )}
      </div>

      {/* Add Member Form */}
      <form onSubmit={handleAddMember} className="bento-card p-5 space-y-4">
        <div className="text-sm font-bold text-slate-900">إضافة عضو جديد إلى اللجنة</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
          <div className="lg:col-span-3">
            <label htmlFor="mem-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              الاسم الكامل
            </label>
            <input
              id="mem-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: م. أحمد محمد العلي"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="mem-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
              الصفة باللجنة
            </label>
            <input
              id="mem-role"
              type="text"
              list="member-role-presets"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="عضو"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
            <datalist id="member-role-presets">
              {ROLE_PRESETS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="mem-dept" className="block text-xs font-semibold text-slate-700 mb-1.5">
              الوظيفة
            </label>
            <input
              id="mem-dept"
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="مثال: مدير التمريض / أخصائي جودة"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="mem-sig" className="block text-xs font-semibold text-slate-700 mb-1.5">
              التوقيع (اختياري)
            </label>
            <input
              id="mem-sig"
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="يُترك فارغاً للتوقيع اليدوي"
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

      {/* Members List: Mobile Touch Cards + Desktop Table */}
      <div className="bento-card overflow-hidden">
        {members.length === 0 ? (
          <div className="p-8 sm:p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              لم يتم تسجيل أعضاء للجنة في هذا المحضر بعد
            </p>
            <p className="mt-1 text-xs text-slate-500">
              أضف أعضاء اللجنة من النموذج أعلاه أو استورد قائمة الشهر السابق.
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
                        placeholder="الاسم الكامل"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0D9488]"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={editDraft.role}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, role: e.target.value })
                          }
                          placeholder="الصفة"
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
                      </div>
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
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 pr-5">
                          <span className="font-semibold text-slate-700">{member.role}</span>
                          <span aria-hidden="true">·</span>
                          <span>{member.department}</span>
                        </div>
                        {member.signature && (
                          <div className="mt-1.5 pr-5 text-xs text-slate-500">
                            التوقيع: <span className="font-semibold text-slate-800">{member.signature}</span>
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

            {/* Desktop Full Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4 w-12 text-center">م</th>
                    <th className="py-3.5 px-4">الاسم</th>
                    <th className="py-3.5 px-4">الصفة</th>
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
                              value={editDraft.role}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, role: e.target.value })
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
                        <td className="py-3 px-4 text-slate-700">{member.role}</td>
                        <td className="py-3 px-4 text-slate-600">{member.department}</td>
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
