import React, { useMemo } from 'react';
import { Printer, Download } from 'lucide-react';
import { Committee, CommitteeSettings, MonthlyMinute, TopicItem } from '../types/minutes';
import {
  deduplicateTopics,
  formatMeetingNumberArabic,
  formatMonthKeyArabic,
  formatSlashDate,
  getArabicWeekday,
  getMonthNumberPlain,
} from '../utils/months';
import {
  buildDefaultCommitteeSettings,
  resolvePerformanceIndicatorRows,
} from '../utils/storage';
import { DriveImage } from '../utils/driveImage';

interface OfficialPrintViewProps {
  centerName: string;
  committee: Committee;
  minute: MonthlyMinute;
  onExportCsv: () => void;
}

const ARABIC_TO_WESTERN_DIGITS: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

function normalizeDigitsToWestern(value: string): string {
  return value.replace(/[٠-٩]/g, (d) => ARABIC_TO_WESTERN_DIGITS[d] ?? d);
}

/**
 * Formats the meeting number heading cleanly to match: `الاجتماع رقم (7)`.
 */
function formatWordMeetingHeading(rawMeetingNumber: string, monthKey: string): string {
  const cleaned = normalizeDigitsToWestern(rawMeetingNumber || '').trim();
  if (cleaned) {
    const parenMatch = cleaned.match(/\((\d+)\)/);
    if (parenMatch) return `الاجتماع رقم (${parenMatch[1]})`;
    const numMatch = cleaned.match(/رقم\s*(\d+)/);
    if (numMatch) return `الاجتماع رقم (${numMatch[1]})`;
    if (/^\d+$/.test(cleaned)) return `الاجتماع رقم (${cleaned})`;
  }
  const monthPlain = getMonthNumberPlain(monthKey);
  return `الاجتماع رقم (${monthPlain})`;
}

/**
 * Clean vector accent marker for official minute section headings (replaces raw ❖ glyph).
 */
const SectionHeadingMarker: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 6 14"
    className="w-1.5 h-3.5 shrink-0 text-[#0D9488] print:text-black"
    fill="currentColor"
  >
    <rect x="1.5" y="1" width="3" height="12" rx="1.5" />
  </svg>
);

/**
 * Clean frameless A4 page wrapper with prominent black header and enlarged logos.
 */
const WordPageFrame: React.FC<{
  settings: CommitteeSettings;
  centerName: string;
  dense?: boolean;
  children: React.ReactNode;
}> = ({ settings, centerName, dense = false, children }) => {
  const headerText = settings.headerLines.trim() || centerName.trim();
  const hasRightLogo = settings.rightLogoUrl.trim().length > 0;
  const hasLeftLogo = settings.leftLogoUrl.trim().length > 0;

  return (
    <article className="print-page bg-white border border-slate-200 print:border-0 w-full max-w-[820px] mx-auto shadow-[0_2px_12px_rgba(15,23,42,0.08)] print:shadow-none text-black flex flex-col">
      <div
        className={`print-page-inner flex-1 flex flex-col ${
          dense
            ? 'px-4 py-3 sm:px-6 sm:py-4 print:px-4 print:py-2'
            : 'px-4 py-4 sm:px-7 sm:py-5 print:px-5 print:py-3'
        } min-h-[820px] sm:min-h-[960px]`}
      >
        {/* Prominent Official Header with Enlarged Logos & Bold Black Title */}
        <header className={dense ? 'mb-2.5' : 'mb-3.5'}>
          {hasRightLogo || hasLeftLogo ? (
            <div className="grid grid-cols-[minmax(80px,auto)_1fr_minmax(80px,auto)] sm:grid-cols-[minmax(110px,auto)_1fr_minmax(110px,auto)] items-center gap-3 sm:gap-4">
              <div className="flex justify-start items-center">
                {hasRightLogo ? (
                  <DriveImage
                    url={settings.rightLogoUrl}
                    alt="الشعار الأيمن"
                    className="h-14 sm:h-[72px] print:h-[72px] w-auto max-w-[140px] sm:max-w-[165px] object-contain"
                  />
                ) : (
                  <div className="w-16 sm:w-24 shrink-0" aria-hidden="true" />
                )}
              </div>

              <div className="whitespace-pre-line text-center text-base sm:text-xl print:text-[19px] font-extrabold text-black leading-snug">
                {headerText}
              </div>

              <div className="flex justify-end items-center">
                {hasLeftLogo ? (
                  <DriveImage
                    url={settings.leftLogoUrl}
                    alt="الشعار الأيسر"
                    className="h-14 sm:h-[72px] print:h-[72px] w-auto max-w-[140px] sm:max-w-[165px] object-contain"
                  />
                ) : (
                  <div className="w-16 sm:w-24 shrink-0" aria-hidden="true" />
                )}
              </div>
            </div>
          ) : (
            <div className="whitespace-pre-line text-center text-base sm:text-xl print:text-[19px] font-extrabold text-black leading-snug">
              {headerText}
            </div>
          )}
        </header>

        <div className="flex-1 flex flex-col">{children}</div>
      </div>
    </article>
  );
};

export const OfficialPrintView: React.FC<OfficialPrintViewProps> = ({
  centerName,
  committee,
  minute,
  onExportCsv,
}) => {
  const settings = buildDefaultCommitteeSettings(committee, minute);
  const monthLabel = formatMonthKeyArabic(minute.monthKey);
  const meetingNumberText =
    minute.invitation.meetingNumber || formatMeetingNumberArabic(minute.monthKey);
  const wordMeetingHeading = formatWordMeetingHeading(
    minute.invitation.meetingNumber,
    minute.monthKey,
  );

  const weekday = getArabicWeekday(minute.invitation.date);
  const slashDate = formatSlashDate(minute.invitation.date);

  const displayTopics: TopicItem[] = useMemo(
    () => deduplicateTopics(minute.currentTopics),
    [minute.currentTopics],
  );

  const notAccomplishedTopics: TopicItem[] = useMemo(
    () =>
      deduplicateTopics(
        minute.notAccomplishedTopics.filter((t) => t.topic.trim().length > 0),
      ),
    [minute.notAccomplishedTopics],
  );

  const performanceIndicators = useMemo(
    () => resolvePerformanceIndicatorRows(minute, settings),
    [minute, settings],
  );

  const secretaryTitle = settings.secretaryTitle.trim() || 'مقرر اللجنة';
  const secretaryName =
    settings.secretaryName.trim() || minute.invitation.secretary || '';
  const approverTitle =
    settings.approverTitle.trim() ||
    minute.invitation.approverTitle?.trim() ||
    'مدير المركز';
  const approverName = settings.approverName.trim();

  // Gently tighten spacing when there are many rows so the entire minute stays on 1 A4 page
  const isDense =
    minute.members.length +
      displayTopics.length +
      notAccomplishedTopics.length +
      performanceIndicators.length >
    13;

  const cellPad = isDense ? 'py-0.5 px-1.5' : 'py-1 px-2';
  const tableText = isDense
    ? 'text-[10.5px] sm:text-[11px] leading-4'
    : 'text-[11.5px] sm:text-[12px] leading-[1.35rem]';
  const sectionText = isDense
    ? 'text-[11px] sm:text-[12px] leading-4'
    : 'text-xs sm:text-[12.5px] leading-5';

  return (
    <section
      className="print-section space-y-6"
      aria-label="المعاينة الرسمية وطباعة المحضر"
    >
      {/* Toolbar (hidden on print) */}
      <div className="no-print bento-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0D9488]">
            معاينة المحضر الرسمي (صفحة واحدة متكاملة) · جاهز للطباعة أو الحفظ بصيغة PDF
          </p>
          <h2 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
            محضر {committee.name} — {meetingNumberText} ({monthLabel})
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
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

      {/* Mobile horizontal scroll hint */}
      <p className="sm:hidden no-print text-[11px] font-medium text-slate-500 text-center">
        يمكنك التمرير أفقياً داخل الجداول الواسعة لمعاينة جميع الأعمدة على شاشة الهاتف
      </p>

      {/* Official Framed Single-Page Minute */}
      <div className="print-only-container">
        <WordPageFrame settings={settings} centerName={centerName} dense={isDense}>
          {/* Centered Official Title & Meeting Number */}
          <div className={`text-center ${isDense ? 'space-y-0.5 mb-1.5' : 'space-y-0.5 mb-2'}`}>
            <h3 className="text-sm sm:text-base font-bold text-black">
              {committee.name}
            </h3>
            <div className="text-xs sm:text-sm font-bold text-black">
              {wordMeetingHeading}
            </div>
          </div>

          {/* Right-aligned Official Opening Sentence */}
          <p
            className={`${sectionText} font-bold text-black text-right ${
              isDense ? 'mb-1.5' : 'mb-2'
            }`}
          >
            انه في يوم {weekday || '..........'} الموافق{' '}
            <span dir="ltr" className="inline-block font-mono-num">
              {slashDate}
            </span>{' '}
            م تم انعقاد اجتماع {committee.name} بحضور السادة الاعضاء الاتى ذكرهم :
          </p>

          {/* 3-Column Black-Bordered Attendees Table (الاسم | الوظيفة | التوقيع) */}
          <div className={`overflow-x-auto ${isDense ? 'mb-2' : 'mb-3'}`}>
            <table
              className={`w-full min-w-[420px] sm:min-w-0 print:min-w-0 table-fixed border-collapse border border-black ${tableText} text-black bg-white`}
            >
              <colgroup>
                <col className="w-[34%]" />
                <col className="w-[38%]" />
                <col className="w-[28%]" />
              </colgroup>
              <thead>
                <tr className="bg-white font-bold text-black text-center">
                  <th className={`border border-black ${cellPad}`}>الاسم</th>
                  <th className={`border border-black ${cellPad}`}>الوظيفة</th>
                  <th className={`border border-black ${cellPad}`}>التوقيع</th>
                </tr>
              </thead>
              <tbody>
                {minute.members.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="border border-black py-2 px-2 text-center text-slate-500"
                    >
                      لم يتم تسجيل أعضاء اللجنة بعد.
                    </td>
                  </tr>
                ) : (
                  minute.members.map((m) => (
                    <tr key={m.id} className="bg-white">
                      <td className={`border border-black ${cellPad} text-center align-middle`}>
                        {m.name}
                      </td>
                      <td className={`border border-black ${cellPad} text-center align-middle`}>
                        {m.department}
                        {m.role && m.role !== 'عضو' && !m.department.includes(m.role)
                          ? ` - ${m.role}`
                          : ''}
                      </td>
                      <td className={`border border-black ${cellPad} text-center align-middle`}>
                        {m.signature || ''}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Discussion Intro, Numbered Topics, KPIs & Unified 5-Column Table */}
          <div className={`${isDense ? 'space-y-1.5' : 'space-y-2.5'} text-right text-black`}>
            <div>
              <h4 className={`${sectionText} font-bold text-black mb-0.5`}>
                وتم مناقشة الاتى
              </h4>

              {notAccomplishedTopics.length > 0 && (
                <div className={isDense ? 'mb-1' : 'mb-1.5'}>
                  <div className={`${sectionText} font-bold text-black flex items-center gap-1.5 mb-0.5`}>
                    <SectionHeadingMarker />
                    <span>ما لم يتم إنجازه من الاجتماع السابق:</span>
                  </div>
                  <ol className={`pr-5 space-y-0 ${tableText} text-black`}>
                    {notAccomplishedTopics.map((item, idx) => (
                      <li key={item.id} className="flex items-start gap-1.5">
                        <span className="font-mono-num shrink-0">{idx + 1})</span>
                        <span>{item.topic}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <div className={`${sectionText} font-bold text-black flex items-center gap-1.5 mb-0.5`}>
                <SectionHeadingMarker />
                <span>موضوعات الاجتماع:</span>
              </div>

              {displayTopics.length === 0 ? (
                <p className="pr-5 text-xs text-slate-500">
                  لم تُضف موضوعات لهذا الاجتماع بعد.
                </p>
              ) : (
                <ol className={`pr-5 space-y-0 ${tableText} text-black`}>
                  {displayTopics.map((item, idx) => (
                    <li key={item.id} className="flex items-start gap-1.5">
                      <span className="font-mono-num shrink-0">{idx + 1})</span>
                      <span>{item.topic}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Performance Indicators ("مؤشرات الأداء") — 2-Column Black-Bordered Table */}
            {performanceIndicators.length > 0 && (
              <div className="space-y-1">
                <div className={`${sectionText} font-bold text-black flex items-center gap-1.5`}>
                  <SectionHeadingMarker />
                  <span>مؤشرات الأداء:</span>
                </div>
                <div className="overflow-x-auto">
                  <table
                    className={`w-full min-w-[380px] sm:min-w-0 print:min-w-0 table-fixed border-collapse border border-black ${tableText} text-black bg-white`}
                  >
                    <colgroup>
                      <col className="w-[78%]" />
                      <col className="w-[22%]" />
                    </colgroup>
                    <thead>
                      <tr className="bg-white font-bold text-black text-center">
                        <th className={`border border-black ${cellPad} align-middle`}>
                          اسم المؤشر
                        </th>
                        <th className={`border border-black ${cellPad} align-middle`}>
                          النسبة
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {performanceIndicators.map((indicator, idx) => (
                        <tr key={idx} className="bg-white">
                          <td
                            className={`border border-black ${cellPad} text-right align-middle break-words`}
                          >
                            {indicator.name}
                          </td>
                          <td
                            dir="ltr"
                            className={`border border-black ${cellPad} text-center align-middle font-bold font-mono-num whitespace-nowrap`}
                          >
                            {indicator.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Topics & Recommendations 5-Column Black-Bordered Table */}
            <div className="space-y-1">
              <div className={`${sectionText} font-bold text-black flex items-center gap-1.5`}>
                <SectionHeadingMarker />
                <span>الموضوعات والتوصيات:</span>
              </div>

              {displayTopics.length === 0 ? (
                <p className="text-xs text-slate-500 border border-black p-2 text-center">
                  لا توجد موضوعات أو توصيات مسجلة لهذا الاجتماع.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table
                    className={`w-full min-w-[540px] sm:min-w-0 print:min-w-0 table-fixed border-collapse border border-black ${tableText} text-black bg-white`}
                  >
                    <colgroup>
                      <col className="w-[22%]" />
                      <col className="w-[25%]" />
                      <col className="w-[18%]" />
                      <col className="w-[11%]" />
                      <col className="w-[24%]" />
                    </colgroup>
                    <thead>
                      <tr className="bg-white font-bold text-black text-center">
                        <th className={`border border-black ${cellPad} align-middle`}>
                          موضوعات الاجتماع
                        </th>
                        <th className={`border border-black ${cellPad} align-middle`}>
                          القرار / التوصية
                        </th>
                        <th className={`border border-black ${cellPad} align-middle`}>
                          المسؤول عن التنفيذ
                        </th>
                        <th className={`border border-black ${cellPad} align-middle`}>
                          المدة الزمنية
                        </th>
                        <th className={`border border-black ${cellPad} align-middle`}>
                          وسيلة المتابعة
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayTopics.map((item) => {
                        const followupText =
                          item.followupOwner && item.followupOwner.trim() !== '—'
                            ? item.followupOwner.trim()
                            : item.obstacles?.trim() || '';

                        return (
                          <tr key={item.id} className="bg-white">
                            <td
                              className={`border border-black ${cellPad} text-center align-middle whitespace-pre-line break-words`}
                            >
                              {item.topic}
                            </td>
                            <td
                              className={`border border-black ${cellPad} text-center align-middle whitespace-pre-line break-words`}
                            >
                              {item.recommendations && item.recommendations.trim() !== '—'
                                ? item.recommendations
                                : ''}
                            </td>
                            <td
                              className={`border border-black ${cellPad} text-center align-middle whitespace-pre-line break-words`}
                            >
                              {item.executionOwner && item.executionOwner.trim() !== '—'
                                ? item.executionOwner
                                : ''}
                            </td>
                            <td
                              className={`border border-black ${cellPad} text-center align-middle whitespace-pre-line break-words`}
                            >
                              {item.timeframe || 'شهر'}
                            </td>
                            <td
                              className={`border border-black ${cellPad} text-center align-middle whitespace-pre-line break-words`}
                            >
                              {followupText}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Official Closing Signatures (Right: Secretary, Left: يعتمد + Approver) */}
          <footer
            className={`${
              isDense ? 'pt-4 pb-1' : 'pt-6 pb-2'
            } grid grid-cols-2 gap-8 text-center text-black print-avoid-break`}
          >
            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-bold">{secretaryTitle}</div>
              {settings.secretarySignatureUrl.trim() ? (
                <div className="py-0.5 flex justify-center">
                  <DriveImage
                    url={settings.secretarySignatureUrl}
                    alt={`توقيع ${secretaryTitle}`}
                    className="h-9 max-w-[140px] object-contain"
                  />
                </div>
              ) : settings.secretarySignatureText.trim() ? (
                <div className="py-0.5 text-xs font-semibold italic text-slate-800">
                  {settings.secretarySignatureText}
                </div>
              ) : null}
              {secretaryName && (
                <div className="text-xs sm:text-sm font-bold">{secretaryName}</div>
              )}
            </div>

            <div className="space-y-0.5">
              <div className="text-xs sm:text-sm font-bold">يعتمد</div>
              <div className="text-xs sm:text-sm font-bold">{approverTitle}</div>
              {settings.approverSignatureUrl.trim() ? (
                <div className="py-0.5 flex justify-center">
                  <DriveImage
                    url={settings.approverSignatureUrl}
                    alt={`توقيع ${approverTitle}`}
                    className="h-9 max-w-[140px] object-contain"
                  />
                </div>
              ) : settings.approverSignatureText.trim() ? (
                <div className="py-0.5 text-xs font-semibold italic text-slate-800">
                  {settings.approverSignatureText}
                </div>
              ) : null}
              {approverName && (
                <div className="text-xs sm:text-sm font-bold pt-0.5">{approverName}</div>
              )}
            </div>
          </footer>
        </WordPageFrame>
      </div>
    </section>
  );
};
