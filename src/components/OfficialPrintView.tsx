import React, { useState } from 'react';
import { Printer, Download } from 'lucide-react';
import { Committee, CommitteeSettings, MonthlyMinute, TopicItem } from '../types/minutes';
import {
  formatMeetingNumberArabic,
  formatMonthKeyArabic,
  formatMonthYearPlain,
  formatSlashDate,
  getArabicWeekday,
  getMonthNumberPlain,
  getPreviousMonthKey,
} from '../utils/months';
import {
  buildDefaultCommitteeSettings,
  resolvePageTitleTemplate,
} from '../utils/storage';
import { DriveImage } from '../utils/driveImage';
import { AgendaSheetTable } from './AgendaSheetTable';

interface OfficialPrintViewProps {
  committee: Committee;
  minute: MonthlyMinute;
  previousMonthKey?: string | null;
  onExportCsv: () => void;
}

const PageFrame: React.FC<{
  settings: CommitteeSettings;
  committeeName: string;
  children: React.ReactNode;
}> = ({ settings, committeeName, children }) => {
  const headerText = settings.headerLines.trim();
  const cleanCommitteeName = committeeName.trim();
  const showCommitteeInHeader =
    cleanCommitteeName.length > 0 && !headerText.includes(cleanCommitteeName);
  const hasRightLogo = settings.rightLogoUrl.trim().length > 0;
  const hasLeftLogo = settings.leftLogoUrl.trim().length > 0;
  const hasAnyLogo = hasRightLogo || hasLeftLogo;
  const showHeader = Boolean(headerText || cleanCommitteeName || hasAnyLogo);

  return (
    <article className="print-page bg-white border-2 border-[#0D9488] border-t-[6px] border-t-[#0F766E] rounded-2xl print:rounded-lg p-4 sm:p-8 print:p-7 max-w-[960px] mx-auto shadow-[0_2px_10px_rgba(15,23,42,0.05)] print:shadow-none text-slate-900 space-y-5">
      {showHeader && (
        <header
          className={`grid items-center gap-3 sm:gap-4 pb-3 border-b-2 border-[#CCFBF1] ${
            hasAnyLogo
              ? 'grid-cols-[minmax(56px,auto)_1fr_minmax(56px,auto)] sm:grid-cols-[minmax(90px,auto)_1fr_minmax(90px,auto)]'
              : 'grid-cols-1'
          }`}
        >
          {hasAnyLogo && (
            <div className="flex justify-start shrink-0">
              {hasRightLogo && (
                <DriveImage
                  url={settings.rightLogoUrl}
                  alt="الشعار الأيمن"
                  className="h-14 sm:h-16 w-auto max-w-[115px] object-contain"
                />
              )}
            </div>
          )}

          <div className="min-w-0 text-center space-y-1">
            {headerText && (
              <div className="whitespace-pre-line text-xs sm:text-sm font-bold text-[#0F172A] leading-5">
                {headerText}
              </div>
            )}
            {showCommitteeInHeader && (
              <div className="text-xs sm:text-sm font-bold text-[#0F766E] leading-5">
                {cleanCommitteeName}
              </div>
            )}
          </div>

          {hasAnyLogo && (
            <div className="flex justify-end shrink-0">
              {hasLeftLogo && (
                <DriveImage
                  url={settings.leftLogoUrl}
                  alt="الشعار الأيسر"
                  className="h-14 sm:h-16 w-auto max-w-[115px] object-contain"
                />
              )}
            </div>
          )}
        </header>
      )}
      {children}
    </article>
  );
};

type PrintTableVariant = 'accomplished' | 'not_accomplished' | 'current';

const PRINT_TABLE_STYLES: Record<
  PrintTableVariant,
  {
    accentDot: string;
    headingText: string;
    theadBg: string;
    theadText: string;
    numText: string;
  }
> = {
  accomplished: {
    accentDot: 'text-[#10B981]',
    headingText: 'text-[#065F46]',
    theadBg: 'bg-[#ECFDF5]',
    theadText: 'text-[#065F46]',
    numText: 'text-[#059669]',
  },
  not_accomplished: {
    accentDot: 'text-[#EF4444]',
    headingText: 'text-[#991B1B]',
    theadBg: 'bg-[#FEF2F2]',
    theadText: 'text-[#991B1B]',
    numText: 'text-[#DC2626]',
  },
  current: {
    accentDot: 'text-[#0284C7]',
    headingText: 'text-[#0F766E]',
    theadBg: 'bg-[#E6F7F5]',
    theadText: 'text-[#0F766E]',
    numText: 'text-[#0D9488]',
  },
};

const OfficialSixColumnTable: React.FC<{
  heading: string;
  items: TopicItem[];
  variant: PrintTableVariant;
}> = ({ heading, items, variant }) => {
  const style = PRINT_TABLE_STYLES[variant];

  return (
    <div className="space-y-2.5">
      <h4
        className={`text-sm font-bold flex items-center gap-2 pb-1 border-b border-[#E2E8F0] ${style.headingText}`}
      >
        <span aria-hidden="true" className={style.accentDot}>
          ❖
        </span>
        <span>{heading}</span>
      </h4>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500 border border-[#CBD5E1] rounded-lg p-3 bg-[#F8FAFC]">
          لا توجد بنود مسجلة ضمن هذا القسم.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] sm:min-w-0 print:min-w-0 text-right border-collapse border border-[#94A3B8] text-xs text-slate-900">
            <thead>
              <tr className={`${style.theadBg} ${style.theadText} font-bold text-center`}>
                <th className="border border-[#94A3B8] py-2.5 px-2 w-[23%]">الموضوع</th>
                <th className="border border-[#94A3B8] py-2.5 px-2 w-[25%]">الإجراءات</th>
                <th className="border border-[#94A3B8] py-2.5 px-2 w-[14%]">
                  المسؤول عن التنفيذ
                </th>
                <th className="border border-[#94A3B8] py-2.5 px-2 w-[14%]">
                  مسؤول متابعة التنفيذ
                </th>
                <th className="border border-[#94A3B8] py-2.5 px-1.5 w-[10%]">
                  الإطار الزمني
                </th>
                <th className="border border-[#94A3B8] py-2.5 px-2 w-[14%]">المعوقات</th>
              </tr>
            </thead>
            <tbody className="align-middle">
              {items.map((item, idx) => (
                <tr key={item.id} className="even:bg-[#F8FAFC]">
                  <td className="border border-[#94A3B8] py-2 px-2 font-bold text-slate-900 leading-5 text-right">
                    <span className={`font-mono-num ml-1 ${style.numText}`}>{idx + 1}.</span>
                    <span>{item.topic}</span>
                  </td>
                  <td className="border border-[#94A3B8] py-2 px-2 text-slate-800 leading-5 text-center">
                    {item.recommendations}
                  </td>
                  <td className="border border-[#94A3B8] py-2 px-2 text-slate-800 text-center">
                    {item.executionOwner}
                  </td>
                  <td className="border border-[#94A3B8] py-2 px-2 text-slate-800 text-center">
                    {item.followupOwner}
                  </td>
                  <td className="border border-[#94A3B8] py-2 px-1.5 text-slate-900 text-center font-semibold">
                    {item.timeframe || 'مستمر'}
                  </td>
                  <td className="border border-[#94A3B8] py-2 px-2 text-slate-700 leading-5 text-center">
                    {item.obstacles || ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const OfficialPrintView: React.FC<OfficialPrintViewProps> = ({
  committee,
  minute,
  previousMonthKey,
  onExportCsv,
}) => {
  const [showAgendaSubItems, setShowAgendaSubItems] = useState(false);

  const settings = buildDefaultCommitteeSettings(committee, minute);
  const monthLabel = formatMonthKeyArabic(minute.monthKey);
  const currMonthPlain = formatMonthYearPlain(minute.monthKey);
  const prevKey = previousMonthKey || getPreviousMonthKey(minute.monthKey);
  const prevMonthPlain = formatMonthYearPlain(prevKey);
  const monthNumberPlain = getMonthNumberPlain(minute.monthKey);
  const meetingNumberText =
    minute.invitation.meetingNumber || formatMeetingNumberArabic(minute.monthKey);

  const weekday = getArabicWeekday(minute.invitation.date);
  const slashDate = formatSlashDate(minute.invitation.date);
  const timeText =
    minute.invitation.timeText?.trim() ||
    minute.invitation.startTime ||
    'الساعة العاشرة صباحاً';

  const closingRecommendations =
    minute.monthlyRecommendations && minute.monthlyRecommendations.length > 0
      ? minute.monthlyRecommendations
      : minute.currentTopics
          .map((t) => t.recommendations)
          .filter((r) => r && r.trim() !== '' && r.trim() !== '—');

  const titleTemplateParams = {
    meetingNumberPlain: monthNumberPlain,
    monthYearPlain: currMonthPlain,
  };
  const attendancePageTitle = resolvePageTitleTemplate(
    settings.attendancePageTitle.trim() || `حضور اجتماع ${committee.name}`,
    titleTemplateParams,
  );
  const meetingPageTitle = resolvePageTitleTemplate(
    settings.meetingPageTitle.trim() ||
      `اجتماع ${committee.name} رقم ({رقم_الاجتماع}) لشهر {الشهر}`,
    titleTemplateParams,
  );
  const followupPageTitle = settings.followupPageTitle.trim()
    ? resolvePageTitleTemplate(settings.followupPageTitle.trim(), titleTemplateParams)
    : '';
  const recommendationsHeading =
    settings.recommendationsHeading.trim() || 'توصيات الاجتماع الشهري';

  const chairpersonTitle = settings.chairpersonTitle.trim() || 'رئيس اللجنة';
  const chairpersonName =
    settings.chairpersonName.trim() || minute.invitation.chairperson || '';
  const secretaryTitle = settings.secretaryTitle.trim() || 'مقرر اللجنة';
  const secretaryName =
    settings.secretaryName.trim() || minute.invitation.secretary || '';
  const approverTitle =
    settings.approverTitle.trim() ||
    minute.invitation.approverTitle?.trim() ||
    'مدير عام المستشفى';
  const approverName = settings.approverName.trim();

  return (
    <section className="space-y-6" aria-label="المعاينة الرسمية وطباعة صفحات المحضر">
      {/* Toolbar (hidden on print) */}
      <div className="no-print bento-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0D9488]">
            معاينة صفحات المحضر الرسمية (٤ صفحات منظمة) · جاهزة للطباعة أو الحفظ بصيغة PDF
          </p>
          <h2 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
            محضر {committee.name} — {meetingNumberText} ({monthLabel})
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5 shrink-0">
          <label className="inline-flex items-center justify-center sm:justify-start gap-2 min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-slate-700 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showAgendaSubItems}
              onChange={(e) => setShowAgendaSubItems(e.target.checked)}
              className="accent-[#0D9488]"
            />
            <span>إظهار تفاصيل البنود في صفحة جدول الأعمال</span>
          </label>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              className="group inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-0 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download
                className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#0D9488] nav-icon-interactive"
                aria-hidden="true"
              />
              <span>تصدير CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="group inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.22)]"
            >
              <Printer className="w-4 h-4 nav-icon-interactive" aria-hidden="true" />
              <span>طباعة / حفظ كـ PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile horizontal scroll hint for wide A4 tables */}
      <p className="sm:hidden no-print text-[11px] font-medium text-slate-500 text-center">
        يمكنك التمرير أفقياً داخل الجداول الواسعة لمعاينة جميع الأعمدة على شاشة الهاتف
      </p>

      {/* Multi-Page Framed Official Document Stack */}
      <div className="print-only-container space-y-6 sm:space-y-8">
        {/* ================= PAGE 1: جدول أعمال اللجنة ================= */}
        <PageFrame settings={settings} committeeName={committee.name}>
          <AgendaSheetTable
            committee={committee}
            minute={minute}
            previousMonthKey={prevKey}
            showSelectedSubItems={showAgendaSubItems}
          />

          <div className="pt-10 pb-4 flex justify-end pl-4 sm:pl-10 print-avoid-break">
            <div className="text-center space-y-2 min-w-[190px] pt-3 border-t border-[#E2E8F0]">
              <div className="text-base font-bold text-[#0F766E]">{chairpersonTitle}</div>
              {settings.chairpersonSignatureUrl.trim() ? (
                <div className="py-1 flex justify-center">
                  <DriveImage
                    url={settings.chairpersonSignatureUrl}
                    alt={`توقيع ${chairpersonTitle}`}
                    className="h-12 max-w-[170px] object-contain"
                  />
                </div>
              ) : settings.chairpersonSignatureText.trim() ? (
                <div className="py-1 text-sm font-semibold italic text-slate-800">
                  {settings.chairpersonSignatureText}
                </div>
              ) : (
                <div className="h-8 border-b border-dashed border-[#CBD5E1] w-36 mx-auto" />
              )}
              {chairpersonName && (
                <div className="text-xs font-semibold text-slate-700">
                  {chairpersonName}
                </div>
              )}
            </div>
          </div>
        </PageFrame>

        {/* ================= PAGE 2: حضور اجتماع اللجنة (التوقيع) ================= */}
        <PageFrame settings={settings} committeeName={committee.name}>
          <div className="bg-[#0F766E] text-white py-2.5 px-5 rounded-lg print:rounded-md text-center shadow-[0_1px_2px_rgba(15,118,110,0.18)] print:shadow-none">
            <h3 className="text-base sm:text-lg font-bold">
              {attendancePageTitle}
            </h3>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3 space-y-1 text-sm font-bold text-slate-900">
            <p>
              تم عقد اجتماع اللجنة {weekday ? `يوم ${weekday} ` : ''}الموافق{' '}
              <span dir="ltr" className="font-mono-num inline-block text-[#0F766E]">
                {slashDate}
              </span>{' '}
              {timeText}
            </p>
            <p className="text-[#0F766E]">وبحضور:</p>
          </div>

          {minute.members.length === 0 ? (
            <p className="text-xs text-slate-500 border border-[#CBD5E1] rounded-lg p-4 bg-[#F8FAFC]">
              لم يتم تسجيل أعضاء اللجنة بعد.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[400px] sm:min-w-0 print:min-w-0 text-right border-collapse border border-[#94A3B8] text-sm text-slate-900">
                <thead>
                  <tr className="bg-[#E6F7F5] text-[#0F766E] font-bold text-center">
                    <th className="border border-[#94A3B8] py-2.5 px-2 w-12">م</th>
                    <th className="border border-[#94A3B8] py-2.5 px-4 w-[48%]">اسم العضو</th>
                    <th className="border border-[#94A3B8] py-2.5 px-4">التوقيع</th>
                  </tr>
                </thead>
                <tbody>
                  {minute.members.map((m, idx) => (
                    <tr key={m.id} className="even:bg-[#F8FAFC]">
                      <td className="border border-[#94A3B8] py-2.5 px-2 text-center font-mono-num font-bold text-[#0D9488]">
                        {idx + 1}
                      </td>
                      <td className="border border-[#94A3B8] py-2.5 px-4 text-center font-bold text-slate-900">
                        {m.name}
                      </td>
                      <td className="border border-[#94A3B8] py-2.5 px-4 text-center text-slate-700">
                        {m.signature || ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageFrame>

        {/* ================= PAGE 3: اجتماع اللجنة (الأعضاء بالوظيفة + ما تم إنجازه) ================= */}
        <PageFrame settings={settings} committeeName={committee.name}>
          <div className="bg-[#0F766E] text-white py-2.5 px-5 rounded-lg print:rounded-md text-center shadow-[0_1px_2px_rgba(15,118,110,0.18)] print:shadow-none">
            <h3 className="text-base sm:text-lg font-bold">
              {meetingPageTitle}
            </h3>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3 space-y-1 text-sm font-bold text-slate-900">
            <p>
              تم عقد اجتماع اللجنة {weekday ? `يوم ${weekday} ` : ''}الموافق{' '}
              <span dir="ltr" className="font-mono-num inline-block text-[#0F766E]">
                {slashDate}
              </span>{' '}
              {timeText}
            </p>
            <p className="text-[#0F766E]">بحضور:</p>
          </div>

          {minute.members.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[400px] sm:min-w-0 print:min-w-0 text-right border-collapse border border-[#94A3B8] text-xs sm:text-sm text-slate-900">
                <thead>
                  <tr className="bg-[#E6F7F5] text-[#0F766E] font-bold text-center">
                    <th className="border border-[#94A3B8] py-2.5 px-2 w-12">م</th>
                    <th className="border border-[#94A3B8] py-2.5 px-3 w-[44%]">اسم العضو</th>
                    <th className="border border-[#94A3B8] py-2.5 px-3">الوظيفة</th>
                  </tr>
                </thead>
                <tbody>
                  {minute.members.map((m, idx) => (
                    <tr key={m.id} className="even:bg-[#F8FAFC]">
                      <td className="border border-[#94A3B8] py-2 px-2 text-center font-mono-num font-bold text-[#0D9488]">
                        {idx + 1}
                      </td>
                      <td className="border border-[#94A3B8] py-2 px-3 text-center font-bold text-slate-900">
                        {m.name}
                      </td>
                      <td className="border border-[#94A3B8] py-2 px-3 text-center font-semibold text-slate-800">
                        {m.department}
                        {m.role && m.role !== 'عضو' ? ` (${m.role})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-2 space-y-2.5">
            <p className="text-sm font-bold text-slate-900">وتم مناقشة:</p>
            <OfficialSixColumnTable
              heading={`ما تم إنجازه من اجتماع شهر ${prevMonthPlain}`}
              items={minute.accomplishedTopics}
              variant="accomplished"
            />
          </div>
        </PageFrame>

        {/* ================= PAGE 4: ما لم يتم إنجازه + موضوعات الاجتماع الحالي + التوصيات والاعتماد ================= */}
        <PageFrame settings={settings} committeeName={committee.name}>
          {followupPageTitle && (
            <div className="bg-[#0F766E] text-white py-2.5 px-5 rounded-lg print:rounded-md text-center shadow-[0_1px_2px_rgba(15,118,110,0.18)] print:shadow-none">
              <h3 className="text-base sm:text-lg font-bold">{followupPageTitle}</h3>
            </div>
          )}

          <OfficialSixColumnTable
            heading={`ما لم يتم إنجازه من اجتماع شهر ${prevMonthPlain}`}
            items={minute.notAccomplishedTopics}
            variant="not_accomplished"
          />

          <div className="pt-3">
            <OfficialSixColumnTable
              heading={`موضوعات اجتماع شهر ${currMonthPlain}`}
              items={minute.currentTopics}
              variant="current"
            />
          </div>

          {/* Closing Monthly Recommendations */}
          <div className="mt-4 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl p-4 space-y-2.5 print-avoid-break">
            <h4 className="text-sm font-bold text-[#0F766E] flex items-center gap-2 pb-1.5 border-b border-[#E2E8F0]">
              <span aria-hidden="true" className="text-[#0D9488]">
                ❖
              </span>
              <span>{recommendationsHeading}:</span>
            </h4>

            {closingRecommendations.length === 0 ? (
              <p className="text-xs text-slate-500 pr-2">
                لم تُضف توصيات ختامية بعد.
              </p>
            ) : (
              <ol className="space-y-1.5 pr-1 text-sm text-slate-900 leading-6">
                {closingRecommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono-num font-bold text-[#0D9488] shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Official Closing Signatures */}
          <footer className="pt-8 pb-2 border-t border-[#E2E8F0] grid grid-cols-2 gap-8 text-center print-avoid-break">
            <div className="space-y-2">
              <div className="text-base font-bold text-[#0F766E]">{secretaryTitle}</div>
              {settings.secretarySignatureUrl.trim() ? (
                <div className="py-1 flex justify-center">
                  <DriveImage
                    url={settings.secretarySignatureUrl}
                    alt={`توقيع ${secretaryTitle}`}
                    className="h-12 max-w-[170px] object-contain"
                  />
                </div>
              ) : settings.secretarySignatureText.trim() ? (
                <div className="py-1 text-sm font-semibold italic text-slate-800">
                  {settings.secretarySignatureText}
                </div>
              ) : (
                <div className="h-8 border-b border-dashed border-[#CBD5E1] w-36 mx-auto" />
              )}
              {secretaryName && (
                <div className="text-xs font-semibold text-slate-700">
                  {secretaryName}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-500">يُعتمد</div>
              <div className="text-base font-bold text-[#0F766E]">{approverTitle}</div>
              {settings.approverSignatureUrl.trim() ? (
                <div className="py-1 flex justify-center">
                  <DriveImage
                    url={settings.approverSignatureUrl}
                    alt={`توقيع ${approverTitle}`}
                    className="h-12 max-w-[170px] object-contain"
                  />
                </div>
              ) : settings.approverSignatureText.trim() ? (
                <div className="py-1 text-sm font-semibold italic text-slate-800">
                  {settings.approverSignatureText}
                </div>
              ) : (
                <div className="h-8 border-b border-dashed border-[#CBD5E1] w-36 mx-auto" />
              )}
              {approverName && (
                <div className="text-xs font-semibold text-slate-700 pt-0.5">
                  {approverName}
                </div>
              )}
            </div>
          </footer>
        </PageFrame>
      </div>
    </section>
  );
};
