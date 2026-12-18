import React, { useEffect, useMemo, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { MedicalEcgPulse } from '../components/MedicalIcons';

/**
 * Extracts a Google Drive file ID from common sharing URL formats:
 * - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
 * - https://drive.google.com/open?id=FILE_ID
 * - https://drive.google.com/uc?id=FILE_ID&export=view
 * - https://drive.google.com/thumbnail?id=FILE_ID
 * - https://lh3.googleusercontent.com/d/FILE_ID
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/d\/([a-zA-Z0-9_-]{10,})/,
    /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/,
    /[?&]id=([a-zA-Z0-9_-]{10,})/,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) return match[1];
  }

  return null;
}

export function buildImageCandidates(rawUrl: string): string[] {
  const trimmed = rawUrl.trim();
  if (!trimmed) return [];

  const fileId = extractGoogleDriveFileId(trimmed);
  if (fileId) {
    return [
      `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
      `https://lh3.googleusercontent.com/d/${fileId}`,
      `https://drive.google.com/uc?export=view&id=${fileId}`,
    ];
  }

  return [trimmed];
}

interface DriveImageProps {
  url: string;
  alt: string;
  className?: string;
  showErrorHint?: boolean;
}

export const DriveImage: React.FC<DriveImageProps> = ({
  url,
  alt,
  className = 'h-16 w-auto object-contain',
  showErrorHint = false,
}) => {
  const candidates = useMemo(() => buildImageCandidates(url), [url]);
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setAttemptIndex(0);
    setLoaded(false);
    setFailed(false);
  }, [url]);

  if (candidates.length === 0) return null;

  if (failed) {
    if (!showErrorHint) return null;
    return (
      <div className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#B45309] bg-[#FEF3C7] border border-[#F59E0B]/30 rounded-full">
        <ImageOff className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
        <span>تعذر تحميل الصورة — تأكد أن الرابط متاح لأي شخص لديه الرابط</span>
      </div>
    );
  }

  const currentSrc = candidates[attemptIndex];

  return (
    <span className="inline-flex items-center justify-center relative">
      {!loaded && showErrorHint && (
        <span className="no-print inline-flex items-center justify-center px-2 py-1">
          <MedicalEcgPulse compact />
        </span>
      )}
      <img
        src={currentSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${className} ${!loaded && showErrorHint ? 'hidden' : ''}`}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (attemptIndex + 1 < candidates.length) {
            setAttemptIndex((prev) => prev + 1);
          } else {
            setFailed(true);
          }
        }}
      />
    </span>
  );
};
