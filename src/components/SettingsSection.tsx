import React from 'react';
import {
  Image as ImageIcon,
  X,
  CheckCircle2,
  RefreshCw,
  FileSignature,
  LayoutTemplate,
  Info,
  Heading,
  RotateCcw,
} from 'lucide-react';
import { Committee, CommitteeSettings } from '../types/minutes';
import { DriveImage, extractGoogleDriveFileId } from '../utils/driveImage';
import {
  formatMonthYearPlain,
  getMonthNumberPlain,
} from '../utils/months';
import { resolvePageTitleTemplate } from '../utils/storage';

interface SettingsSectionProps {
  committee: Committee;
  monthKey: string;
  settings: CommitteeSettings;
  memberNames: string[];
  onChangeCommitteeName: (name: string) => void;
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
  monthKey,
  settings,
  memberNames,
  onChangeCommitteeName,
  onChangeSettings,
  onApplyNamesToCurrentMinute,
}) => {
  const updateField = <K extends keyof CommitteeSettings>(
    field: K,
    value: CommitteeSettings[K],
  ) => {
    onChangeSettings({
      ...settings,
      [field]: value,
    });
  };

  const handleResetDefaultTitles = () => {
    const cleanName = committee.name.trim() || 'اللجنة';
    onChangeSettings({
      ...settings,
      agendaPageTitle: `جدول أعمال ${cleanName}`,
      attendancePageTitle: `حضور اجتماع ${cleanName}`,
      meetingPageTitle: `اجتماع ${cleanName} رقم ({رقم_الاجتماع}) لشهر {الشهر}`,
      followupPageTitle: '',
      recommendationsHeading: 'توصيات الاجتماع الشهري',
    });
  };

  const previewTitleParams = {
    meetingNumberPlain: getMonthNumberPlain(monthKey),
    monthYearPlain: formatMonthYearPlain(monthKey),
  };

  const previewAgendaBanner = resolvePageTitleTemplate(
    settings.agendaPageTitle.trim() || `جدول أعمال ${committee.name}`,
    previewTitleParams,
  );
  const previewMeetingBanner = resolvePageTitleTemplate(
    settings.meetingPageTitle.trim() ||
      `اجتماع ${committee.name} رقم ({رقم_الاجتماع}) لشهر {الشهر}`,
    previewTitleParams,
  );

  const hasRightLogo = settings.rightLogoUrl.trim().length > 0;
  const hasLeftLogo = settings.leftLogoUrl.trim().length > 0;

  return (
    <section
      className="space-y-4 sm:space-y-5"
      aria-label="إعدادات الترويسة والشعارات والعناوين والتوقيعات"
    >
      {/* Section Header */}
      <div className="bento-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            إعدادات الترويسة والشعارات والتوقيعات — {committee.name}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            تُحفظ التعديلات تلقائياً وتنعكس مباشرة على جميع صفحات الطباعة لهذه اللجنة.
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

      {/* Live Preview of Header & Signatures */}
      <div className="bento-card p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <LayoutTemplate className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
            <span>معاينة حية للترويسة والتوقيعات كما ستظهر في الطباعة</span>
          </h3>
        </div>

        <div className="bg-white border-2 border-[#0D9488] border-t-[6px] border-t-[#0F766E] rounded-2xl p-4 sm:p-6 space-y-5 sm:space-y-6">
          {/* Header Preview */}
          <div className="grid grid-cols-[minmax(56px,auto)_1fr_minmax(56px,auto)] sm:grid-cols-[minmax(80px,auto)_1fr_minmax(80px,auto)] items-center gap-2.5 sm:gap-4 pb-3 border-b-2 border-[#CCFBF1] min-h-[64px]">
            <div className="flex justify-start shrink-0">
              {hasRightLogo ? (
                <DriveImage
                  url={settings.rightLogoUrl}
                  alt="الشعار الأيمن"
                  className="h-12 sm:h-16 w-auto max-w-[85px] sm:max-w-[115px] object-contain"
                  showErrorHint
                />
              ) : (
                <div className="h-12 w-14 sm:h-14 sm:w-20 border border-dashed border-[#99F6E4] bg-[#F0FDFA]/50 rounded-lg flex flex-col items-center justify-center text-[9px] sm:text-[10px] text-[#0F766E]/70">
                  <ImageIcon className="w-3.5 h-3.5 mb-0.5" aria-hidden="true" />
                  <span>لوجو يمين</span>
                </div>
              )}
            </div>

            <div className="min-w-0 text-center space-y-1">
              <div className="whitespace-pre-line text-[11px] sm:text-sm font-bold text-[#0F172A] leading-5">
                {settings.headerLines.trim() ||
                  'أدخل نص الترويسة (Header) ليظهر هنا أعلى كل صفحة'}
              </div>
              {committee.name.trim() &&
                !settings.headerLines.trim().includes(committee.name.trim()) && (
                  <div className="text-[11px] sm:text-sm font-bold text-[#0F766E] leading-5">
                    {committee.name.trim()}
                  </div>
                )}
            </div>

            <div className="flex justify-end shrink-0">
              {hasLeftLogo ? (
                <DriveImage
                  url={settings.leftLogoUrl}
                  alt="الشعار الأيسر"
                  className="h-12 sm:h-16 w-auto max-w-[85px] sm:max-w-[115px] object-contain"
                  showErrorHint
                />
              ) : (
                <div className="h-12 w-14 sm:h-14 sm:w-20 border border-dashed border-[#99F6E4] bg-[#F0FDFA]/50 rounded-lg flex flex-col items-center justify-center text-[9px] sm:text-[10px] text-[#0F766E]/70">
                  <ImageIcon className="w-3.5 h-3.5 mb-0.5" aria-hidden="true" />
                  <span>لوجو يسار</span>
                </div>
              )}
            </div>
          </div>

          {/* Live Banner Preview */}
          <div className="bg-[#0F766E] text-white py-2.5 px-5 rounded-lg text-center">
            <div className="text-base font-bold">{previewAgendaBanner}</div>
          </div>

          {/* Signatures Preview Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2 border-t border-[#E2E8F0] text-center">
            <div className="space-y-1.5 pb-2 sm:pb-0 sm:border-l sm:border-[#E2E8F0] sm:pl-4">
              <div className="text-[11px] font-medium text-slate-500">الصفحة الأولى</div>
              <div className="text-sm font-bold text-[#0F766E]">
                {settings.chairpersonTitle || 'رئيس اللجنة'}
              </div>
              {settings.chairpersonSignatureUrl.trim() ? (
                <div className="py-1 flex justify-center">
                  <DriveImage
                    url={settings.chairpersonSignatureUrl}
                    alt="توقيع رئيس اللجنة"
                    className="h-11 max-w-[150px] object-contain"
                    showErrorHint
                  />
                </div>
              ) : settings.chairpersonSignatureText.trim() ? (
                <div className="py-1 text-sm font-semibold italic text-slate-700">
                  {settings.chairpersonSignatureText}
                </div>
              ) : (
                <div className="py-2 text-[11px] text-slate-400">مساحة التوقيع</div>
              )}
              {settings.chairpersonName && (
                <div className="text-xs font-semibold text-slate-700">
                  {settings.chairpersonName}
                </div>
              )}
            </div>

            <div className="space-y-1.5 pb-2 sm:pb-0 sm:border-l sm:border-[#E2E8F0] sm:pl-4">
              <div className="text-[11px] font-medium text-slate-500">تذييل الصفحة الأخيرة</div>
              <div className="text-sm font-bold text-[#0F766E]">
                {settings.secretaryTitle || 'مقرر اللجنة'}
              </div>
              {settings.secretarySignatureUrl.trim() ? (
                <div className="py-1 flex justify-center">
                  <DriveImage
                    url={settings.secretarySignatureUrl}
                    alt="توقيع مقرر اللجنة"
                    className="h-11 max-w-[150px] object-contain"
                    showErrorHint
                  />
                </div>
              ) : settings.secretarySignatureText.trim() ? (
                <div className="py-1 text-sm font-semibold italic text-slate-700">
                  {settings.secretarySignatureText}
                </div>
              ) : (
                <div className="py-2 text-[11px] text-slate-400">مساحة التوقيع</div>
              )}
              {settings.secretaryName && (
                <div className="text-xs font-semibold text-slate-700">
                  {settings.secretaryName}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-medium text-slate-500">تذييل الصفحة الأخيرة</div>
              <div className="text-xs font-bold text-slate-500">يُعتمد</div>
              <div className="text-sm font-bold text-[#0F766E]">
                {settings.approverTitle || 'مدير عام المستشفى'}
              </div>
              {settings.approverSignatureUrl.trim() ? (
                <div className="py-1 flex justify-center">
                  <DriveImage
                    url={settings.approverSignatureUrl}
                    alt="توقيع جهة الاعتماد"
                    className="h-11 max-w-[150px] object-contain"
                    showErrorHint
                  />
                </div>
              ) : settings.approverSignatureText.trim() ? (
                <div className="py-1 text-sm font-semibold italic text-slate-700">
                  {settings.approverSignatureText}
                </div>
              ) : (
                <div className="py-2 text-[11px] text-slate-400">مساحة التوقيع</div>
              )}
              {settings.approverName && (
                <div className="text-xs font-semibold text-slate-700">
                  {settings.approverName}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Block 1: Committee Name & Page Titles */}
      <div className="bento-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Heading className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
              <span>١. اسم اللجنة وعناوين صفحات المحضر</span>
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              عدّل عنوان الصفحة الأولى (جدول الأعمال) وعناوين الصفحات الأخرى كما تريد ظهورها في المحضر والطباعة.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDefaultTitles}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0D9488] self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>استعادة العناوين باسم اللجنة</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          <div className="space-y-1.5">
            <label htmlFor="committee-name-input" className="block text-xs font-semibold text-slate-700">
              اسم اللجنة
            </label>
            <input
              id="committee-name-input"
              type="text"
              value={committee.name}
              onChange={(e) => onChangeCommitteeName(e.target.value)}
              placeholder="مثال: لجنة الجودة والتطوير المؤسسي"
              className="w-full px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="agenda-page-title" className="block text-xs font-semibold text-slate-700">
              عنوان الصفحة الأولى (جدول الأعمال / الدعوة)
            </label>
            <input
              id="agenda-page-title"
              type="text"
              value={settings.agendaPageTitle}
              onChange={(e) => updateField('agendaPageTitle', e.target.value)}
              placeholder={`جدول أعمال ${committee.name}`}
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="attendance-page-title" className="block text-xs font-semibold text-slate-700">
              عنوان الصفحة الثانية (كشف الحضور والتوقيع)
            </label>
            <input
              id="attendance-page-title"
              type="text"
              value={settings.attendancePageTitle}
              onChange={(e) => updateField('attendancePageTitle', e.target.value)}
              placeholder={`حضور اجتماع ${committee.name}`}
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="meeting-page-title" className="block text-xs font-semibold text-slate-700">
              عنوان الصفحة الثالثة (محضر الاجتماع)
            </label>
            <input
              id="meeting-page-title"
              type="text"
              value={settings.meetingPageTitle}
              onChange={(e) => updateField('meetingPageTitle', e.target.value)}
              placeholder={`اجتماع ${committee.name} رقم ({رقم_الاجتماع}) لشهر {الشهر}`}
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
            <p className="text-[11px] text-slate-500">
              النتيجة للشهر الحالي: <span className="font-semibold text-slate-700">{previewMeetingBanner}</span>
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="followup-page-title" className="block text-xs font-semibold text-slate-700">
              عنوان الصفحة الرابعة — المتابعة والتوصيات (اختياري)
            </label>
            <input
              id="followup-page-title"
              type="text"
              value={settings.followupPageTitle}
              onChange={(e) => updateField('followupPageTitle', e.target.value)}
              placeholder="اتركه فارغاً لعدم إظهار شريط عنوان أعلى الصفحة الرابعة"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="recs-heading-title" className="block text-xs font-semibold text-slate-700">
              عنوان قسم التوصيات الختامية (الصفحة الرابعة)
            </label>
            <input
              id="recs-heading-title"
              type="text"
              value={settings.recommendationsHeading}
              onChange={(e) => updateField('recommendationsHeading', e.target.value)}
              placeholder="توصيات الاجتماع الشهري"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          يمكنك استخدام الرمزين <code className="font-metric px-1.5 py-0.5 bg-[#F1F5F9] rounded text-slate-800">{'{رقم_الاجتماع}'}</code> و{' '}
          <code className="font-metric px-1.5 py-0.5 bg-[#F1F5F9] rounded text-slate-800">{'{الشهر}'}</code> في أي عنوان ليتم استبدالهما تلقائياً برقم وشهر الاجتماع المختار.
        </p>
      </div>

      {/* Block 2: Header Text & Google Drive Logos */}
      <div className="bento-card p-5 sm:p-6 space-y-5">
        <div className="border-b border-[#E2E8F0] pb-3.5">
          <h3 className="text-base font-bold text-slate-900">
            ٢. الترويسة (Header) والشعارات من جوجل درايف
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            تظهر الترويسة والشعارات أعلى كل صفحة من صفحات المحضر الرسمي.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="header-lines-input" className="block text-xs font-semibold text-slate-700">
            نص الترويسة (سطر لكل بند)
          </label>
          <textarea
            id="header-lines-input"
            rows={3}
            value={settings.headerLines}
            onChange={(e) => updateField('headerLines', e.target.value)}
            placeholder={'جامعة المنيا\nمستشفيات جامعة المنيا\nمستشفى المنيا الجامعي للعيون'}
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
            <span className="font-semibold text-slate-900">طريقة نسخ الرابط من جوجل درايف: </span>
            افتح الصورة في Google Drive ← اضغط «مشاركة» (Share) ← غيّر صلاحية الوصول العام إلى «أي شخص لديه الرابط» (عارض / Viewer) ← اضغط «نسخ الرابط» ثم الصقه مباشرة هنا.
          </div>
        </div>
      </div>

      {/* Block 3: Chairperson, Secretary & Approver Signatures */}
      <div className="bento-card p-5 sm:p-6 space-y-5">
        <div className="border-b border-[#E2E8F0] pb-3.5">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
            <span>٣. رئيس اللجنة ومقرر اللجنة وجهة الاعتماد وتوقيعاتهم</span>
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            يمكنك إدخال الاسم والمسمى مع إضافة صورة التوقيع من رابط جوجل درايف أو كتابة توقيع نصي بديل.
          </p>
        </div>

        <datalist id="settings-member-names">
          {memberNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chairperson */}
          <div className="space-y-4 lg:border-l lg:border-[#E2E8F0] lg:pl-6">
            <div>
              <h4 className="text-sm font-bold text-slate-900">رئيس اللجنة</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">يظهر أسفل الصفحة الأولى (جدول الأعمال)</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="chair-title" className="block text-xs font-semibold text-slate-700">
                المسمى الظاهر
              </label>
              <input
                id="chair-title"
                type="text"
                value={settings.chairpersonTitle}
                onChange={(e) => updateField('chairpersonTitle', e.target.value)}
                placeholder="رئيس اللجنة"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="chair-name" className="block text-xs font-semibold text-slate-700">
                اسم رئيس اللجنة
              </label>
              <input
                id="chair-name"
                type="text"
                list="settings-member-names"
                value={settings.chairpersonName}
                onChange={(e) => updateField('chairpersonName', e.target.value)}
                placeholder="مثال: أ.د/ محمود محمد محمد جنيدي"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <DriveUrlField
              id="chair-sig-url"
              label="رابط صورة التوقيع (جوجل درايف)"
              placeholder="https://drive.google.com/file/d/.../view"
              value={settings.chairpersonSignatureUrl}
              previewAlt="معاينة توقيع رئيس اللجنة"
              previewHeightClass="h-12"
              onChange={(val) => updateField('chairpersonSignatureUrl', val)}
            />

            <div className="space-y-1.5">
              <label htmlFor="chair-sig-text" className="block text-xs font-semibold text-slate-700">
                أو توقيع نصي (اختياري)
              </label>
              <input
                id="chair-sig-text"
                type="text"
                value={settings.chairpersonSignatureText}
                onChange={(e) => updateField('chairpersonSignatureText', e.target.value)}
                placeholder="يُعرض في حال عدم إضافة صورة توقيع"
                className="w-full px-3.5 py-2 text-xs text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>
          </div>

          {/* Secretary */}
          <div className="space-y-4 lg:border-l lg:border-[#E2E8F0] lg:pl-6 pt-6 lg:pt-0 border-t lg:border-t-0 border-[#E2E8F0]">
            <div>
              <h4 className="text-sm font-bold text-slate-900">مقرر اللجنة</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">يظهر في تذييل الصفحة الأخيرة</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sec-title" className="block text-xs font-semibold text-slate-700">
                المسمى الظاهر
              </label>
              <input
                id="sec-title"
                type="text"
                value={settings.secretaryTitle}
                onChange={(e) => updateField('secretaryTitle', e.target.value)}
                placeholder="مقرر اللجنة"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sec-name" className="block text-xs font-semibold text-slate-700">
                اسم مقرر اللجنة
              </label>
              <input
                id="sec-name"
                type="text"
                list="settings-member-names"
                value={settings.secretaryName}
                onChange={(e) => updateField('secretaryName', e.target.value)}
                placeholder="مثال: د/ محمود رمضان عبدالسميع"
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
              <label htmlFor="sec-sig-text" className="block text-xs font-semibold text-slate-700">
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
              <h4 className="text-sm font-bold text-slate-900">جهة الاعتماد (يُعتمد)</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">يظهر أسفل كلمة «يُعتمد» في الصفحة الأخيرة</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="approver-title" className="block text-xs font-semibold text-slate-700">
                الصفة الوظيفية
              </label>
              <input
                id="approver-title"
                type="text"
                value={settings.approverTitle}
                onChange={(e) => updateField('approverTitle', e.target.value)}
                placeholder="مدير عام المستشفى"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="approver-name" className="block text-xs font-semibold text-slate-700">
                اسم المُعتمد (اختياري)
              </label>
              <input
                id="approver-name"
                type="text"
                list="settings-member-names"
                value={settings.approverName}
                onChange={(e) => updateField('approverName', e.target.value)}
                placeholder="مثال: أ.د/ أحمد عبدالحميد"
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
              <label htmlFor="approver-sig-text" className="block text-xs font-semibold text-slate-700">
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
    </section>
  );
};
