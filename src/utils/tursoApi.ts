import {
  CenterStats,
  Committee,
  MedicalCenter,
  MinuteSummary,
  MonthlyMinute,
} from '../types/minutes';

export type StorageBackendMode = 'local' | 'turso';

export interface BootstrapResponse {
  mode: StorageBackendMode;
  centers?: MedicalCenter[];
  centerStats?: CenterStats[];
  committees?: Committee[];
  minutes?: MonthlyMinute[];
  summaries?: MinuteSummary[];
  totalMinutesCount?: number;
  activeCenterId?: string | null;
  activeCommitteeId?: string | null;
}

export interface MinutesWindowResponse {
  mode: StorageBackendMode;
  minutes: MonthlyMinute[];
  summaries?: MinuteSummary[];
}

export interface ArchiveResponse {
  mode: StorageBackendMode;
  committees?: Committee[];
  minutes: MonthlyMinute[];
}

async function parseApiResponse<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `API request failed (${response.status})`);
  }
  return data;
}

export async function fetchTursoBootstrap(
  centerId?: string,
  committeeId?: string,
  monthKey?: string,
  includeCenters = true,
): Promise<BootstrapResponse> {
  const params = new URLSearchParams();
  if (centerId) params.set('centerId', centerId);
  if (committeeId) params.set('committeeId', committeeId);
  if (monthKey) params.set('monthKey', monthKey);
  if (!includeCenters) params.set('includeCenters', '0');
  const qs = params.toString();
  const res = await fetch(`/api/bootstrap${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  return parseApiResponse<BootstrapResponse>(res);
}

export async function saveCenterToTurso(
  center: MedicalCenter,
  initialCommittee?: Committee,
  initialMinute?: MonthlyMinute,
): Promise<void> {
  const res = await fetch('/api/centers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      center,
      ...(initialCommittee ? { initialCommittee } : {}),
      ...(initialMinute ? { initialMinute } : {}),
    }),
  });
  await parseApiResponse<{ saved?: boolean }>(res);
}

export async function deleteCenterFromTurso(centerId: string): Promise<void> {
  const params = new URLSearchParams({ id: centerId });
  const res = await fetch(`/api/centers?${params.toString()}`, {
    method: 'DELETE',
  });
  await parseApiResponse<{ deleted?: boolean }>(res);
}

export async function fetchTursoMinutesWindow(
  committeeId: string,
  monthKey?: string,
  includeSummaries = false,
): Promise<MinutesWindowResponse> {
  const params = new URLSearchParams({ committeeId });
  if (monthKey) params.set('monthKey', monthKey);
  if (includeSummaries) params.set('includeSummaries', '1');
  const res = await fetch(`/api/minutes?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  return parseApiResponse<MinutesWindowResponse>(res);
}

export async function fetchTursoArchive(filters?: {
  centerId?: string;
  committeeId?: string;
  year?: string;
}): Promise<ArchiveResponse> {
  const params = new URLSearchParams();
  if (filters?.centerId) params.set('centerId', filters.centerId);
  if (filters?.committeeId) params.set('committeeId', filters.committeeId);
  if (filters?.year) params.set('year', filters.year);
  const qs = params.toString();
  const res = await fetch(`/api/archive${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  return parseApiResponse<ArchiveResponse>(res);
}

export async function saveCommitteeToTurso(
  committee: Committee,
  initialMinute?: MonthlyMinute,
): Promise<void> {
  const res = await fetch('/api/committees', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      committee,
      ...(initialMinute ? { initialMinute } : {}),
    }),
  });
  await parseApiResponse<{ saved?: boolean }>(res);
}

export async function deleteCommitteeFromTurso(committeeId: string): Promise<void> {
  const params = new URLSearchParams({ id: committeeId });
  const res = await fetch(`/api/committees?${params.toString()}`, {
    method: 'DELETE',
  });
  await parseApiResponse<{ deleted?: boolean }>(res);
}

export async function saveMinuteToTurso(minute: MonthlyMinute): Promise<void> {
  const res = await fetch('/api/minutes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ minute }),
  });
  await parseApiResponse<{ saved?: boolean }>(res);
}

export async function deleteMinuteFromTurso(minuteId: string): Promise<void> {
  const params = new URLSearchParams({ id: minuteId });
  const res = await fetch(`/api/minutes?${params.toString()}`, {
    method: 'DELETE',
  });
  await parseApiResponse<{ deleted?: boolean }>(res);
}

export async function restoreBackupToTurso(
  centers: MedicalCenter[],
  committees: Committee[],
  minutes: MonthlyMinute[],
  seedIfEmptyOnly = false,
): Promise<{ applied: boolean }> {
  const res = await fetch('/api/backup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ centers, committees, minutes, seedIfEmptyOnly }),
  });
  return parseApiResponse<{ applied: boolean }>(res);
}
