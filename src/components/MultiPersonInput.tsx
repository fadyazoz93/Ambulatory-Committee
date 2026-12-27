import React, { useMemo, useState } from 'react';
import { Plus, X, Users, Check } from 'lucide-react';

interface MultiPersonInputProps {
  id?: string;
  label: string;
  value: string;
  suggestions: string[];
  placeholder?: string;
  onChange: (nextValue: string) => void;
}

/**
 * Splits a stored owner string (newline-separated) into clean individual entries.
 */
export function parseOwnerEntries(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== '—');
}

export const MultiPersonInput: React.FC<MultiPersonInputProps> = ({
  id,
  label,
  value,
  suggestions,
  placeholder = 'اكتب الاسم أو الصفة واضغط إضافة...',
  onChange,
}) => {
  const [draft, setDraft] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const entries = useMemo(() => parseOwnerEntries(value), [value]);

  const uniqueSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of suggestions) {
      const clean = raw.trim();
      if (!clean || clean === '—') continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(clean);
    }
    return list;
  }, [suggestions]);

  const selectedKeySet = useMemo(
    () => new Set(entries.map((e) => e.toLowerCase())),
    [entries],
  );

  const filteredSuggestions = useMemo(() => {
    const q = draft.trim().toLowerCase();
    if (!q) return uniqueSuggestions;
    return uniqueSuggestions.filter((s) => s.toLowerCase().includes(q));
  }, [uniqueSuggestions, draft]);

  const commitEntries = (next: string[]) => {
    onChange(next.join('\n'));
  };

  const addEntry = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || clean === '—') return;
    if (selectedKeySet.has(clean.toLowerCase())) {
      setDraft('');
      return;
    }
    commitEntries([...entries, clean]);
    setDraft('');
  };

  const toggleSuggestion = (name: string) => {
    const key = name.toLowerCase();
    if (selectedKeySet.has(key)) {
      commitEntries(entries.filter((item) => item.toLowerCase() !== key));
    } else {
      commitEntries([...entries, name]);
    }
    setDraft('');
  };

  const removeEntry = (index: number) => {
    commitEntries(entries.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (draft.trim()) {
        addEntry(draft);
      }
    } else if (e.key === 'Backspace' && !draft && entries.length > 0) {
      removeEntry(entries.length - 1);
    }
  };

  const handleBlur = () => {
    if (draft.trim()) {
      addEntry(draft);
    }
    setShowSuggestions(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-semibold text-slate-700"
        >
          {label}
        </label>
        {entries.length > 0 && (
          <span className="font-metric text-[11px] font-semibold text-[#0F766E] bg-[#0D9488]/10 px-2 py-0.5 rounded-full">
            {entries.length} {entries.length === 1 ? 'فرد' : entries.length === 2 ? 'فردان' : 'أفراد'}
          </span>
        )}
      </div>

      {/* Selected people tags */}
      {entries.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
          {entries.map((person, idx) => (
            <span
              key={`${person}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#0F766E] bg-white border border-[#0D9488]/30 rounded-lg shadow-[0_1px_1px_rgba(15,23,42,0.03)]"
            >
              <span>{person}</span>
              <button
                type="button"
                onClick={() => removeEntry(idx)}
                aria-label={`إزالة ${person}`}
                title="إزالة"
                className="text-slate-400 hover:text-[#EF4444] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input + Add Button */}
      <div className="relative">
        <div className="flex items-center gap-1.5">
          <input
            id={id}
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder={
              entries.length > 0 ? 'أضف فرداً آخر...' : placeholder
            }
            className="flex-1 min-w-0 px-3 py-2 text-sm text-slate-900 bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (draft.trim()) {
                addEntry(draft);
              } else if (uniqueSuggestions.length > 0) {
                setShowSuggestions((prev) => !prev);
              }
            }}
            title={draft.trim() ? 'إضافة الفرد' : 'عرض قائمة أعضاء اللجنة'}
            className="inline-flex items-center justify-center gap-1 h-[38px] px-3 text-xs font-semibold text-[#0F766E] bg-[#0D9488]/10 hover:bg-[#0D9488]/20 border border-[#0D9488]/25 rounded-xl transition-colors shrink-0 cursor-pointer"
          >
            {draft.trim() ? (
              <>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إضافة</span>
              </>
            ) : (
              <>
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>اختيار</span>
              </>
            )}
          </button>
        </div>

        {/* Multi-select dropdown of committee members & roles */}
        {showSuggestions && filteredSuggestions.length > 0 && (
          <div
            onMouseDown={(e) => e.preventDefault()}
            className="absolute z-30 mt-1.5 inset-x-0 max-h-44 overflow-y-auto bg-white border border-[#CBD5E1] rounded-xl shadow-lg p-1.5 space-y-0.5"
          >
            <div className="px-2 py-1 text-[10px] font-semibold text-slate-400">
              اختر فرداً أو أكثر من أعضاء اللجنة (أو اكتب اسماً واضغط Enter):
            </div>
            {filteredSuggestions.map((option) => {
              const isSelected = selectedKeySet.has(option.toLowerCase());
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => toggleSuggestion(option)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-lg text-right transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0D9488]/10 text-[#0F766E]'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{option}</span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
