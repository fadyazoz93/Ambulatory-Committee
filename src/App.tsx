import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  Printer,
  ChevronRight,
  ChevronLeft,
  Users,
  Table2,
  Eye,
  Settings,
  Archive,
  LogOut,
  PanelRightOpen,
  PanelRightClose,
  RefreshCw,
} from 'lucide-react';
import {
  AppDataState,
  CenterStats,
  Committee,
  CommitteeMember,
  CommitteeSettings,
  MedicalCenter,
  MeetingInvitation,
  MinuteSummary,
  MonthlyMinute,
  PreviousMonthCandidate,
  TopicCategory,
  TopicItem,
  WorkspaceSection,
} from './types/minutes';
import {
  ARABIC_WEEKDAYS,
  MEETING_WEEK_ORDINALS,
  buildPreviousMonthCandidates,
  calculateScheduledMeetingDate,
  createEmptyMinute,
  deduplicateTopics,
  findPreviousMinute,
  formatArabicDate,
  formatMeetingNumberArabic,
  formatMonthKeyArabic,
  generateId,
  getArabicWeekday,
  getNextMonthKey,
  getPreviousMonthKey,
  normalizeTopicKey,
} from './utils/months';
import {
  buildDefaultCommitteeSettings,
  createStarterCommitteeForCenter,
  exportAppBackupJson,
  exportMinuteTopicsCsv,
  extractRecoverableLocalData,
  loadAppData,
  normalizeAppDataState,
  readExistingLocalAppData,
  saveAppData,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { MembersSection } from './components/MembersSection';
import { TopicsSection } from './components/TopicsSection';
import { OfficialPrintView } from './components/OfficialPrintView';
import { SettingsSection } from './components/SettingsSection';
import { ArchiveSection } from './components/ArchiveSection';
import {
  CenterLoginPage,
  CenterScheduleSelection,
} from './components/CenterLoginPage';
import { AnimatedStatusCheck } from './components/MedicalIcons';
import {
  deleteCenterFromTurso,
  deleteCommitteeFromTurso,
  deleteMinuteFromTurso,
  fetchTursoArchive,
  fetchTursoBootstrap,
  fetchTursoMinutesWindow,
  restoreBackupToTurso,
  saveCenterToTurso,
  saveCommitteeToTurso,
  saveMinuteToTurso,
  StorageBackendMode,
} from './utils/tursoApi';

function minuteToSummary(minute: MonthlyMinute): MinuteSummary {
  return {
    id: minute.id,
    committeeId: minute.committeeId,
    monthKey: minute.monthKey,
    meetingNumber:
      minute.invitation.meetingNumber || formatMeetingNumberArabic(minute.monthKey),
    meetingDate: minute.invitation.date ?? '',
    topicsCount:
      minute.accomplishedTopics.length +
      minute.notAccomplishedTopics.length +
      minute.currentTopics.length,
    membersCount: minute.members.length,
    updatedAt: minute.updatedAt,
  };
}

function mergeCommitteesLists(
  existing: Committee[],
  incoming: Committee[],
): Committee[] {
  const byId = new Map<string, Committee>();
  for (const c of existing) byId.set(c.id, c);
  for (const c of incoming) byId.set(c.id, c);
  return Array.from(byId.values());
}

function replaceCenterCommittees(
  existing: Committee[],
  centerId: string,
  incomingForCenter: Committee[],
): Committee[] {
  const otherCenters = existing.filter((c) => c.centerId !== centerId);
  return [...otherCenters, ...incomingForCenter];
}

function mergeMinutesLists(
  existing: MonthlyMinute[],
  incoming: MonthlyMinute[],
): MonthlyMinute[] {
  const byKey = new Map<string, MonthlyMinute>();
  for (const m of existing) {
    byKey.set(`${m.committeeId}::${m.monthKey}`, m);
  }
  for (const m of incoming) {
    byKey.set(`${m.committeeId}::${m.monthKey}`, m);
  }
  return Array.from(byKey.values());
}

function groupSummariesByCommittee(
  summaries: MinuteSummary[],
): Record<string, MinuteSummary[]> {
  const grouped: Record<string, MinuteSummary[]> = {};
  for (const s of summaries) {
    if (!grouped[s.committeeId]) grouped[s.committeeId] = [];
    grouped[s.committeeId].push(s);
  }
  return grouped;
}

function computeLocalCenterStats(
  state: AppDataState,
): Record<string, CenterStats> {
  const commByCenter = new Map<string, string[]>();
  for (const c of state.committees) {
    const list = commByCenter.get(c.centerId) ?? [];
    list.push(c.id);
    commByCenter.set(c.centerId, list);
  }
  const minsByComm = new Map<string, number>();
  for (const m of state.minutes) {
    minsByComm.set(m.committeeId, (minsByComm.get(m.committeeId) ?? 0) + 1);
  }

  const stats: Record<string, CenterStats> = {};
  for (const center of state.centers) {
    const commIds = commByCenter.get(center.id) ?? [];
    let minutesCount = 0;
    for (const cid of commIds) {
      minutesCount += minsByComm.get(cid) ?? 0;
    }
    stats[center.id] = {
      centerId: center.id,
      committeesCount: commIds.length,
      minutesCount,
    };
  }
  return stats;
}

export default function App() {
  const savedLocalBackupRef = useRef<AppDataState | null | undefined>(undefined);
  if (savedLocalBackupRef.current === undefined) {
    savedLocalBackupRef.current = readExistingLocalAppData();
  }

  const initialLocalDataRef = useRef<AppDataState | null>(null);
  if (!initialLocalDataRef.current) {
    initialLocalDataRef.current = loadAppData();
  }
  const initialLocal = initialLocalDataRef.current;

  const [data, setData] = useState<AppDataState>(initialLocal);
  const dataRef = useRef<AppDataState>(data);
  dataRef.current = data;
  const [storageMode, setStorageMode] = useState<StorageBackendMode>('local');
  const storageModeRef = useRef<StorageBackendMode>('local');
  const [isRecoveringLocal, setIsRecoveringLocal] = useState(false);
  const [localRecoveryDismissed, setLocalRecoveryDismissed] = useState(false);

  const [tursoCenterStats, setTursoCenterStats] = useState<
    Record<string, CenterStats>
  >({});
  const [summariesByCommittee, setSummariesByCommittee] = useState<
    Record<string, MinuteSummary[]>
  >(() => groupSummariesByCommittee(initialLocal.minutes.map(minuteToSummary)));

  const loadedCentersRef = useRef<Set<string>>(new Set());
  const archiveLoadedCentersRef = useRef<Set<string>>(new Set());
  const loadedCommitteesRef = useRef<Set<string>>(new Set());

  const minuteSyncTimersRef = useRef<Record<string, number>>({});
  const committeeSyncTimersRef = useRef<Record<string, number>>({});
  const pendingMinuteSavesRef = useRef<Map<string, MonthlyMinute>>(new Map());
  const pendingCommitteeSavesRef = useRef<
    Map<string, { committee: Committee; initialMinute?: MonthlyMinute }>
  >(new Map());
  const bootstrapPromiseRef = useRef<Promise<void> | null>(null);
  const lastRefreshAtRef = useRef<number>(0);
  const isRefreshingRef = useRef<boolean>(false);

  // Starts on the Center Login Page so the user logs into a specific medical center
  const [activeCenterId, setActiveCenterId] = useState<string | null>(null);
  const [isLoadingCenter, setIsLoadingCenter] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string>('');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('2026-12');

  const [activeSection, setActiveSection] = useState<WorkspaceSection>('members');

  const activeCenterIdRef = useRef<string | null>(activeCenterId);
  activeCenterIdRef.current = activeCenterId;
  const selectedCommitteeIdRef = useRef<string>(selectedCommitteeId);
  selectedCommitteeIdRef.current = selectedCommitteeId;
  const selectedMonthKeyRef = useRef<string>(selectedMonthKey);
  selectedMonthKeyRef.current = selectedMonthKey;
  const activeSectionRef = useRef<WorkspaceSection>(activeSection);
  activeSectionRef.current = activeSection;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('committee_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleToggleDesktopSidebar = () => {
    setDesktopSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('committee_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  // Persist to localStorage in local mode
  useEffect(() => {
    if (storageMode === 'local') {
      saveAppData(data);
    }
  }, [data, storageMode]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const flushPendingSaves = async (useKeepalive = false): Promise<void> => {
    if (storageModeRef.current !== 'turso') return;

    Object.entries(minuteSyncTimersRef.current).forEach(([id, timer]) => {
      window.clearTimeout(timer);
      delete minuteSyncTimersRef.current[id];
    });
    Object.entries(committeeSyncTimersRef.current).forEach(([id, timer]) => {
      window.clearTimeout(timer);
      delete committeeSyncTimersRef.current[id];
    });

    const committeesToSave = Array.from(pendingCommitteeSavesRef.current.entries());
    pendingCommitteeSavesRef.current.clear();

    const minutesToSave = Array.from(pendingMinuteSavesRef.current.entries());
    pendingMinuteSavesRef.current.clear();

    if (committeesToSave.length === 0 && minutesToSave.length === 0) return;

    const tasks: Promise<unknown>[] = [];
    for (const [, entry] of committeesToSave) {
      tasks.push(
        saveCommitteeToTurso(entry.committee, entry.initialMinute, {
          keepalive: useKeepalive,
        }),
      );
    }
    for (const [, minute] of minutesToSave) {
      tasks.push(saveMinuteToTurso(minute, { keepalive: useKeepalive }));
    }

    await Promise.allSettled(tasks);
  };

  // Flush pending debounced writes before tab close, hide, or unmount so edits never get dropped
  useEffect(() => {
    const handleVisibilityHide = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSaves(true);
      }
    };
    const handlePageHide = () => {
      void flushPendingSaves(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityHide);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityHide);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      void flushPendingSaves(true);
    };
  }, []);

  // Low-read Turso Bootstrap on initial mount (fetches ONLY centers list + aggregate counts)
  useEffect(() => {
    let cancelled = false;

    const initTurso = async () => {
      try {
        const res = await fetchTursoBootstrap();
        if (cancelled || res.mode !== 'turso') return;

        storageModeRef.current = 'turso';
        setStorageMode('turso');
        lastRefreshAtRef.current = Date.now();

        const remoteCenters = res.centers ?? [];
        const remoteStats = res.centerStats ?? [];

        if (remoteCenters.length === 0) {
          // Brand-new empty Turso database: seed once atomically from initial local data
          const seeded = await restoreBackupToTurso(
            initialLocal.centers,
            initialLocal.committees,
            initialLocal.minutes,
            true,
          );
          if (cancelled) return;
          if (seeded.applied) {
            initialLocal.centers.forEach((c) => {
              loadedCentersRef.current.add(c.id);
              archiveLoadedCentersRef.current.add(c.id);
            });
            initialLocal.committees.forEach((c) => loadedCommitteesRef.current.add(c.id));
            setTursoCenterStats(computeLocalCenterStats(initialLocal));
            return;
          }
          // Another tab seeded concurrently; re-fetch centers list
          const retry = await fetchTursoBootstrap();
          if (cancelled || !retry.centers) return;
          const retryStatsMap: Record<string, CenterStats> = {};
          for (const s of retry.centerStats ?? []) retryStatsMap[s.centerId] = s;
          setData({ centers: retry.centers, committees: [], minutes: [] });
          setTursoCenterStats(retryStatsMap);
          return;
        }

        const statsMap: Record<string, CenterStats> = {};
        for (const s of remoteStats) {
          statsMap[s.centerId] = s;
        }
        setData({ centers: remoteCenters, committees: [], minutes: [] });
        setSummariesByCommittee({});
        setTursoCenterStats(statsMap);
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.message && /[\u0600-\u06FF]/.test(err.message)
            ? err.message
            : null;
        if (msg) {
          showToast(msg);
        }
      }
    };

    const promise = initTurso();
    bootstrapPromiseRef.current = promise;
    return () => {
      cancelled = true;
    };
  }, [initialLocal]);

  // Lazy-load full Archive for the ACTIVE CENTER ONLY when user opens the Archive tab
  useEffect(() => {
    if (
      !activeCenterId ||
      activeSection !== 'archive' ||
      storageMode !== 'turso' ||
      archiveLoadedCentersRef.current.has(activeCenterId)
    ) {
      return;
    }

    let cancelled = false;
    const centerIdSnapshot = activeCenterId;

    const loadCenterArchive = async () => {
      try {
        const res = await fetchTursoArchive({ centerId: centerIdSnapshot });
        if (cancelled || res.mode !== 'turso') return;
        archiveLoadedCentersRef.current.add(centerIdSnapshot);
        setData((prev) => {
          const merged = mergeMinutesLists(prev.minutes, res.minutes);
          const centerCommIds = new Set(
            prev.committees
              .filter((c) => c.centerId === centerIdSnapshot)
              .map((c) => c.id),
          );
          centerCommIds.forEach((id) => loadedCommitteesRef.current.add(id));
          const centerMins = merged.filter((m) => centerCommIds.has(m.committeeId));
          const groupedForCenter = groupSummariesByCommittee(
            centerMins.map(minuteToSummary),
          );
          setSummariesByCommittee((prevSum) => ({
            ...prevSum,
            ...groupedForCenter,
          }));
          setTursoCenterStats((prevStats) => ({
            ...prevStats,
            [centerIdSnapshot]: {
              centerId: centerIdSnapshot,
              committeesCount: centerCommIds.size,
              minutesCount: centerMins.length,
            },
          }));
          return { ...prev, minutes: merged };
        });
      } catch {
        showToast('تعذر تحميل الأرشيف من قاعدة البيانات');
      }
    };

    void loadCenterArchive();
    return () => {
      cancelled = true;
    };
  }, [activeCenterId, activeSection, storageMode]);

  const adjustCenterStatsDelta = (
    centerId: string,
    committeesDelta: number,
    minutesDelta: number,
  ) => {
    setTursoCenterStats((prev) => {
      const curr = prev[centerId] ?? {
        centerId,
        committeesCount: 0,
        minutesCount: 0,
      };
      return {
        ...prev,
        [centerId]: {
          centerId,
          committeesCount: Math.max(0, curr.committeesCount + committeesDelta),
          minutesCount: Math.max(0, curr.minutesCount + minutesDelta),
        },
      };
    });
  };

  const upsertLocalSummary = (minute: MonthlyMinute) => {
    const summary = minuteToSummary(minute);
    setSummariesByCommittee((prev) => {
      const list = prev[minute.committeeId] ?? [];
      const exists = list.some(
        (s) => s.id === summary.id || s.monthKey === summary.monthKey,
      );
      const nextList = exists
        ? list.map((s) =>
            s.id === summary.id || s.monthKey === summary.monthKey ? summary : s,
          )
        : [summary, ...list];
      return {
        ...prev,
        [minute.committeeId]: nextList.sort((a, b) =>
          b.monthKey.localeCompare(a.monthKey),
        ),
      };
    });
  };

  const scheduleMinuteSync = (minute: MonthlyMinute, immediate = false) => {
    if (storageModeRef.current !== 'turso') return;
    pendingMinuteSavesRef.current.set(minute.id, minute);
    const existingTimer = minuteSyncTimersRef.current[minute.id];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      delete minuteSyncTimersRef.current[minute.id];
    }

    const run = async () => {
      if (pendingMinuteSavesRef.current.get(minute.id) === minute) {
        pendingMinuteSavesRef.current.delete(minute.id);
      }
      try {
        await saveMinuteToTurso(minute);
      } catch {
        showToast('تعذر مزامنة التعديلات مع قاعدة البيانات');
      }
    };

    if (immediate) {
      void run();
      return;
    }

    minuteSyncTimersRef.current[minute.id] = window.setTimeout(() => {
      delete minuteSyncTimersRef.current[minute.id];
      void run();
    }, 600);
  };

  const scheduleCommitteeSync = (
    committee: Committee,
    initialMinute?: MonthlyMinute,
    immediate = false,
  ) => {
    if (storageModeRef.current !== 'turso') return;
    pendingCommitteeSavesRef.current.set(committee.id, { committee, initialMinute });
    const existingTimer = committeeSyncTimersRef.current[committee.id];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      delete committeeSyncTimersRef.current[committee.id];
    }

    const run = async () => {
      const pending = pendingCommitteeSavesRef.current.get(committee.id);
      if (pending && pending.committee === committee) {
        pendingCommitteeSavesRef.current.delete(committee.id);
      }
      try {
        await saveCommitteeToTurso(committee, initialMinute);
      } catch {
        showToast('تعذر حفظ بيانات اللجنة في قاعدة البيانات');
      }
    };

    if (immediate) {
      void run();
      return;
    }

    committeeSyncTimersRef.current[committee.id] = window.setTimeout(() => {
      delete committeeSyncTimersRef.current[committee.id];
      void run();
    }, 600);
  };

  const handleRefreshFromServer = async (silent = false) => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    if (!silent) setIsRefreshing(true);

    try {
      await flushPendingSaves(false);

      if (storageModeRef.current !== 'turso') {
        const probe = await fetchTursoBootstrap();
        if (probe.mode !== 'turso') {
          if (!silent) {
            showToast(
              'التطبيق يعمل حالياً بالتخزين المحلي على هذا الجهاز فقط — لمزامنة البيانات بين سطح المكتب والهاتف يلزم ربط قاعدة بيانات Turso أو نقل نسخة احتياطية',
            );
          }
          return;
        }

        storageModeRef.current = 'turso';
        setStorageMode('turso');
        const statsMap: Record<string, CenterStats> = {};
        for (const s of probe.centerStats ?? []) statsMap[s.centerId] = s;
        loadedCentersRef.current.clear();
        loadedCommitteesRef.current.clear();
        archiveLoadedCentersRef.current.clear();
        setData({ centers: probe.centers ?? [], committees: [], minutes: [] });
        setSummariesByCommittee({});
        setTursoCenterStats(statsMap);
        setActiveCenterId(null);
        setSelectedCommitteeId('');
        lastRefreshAtRef.current = Date.now();
        if (!silent) {
          showToast('تم الاتصال بقاعدة البيانات وتحديث البيانات');
        }
        return;
      }

      const currentCenterId = activeCenterIdRef.current;
      const currentCommitteeId = selectedCommitteeIdRef.current;
      const currentMonthKey = selectedMonthKeyRef.current;
      const currentSection = activeSectionRef.current;

      if (!currentCenterId) {
        const res = await fetchTursoBootstrap();
        if (res.mode !== 'turso') return;
        const statsMap: Record<string, CenterStats> = {};
        for (const s of res.centerStats ?? []) statsMap[s.centerId] = s;
        loadedCentersRef.current.clear();
        loadedCommitteesRef.current.clear();
        archiveLoadedCentersRef.current.clear();
        setData((prev) => ({
          ...prev,
          centers: res.centers ?? prev.centers,
        }));
        setTursoCenterStats(statsMap);
        lastRefreshAtRef.current = Date.now();
        if (!silent) {
          showToast('تم تحديث قائمة المراكز من قاعدة البيانات');
        }
        return;
      }

      const res = await fetchTursoBootstrap(
        currentCenterId,
        currentCommitteeId || undefined,
        currentMonthKey || undefined,
        true,
      );
      if (res.mode !== 'turso') return;

      const remoteCommittees = (res.committees ?? []).map((c) => {
        const latestForComm = (res.minutes ?? [])
          .filter((m) => m.committeeId === c.id)
          .sort((a, b) => b.monthKey.localeCompare(a.monthKey))[0];
        return {
          ...c,
          centerId: c.centerId || currentCenterId,
          settings: buildDefaultCommitteeSettings(c, latestForComm),
        };
      });
      const remoteMinutes = res.minutes ?? [];

      loadedCentersRef.current.add(currentCenterId);
      if (res.activeCommitteeId) {
        loadedCommitteesRef.current.add(res.activeCommitteeId);
        setSummariesByCommittee((prev) => ({
          ...prev,
          [res.activeCommitteeId as string]: res.summaries ?? [],
        }));
      }
      if (res.centerStats) {
        const statsMap: Record<string, CenterStats> = {};
        for (const s of res.centerStats) statsMap[s.centerId] = s;
        setTursoCenterStats((prev) => ({ ...prev, ...statsMap }));
      }

      let archiveMinutes: MonthlyMinute[] = [];
      if (currentSection === 'archive') {
        const archiveRes = await fetchTursoArchive({ centerId: currentCenterId });
        if (archiveRes.mode === 'turso') {
          archiveMinutes = archiveRes.minutes;
          archiveLoadedCentersRef.current.add(currentCenterId);
        }
      } else {
        archiveLoadedCentersRef.current.delete(currentCenterId);
      }

      const incomingMinutes = mergeMinutesLists(remoteMinutes, archiveMinutes);

      setData((prev) => ({
        centers: res.centers ?? prev.centers,
        committees: replaceCenterCommittees(
          prev.committees,
          currentCenterId,
          remoteCommittees,
        ),
        minutes: mergeMinutesLists(prev.minutes, incomingMinutes),
      }));

      lastRefreshAtRef.current = Date.now();
      if (!silent) {
        showToast('تم تحديث البيانات من قاعدة البيانات بنجاح');
      }
    } catch (err) {
      if (!silent) {
        const msg =
          err instanceof Error && err.message && /[\u0600-\u06FF]/.test(err.message)
            ? err.message
            : 'تعذر تحديث البيانات من قاعدة البيانات';
        showToast(msg);
      }
    } finally {
      isRefreshingRef.current = false;
      if (!silent) setIsRefreshing(false);
    }
  };

  // Automatically pull fresh cross-device updates when returning to this tab/app (e.g. phone after desktop edit)
  useEffect(() => {
    const maybeAutoRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      if (storageModeRef.current !== 'turso') return;
      if (
        pendingMinuteSavesRef.current.size > 0 ||
        pendingCommitteeSavesRef.current.size > 0
      ) {
        return;
      }
      if (Date.now() - lastRefreshAtRef.current < 8000) return;
      void handleRefreshFromServer(true);
    };

    document.addEventListener('visibilitychange', maybeAutoRefresh);
    window.addEventListener('focus', maybeAutoRefresh);
    return () => {
      document.removeEventListener('visibilitychange', maybeAutoRefresh);
      window.removeEventListener('focus', maybeAutoRefresh);
    };
  }, []);

  // =========================================================================
  // CENTER STATS, ISOLATION & NAVIGATION
  // =========================================================================

  const centerStatsMap: Record<string, CenterStats> = useMemo(() => {
    const localComputed = computeLocalCenterStats(data);
    if (storageMode === 'local') return localComputed;

    const merged: Record<string, CenterStats> = {};
    for (const center of data.centers) {
      if (archiveLoadedCentersRef.current.has(center.id)) {
        merged[center.id] = localComputed[center.id];
      } else {
        merged[center.id] = tursoCenterStats[center.id] ?? localComputed[center.id];
      }
    }
    return merged;
  }, [data, storageMode, tursoCenterStats]);

  const activeCenter: MedicalCenter | undefined = useMemo(
    () =>
      activeCenterId
        ? data.centers.find((c) => c.id === activeCenterId)
        : undefined,
    [data.centers, activeCenterId],
  );

  // Strictly isolated committees & minutes belonging ONLY to the active center
  const centerCommittees: Committee[] = useMemo(() => {
    if (!activeCenter) return [];
    return data.committees.filter((c) => c.centerId === activeCenter.id);
  }, [data.committees, activeCenter]);

  const centerCommitteeIds = useMemo(
    () => new Set(centerCommittees.map((c) => c.id)),
    [centerCommittees],
  );

  const centerMinutes: MonthlyMinute[] = useMemo(() => {
    if (!activeCenter) return [];
    return data.minutes.filter((m) => centerCommitteeIds.has(m.committeeId));
  }, [data.minutes, activeCenter, centerCommitteeIds]);

  const activeCommittee: Committee | undefined = useMemo(
    () =>
      centerCommittees.find((c) => c.id === selectedCommitteeId) ??
      centerCommittees[0],
    [centerCommittees, selectedCommitteeId],
  );

  const committeeMinutes = useMemo(() => {
    if (!activeCommittee) return [];
    return centerMinutes.filter((m) => m.committeeId === activeCommittee.id);
  }, [centerMinutes, activeCommittee]);

  const activeCommitteeSummaries: MinuteSummary[] = useMemo(() => {
    if (!activeCommittee) return [];
    const fromState = summariesByCommittee[activeCommittee.id] ?? [];
    const byMonth = new Map<string, MinuteSummary>();
    for (const s of fromState) {
      byMonth.set(s.monthKey, s);
    }
    for (const m of committeeMinutes) {
      byMonth.set(m.monthKey, minuteToSummary(m));
    }
    return Array.from(byMonth.values()).sort((a, b) =>
      b.monthKey.localeCompare(a.monthKey),
    );
  }, [activeCommittee, summariesByCommittee, committeeMinutes]);

  const activeMinute: MonthlyMinute | undefined = useMemo(() => {
    if (!activeCommittee) return undefined;
    return (
      committeeMinutes.find((m) => m.monthKey === selectedMonthKey) ??
      [...committeeMinutes].sort((a, b) => b.monthKey.localeCompare(a.monthKey))[0]
    );
  }, [activeCommittee, committeeMinutes, selectedMonthKey]);

  const { minute: previousMinute, isExactPreviousMonth } = useMemo(() => {
    if (!activeCommittee || !activeMinute) {
      return { minute: null, isExactPreviousMonth: false };
    }
    return findPreviousMinute(
      centerMinutes,
      activeCommittee.id,
      activeMinute.monthKey,
    );
  }, [centerMinutes, activeCommittee, activeMinute]);

  const previousCandidates: PreviousMonthCandidate[] = useMemo(() => {
    if (!activeMinute) return [];
    return buildPreviousMonthCandidates(activeMinute, previousMinute);
  }, [activeMinute, previousMinute]);

  const memberNames = useMemo(
    () =>
      activeMinute
        ? activeMinute.members.map((m) => m.name).filter((n) => n.trim().length > 0)
        : [],
    [activeMinute],
  );

  const ownerSuggestions = useMemo(() => {
    if (!activeMinute) return [];
    const list: string[] = [];
    const seen = new Set<string>();
    const pushUnique = (raw: string | undefined) => {
      const clean = (raw ?? '').trim();
      if (!clean || clean === '—') return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };
    for (const m of activeMinute.members) {
      pushUnique(m.name);
    }
    for (const m of activeMinute.members) {
      pushUnique(m.department);
    }
    return list;
  }, [activeMinute]);

  const handleLoginCenter = async (
    centerId: string,
    scheduleOverride?: CenterScheduleSelection,
  ) => {
    setIsLoadingCenter(true);
    try {
      // Wait for initial Turso bootstrap if still in progress so we never enter stale localStorage before cloud connects
      if (bootstrapPromiseRef.current) {
        await bootstrapPromiseRef.current;
      }
      await flushPendingSaves(false);

      const latestData = dataRef.current;
      const targetCenter = latestData.centers.find((c) => c.id === centerId);
      if (!targetCenter) return;

      let currentCommittees = latestData.committees;
      let currentMinutes = latestData.minutes;

      // Always fetch fresh center data from Turso on login so edits made on desktop/other devices appear immediately
      if (storageModeRef.current === 'turso') {
        const res = await fetchTursoBootstrap(centerId, undefined, undefined, false);
        loadedCentersRef.current.add(centerId);
        archiveLoadedCentersRef.current.delete(centerId);
        lastRefreshAtRef.current = Date.now();

        const remoteCommittees = (res.committees ?? []).map((c) => {
          const latestForComm = (res.minutes ?? [])
            .filter((m) => m.committeeId === c.id)
            .sort((a, b) => b.monthKey.localeCompare(a.monthKey))[0];
          return {
            ...c,
            centerId: c.centerId || centerId,
            settings: buildDefaultCommitteeSettings(c, latestForComm),
          };
        });
        const remoteMinutes = res.minutes ?? [];

        currentCommittees = replaceCenterCommittees(
          currentCommittees,
          centerId,
          remoteCommittees,
        );
        currentMinutes = mergeMinutesLists(currentMinutes, remoteMinutes);

        setData((prev) => ({
          ...prev,
          committees: replaceCenterCommittees(
            prev.committees,
            centerId,
            remoteCommittees,
          ),
          minutes: mergeMinutesLists(prev.minutes, remoteMinutes),
        }));

        if (res.activeCommitteeId) {
          loadedCommitteesRef.current.add(res.activeCommitteeId);
          setSummariesByCommittee((prev) => ({
            ...prev,
            [res.activeCommitteeId as string]: res.summaries ?? [],
          }));
        }
        if (res.centerStats) {
          const statsMap: Record<string, CenterStats> = {};
          for (const s of res.centerStats) statsMap[s.centerId] = s;
          setTursoCenterStats((prev) => ({ ...prev, ...statsMap }));
        }
      }

      // Check if the user set or updated the automatic monthly schedule from the login card
      const prevWeekday =
        typeof targetCenter.meetingWeekday === 'number'
          ? targetCenter.meetingWeekday
          : null;
      const prevOrdinal = targetCenter.meetingWeekOrdinal ?? 'first';
      const hasScheduleChanged =
        scheduleOverride !== undefined &&
        (scheduleOverride.meetingWeekday !== prevWeekday ||
          scheduleOverride.meetingWeekOrdinal !== prevOrdinal);

      const effectiveCenter: MedicalCenter = hasScheduleChanged
        ? {
            ...targetCenter,
            meetingWeekday: scheduleOverride.meetingWeekday,
            meetingWeekOrdinal: scheduleOverride.meetingWeekOrdinal,
          }
        : targetCenter;

      if (hasScheduleChanged) {
        const updatedCenterCommittees: Committee[] = [];
        currentCommittees = currentCommittees.map((c) => {
          if (c.centerId !== centerId) return c;
          const updatedComm: Committee = {
            ...c,
            settings: {
              ...buildDefaultCommitteeSettings(c),
              meetingWeekday: effectiveCenter.meetingWeekday,
              meetingWeekOrdinal: effectiveCenter.meetingWeekOrdinal,
            },
          };
          updatedCenterCommittees.push(updatedComm);
          return updatedComm;
        });

        setData((prev) => ({
          ...prev,
          centers: prev.centers.map((c) =>
            c.id === centerId ? effectiveCenter : c,
          ),
          committees: prev.committees.map((c) => {
            const matched = updatedCenterCommittees.find((uc) => uc.id === c.id);
            return matched ?? c;
          }),
        }));

        if (storageModeRef.current === 'turso') {
          void saveCenterToTurso(effectiveCenter).catch(() => {
            showToast('تعذر حفظ موعد الاجتماع التلقائي للمركز');
          });
          updatedCenterCommittees.forEach((uc) => scheduleCommitteeSync(uc, undefined, true));
        }
      }

      const thisCenterCommittees = currentCommittees.filter(
        (c) => c.centerId === centerId,
      );

      // Ensure the center has at least one committee & minute so workspace is immediately usable
      if (thisCenterCommittees.length === 0) {
        const { committee, minute } = createStarterCommitteeForCenter(
          effectiveCenter,
          '2026-12',
        );
        loadedCentersRef.current.add(centerId);
        loadedCommitteesRef.current.add(committee.id);
        setData((prev) => ({
          ...prev,
          committees: [...prev.committees, committee],
          minutes: [...prev.minutes, minute],
        }));
        upsertLocalSummary(minute);
        adjustCenterStatsDelta(centerId, 1, 1);
        scheduleCommitteeSync(committee, minute, true);

        setActiveCenterId(centerId);
        setSelectedCommitteeId(committee.id);
        setSelectedMonthKey(minute.monthKey);
        setActiveSection('members');
        showToast(`تم الدخول إلى ${effectiveCenter.name}`);
        return;
      }

      const firstCommittee = thisCenterCommittees[0];
      const commMins = currentMinutes
        .filter((m) => m.committeeId === firstCommittee.id)
        .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

      let targetMonth = commMins[0]?.monthKey;
      if (!targetMonth) {
        const freshMinute = createEmptyMinute(firstCommittee, '2026-12', null);
        setData((prev) => ({
          ...prev,
          minutes: [...prev.minutes, freshMinute],
        }));
        upsertLocalSummary(freshMinute);
        adjustCenterStatsDelta(centerId, 0, 1);
        scheduleMinuteSync(freshMinute, true);
        targetMonth = freshMinute.monthKey;
      } else if (
        hasScheduleChanged &&
        typeof effectiveCenter.meetingWeekday === 'number' &&
        commMins[0]
      ) {
        const latestMin = commMins[0];
        const scheduledDate = calculateScheduledMeetingDate(
          latestMin.monthKey,
          effectiveCenter.meetingWeekday,
          effectiveCenter.meetingWeekOrdinal,
        );
        if (scheduledDate && scheduledDate !== latestMin.invitation.date) {
          const updatedMinute: MonthlyMinute = {
            ...latestMin,
            invitation: {
              ...latestMin.invitation,
              date: scheduledDate,
            },
            updatedAt: new Date().toISOString(),
          };
          setData((prev) => ({
            ...prev,
            minutes: prev.minutes.map((m) =>
              m.id === updatedMinute.id ? updatedMinute : m,
            ),
          }));
          upsertLocalSummary(updatedMinute);
          scheduleMinuteSync(updatedMinute, true);
        }
      }

      setActiveCenterId(centerId);
      setSelectedCommitteeId(firstCommittee.id);
      setSelectedMonthKey(targetMonth);
      setActiveSection('members');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (hasScheduleChanged && typeof effectiveCenter.meetingWeekday === 'number') {
        const scheduledPreview = calculateScheduledMeetingDate(
          targetMonth,
          effectiveCenter.meetingWeekday,
          effectiveCenter.meetingWeekOrdinal,
        );
        showToast(
          scheduledPreview
            ? `تم الدخول إلى ${effectiveCenter.name} وتحديث موعد الاجتماع إلى ${getArabicWeekday(scheduledPreview)} ${formatArabicDate(scheduledPreview)}`
            : `تم الدخول إلى ${effectiveCenter.name} وحفظ موعد الاجتماع التلقائي`,
        );
      } else {
        showToast(`تم الدخول إلى ${effectiveCenter.name}`);
      }
    } catch {
      showToast('تعذر تحميل بيانات المركز من قاعدة البيانات');
    } finally {
      setIsLoadingCenter(false);
    }
  };

  const handleLogoutToCenterLogin = () => {
    void flushPendingSaves(false);
    setActiveCenterId(null);
    setSelectedCommitteeId('');
    setActiveSection('members');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddCenter = (
    name: string,
    organization: string,
    description: string,
    loginAfterCreate: boolean,
    schedule?: CenterScheduleSelection,
  ) => {
    const newCenter: MedicalCenter = {
      id: generateId('center'),
      name: name.trim(),
      organization: organization.trim(),
      description: description.trim(),
      createdAt: new Date().toISOString(),
      meetingWeekday:
        typeof schedule?.meetingWeekday === 'number'
          ? schedule.meetingWeekday
          : null,
      meetingWeekOrdinal: schedule?.meetingWeekOrdinal ?? 'first',
    };

    const { committee, minute } = createStarterCommitteeForCenter(
      newCenter,
      '2026-12',
    );

    loadedCentersRef.current.add(newCenter.id);
    archiveLoadedCentersRef.current.add(newCenter.id);
    loadedCommitteesRef.current.add(committee.id);

    setData((prev) => ({
      centers: [...prev.centers, newCenter],
      committees: [...prev.committees, committee],
      minutes: [...prev.minutes, minute],
    }));
    upsertLocalSummary(minute);
    setTursoCenterStats((prev) => ({
      ...prev,
      [newCenter.id]: {
        centerId: newCenter.id,
        committeesCount: 1,
        minutesCount: 1,
      },
    }));

    if (storageModeRef.current === 'turso') {
      void saveCenterToTurso(newCenter, committee, minute).catch(() => {
        showToast('تعذر حفظ المركز الجديد في قاعدة البيانات');
      });
    }

    if (loginAfterCreate) {
      setActiveCenterId(newCenter.id);
      setSelectedCommitteeId(committee.id);
      setSelectedMonthKey(minute.monthKey);
      setActiveSection('members');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`تم إنشاء المركز «${newCenter.name}» والدخول إليه بنجاح`);
    } else {
      showToast(`تم إضافة المركز «${newCenter.name}» إلى قائمة المراكز`);
    }
  };

  const handleUpdateCenterSchedule = (
    centerId: string,
    schedule: CenterScheduleSelection,
  ) => {
    const targetCenter = data.centers.find((c) => c.id === centerId);
    if (!targetCenter) return;

    const updatedCenter: MedicalCenter = {
      ...targetCenter,
      meetingWeekday:
        typeof schedule.meetingWeekday === 'number'
          ? schedule.meetingWeekday
          : null,
      meetingWeekOrdinal: schedule.meetingWeekOrdinal,
    };

    const updatedCenterCommittees: Committee[] = [];
    const updatedMinutesMap = new Map<string, MonthlyMinute>();

    const nextCommittees = data.committees.map((c) => {
      if (c.centerId !== centerId) return c;
      const updatedComm: Committee = {
        ...c,
        settings: {
          ...buildDefaultCommitteeSettings(c),
          meetingWeekday: updatedCenter.meetingWeekday,
          meetingWeekOrdinal: updatedCenter.meetingWeekOrdinal,
        },
      };
      updatedCenterCommittees.push(updatedComm);
      return updatedComm;
    });

    // If a weekday is selected, immediately update the active minute's date (when inside this center)
    // or the latest minute of this center's loaded committees so the change is reflected right away.
    if (typeof updatedCenter.meetingWeekday === 'number') {
      if (activeCenterId === centerId && activeMinute) {
        const scheduledDate = calculateScheduledMeetingDate(
          activeMinute.monthKey,
          updatedCenter.meetingWeekday,
          updatedCenter.meetingWeekOrdinal,
        );
        if (scheduledDate && scheduledDate !== activeMinute.invitation.date) {
          updatedMinutesMap.set(activeMinute.id, {
            ...activeMinute,
            invitation: {
              ...activeMinute.invitation,
              date: scheduledDate,
            },
            updatedAt: new Date().toISOString(),
          });
        }
      } else {
        for (const comm of updatedCenterCommittees) {
          const latestMin = data.minutes
            .filter((m) => m.committeeId === comm.id)
            .sort((a, b) => b.monthKey.localeCompare(a.monthKey))[0];
          if (!latestMin) continue;
          const scheduledDate = calculateScheduledMeetingDate(
            latestMin.monthKey,
            updatedCenter.meetingWeekday,
            updatedCenter.meetingWeekOrdinal,
          );
          if (scheduledDate && scheduledDate !== latestMin.invitation.date) {
            updatedMinutesMap.set(latestMin.id, {
              ...latestMin,
              invitation: {
                ...latestMin.invitation,
                date: scheduledDate,
              },
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }
    }

    setData((prev) => ({
      centers: prev.centers.map((c) =>
        c.id === centerId ? updatedCenter : c,
      ),
      committees: nextCommittees,
      minutes: prev.minutes.map((m) => updatedMinutesMap.get(m.id) ?? m),
    }));

    updatedMinutesMap.forEach((m) => {
      upsertLocalSummary(m);
      scheduleMinuteSync(m, true);
    });

    if (storageModeRef.current === 'turso') {
      void saveCenterToTurso(updatedCenter).catch(() => {
        showToast('تعذر حفظ موعد الاجتماع التلقائي في قاعدة البيانات');
      });
      updatedCenterCommittees.forEach((uc) =>
        scheduleCommitteeSync(uc, undefined, true),
      );
    }

    if (typeof updatedCenter.meetingWeekday === 'number') {
      const dayLabel =
        ARABIC_WEEKDAYS.find((d) => d.value === updatedCenter.meetingWeekday)
          ?.label ?? '';
      const ordLabel =
        MEETING_WEEK_ORDINALS.find(
          (o) => o.value === updatedCenter.meetingWeekOrdinal,
        )?.label ?? '';
      showToast(
        `تم تحديث موعد الاجتماع التلقائي لـ «${updatedCenter.name}» إلى ${dayLabel} (${ordLabel})`,
      );
    } else {
      showToast(
        `تم تحويل موعد الاجتماع لـ «${updatedCenter.name}» إلى الوضع اليدوي`,
      );
    }
  };

  const handleDeleteCenter = (centerId: string) => {
    const targetCenter = data.centers.find((c) => c.id === centerId);
    if (!targetCenter) return;

    const removedCommitteeIds = new Set(
      data.committees.filter((c) => c.centerId === centerId).map((c) => c.id),
    );
    const removedMinuteIds = new Set(
      data.minutes
        .filter((m) => removedCommitteeIds.has(m.committeeId))
        .map((m) => m.id),
    );

    // Cancel any queued debounce timers for deleted committees or minutes
    removedCommitteeIds.forEach((cid) => {
      const timer = committeeSyncTimersRef.current[cid];
      if (timer) {
        window.clearTimeout(timer);
        delete committeeSyncTimersRef.current[cid];
      }
      pendingCommitteeSavesRef.current.delete(cid);
      loadedCommitteesRef.current.delete(cid);
    });
    removedMinuteIds.forEach((mid) => {
      const timer = minuteSyncTimersRef.current[mid];
      if (timer) {
        window.clearTimeout(timer);
        delete minuteSyncTimersRef.current[mid];
      }
      pendingMinuteSavesRef.current.delete(mid);
    });

    loadedCentersRef.current.delete(centerId);
    archiveLoadedCentersRef.current.delete(centerId);

    setData((prev) => {
      const nextCenters = prev.centers.filter((c) => c.id !== centerId);
      const nextCommittees = prev.committees.filter((c) => c.centerId !== centerId);
      const nextMinutes = prev.minutes.filter(
        (m) => !removedCommitteeIds.has(m.committeeId),
      );
      return {
        centers: nextCenters,
        committees: nextCommittees,
        minutes: nextMinutes,
      };
    });

    setSummariesByCommittee((prev) => {
      const next = { ...prev };
      removedCommitteeIds.forEach((cid) => {
        delete next[cid];
      });
      return next;
    });

    setTursoCenterStats((prev) => {
      const next = { ...prev };
      delete next[centerId];
      return next;
    });

    if (activeCenterId === centerId) {
      setActiveCenterId(null);
      setSelectedCommitteeId('');
      setActiveSection('members');
    }

    if (storageModeRef.current === 'turso') {
      void deleteCenterFromTurso(centerId).catch(() => {
        showToast('تعذر حذف بيانات المركز من قاعدة البيانات');
      });
    }

    showToast(
      `تم حذف المركز «${targetCenter.name}» وجميع لجانه ومحاضره نهائياً`,
    );
  };

  // =========================================================================
  // COMMITTEE & MINUTE HANDLERS (STRICTLY SCOPED TO ACTIVE CENTER)
  // =========================================================================

  const updateActiveMinute = (updater: (minute: MonthlyMinute) => MonthlyMinute) => {
    if (!activeMinute) return;
    const updated: MonthlyMinute = {
      ...updater(activeMinute),
      updatedAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      minutes: prev.minutes.map((m) => (m.id === updated.id ? updated : m)),
    }));
    upsertLocalSummary(updated);
    scheduleMinuteSync(updated);
  };

  const handleSelectCommittee = async (committeeId: string) => {
    if (!activeCenter) return;
    if (storageModeRef.current === 'turso') {
      await flushPendingSaves(false);
      try {
        const res = await fetchTursoMinutesWindow(committeeId, undefined, true);
        loadedCommitteesRef.current.add(committeeId);
        lastRefreshAtRef.current = Date.now();

        if (res.summaries) {
          setSummariesByCommittee((prev) => ({
            ...prev,
            [committeeId]: res.summaries ?? [],
          }));
        }

        if (res.minutes.length > 0) {
          setData((prev) => ({
            ...prev,
            minutes: mergeMinutesLists(prev.minutes, res.minutes),
          }));
          const latestRemote = [...res.minutes].sort((a, b) =>
            b.monthKey.localeCompare(a.monthKey),
          )[0];
          setSelectedCommitteeId(committeeId);
          setSelectedMonthKey(latestRemote.monthKey);
          setActiveSection('members');
          return;
        }
      } catch {
        showToast('تعذر تحميل محاضر اللجنة من قاعدة البيانات');
      }
    }

    setSelectedCommitteeId(committeeId);

    const commMins = centerMinutes
      .filter((m) => m.committeeId === committeeId)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    if (commMins.length > 0) {
      setSelectedMonthKey(commMins[0].monthKey);
      setActiveSection('members');
    } else {
      const targetCommittee = centerCommittees.find((c) => c.id === committeeId);
      if (targetCommittee) {
        const fresh = createEmptyMinute(targetCommittee, '2026-12', null);
        setData((prev) => ({ ...prev, minutes: [...prev.minutes, fresh] }));
        upsertLocalSummary(fresh);
        adjustCenterStatsDelta(activeCenter.id, 0, 1);
        scheduleMinuteSync(fresh, true);
        setSelectedMonthKey(fresh.monthKey);
        setActiveSection('members');
      }
    }
  };

  const handleAddCommittee = (
    name: string,
    organization: string,
    description: string,
  ) => {
    if (!activeCenter) return;
    const headerLines = organization.trim()
      ? `${activeCenter.name}\n${organization.trim()}`
      : activeCenter.organization.trim()
        ? `${activeCenter.organization.trim()}\n${activeCenter.name}`
        : activeCenter.name;

    const baseCommittee: Committee = {
      id: generateId('comm'),
      centerId: activeCenter.id,
      name,
      organization: headerLines,
      description,
      createdAt: new Date().toISOString(),
    };
    const newCommittee: Committee = {
      ...baseCommittee,
      settings: {
        ...buildDefaultCommitteeSettings(baseCommittee),
        headerLines,
        approverTitle: `مدير ${activeCenter.name}`,
        meetingWeekday:
          typeof activeCenter.meetingWeekday === 'number'
            ? activeCenter.meetingWeekday
            : null,
        meetingWeekOrdinal: activeCenter.meetingWeekOrdinal ?? 'first',
      },
    };
    const initialMinute = createEmptyMinute(newCommittee, selectedMonthKey, null);
    loadedCommitteesRef.current.add(newCommittee.id);
    setData((prev) => ({
      ...prev,
      committees: [...prev.committees, newCommittee],
      minutes: [...prev.minutes, initialMinute],
    }));
    upsertLocalSummary(initialMinute);
    adjustCenterStatsDelta(activeCenter.id, 1, 1);
    scheduleCommitteeSync(newCommittee, initialMinute, true);
    setSelectedCommitteeId(newCommittee.id);
    setSelectedMonthKey(initialMinute.monthKey);
    setActiveSection('members');
    showToast(`تم إنشاء ${name} ضمن ${activeCenter.name} بنجاح`);
  };

  const handleEditCommittee = (
    committeeId: string,
    name: string,
    organization: string,
    description: string,
  ) => {
    if (!activeCenter) return;
    const target = data.committees.find(
      (c) => c.id === committeeId && c.centerId === activeCenter.id,
    );
    if (!target) return;

    const cleanName = name.trim();
    if (!cleanName) return;

    const cleanOrg = organization.trim();
    const cleanDesc = description.trim();
    const baseSettings = buildDefaultCommitteeSettings(target);
    const oldName = target.name.trim();
    const updatedCommittee: Committee = {
      ...target,
      name: cleanName,
      organization: cleanOrg,
      description: cleanDesc,
      settings: {
        ...baseSettings,
        headerLines: cleanOrg || baseSettings.headerLines,
        agendaPageTitle:
          baseSettings.agendaPageTitle === `جدول أعمال ${oldName}`
            ? `جدول أعمال ${cleanName}`
            : baseSettings.agendaPageTitle,
        attendancePageTitle:
          baseSettings.attendancePageTitle === `حضور اجتماع ${oldName}`
            ? `حضور اجتماع ${cleanName}`
            : baseSettings.attendancePageTitle,
        meetingPageTitle:
          baseSettings.meetingPageTitle ===
          `اجتماع ${oldName} رقم ({رقم_الاجتماع}) لشهر {الشهر}`
            ? `اجتماع ${cleanName} رقم ({رقم_الاجتماع}) لشهر {الشهر}`
            : baseSettings.meetingPageTitle,
      },
    };

    setData((prev) => ({
      ...prev,
      committees: prev.committees.map((c) =>
        c.id === committeeId ? updatedCommittee : c,
      ),
    }));
    scheduleCommitteeSync(updatedCommittee, undefined, true);
    showToast(`تم تعديل بيانات «${cleanName}» بنجاح`);
  };

  const handleDeleteCommittee = async (committeeId: string) => {
    if (!activeCenter) return;
    const remainingCommittees = centerCommittees.filter((c) => c.id !== committeeId);
    if (remainingCommittees.length === 0) {
      showToast('يجب بقاء لجنة واحدة على الأقل داخل المركز');
      return;
    }

    const targetCommittee = centerCommittees.find((c) => c.id === committeeId);
    if (!targetCommittee) return;

    const pendingCommTimer = committeeSyncTimersRef.current[committeeId];
    if (pendingCommTimer) {
      window.clearTimeout(pendingCommTimer);
      delete committeeSyncTimersRef.current[committeeId];
    }
    pendingCommitteeSavesRef.current.delete(committeeId);

    const minutesToDelete = data.minutes.filter((m) => m.committeeId === committeeId);
    for (const m of minutesToDelete) {
      const pendingMinTimer = minuteSyncTimersRef.current[m.id];
      if (pendingMinTimer) {
        window.clearTimeout(pendingMinTimer);
        delete minuteSyncTimersRef.current[m.id];
      }
      pendingMinuteSavesRef.current.delete(m.id);
    }

    const deletedSummariesCount = (summariesByCommittee[committeeId] ?? []).length;
    const deletedMinutesCount = Math.max(minutesToDelete.length, deletedSummariesCount);

    loadedCommitteesRef.current.delete(committeeId);
    setData((prev) => ({
      ...prev,
      committees: prev.committees.filter((c) => c.id !== committeeId),
      minutes: prev.minutes.filter((m) => m.committeeId !== committeeId),
    }));
    setSummariesByCommittee((prev) => {
      const next = { ...prev };
      delete next[committeeId];
      return next;
    });
    adjustCenterStatsDelta(activeCenter.id, -1, -deletedMinutesCount);

    if (selectedCommitteeId === committeeId || activeCommittee?.id === committeeId) {
      const nextCommittee = remainingCommittees[0];
      if (nextCommittee) {
        await handleSelectCommittee(nextCommittee.id);
      }
    }

    if (storageModeRef.current === 'turso') {
      void deleteCommitteeFromTurso(committeeId).catch(() => {
        showToast('تعذر حذف اللجنة من قاعدة البيانات');
      });
    }

    showToast(`تم حذف «${targetCommittee.name}» وجميع محاضرها نهائياً`);
  };

  const handleUpdateCommitteeSettings = (updated: CommitteeSettings) => {
    if (!activeCommittee) return;
    const updatedCommittee: Committee = {
      ...activeCommittee,
      organization: updated.headerLines,
      settings: updated,
    };
    setData((prev) => ({
      ...prev,
      committees: prev.committees.map((c) =>
        c.id === updatedCommittee.id ? updatedCommittee : c,
      ),
    }));
    scheduleCommitteeSync(updatedCommittee);
  };

  const handleApplySettingsNamesToCurrentMinute = () => {
    if (!activeCommittee || !activeMinute) return;
    const settings = buildDefaultCommitteeSettings(activeCommittee, activeMinute);
    updateActiveMinute((m) => ({
      ...m,
      invitation: {
        ...m.invitation,
        chairperson: settings.chairpersonName || m.invitation.chairperson,
        secretary: settings.secretaryName || m.invitation.secretary,
        approverTitle: settings.approverTitle || m.invitation.approverTitle,
      },
    }));
    showToast('تم تطبيق أسماء رئيس اللجنة ومقرر اللجنة وجهة الاعتماد على المحضر الحالي');
  };

  const handleSelectMonth = async (targetMonthKey: string) => {
    if (!activeCenter || !activeCommittee) return;

    let currentPool = centerMinutes;
    const commSummaries = summariesByCommittee[activeCommittee.id] ?? [];
    const existsInMemory = currentPool.some(
      (m) => m.committeeId === activeCommittee.id && m.monthKey === targetMonthKey,
    );
    const existsInRemoteSummary = commSummaries.some(
      (s) => s.monthKey === targetMonthKey,
    );
    const hasUnloadedPrevSummary = commSummaries.some(
      (s) =>
        s.monthKey < targetMonthKey &&
        !currentPool.some(
          (m) => m.committeeId === activeCommittee.id && m.monthKey === s.monthKey,
        ),
    );

    // Always check Turso before creating a new month if not loaded in memory so we never overwrite a month saved on another device
    if (
      storageModeRef.current === 'turso' &&
      (!existsInMemory || hasUnloadedPrevSummary)
    ) {
      try {
        const res = await fetchTursoMinutesWindow(
          activeCommittee.id,
          targetMonthKey,
          !existsInRemoteSummary,
        );
        if (res.summaries) {
          setSummariesByCommittee((prev) => ({
            ...prev,
            [activeCommittee.id]: res.summaries ?? [],
          }));
        }
        if (res.minutes.length > 0) {
          currentPool = mergeMinutesLists(currentPool, res.minutes);
          setData((prev) => ({
            ...prev,
            minutes: mergeMinutesLists(prev.minutes, res.minutes),
          }));
        }
      } catch {
        showToast('تعذر جلب بيانات الشهر من قاعدة البيانات');
      }
    }

    const existing = currentPool.find(
      (m) => m.committeeId === activeCommittee.id && m.monthKey === targetMonthKey,
    );

    const { minute: prevMin } = findPreviousMinute(
      currentPool,
      activeCommittee.id,
      targetMonthKey,
    );

    if (existing) {
      setSelectedMonthKey(targetMonthKey);
      setActiveSection('members');
      return;
    }

    const freshMinute = createEmptyMinute(activeCommittee, targetMonthKey, prevMin);
    setData((prev) => ({
      ...prev,
      minutes: [...prev.minutes, freshMinute],
    }));
    upsertLocalSummary(freshMinute);
    adjustCenterStatsDelta(activeCenter.id, 0, 1);
    scheduleMinuteSync(freshMinute, true);
    setSelectedMonthKey(targetMonthKey);
    setActiveSection('members');
    showToast(`تم إنشاء محضر ${formatMeetingNumberArabic(targetMonthKey)}`);
  };

  const handleDeleteMonth = async (minuteId: string) => {
    if (!activeCenter) return;
    const targetMinute = centerMinutes.find((m) => m.id === minuteId);
    const targetSummary = Object.values(summariesByCommittee)
      .flat()
      .find((s) => s.id === minuteId);
    const targetCommitteeId = targetMinute?.committeeId ?? targetSummary?.committeeId;
    if (!targetCommitteeId) return;

    const currentSummaries = summariesByCommittee[targetCommitteeId] ?? [];
    const remainingSummaries = currentSummaries
      .filter((s) => s.id !== minuteId)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    const remainingInMemory = centerMinutes
      .filter((m) => m.id !== minuteId && m.committeeId === targetCommitteeId)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    if (remainingSummaries.length === 0 && remainingInMemory.length === 0) return;

    setData((prev) => ({
      ...prev,
      minutes: prev.minutes.filter((m) => m.id !== minuteId),
    }));
    setSummariesByCommittee((prev) => ({
      ...prev,
      [targetCommitteeId]: remainingSummaries,
    }));
    adjustCenterStatsDelta(activeCenter.id, 0, -1);

    const nextMonthKey =
      remainingSummaries[0]?.monthKey ?? remainingInMemory[0]?.monthKey;

    if (activeMinute?.id === minuteId && nextMonthKey) {
      const nextLoaded = remainingInMemory.some((m) => m.monthKey === nextMonthKey);
      if (!nextLoaded && storageModeRef.current === 'turso') {
        try {
          const res = await fetchTursoMinutesWindow(
            targetCommitteeId,
            nextMonthKey,
            false,
          );
          if (res.minutes.length > 0) {
            setData((prev) => ({
              ...prev,
              minutes: mergeMinutesLists(prev.minutes, res.minutes),
            }));
          }
        } catch {
          // Ignore fetch failure; state updates cleanly below
        }
      }
      setSelectedMonthKey(nextMonthKey);
    }

    if (storageModeRef.current === 'turso') {
      const pendingTimer = minuteSyncTimersRef.current[minuteId];
      if (pendingTimer) {
        window.clearTimeout(pendingTimer);
        delete minuteSyncTimersRef.current[minuteId];
      }
      pendingMinuteSavesRef.current.delete(minuteId);
      void deleteMinuteFromTurso(minuteId).catch(() => {
        showToast('تعذر حذف المحضر من قاعدة البيانات');
      });
    }

    showToast('تم حذف المحضر من السجل');
  };

  const handleChangeInvitation = (updated: MeetingInvitation) => {
    updateActiveMinute((m) => ({ ...m, invitation: updated }));
  };

  const handleChangeMembers = (members: CommitteeMember[]) => {
    updateActiveMinute((m) => ({ ...m, members }));
  };

  const handleImportMembersFromMonth = async (
    sourceMonthKey: string,
    mode: 'replace' | 'merge',
  ) => {
    if (!activeCommittee || !activeMinute) return;

    let sourceMinute = committeeMinutes.find((m) => m.monthKey === sourceMonthKey);

    // Lazy-fetch the selected month from Turso if not already cached in memory
    if (!sourceMinute && storageModeRef.current === 'turso') {
      try {
        const res = await fetchTursoMinutesWindow(
          activeCommittee.id,
          sourceMonthKey,
          false,
        );
        const fetched = res.minutes ?? [];
        if (fetched.length > 0) {
          setData((prev) => ({
            ...prev,
            minutes: mergeMinutesLists(prev.minutes, fetched),
          }));
          sourceMinute = fetched.find((m) => m.monthKey === sourceMonthKey);
        }
      } catch {
        showToast('تعذر تحميل محضر الشهر المحدد من قاعدة البيانات');
        return;
      }
    }

    if (!sourceMinute || sourceMinute.members.length === 0) {
      showToast('لا يوجد أعضاء مسجلون في محضر الشهر المحدد');
      return;
    }

    const copied: CommitteeMember[] = sourceMinute.members.map((m) => ({
      ...m,
      id: generateId('mem'),
      attendance: 'present',
      notes: '',
    }));

    const sourceLabel = formatMonthKeyArabic(sourceMinute.monthKey);

    if (mode === 'merge') {
      const existingNames = new Set(
        activeMinute.members.map((m) => m.name.trim().toLowerCase()),
      );
      const uniqueToAdd = copied.filter(
        (m) => !existingNames.has(m.name.trim().toLowerCase()),
      );
      if (uniqueToAdd.length === 0) {
        showToast(`جميع أعضاء ${sourceLabel} موجودون بالفعل في القائمة الحالية`);
        return;
      }
      updateActiveMinute((m) => ({
        ...m,
        members: [...m.members, ...uniqueToAdd],
      }));
      showToast(
        `تمت إضافة ${uniqueToAdd.length} أعضاء جدد من محضر ${sourceLabel}`,
      );
      return;
    }

    updateActiveMinute((m) => ({ ...m, members: copied }));
    showToast(`تم استيراد ${copied.length} أعضاء من محضر ${sourceLabel}`);
  };

  const getListKey = (category: TopicCategory) => {
    if (category === 'accomplished') return 'accomplishedTopics' as const;
    if (category === 'not_accomplished') return 'notAccomplishedTopics' as const;
    return 'currentTopics' as const;
  };

  const handleAddTopic = (item: TopicItem) => {
    const newKey = normalizeTopicKey(item.topic);
    if (
      activeMinute &&
      newKey &&
      activeMinute.currentTopics.some(
        (existing) => normalizeTopicKey(existing.topic) === newKey,
      )
    ) {
      showToast('هذا الموضوع مضاف بالفعل في هذا المحضر');
      return;
    }
    updateActiveMinute((m) => ({
      ...m,
      currentTopics: [...m.currentTopics, item],
    }));
    showToast('تمت إضافة الموضوع إلى المحضر');
  };

  const handleUpdateTopic = (item: TopicItem) => {
    updateActiveMinute((m) => ({
      ...m,
      currentTopics: m.currentTopics.map((existing) =>
        existing.id === item.id ? item : existing,
      ),
    }));
    showToast('تم حفظ تعديلات الموضوع');
  };

  const handleDeleteTopic = (topicId: string) => {
    updateActiveMinute((m) => ({
      ...m,
      currentTopics: m.currentTopics.filter((existing) => existing.id !== topicId),
    }));
    showToast('تم حذف الموضوع من المحضر');
  };

  const handleDeduplicateTopics = () => {
    if (!activeMinute) return;
    const beforeCount =
      activeMinute.currentTopics.length +
      activeMinute.notAccomplishedTopics.length +
      activeMinute.accomplishedTopics.length;

    const cleanedCurrent = deduplicateTopics(activeMinute.currentTopics);
    const cleanedNotAccomplished = deduplicateTopics(activeMinute.notAccomplishedTopics);
    const cleanedAccomplished = deduplicateTopics(activeMinute.accomplishedTopics);

    const afterCount =
      cleanedCurrent.length +
      cleanedNotAccomplished.length +
      cleanedAccomplished.length;
    const removed = beforeCount - afterCount;

    if (removed <= 0) {
      showToast('لا توجد موضوعات مكررة في هذا المحضر');
      return;
    }

    updateActiveMinute((m) => ({
      ...m,
      currentTopics: cleanedCurrent,
      notAccomplishedTopics: cleanedNotAccomplished,
      accomplishedTopics: cleanedAccomplished,
    }));
    showToast(`تم حذف ${removed} ${removed === 1 ? 'موضوع مكرر' : 'موضوعات مكررة'} بنجاح`);
  };

  const handleImportTopicsFromPrevious = () => {
    if (!previousMinute || !activeMinute) return;
    const rawPool =
      previousMinute.currentTopics.length > 0
        ? previousMinute.currentTopics
        : [...previousMinute.notAccomplishedTopics, ...previousMinute.accomplishedTopics];
    const prevPool = deduplicateTopics(rawPool);
    if (prevPool.length === 0) return;

    const existingKeys = new Set(
      activeMinute.currentTopics.map((t) => normalizeTopicKey(t.topic)),
    );
    const freshTopics = prevPool.filter((t) => {
      const key = normalizeTopicKey(t.topic);
      return key && !existingKeys.has(key);
    });

    if (freshTopics.length === 0) {
      showToast(
        `جميع موضوعات ${formatMonthKeyArabic(previousMinute.monthKey)} موجودة بالفعل في هذا المحضر`,
      );
      return;
    }

    const cloned: TopicItem[] = freshTopics.map((t) => ({
      ...t,
      id: generateId('top'),
    }));
    updateActiveMinute((m) => ({
      ...m,
      currentTopics: [...m.currentTopics, ...cloned],
    }));
    showToast(
      `تم استيراد ${cloned.length} موضوعات جديدة من محضر ${formatMonthKeyArabic(previousMinute.monthKey)}`,
    );
  };

  const handleClassifyCandidate = (
    candidate: PreviousMonthCandidate,
    target: 'accomplished' | 'not_accomplished' | 'pending',
  ) => {
    const src = candidate.sourceTopic;
    const srcKey = normalizeTopicKey(src.topic);

    updateActiveMinute((m) => {
      const isSameSource = (t: TopicItem) =>
        t.sourceTopicId === src.id ||
        (srcKey.length > 0 && normalizeTopicKey(t.topic) === srcKey);

      const cleanedAccomplished = deduplicateTopics(
        m.accomplishedTopics.filter((t) => !isSameSource(t)),
      );
      const cleanedNotAccomplished = deduplicateTopics(
        m.notAccomplishedTopics.filter((t) => !isSameSource(t)),
      );
      const cleanedSkipped = (m.skippedPreviousTopicIds ?? []).filter(
        (id) => id !== src.id,
      );

      if (target === 'pending') {
        return {
          ...m,
          accomplishedTopics: cleanedAccomplished,
          notAccomplishedTopics: cleanedNotAccomplished,
          skippedPreviousTopicIds: cleanedSkipped,
        };
      }

      const carriedItem: TopicItem = {
        id: generateId(target === 'accomplished' ? 'acc' : 'nacc'),
        topic: src.topic,
        recommendations: src.recommendations,
        executionOwner: src.executionOwner,
        timeframe: src.timeframe,
        followupOwner: src.followupOwner,
        obstacles: src.obstacles ?? '',
        sourceTopicId: src.id,
        sourceOrigin: candidate.origin,
      };

      if (target === 'accomplished') {
        return {
          ...m,
          accomplishedTopics: [...cleanedAccomplished, carriedItem],
          notAccomplishedTopics: cleanedNotAccomplished,
          skippedPreviousTopicIds: cleanedSkipped,
        };
      }

      return {
        ...m,
        accomplishedTopics: cleanedAccomplished,
        notAccomplishedTopics: [...cleanedNotAccomplished, carriedItem],
        skippedPreviousTopicIds: cleanedSkipped,
      };
    });

    if (target === 'accomplished') {
      showToast('تم تحديد الموضوع كـ «تم الإنجاز»');
    } else if (target === 'not_accomplished') {
      showToast('تمت إضافة الموضوع تحت «ما لم يتم إنجازه من الاجتماع السابق»');
    } else {
      showToast('تم إلغاء تحديد الموضوع');
    }
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const rawParsed = JSON.parse(String(reader.result)) as Partial<AppDataState>;
        if (
          !rawParsed ||
          !Array.isArray(rawParsed.committees) ||
          !Array.isArray(rawParsed.minutes)
        ) {
          showToast('ملف النسخة الاحتياطية غير صالح');
          return;
        }
        const normalized = normalizeAppDataState(rawParsed);
        if (normalized.centers.length === 0) {
          showToast('ملف النسخة الاحتياطية لا يحتوي على مراكز صالحة');
          return;
        }

        setData(normalized);
        loadedCentersRef.current = new Set(normalized.centers.map((c) => c.id));
        archiveLoadedCentersRef.current = new Set(normalized.centers.map((c) => c.id));
        loadedCommitteesRef.current = new Set(normalized.committees.map((c) => c.id));
        setSummariesByCommittee(
          groupSummariesByCommittee(normalized.minutes.map(minuteToSummary)),
        );
        setTursoCenterStats(computeLocalCenterStats(normalized));

        const firstCenter = normalized.centers[0];
        const firstComm = normalized.committees.find(
          (c) => c.centerId === firstCenter.id,
        );
        setActiveCenterId(firstCenter.id);
        setSelectedCommitteeId(firstComm?.id ?? '');
        const firstMin = firstComm
          ? normalized.minutes
              .filter((m) => m.committeeId === firstComm.id)
              .sort((a, b) => b.monthKey.localeCompare(a.monthKey))[0]
          : undefined;
        if (firstMin) setSelectedMonthKey(firstMin.monthKey);
        setActiveSection('members');

        if (storageModeRef.current === 'turso') {
          void restoreBackupToTurso(
            normalized.centers,
            normalized.committees,
            normalized.minutes,
            false,
          ).catch(() => {
            showToast('تعذر حفظ النسخة المستعادة في قاعدة البيانات');
          });
        }
        showToast('تمت استعادة النسخة الاحتياطية بنجاح');
      } catch {
        showToast('تعذر قراءة ملف النسخة الاحتياطية');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleOpenArchivedMinute = (
    committeeId: string,
    monthKey: string,
    targetSection: WorkspaceSection,
  ) => {
    setSelectedCommitteeId(committeeId);
    setSelectedMonthKey(monthKey);
    setActiveSection(targetSection);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateArchivedInvitation = (
    minuteId: string,
    invitation: MeetingInvitation,
  ) => {
    const existing = centerMinutes.find((m) => m.id === minuteId);
    if (!existing) return;
    const updated: MonthlyMinute = {
      ...existing,
      invitation,
      updatedAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      minutes: prev.minutes.map((m) => (m.id === minuteId ? updated : m)),
    }));
    upsertLocalSummary(updated);
    scheduleMinuteSync(updated, true);
    showToast('تم حفظ تعديلات بيانات المحضر في الأرشيف');
  };

  const handleUpdateArchivedTopic = (
    minuteId: string,
    fromCategory: TopicCategory,
    updatedTopic: TopicItem,
    toCategory: TopicCategory,
  ) => {
    const existing = centerMinutes.find((m) => m.id === minuteId);
    if (!existing) return;
    const fromKey = getListKey(fromCategory);
    const toKey = getListKey(toCategory);
    const updated: MonthlyMinute =
      fromKey === toKey
        ? {
            ...existing,
            [fromKey]: existing[fromKey].map((t) =>
              t.id === updatedTopic.id ? updatedTopic : t,
            ),
            updatedAt: new Date().toISOString(),
          }
        : {
            ...existing,
            [fromKey]: existing[fromKey].filter((t) => t.id !== updatedTopic.id),
            [toKey]: [...existing[toKey], updatedTopic],
            updatedAt: new Date().toISOString(),
          };
    setData((prev) => ({
      ...prev,
      minutes: prev.minutes.map((m) => (m.id === minuteId ? updated : m)),
    }));
    upsertLocalSummary(updated);
    scheduleMinuteSync(updated, true);
    showToast('تم حفظ تعديل الموضوع في الأرشيف');
  };

  const handleDeleteArchivedTopic = (
    minuteId: string,
    category: TopicCategory,
    topicId: string,
  ) => {
    const existing = centerMinutes.find((m) => m.id === minuteId);
    if (!existing) return;
    const key = getListKey(category);
    const updated: MonthlyMinute = {
      ...existing,
      [key]: existing[key].filter((t) => t.id !== topicId),
      updatedAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      minutes: prev.minutes.map((m) => (m.id === minuteId ? updated : m)),
    }));
    upsertLocalSummary(updated);
    scheduleMinuteSync(updated, true);
    showToast('تم حذف الموضوع من المحضر المحفوظ');
  };

  const handleInsertTopicsIntoActiveMinute = (
    topics: TopicItem[],
    targetCategory: TopicCategory,
  ) => {
    if (!activeMinute || topics.length === 0) return;
    const targetKey = getListKey(targetCategory);
    const existingKeys = new Set(
      activeMinute[targetKey].map((t) => normalizeTopicKey(t.topic)),
    );
    const uniqueIncoming = deduplicateTopics(topics).filter((t) => {
      const key = normalizeTopicKey(t.topic);
      return key && !existingKeys.has(key);
    });

    const targetLabel =
      targetCategory === 'accomplished'
        ? 'ما تم إنجازه'
        : targetCategory === 'not_accomplished'
          ? 'ما لم يتم إنجازه'
          : 'موضوعات الاجتماع';

    if (uniqueIncoming.length === 0) {
      showToast(`جميع الموضوعات المختارة موجودة بالفعل في «${targetLabel}»`);
      return;
    }

    const cloned: TopicItem[] = uniqueIncoming.map((t) => ({
      id: generateId('top'),
      topic: t.topic,
      recommendations: t.recommendations,
      executionOwner: t.executionOwner,
      followupOwner: t.followupOwner,
      timeframe: t.timeframe || 'مستمر',
      obstacles: t.obstacles,
    }));

    updateActiveMinute((m) => ({
      ...m,
      [targetKey]: [...m[targetKey], ...cloned],
    }));

    showToast(
      cloned.length === 1
        ? `تم إدراج الموضوع في «${targetLabel}» بمحضر ${formatMonthKeyArabic(activeMinute.monthKey)}`
        : `تم إدراج ${cloned.length} موضوعات في «${targetLabel}» بمحضر ${formatMonthKeyArabic(activeMinute.monthKey)}`,
    );
  };

  const handleExportBackup = async () => {
    await flushPendingSaves(false);
    if (storageModeRef.current === 'turso') {
      try {
        const res = await fetchTursoArchive();
        if (res.mode === 'turso') {
          const mergedCommittees = res.committees
            ? mergeCommitteesLists(data.committees, res.committees)
            : data.committees;
          const mergedMinutes = mergeMinutesLists(data.minutes, res.minutes);
          exportAppBackupJson({
            centers: data.centers,
            committees: mergedCommittees,
            minutes: mergedMinutes,
          });
          showToast('تم تنزيل النسخة الاحتياطية الكاملة بنجاح');
          return;
        }
      } catch {
        // Fall back to exporting currently loaded data
      }
    }
    exportAppBackupJson(data);
    showToast('تم تنزيل النسخة الاحتياطية بنجاح');
  };

  const savedLocalFingerprint = useMemo(() => {
    const snap = savedLocalBackupRef.current;
    if (!snap) return '';
    return `${snap.centers.map((c) => c.id).sort().join(',')}|${snap.committees.length}|${snap.minutes.length}`;
  }, []);

  const alreadySyncedThisSnapshot = useMemo(() => {
    if (!savedLocalFingerprint) return true;
    try {
      return (
        window.localStorage.getItem('committee_local_recovery_synced_v1') ===
        savedLocalFingerprint
      );
    } catch {
      return false;
    }
  }, [savedLocalFingerprint]);

  const recoverableLocalData = useMemo(() => {
    if (
      storageMode !== 'turso' ||
      localRecoveryDismissed ||
      alreadySyncedThisSnapshot
    ) {
      return null;
    }
    return extractRecoverableLocalData(
      savedLocalBackupRef.current ?? null,
      data.centers,
      tursoCenterStats,
    );
  }, [
    storageMode,
    localRecoveryDismissed,
    alreadySyncedThisSnapshot,
    data.centers,
    tursoCenterStats,
  ]);

  const handleRecoverLocalDataToTurso = async () => {
    if (!recoverableLocalData || isRecoveringLocal) return;
    setIsRecoveringLocal(true);
    try {
      await flushPendingSaves(false);
      await restoreBackupToTurso(
        recoverableLocalData.centers,
        recoverableLocalData.committees,
        recoverableLocalData.minutes,
        false,
        true,
      );
      try {
        if (savedLocalFingerprint) {
          window.localStorage.setItem(
            'committee_local_recovery_synced_v1',
            savedLocalFingerprint,
          );
        }
      } catch {
        // ignore storage errors
      }
      loadedCentersRef.current.clear();
      loadedCommitteesRef.current.clear();
      archiveLoadedCentersRef.current.clear();
      setLocalRecoveryDismissed(true);
      await handleRefreshFromServer(true);
      showToast('تم استرجاع ومزامنة المراكز والمحاضر المحفوظة بنجاح على السحابة');
    } catch {
      showToast(
        'تعذر استرجاع البيانات إلى قاعدة البيانات — يمكنك تنزيل نسخة احتياطية والمحاولة مرة أخرى',
      );
    } finally {
      setIsRecoveringLocal(false);
    }
  };

  const handleExportLocalRecoveryBackup = () => {
    const localSnapshot = savedLocalBackupRef.current;
    if (!localSnapshot) return;
    exportAppBackupJson(localSnapshot);
    showToast('تم تنزيل نسخة احتياطية من البيانات المحفوظة على هذا الجهاز');
  };

  // =========================================================================
  // RENDER: CENTER LOGIN & MANAGEMENT PAGE WHEN NO CENTER IS ACTIVE
  // =========================================================================
  if (!activeCenter || !activeCommittee || !activeMinute) {
    return (
      <>
        <CenterLoginPage
          centers={data.centers}
          centerStats={centerStatsMap}
          referenceMonthKey={selectedMonthKey || '2026-12'}
          isLoadingCenter={isLoadingCenter}
          onLoginCenter={(centerId, schedule) =>
            void handleLoginCenter(centerId, schedule)
          }
          onAddCenter={handleAddCenter}
          onUpdateCenterSchedule={handleUpdateCenterSchedule}
          onDeleteCenter={handleDeleteCenter}
          onRefresh={() => void handleRefreshFromServer(false)}
          isRefreshing={isRefreshing}
          recoverableLocalData={recoverableLocalData}
          isRecoveringLocal={isRecoveringLocal}
          onRecoverLocalData={() => void handleRecoverLocalDataToTurso()}
          onExportLocalBackup={handleExportLocalRecoveryBackup}
          onDismissLocalRecovery={() => setLocalRecoveryDismissed(true)}
        />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-5 left-4 right-4 sm:right-auto sm:left-5 z-50 inline-flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-2xl shadow-lg"
          >
            <AnimatedStatusCheck checked={true} size={18} />
            <span className="truncate">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  const currentMonthLabel = formatMonthKeyArabic(activeMinute.monthKey);
  const activeTopicsCount = activeMinute.currentTopics.length;

  const activeCommitteeSettings = buildDefaultCommitteeSettings(
    activeCommittee,
    activeMinute,
  );

  const activeCenterArchiveCount = Math.max(
    centerStatsMap[activeCenter.id]?.minutesCount ?? 0,
    centerMinutes.length,
  );

  const navTabs: {
    id: WorkspaceSection;
    label: string;
    mobileLabel: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'members',
      label: '١. الاجتماع والأعضاء',
      mobileLabel: 'الأعضاء',
      count: activeMinute.members.length,
      icon: Users,
    },
    {
      id: 'topics',
      label: '٢. الموضوعات والمؤشرات',
      mobileLabel: 'الموضوعات',
      count: activeTopicsCount,
      icon: Table2,
    },
    {
      id: 'print_preview',
      label: '٣. المعاينة والطباعة',
      mobileLabel: 'المعاينة',
      icon: Eye,
    },
    {
      id: 'archive',
      label: '٤. الأرشيف',
      mobileLabel: 'الأرشيف',
      count: activeCenterArchiveCount,
      icon: Archive,
    },
    {
      id: 'settings',
      label: '٥. الإعدادات',
      mobileLabel: 'الإعدادات',
      icon: Settings,
    },
  ];

  return (
    <div className="print-app-shell min-h-screen flex bg-[#F8FAFC] text-slate-900">
      <Sidebar
        centers={data.centers}
        activeCenter={activeCenter}
        committees={centerCommittees}
        selectedCommitteeId={activeCommittee.id}
        minuteSummaries={activeCommitteeSummaries}
        selectedMonthKey={activeMinute.monthKey}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        desktopCollapsed={desktopSidebarCollapsed}
        onToggleDesktopCollapsed={handleToggleDesktopSidebar}
        onSwitchCenter={(centerId) => void handleLoginCenter(centerId)}
        onUpdateCenterSchedule={handleUpdateCenterSchedule}
        onLogoutToCenterLogin={handleLogoutToCenterLogin}
        onSelectCommittee={(id) => void handleSelectCommittee(id)}
        onAddCommittee={handleAddCommittee}
        onEditCommittee={handleEditCommittee}
        onDeleteCommittee={(id) => void handleDeleteCommittee(id)}
        onSelectMonth={(mk) => void handleSelectMonth(mk)}
        onDeleteMonth={(id) => void handleDeleteMonth(id)}
        onExportBackup={() => void handleExportBackup()}
        onImportBackup={handleImportBackup}
      />

      <div className="print-app-content flex-1 min-w-0 flex flex-col">
        {/* Sticky Clinical Glassmorphism Top Bar */}
        <header className="no-print glass-header sticky top-0 z-30 border-b border-[#E2E8F0] px-3 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[42px] min-h-[42px] -mr-1.5 flex items-center justify-center text-slate-700 hover:text-[#0D9488] hover:bg-slate-100 rounded-xl cursor-pointer transition-colors shrink-0"
              aria-label="فتح قائمة المراكز واللجان والأشهر"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleToggleDesktopSidebar}
              title={desktopSidebarCollapsed ? 'إظهار القائمة الجانبية' : 'إخفاء القائمة الجانبية'}
              aria-label={desktopSidebarCollapsed ? 'إظهار القائمة الجانبية' : 'إخفاء القائمة الجانبية'}
              className={`hidden lg:inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                desktopSidebarCollapsed
                  ? 'bg-[#0D9488]/10 border-[#0D9488]/30 text-[#0F766E] hover:bg-[#0D9488]/15'
                  : 'bg-white border-[#E2E8F0] text-slate-600 hover:text-[#0D9488] hover:border-[#0D9488]/40'
              }`}
            >
              {desktopSidebarCollapsed ? (
                <>
                  <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
                  <span className="text-xs font-semibold">القائمة</span>
                </>
              ) : (
                <PanelRightClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <nav
              aria-label="مسار الصفحة"
              className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0"
            >
              <span className="text-[11px] sm:text-sm font-bold text-[#0F766E] truncate leading-tight">
                {activeCenter.name}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-[11px] sm:text-sm font-semibold text-slate-600 truncate leading-tight">
                {activeCommittee.name}
              </span>
              <span className="text-slate-300 hidden md:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden md:inline text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight">
                {activeMinute.invitation.meetingNumber ||
                  formatMeetingNumberArabic(activeMinute.monthKey)}{' '}
                ({currentMonthLabel})
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleRefreshFromServer(false)}
              disabled={isRefreshing}
              aria-label="تحديث البيانات من السحابة"
              title="تحديث ومزامنة البيانات الآن"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden md:inline">تحديث</span>
            </button>

            <button
              type="button"
              onClick={handleLogoutToCenterLogin}
              aria-label="تغيير المركز وإدارة المراكز"
              title="العودة لصفحة تسجيل الدخول وتغيير المركز"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E2E8F0] hover:border-[#0D9488]/40 hover:text-[#0D9488] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">تغيير المركز</span>
            </button>

            {activeSection === 'print_preview' ? (
              <button
                type="button"
                onClick={() => window.print()}
                aria-label="طباعة المحضر"
                className="group inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 sm:px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.25)]"
              >
                <Printer className="w-4 h-4 nav-icon-interactive" aria-hidden="true" />
                <span className="hidden sm:inline">طباعة المحضر</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveSection('print_preview')}
                aria-label="معاينة وطباعة المحضر"
                className="group inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 sm:px-4 py-2 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_1px_2px_rgba(13,148,136,0.25)]"
              >
                <Printer className="w-4 h-4 nav-icon-interactive" aria-hidden="true" />
                <span className="hidden sm:inline">معاينة وطباعة</span>
              </button>
            )}
          </div>
        </header>

        {/* Compact Month Switcher & Desktop Section Tabs */}
        <div className="no-print bg-white border-b border-[#E2E8F0] px-3 sm:px-6 lg:px-8 py-2.5 lg:py-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
            <div className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-start border border-[#E2E8F0] rounded-xl bg-white overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleSelectMonth(getPreviousMonthKey(activeMinute.monthKey))
                }
                className="inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-[36px] px-3 text-xs font-semibold text-slate-700 hover:bg-[#F8FAFC] hover:text-[#0D9488] border-l border-[#E2E8F0] transition-colors whitespace-nowrap cursor-pointer"
                title="الانتقال إلى الشهر السابق"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                <span>السابق</span>
              </button>
              <div className="flex-1 sm:flex-initial text-center px-3 sm:px-4 py-1.5 text-sm font-bold text-slate-900 font-metric whitespace-nowrap bg-[#F8FAFC]">
                {currentMonthLabel}
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleSelectMonth(getNextMonthKey(activeMinute.monthKey))
                }
                className="inline-flex items-center justify-center gap-1 min-h-[42px] sm:min-h-[36px] px-3 text-xs font-semibold text-slate-700 hover:bg-[#F8FAFC] hover:text-[#0D9488] border-r border-[#E2E8F0] transition-colors whitespace-nowrap cursor-pointer"
                title="الانتقال أو إنشاء محضر الشهر التالي"
              >
                <span>التالي</span>
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Desktop Horizontal Section Tabs */}
            <div
              role="tablist"
              aria-label="أقسام المحضر"
              className="hidden lg:flex items-center gap-1 overflow-x-auto pb-0.5 -mx-1 px-1"
            >
              {navTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => setActiveSection(tab.id)}
                    className={`group inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'nav-tab-active bg-[#0D9488] text-white shadow-[0_1px_3px_rgba(13,148,136,0.28)]'
                        : 'text-slate-600 hover:text-[#0D9488] hover:bg-[#0D9488]/[0.07]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 nav-icon-interactive ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-500 group-hover:text-[#0D9488]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && (
                      <span
                        className={`font-metric text-[11px] px-1.5 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#F1F5F9] text-slate-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <main className="print-app-main flex-1 px-3 sm:px-6 lg:px-8 py-4 sm:py-5 lg:py-6 pb-24 lg:pb-8 max-w-[1360px] w-full mx-auto space-y-4 sm:space-y-5">
          {activeSection === 'members' && (
            <MembersSection
              committee={activeCommittee}
              minute={activeMinute}
              previousMonthKey={previousMinute?.monthKey ?? null}
              availableMonthSummaries={activeCommitteeSummaries}
              onChangeInvitation={handleChangeInvitation}
              onChangeMembers={handleChangeMembers}
              onImportMembersFromMonth={handleImportMembersFromMonth}
            />
          )}

          {activeSection === 'topics' && (
            <TopicsSection
              topics={activeMinute.currentTopics}
              kpiTemplates={activeCommitteeSettings.kpiTemplates ?? []}
              performanceIndicators={activeMinute.performanceIndicators ?? []}
              performanceIndicatorValues={activeMinute.performanceIndicatorValues ?? {}}
              memberNames={ownerSuggestions}
              previousMinute={previousMinute}
              isExactPreviousMonth={isExactPreviousMonth}
              previousCandidates={previousCandidates}
              onClassifyCandidate={handleClassifyCandidate}
              onAddTopic={handleAddTopic}
              onUpdateTopic={handleUpdateTopic}
              onDeleteTopic={handleDeleteTopic}
              onDeduplicateTopics={handleDeduplicateTopics}
              onImportTopicsFromPrevious={handleImportTopicsFromPrevious}
              onChangePerformanceIndicatorValue={(templateId, templateName, value) =>
                updateActiveMinute((m) => {
                  const nextValues = {
                    ...(m.performanceIndicatorValues ?? {}),
                    [templateId]: value,
                  };
                  const cleanName = templateName.trim();
                  const filteredLegacy = (m.performanceIndicators ?? []).filter(
                    (entry) => {
                      const colonIdx = entry.indexOf(':');
                      if (colonIdx === -1) return true;
                      return entry.slice(0, colonIdx).trim() !== cleanName;
                    },
                  );
                  return {
                    ...m,
                    performanceIndicatorValues: nextValues,
                    performanceIndicators: filteredLegacy,
                  };
                })
              }
              onChangePerformanceIndicators={(items) =>
                updateActiveMinute((m) => ({ ...m, performanceIndicators: items }))
              }
              onOpenSettings={() => {
                setActiveSection('settings');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeSection === 'print_preview' && (
            <OfficialPrintView
              centerName={activeCenter.name}
              committee={activeCommittee}
              minute={activeMinute}
              onExportCsv={() => {
                exportMinuteTopicsCsv(activeMinute, activeCommittee.name);
                showToast('تم تصدير جداول المحضر بصيغة CSV');
              }}
            />
          )}

          {activeSection === 'archive' && (
            <ArchiveSection
              key={activeCenter.id}
              centerName={activeCenter.name}
              committees={centerCommittees}
              minutes={centerMinutes}
              activeCommitteeId={activeCommittee.id}
              activeMinute={activeMinute}
              memberNames={ownerSuggestions}
              onOpenMinute={handleOpenArchivedMinute}
              onUpdateArchivedInvitation={handleUpdateArchivedInvitation}
              onUpdateArchivedTopic={handleUpdateArchivedTopic}
              onDeleteArchivedTopic={handleDeleteArchivedTopic}
              onDeleteArchivedMinute={(id) => void handleDeleteMonth(id)}
              onInsertTopicsIntoActiveMinute={handleInsertTopicsIntoActiveMinute}
              onNotify={showToast}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsSection
              committee={activeCommittee}
              settings={activeCommitteeSettings}
              memberNames={memberNames}
              onChangeSettings={handleUpdateCommitteeSettings}
              onApplyNamesToCurrentMinute={handleApplySettingsNamesToCurrentMinute}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="التنقل السريع للهاتف"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 glass-header border-t border-[#E2E8F0] pb-safe shadow-[0_-2px_10px_rgba(15,23,42,0.05)]"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-0.5">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setActiveSection(tab.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] px-0.5 transition-colors cursor-pointer ${
                  isActive ? 'text-[#0D9488]' : 'text-slate-500 active:text-[#0D9488]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-2 h-[3px] rounded-b-full bg-[#0D9488]"
                  />
                )}
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
                <span className="text-[9.5px] font-semibold leading-none whitespace-nowrap">
                  {tab.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-5 left-4 right-4 sm:right-auto sm:left-5 z-50 inline-flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-2xl shadow-lg"
        >
          <AnimatedStatusCheck checked={true} size={18} />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
