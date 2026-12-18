import React from 'react';
import { Committee, MonthlyMinute } from '../types/minutes';
import {
  formatMeetingNumberArabic,
  formatMonthYearPlain,
  formatSlashDate,
  getDefaultExtraAgendaItems,
  getMonthNumberPlain,
  getPreviousMonthKey,
} from '../utils/months';
import {
  buildDefaultCommitteeSettings,
  resolvePageTitleTemplate,
} from '../utils/storage';

interface AgendaSheetTableProps {
  committee: Committee;
  minute: MonthlyMinute;
  previousMonthKey?: string | null;
  /** Whether to show sub-bullets of the selected accomplished / not-accomplished / current topics beneath items 1-3 */
  showSelectedSubItems?: boolean;
}

export const AgendaSheetTable: React.FC<AgendaSheetTableProps> = ({
  committee,
  minute,
  previousMonthKey,
  showSelectedSubItems = true,
}) => {
  const { invitation, accomplishedTopics, notAccomplishedTopics, currentTopics } = minute;
  const settings = buildDefaultCommitteeSettings(committee, minute);

  const prevKey = previousMonthKey || getPreviousMonthKey(minute.monthKey);
  const prevMonthPlain = formatMonthYearPlain(prevKey);
  const currMonthPlain = formatMonthYearPlain(minute.monthKey);
  const monthNumberPlain = getMonthNumberPlain(minute.monthKey);

  const agendaBannerTitle = resolvePageTitleTemplate(
    settings.agendaPageTitle.trim() || `جدول أعمال ${committee.name}`,
    {
      meetingNumberPlain: monthNumberPlain,
      monthYearPlain: currMonthPlain,
    },
  );

  const meetingNumberDisplay =
    invitation.meetingNumber?.trim() || formatMeetingNumberArabic(minute.monthKey);
  const dateDisplay = formatSlashDate(invitation.date);
  const timeDisplay =
    invitation.timeText?.trim() || invitation.startTime || 'الساعة العاشرة صباحاً';
  const locationDisplay = invitation.location?.trim() || 'قاعة الاجتماعات';

  const extraItems =
    Array.isArray(invitation.extraAgendaItems) && invitation.extraAgendaItems.length > 0
      ? invitation.extraAgendaItems
      : getDefaultExtraAgendaItems(minute.monthKey);

  return (
    <div className="space-y-4">
      {/* Top Medical Teal Banner matching the app's Clinical Calm visual identity */}
      <div className="bg-[#0F766E] text-white py-2.5 px-5 rounded-lg print:rounded-md text-center shadow-[0_1px_2px_rgba(15,118,110,0.18)] print:shadow-none">
        <h3 className="text-base sm:text-lg font-bold tracking-normal">
          {agendaBannerTitle}
        </h3>
      </div>

      {/* 2-Column Bordered RTL Official Agenda Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-[#94A3B8] bg-white text-slate-900">
          <tbody>
            <tr>
              <th
                scope="row"
                className="w-36 sm:w-48 bg-[#E6F7F5] border border-[#94A3B8] py-2.5 px-3 text-center text-sm sm:text-base font-bold text-[#0F766E]"
              >
                رقم الاجتماع
              </th>
              <td className="border border-[#94A3B8] py-2.5 px-4 text-center text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                {meetingNumberDisplay}
              </td>
            </tr>

            <tr>
              <th
                scope="row"
                className="bg-[#E6F7F5] border border-[#94A3B8] py-2.5 px-3 text-center text-sm sm:text-base font-bold text-[#0F766E]"
              >
                التاريخ
              </th>
              <td
                dir="ltr"
                className="border border-[#94A3B8] py-2.5 px-4 text-center text-sm sm:text-base font-bold font-mono-num text-slate-900"
              >
                {dateDisplay}
              </td>
            </tr>

            <tr>
              <th
                scope="row"
                className="bg-[#E6F7F5] border border-[#94A3B8] py-2.5 px-3 text-center text-sm sm:text-base font-bold text-[#0F766E]"
              >
                الوقت
              </th>
              <td className="border border-[#94A3B8] py-2.5 px-4 text-center text-sm sm:text-base font-bold text-slate-900">
                {timeDisplay}
              </td>
            </tr>

            <tr>
              <th
                scope="row"
                className="bg-[#E6F7F5] border border-[#94A3B8] py-2.5 px-3 text-center text-sm sm:text-base font-bold text-[#0F766E]"
              >
                المكان
              </th>
              <td className="border border-[#94A3B8] py-2.5 px-4 text-center text-sm sm:text-base font-bold text-slate-900">
                {locationDisplay}
              </td>
            </tr>

            <tr>
              <th
                scope="row"
                className="bg-[#E6F7F5] border border-[#94A3B8] py-4 px-3 text-center text-sm sm:text-base font-bold text-[#0F766E] align-middle"
              >
                الموضوعات
              </th>
              <td className="border border-[#94A3B8] py-4 px-5 text-right align-top">
                <ol className="space-y-2.5 text-sm sm:text-[15px] font-bold text-slate-900 leading-7">
                  {/* 1. Accomplished from previous month */}
                  <li>
                    <div>
                      <span className="font-metric text-[#0D9488] ml-1.5">1.</span>
                      <span>ما تم إنجازه من اجتماع شهر {prevMonthPlain}</span>
                    </div>
                    {showSelectedSubItems && accomplishedTopics.length > 0 && (
                      <ul className="mt-1 mr-6 space-y-1 text-xs sm:text-sm font-normal text-[#047857] list-disc">
                        {accomplishedTopics.map((item) => (
                          <li key={item.id}>{item.topic}</li>
                        ))}
                      </ul>
                    )}
                  </li>

                  {/* 2. Not accomplished from previous month */}
                  <li>
                    <div>
                      <span className="font-metric text-[#0D9488] ml-1.5">2.</span>
                      <span>ما لم يتم إنجازه من اجتماع شهر {prevMonthPlain}</span>
                    </div>
                    {showSelectedSubItems && notAccomplishedTopics.length > 0 && (
                      <ul className="mt-1 mr-6 space-y-1 text-xs sm:text-sm font-normal text-[#B91C1C] list-disc">
                        {notAccomplishedTopics.map((item) => (
                          <li key={item.id}>{item.topic}</li>
                        ))}
                      </ul>
                    )}
                  </li>

                  {/* 3. Current month topics */}
                  <li>
                    <div>
                      <span className="font-metric text-[#0D9488] ml-1.5">3.</span>
                      <span>موضوعات اجتماع شهر {currMonthPlain}</span>
                    </div>
                    {showSelectedSubItems && currentTopics.length > 0 && (
                      <ul className="mt-1 mr-6 space-y-1 text-xs sm:text-sm font-normal text-slate-700 list-disc">
                        {currentTopics.map((item) => (
                          <li key={item.id}>{item.topic}</li>
                        ))}
                      </ul>
                    )}
                  </li>

                  {/* 4, 5, 6... Extra standard/custom agenda items */}
                  {extraItems.map((itemText, idx) => (
                    <li key={`${idx}-${itemText}`}>
                      <span className="font-metric text-[#0D9488] ml-1.5">{idx + 4}.</span>
                      <span>{itemText}</span>
                    </li>
                  ))}
                </ol>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
