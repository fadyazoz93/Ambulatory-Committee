import React, { useState } from 'react';
import {
  Image as ImageIcon,
  X,
  CheckCircle2,
  RefreshCw,
  FileSignature,
  LayoutTemplate,
  Info,
  BarChart3,
  Plus,
  Trash2,
} from 'lucide-react';
import { Committee, CommitteeSettings, KpiTemplate } from '../types/minutes';
import { DriveImage, extractGoogleDriveFileId } from '../utils/driveImage';
import { generateId } from '../utils/months';

interface SettingsSectionProps {
  committee: Committee;
  settings: CommitteeSettings;
  memberNames: string[];
  onChangeSettings: (updated: CommitteeSettings) => void;
  onApplyNamesToCurrentMinute: () => void;
}

interface DriveUrlFieldProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  previewAlt: string;
  previewHeightClass?: string;
  onChange: (val: string) => void;
}

const DriveUrlField: React.FC<DriveUrlFieldProps> = ({
  id,
  label,
  placeholder,
  value,
  previewAlt,
  previewHeightClass = 'h-16',
  onChange,
}) => {
  const trimmed = value.trim();
  const driveId = trimmed ? extractGoogleDriveFileId(trimmed) : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
          {label}
        </label>
        {trimmed && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#EF4444] cursor-pointer transition-colors"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            <span>مسح الرابط</span>
          </button>
        )}
      </div>

      <input
        id={id}
        type="url"
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] text-left placeholder:text-slate-400"
      />

      {trimmed && (
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <div className="text-[11px] text-slate-500">
            {driveId ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#047857] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#10B981]" aria-hidden="true" />
                <span>تم التعرف على رابط جوجل درايف</span>
              </span>
            ) : (
              <span>رابط صورة مباشر</span>
            )}
          </div>
        </div>
      )}

      {trimmed && (
        <div className="flex items-center justify-center min-h-[76px] p-2.5 bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl">
          <DriveImage
            url={trimmed}
            alt={previewAlt}
            className={`${previewHeightClass} w-auto max-w-full object-contain`}
            showErrorHint
          />
        </div>
      )}
    </div>
  );
};

export const SettingsSection: React.FC<SettingsSectionProps> = ({
  committee,
  settings,
  memberNames,
  onChangeSettings,
  onApplyNamesToCurrentMinute,
}) => {
  const [newKpiName, setNewKpiName] = useState('');

  const updateField = <K extends keyof CommitteeSettings>(
    field: K,
    value: CommitteeSettings[K],
  ) => {
    onChangeSettings({
      ...settings,
      [field]: value,
    });
  };

  const kpiTemplates: KpiTemplate[] = settings.kpiTemplates ?? [];

  const handleAddKpiTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKpiName.trim();
    if (!trimmed) return;
    updateField('kpiTemplates', [
      ...kpiTemplates,
      { id: generateId('kpi'), name: trimmed },
    ]);
    setNewKpiName('');
  };

  const handleRenameKpiTemplate = (id: string, name: string) => {
    updateField(
      'kpiTemplates',
      kpiTemplates.map((k) => (k.id === id ? { ...k, name } : k)),
    );
  };

  const handleDeleteKpiTemplate = (id: string) => {
    updateField(
      'kpiTemplates',
      kpiTemplates.filter((k) => k.id !== id),
    );
  };

  const hasRightLogo = settings.rightLogoUrl.trim().length > 0;
  const hasLeftLogo = settings.leftLogoUrl.trim().length > 0;

  return (
    <section
      className="space-y-4 sm:space-y-5"
      aria-label="إعدادات الترويسة والشعارات والتوقيعات"
    >
      {/* Section Header */}
      <div className="bento-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            إعدادات الترويسة والشعارات والتوقيعات — {committee.name}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            تُحفظ التعديلات تلقائياً وتنعكس مباشرة على صفحة المحضر الرسمي والطباعة.
          </p>
        </div>

        <button
          type="button"
          onClick={onApplyNamesToCurrentMinute}
          className="group inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-0 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.22)]"
        >
          <RefreshCw className="w-3.5 h-3.5 nav-icon-interactive" aria-hidden="true" />
          <span>تطبيق الأسماء على المحضر الحالي</span>
        </button>
      </div>

      {/* Live Preview matching the Frameless Official Minute */}
      <div className="bento-card p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <LayoutTemplate className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
            <span>معاينة حية للترويسة والتوقيعات كما ستظهر في المحضر</span>
          </h3>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
            {/* Header Preview */}
            <div className="grid grid-cols-[minmax(76px,auto)_1fr_minmax(76px,auto)] sm:grid-cols-[minmax(110px,auto)_1fr_minmax(110px,auto)] items-center gap-3 sm:gap-4 min-h-[68px]">
              <div className="flex justify-start shrink-0">
                {hasRightLogo ? (
                  <DriveImage
                    url={settings.rightLogoUrl}
                    alt="الشعار الأيمن"
                    className="h-14 sm:h-[72px] w-auto max-w-[140px] sm:max-w-[160px] object-contain"
                    showErrorHint
                  />
                ) : (
                  <div className="h-12 w-16 border border-dashed border-slate-300 bg-slate-50 rounded-lg flex flex-col items-center justify-center text-[9px] text-slate-400">
                    <ImageIcon className="w-3.5 h-3.5 mb-0.5" aria-hidden="true" />
                    <span>لوجو</span>
                  </div>
                )}
              </div>

              <div className="min-w-0 text-center space-y-1">
                <div className="whitespace-pre-line text-base sm:text-xl font-extrabold text-black leading-snug">
                  {settings.headerLines.trim() ||
                    'أدخل نص الترويسة (Header) ليظهر هنا أعلى المحضر'}
                </div>
                <div className="pt-0.5 text-sm font-bold text-black">
                  {committee.name}
                </div>
              </div>

              <div className="flex justify-end shrink-0">
                {hasLeftLogo ? (
                  <DriveImage
                    url={settings.leftLogoUrl}
                    alt="الشعار الأيسر"
                    className="h-14 sm:h-[72px] w-auto max-w-[140px] sm:max-w-[160px] object-contain"
                    showErrorHint
                  />
                ) : (
                  <div className="h-12 w-16 border border-dashed border-slate-300 bg-slate-50 rounded-lg flex flex-col items-center justify-center text-[9px] text-slate-400">
                    <ImageIcon className="w-3.5 h-3.5 mb-0.5" aria-hidden="true" />
                    <span>لوجو</span>
                  </div>
                )}
              </div>
            </div>

            {/* 2 Closing Signatures Preview (Right: Secretary, Left: يعتمد + Approver) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200 text-center text-black">
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400">
                  أسفل المحضر (يمين)
                </div>
                <div className="text-sm font-bold">
                  {settings.secretaryTitle || 'مقرر اللجنة'}
                </div>
                {settings.secretarySignatureUrl.trim() ? (
                  <div className="py-1 flex justify-center">
                    <DriveImage
                      url={settings.secretarySignatureUrl}
                      alt="توقيع مقرر اللجنة"
                      className="h-10 max-w-[140px] object-contain"
                      showErrorHint
                    />
                  </div>
                ) : settings.secretarySignatureText.trim() ? (
                  <div className="py-1 text-xs font-semibold italic text-slate-700">
                    {settings.secretarySignatureText}
                  </div>
                ) : null}
                {settings.secretaryName && (
                  <div className="text-sm font-bold">{settings.secretaryName}</div>
                )}
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400">
                  أسفل المحضر (يسار)
                </div>
                <div className="text-sm font-bold">يعتمد</div>
                <div className="text-sm font-bold">
                  {settings.approverTitle || 'مدير المركز'}
                </div>
                {settings.approverSignatureUrl.trim() ? (
                  <div className="py-1 flex justify-center">
                    <DriveImage
                      url={settings.approverSignatureUrl}
                      alt="توقيع جهة الاعتماد"
                      className="h-10 max-w-[140px] object-contain"
                      showErrorHint
                    />
                  </div>
                ) : settings.approverSignatureText.trim() ? (
                  <div className="py-1 text-xs font-semibold italic text-slate-700">
                    {settings.approverSignatureText}
                  </div>
                ) : null}
                {settings.approverName && (
                  <div className="text-sm font-bold">{settings.approverName}</div>
                )}
              </div>
            </div>
        </div>
      </div>

      {/* Block 1: Header Text & Google Drive Logos */}
      <div className="bento-card p-5 sm:p-6 space-y-5">
        <div className="border-b border-[#E2E8F0] pb-3.5">
          <h3 className="text-base font-bold text-slate-900">
            ١. الترويسة (Header) والشعارات من جوجل درايف
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            تظهر الترويسة والشعار أعلى صفحة المحضر الرسمي.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="header-lines-input"
            className="block text-xs font-semibold text-slate-700"
          >
            نص الترويسة (سطر لكل بند)
          </label>
          <textarea
            id="header-lines-input"
            rows={3}
            value={settings.headerLines}
            onChange={(e) => updateField('headerLines', e.target.value)}
            placeholder={'مركز النيل الدولي\nللعيون'}
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] leading-6"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 pt-1">
          <DriveUrlField
            id="right-logo-url"
            label="اللوجو الأيمن (رابط جوجل درايف)"
            placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
            value={settings.rightLogoUrl}
            previewAlt="معاينة الشعار الأيمن"
            onChange={(val) => updateField('rightLogoUrl', val)}
          />

          <DriveUrlField
            id="left-logo-url"
            label="اللوجو الأيسر (رابط جوجل درايف)"
            placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
            value={settings.leftLogoUrl}
            previewAlt="معاينة الشعار الأيسر"
            onChange={(val) => updateField('leftLogoUrl', val)}
          />
        </div>

        <div className="flex items-start gap-2.5 p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-slate-700 leading-5">
          <Info className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-semibold text-slate-900">
              طريقة نسخ الرابط من جوجل درايف:{' '}
            </span>
            افتح الصورة في Google Drive ← اضغط «مشاركة» (Share) ← غيّر صلاحية الوصول العام إلى «أي شخص لديه الرابط» (عارض / Viewer) ← اضغط «نسخ الرابط» ثم الصقه مباشرة هنا.
          </div>
        </div>
      </div>

      {/* Block 2: Secretary & Approver Signatures (exact 2 signatures in the uploaded Word image) */}
      <div className="bento-card p-5 sm:p-6 space-y-5">
        <div className="border-b border-[#E2E8F0] pb-3.5">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
            <span>٢. توقيع مقرر / مشرف اللجنة وجهة الاعتماد (يعتمد)</span>
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            يظهر التوقيعان في أسفل المحضر الرسمي (مقرر / مشرف اللجنة يميناً، ويعتمد مدير المركز يساراً).
          </p>
        </div>

        <datalist id="settings-member-names">
          {memberNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Secretary */}
          <div className="space-y-4 lg:border-l lg:border-[#E2E8F0] lg:pl-6">
            <div>
              <h4 className="text-sm font-bold text-slate-900">مقرر / مشرف اللجنة</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                يظهر في أسفل المحضر جهة اليمين
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sec-title"
                className="block text-xs font-semibold text-slate-700"
              >
                المسمى الظاهر
              </label>
              <input
                id="sec-title"
                type="text"
                value={settings.secretaryTitle}
                onChange={(e) => updateField('secretaryTitle', e.target.value)}
                placeholder="مثال: مشرف مكافحة العدوى"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sec-name"
                className="block text-xs font-semibold text-slate-700"
              >
                الاسم
              </label>
              <input
                id="sec-name"
                type="text"
                list="settings-member-names"
                value={settings.secretaryName}
                onChange={(e) => updateField('secretaryName', e.target.value)}
                placeholder="مثال: د/ فادي عزت اسحق"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <DriveUrlField
              id="sec-sig-url"
              label="رابط صورة التوقيع (جوجل درايف)"
              placeholder="https://drive.google.com/file/d/.../view"
              value={settings.secretarySignatureUrl}
              previewAlt="معاينة توقيع مقرر اللجنة"
              previewHeightClass="h-12"
              onChange={(val) => updateField('secretarySignatureUrl', val)}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="sec-sig-text"
                className="block text-xs font-semibold text-slate-700"
              >
                أو توقيع نصي (اختياري)
              </label>
              <input
                id="sec-sig-text"
                type="text"
                value={settings.secretarySignatureText}
                onChange={(e) => updateField('secretarySignatureText', e.target.value)}
                placeholder="يُعرض في حال عدم إضافة صورة توقيع"
                className="w-full px-3.5 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>
          </div>

          {/* Approver */}
          <div className="space-y-4 pt-6 lg:pt-0 border-t lg:border-t-0 border-[#E2E8F0]">
            <div>
              <h4 className="text-sm font-bold text-slate-900">جهة الاعتماد (يعتمد)</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                يظهر أسفل كلمة «يعتمد» جهة اليسار
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="approver-title"
                className="block text-xs font-semibold text-slate-700"
              >
                الصفة الوظيفية
              </label>
              <input
                id="approver-title"
                type="text"
                value={settings.approverTitle}
                onChange={(e) => updateField('approverTitle', e.target.value)}
                placeholder="مدير المركز"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="approver-name"
                className="block text-xs font-semibold text-slate-700"
              >
                اسم المُعتمد
              </label>
              <input
                id="approver-name"
                type="text"
                list="settings-member-names"
                value={settings.approverName}
                onChange={(e) => updateField('approverName', e.target.value)}
                placeholder="مثال: د/ عمرو فتحي احمد"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <DriveUrlField
              id="approver-sig-url"
              label="رابط صورة التوقيع (جوجل درايف)"
              placeholder="https://drive.google.com/file/d/.../view"
              value={settings.approverSignatureUrl}
              previewAlt="معاينة توقيع جهة الاعتماد"
              previewHeightClass="h-12"
              onChange={(val) => updateField('approverSignatureUrl', val)}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="approver-sig-text"
                className="block text-xs font-semibold text-slate-700"
              >
                أو توقيع نصي (اختياري)
              </label>
              <input
                id="approver-sig-text"
                type="text"
                value={settings.approverSignatureText}
                onChange={(e) => updateField('approverSignatureText', e.target.value)}
                placeholder="يُعرض في حال عدم إضافة صورة توقيع"
                className="w-full px-3.5 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Block 3: Predefined Performance Indicators ("مؤشرات الأداء الثابتة للجنة") */}
      <div className="bento-card p-5 sm:p-6 space-y-4">
        <div className="border-b border-[#E2E8F0] pb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
              <span>٣. مؤشرات الأداء الثابتة للجنة</span>
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              أضف أسماء مؤشرات الأداء هنا مرة واحدة، ليتم إدخال النسبة المئوية فقط لكل شهر داخل تبويب «٢. الموضوعات والمؤشرات».
            </p>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold font-metric bg-[#F1F5F9] text-slate-700">
            {kpiTemplates.length} مؤشر
          </span>
        </div>

        {kpiTemplates.length === 0 ? (
          <p className="text-xs text-slate-500 bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl px-4 py-3">
            لم تتم إضافة مؤشرات أداء لهذه اللجنة بعد. أضف اسم المؤشر أدناه (مثال: معدل الالتزام بغسيل الأيدي).
          </p>
        ) : (
          <div className="space-y-2">
            {kpiTemplates.map((tpl, idx) => (
              <div key={tpl.id} className="flex items-center gap-2">
                <span className="w-7 text-center font-metric text-xs font-bold text-slate-500 shrink-0">
                  {idx + 1})
                </span>
                <input
                  type="text"
                  aria-label={`اسم المؤشر رقم ${idx + 1}`}
                  value={tpl.name}
                  onChange={(e) => handleRenameKpiTemplate(tpl.id, e.target.value)}
                  placeholder="اسم مؤشر الأداء"
                  className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
                />
                <button
                  type="button"
                  onClick={() => handleDeleteKpiTemplate(tpl.id)}
                  title="حذف المؤشر من الإعدادات"
                  className="p-2 text-slate-400 hover:text-[#EF4444] hover:bg-[#FEE2E2]/60 rounded-xl cursor-pointer transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleAddKpiTemplate}
          className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-[#E2E8F0]"
        >
          <input
            type="text"
            value={newKpiName}
            onChange={(e) => setNewKpiName(e.target.value)}
            placeholder="أدخل اسم المؤشر (مثال: معدل الالتزام بغسيل الأيدي)"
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
    </section>
  );
};
