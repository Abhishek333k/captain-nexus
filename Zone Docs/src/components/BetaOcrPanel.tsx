import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { copyTextToClipboard } from '../utils/clipboard';
import { extractDocumentInfoFromImage, terminateOcrWorker } from '../utils/ocrEngine';
import {
  getStandardFieldsForDocumentType,
  type OcrDocumentMetadata,
  type OcrExtractionResult
} from '../utils/ocrParser';

export interface BetaOcrPanelProps {
  imageUrl: string;
  docCategoryHint?: string;
  autoStart?: boolean;
  onClose?: () => void;
}

interface StandardizedTableRow {
  key: string;
  label: string;
  value: string;
}

function buildTableRows(result: OcrExtractionResult | null): StandardizedTableRow[] {
  if (!result || result.fields.length === 0) {
    return [];
  }

  const schema = getStandardFieldsForDocumentType(result.documentType);
  if (schema.length === 0) {
    return result.fields.map((field) => ({
      key: field.key,
      label: field.label,
      value: field.value?.trim() ?? ''
    }));
  }

  const fieldByKey = new Map<string, { label: string; value: string }>();
  const extraRows: StandardizedTableRow[] = [];
  const schemaKeys = new Set(schema.map((entry) => entry.key));
  const seenExtraKeys = new Set(schemaKeys);

  for (const field of result.fields) {
    const cleanValue = field.value?.trim() ?? '';
    if (schemaKeys.has(field.key)) {
      const existing = fieldByKey.get(field.key);
      if (!existing || (!existing.value && cleanValue)) {
        fieldByKey.set(field.key, {
          label: field.label,
          value: cleanValue
        });
      }
    } else if (cleanValue) {
      const uniqueKey = seenExtraKeys.has(field.key)
        ? `${field.key}_${extraRows.length + 1}`
        : field.key;
      seenExtraKeys.add(uniqueKey);
      extraRows.push({
        key: uniqueKey,
        label: field.label,
        value: cleanValue
      });
    }
  }

  const orderedRows: StandardizedTableRow[] = schema.map((entry) => {
    const matched = fieldByKey.get(entry.key);
    return {
      key: entry.key,
      label: matched?.label?.trim() ? matched.label : entry.label,
      value: matched?.value ?? ''
    };
  });

  return [...orderedRows, ...extraRows];
}

function getDistinctRegionChips(regionInfo?: OcrDocumentMetadata): string[] {
  if (!regionInfo) return [];
  const candidates = [regionInfo.country, regionInfo.region, regionInfo.era];
  const seen = new Set<string>();
  const variantLower = regionInfo.formatVariant?.trim().toLowerCase() ?? '';
  if (variantLower) {
    seen.add(variantLower);
  }

  const chips: string[] = [];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lower === 'unknown' || seen.has(lower)) continue;
    seen.add(lower);
    chips.push(trimmed);
  }
  return chips;
}

const ocrResultCache = new Map<string, OcrExtractionResult>();

function getOcrCacheKey(imageUrl: string, docCategoryHint?: string): string {
  return `${imageUrl.slice(0, 128)}:${imageUrl.length}:${docCategoryHint ?? ''}`;
}

export const BetaOcrPanel: React.FC<BetaOcrPanelProps> = ({
  imageUrl,
  docCategoryHint,
  autoStart = true,
  onClose
}) => {
  const [result, setResult] = useState<OcrExtractionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const runIdRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);
  const extractingRef = useRef(false);

  const clearCopyTimer = useCallback(() => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, []);

  const markCopied = useCallback(
    (key: string) => {
      clearCopyTimer();
      setCopiedKey(key);
      copyTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) {
          setCopiedKey(null);
        }
      }, 1800);
    },
    [clearCopyTimer]
  );

  const runExtraction = useCallback(
    async (forceRefresh = false) => {
      const cacheKey = getOcrCacheKey(imageUrl, docCategoryHint);
      if (!forceRefresh) {
        const cached = ocrResultCache.get(cacheKey);
        if (cached) {
          setResult(cached);
          setShowRawText(cached.fields.length === 0);
          setProgress(100);
          setError(null);
          return;
        }
      }

      const currentRunId = ++runIdRef.current;
      extractingRef.current = true;
      setLoading(true);
      setProgress(0);
      setError(null);

      try {
        const extracted = await extractDocumentInfoFromImage(imageUrl, {
          docCategoryHint,
          onProgress: (pct) => {
            if (mountedRef.current && runIdRef.current === currentRunId) {
              setProgress(pct);
            }
          }
        });

        if (!mountedRef.current || runIdRef.current !== currentRunId) {
          return;
        }

        ocrResultCache.set(cacheKey, extracted);
        setResult(extracted);
        setShowRawText(extracted.fields.length === 0);
        setProgress(100);
      } catch (err: unknown) {
        if (!mountedRef.current || runIdRef.current !== currentRunId) {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to extract details from this document.';
        setError(message);
      } finally {
        if (mountedRef.current && runIdRef.current === currentRunId) {
          extractingRef.current = false;
          setLoading(false);
        }
      }
    },
    [imageUrl, docCategoryHint]
  );

  useEffect(() => {
    mountedRef.current = true;
    const cacheKey = getOcrCacheKey(imageUrl, docCategoryHint);
    const cached = ocrResultCache.get(cacheKey);
    if (cached) {
      setResult(cached);
      setShowRawText(cached.fields.length === 0);
      setProgress(100);
      setError(null);
      setCopiedKey(null);
    } else {
      setResult(null);
      setError(null);
      setProgress(0);
      setCopiedKey(null);

      if (autoStart && imageUrl) {
        void runExtraction(false);
      }
    }

    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      clearCopyTimer();
      if (extractingRef.current) {
        extractingRef.current = false;
        void terminateOcrWorker();
      }
    };
  }, [imageUrl, docCategoryHint, autoStart, runExtraction, clearCopyTimer]);

  const tableRows = useMemo(() => buildTableRows(result), [result]);
  const populatedRows = useMemo(
    () => tableRows.filter((row) => row.value.length > 0),
    [tableRows]
  );
  const regionChips = useMemo(
    () => getDistinctRegionChips(result?.regionInfo),
    [result?.regionInfo]
  );
  const showRegionStrip = Boolean(
    result?.regionInfo && (result.fields.length > 0 || result.documentType !== 'Other Document')
  );

  const handleCopyValue = async (key: string, value: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok && mountedRef.current) {
      markCopied(key);
    }
  };

  const handleCopyAll = async () => {
    if (!result) return;
    const lines: string[] = [`Document Type: ${result.documentType}`];
    if (result.regionInfo?.formatVariant?.trim()) {
      lines.push(`Format / Region: ${result.regionInfo.formatVariant.trim()}`);
    }
    for (const row of populatedRows) {
      lines.push(`${row.label}: ${row.value}`);
    }
    const ok = await copyTextToClipboard(lines.join('\n'));
    if (ok && mountedRef.current) {
      markCopied('__all__');
    }
  };

  const handleCopyRaw = async () => {
    if (!result?.rawText) return;
    const ok = await copyTextToClipboard(result.rawText);
    if (ok && mountedRef.current) {
      markCopied('__raw__');
    }
  };

  return (
    <section
      aria-label="Document Info Extraction"
      className="bg-white text-slate-900 rounded-2xl border border-amber-300 shadow-xl flex flex-col overflow-hidden max-h-[78vh] w-full"
    >
      <div className="px-4 py-3 bg-[#F9C80E]/20 border-b border-amber-200 flex items-center justify-between gap-2 select-none">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <h3 className="text-xs font-black text-slate-950 tracking-tight">Document Info</h3>
          <span className="px-2 py-0.5 rounded-full bg-[#F9C80E] text-slate-950 text-[10px] font-black uppercase tracking-wider">
            BETA
          </span>
          {result && (
            <span className="px-2 py-0.5 rounded-full bg-slate-950 text-[#F9C80E] text-[10px] font-bold truncate">
              {result.documentType}
            </span>
          )}
          {!loading && (result || error) && (
            <button
              type="button"
              onClick={() => void runExtraction(true)}
              className="px-2 py-0.5 rounded-lg bg-white hover:bg-[#F9C80E]/25 border border-amber-300 text-slate-950 text-[10px] font-bold cursor-pointer select-none"
              title="Re-run extraction"
            >
              Re-run
            </button>
          )}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Document Info"
            className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold flex items-center justify-center cursor-pointer shrink-0 select-none"
          >
            ✕
          </button>
        )}
      </div>

      <div className="p-4 overflow-y-auto space-y-3 flex-1">
        {!loading && !result && !error && (
          <div className="py-6 text-center space-y-3 select-none">
            <p className="text-xs text-slate-600">
              Extract readable document fields directly in your browser.
            </p>
            <button
              type="button"
              onClick={() => void runExtraction()}
              className="px-4 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer select-none"
            >
              Extract Info
            </button>
          </div>
        )}

        {loading && (
          <div className="py-6 space-y-3 select-none">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>Reading document text...</span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
              <div
                className="h-full bg-[#F9C80E] transition-all duration-200"
                style={{ width: `${Math.max(4, progress)}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500">
              Processing locally on this device. This may take a few seconds.
            </p>
          </div>
        )}

        {error && !loading && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5 select-none">
            <div className="text-xs font-semibold text-rose-800 select-text">{error}</div>
            <button
              type="button"
              onClick={() => void runExtraction()}
              className="px-3 py-1.5 rounded-lg bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer select-none"
            >
              Retry
            </button>
          </div>
        )}

        {result && !loading && (
          <>
            {showRegionStrip && result.regionInfo && (
              <div className="rounded-xl border border-amber-200 bg-white px-3 py-2.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 select-none">
                    Region / Format
                  </span>
                  <span className="text-xs font-bold text-slate-950 break-words select-text">
                    {result.regionInfo.formatVariant}
                  </span>
                </div>
                {regionChips.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {regionChips.map((chip) => (
                      <span
                        key={chip}
                        className="px-2 py-0.5 rounded-md bg-[#F9C80E]/20 border border-amber-300 text-slate-950 text-[10px] font-bold select-text"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 select-none">
              <span className="text-[11px] font-bold text-slate-600">
                {result.fields.length > 0
                  ? `${populatedRows.length} ${populatedRows.length === 1 ? 'field' : 'fields'} detected`
                  : 'No structured fields detected — see Raw Text below'}
              </span>
              {result.fields.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleCopyAll()}
                  className="px-2.5 py-1 rounded-lg bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer select-none"
                >
                  {copiedKey === '__all__' ? 'Copied All' : 'Copy All'}
                </button>
              )}
            </div>

            {result.fields.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <table className="w-full table-fixed text-left border-collapse">
                  <thead className="bg-[#F9C80E]/20 border-b border-amber-200 text-[10px] font-black uppercase tracking-wider text-slate-800 select-none">
                    <tr>
                      <th scope="col" className="w-[34%] px-3 py-2">
                        Field
                      </th>
                      <th scope="col" className="w-auto px-3 py-2">
                        Value
                      </th>
                      <th scope="col" className="w-[72px] px-3 py-2 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {tableRows.map((row) => (
                      <tr key={row.key} className="bg-white">
                        <th
                          scope="row"
                          className="align-top px-3 py-2 text-[11px] font-bold text-slate-600 break-words select-none"
                        >
                          {row.label}
                        </th>
                        <td className="align-top px-3 py-2 min-w-0">
                          {row.value ? (
                            <span className="block text-xs font-bold text-slate-950 break-words [overflow-wrap:anywhere] select-text">
                              {row.value}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 select-none">—</span>
                          )}
                        </td>
                        <td className="align-top px-3 py-2 text-right">
                          {row.value ? (
                            <button
                              type="button"
                              onClick={() => void handleCopyValue(row.key, row.value)}
                              className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F9C80E]/25 border border-slate-300 text-slate-900 text-[11px] font-bold cursor-pointer shrink-0 select-none"
                            >
                              {copiedKey === row.key ? 'Copied' : 'Copy'}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
              <div className="px-3 py-2 flex items-center justify-between gap-2 bg-white border-b border-slate-200 select-none">
                <button
                  type="button"
                  onClick={() => setShowRawText((prev) => !prev)}
                  className="text-[11px] font-extrabold text-slate-800 hover:text-slate-950 cursor-pointer flex items-center gap-1.5 select-none"
                >
                  <span>{showRawText ? '▼' : '▶'}</span>
                  <span>Raw Text</span>
                </button>
                <button
                  type="button"
                  disabled={!result.rawText.trim()}
                  onClick={() => void handleCopyRaw()}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 border border-slate-300 text-slate-900 text-[11px] font-bold cursor-pointer disabled:opacity-40 select-none"
                >
                  {copiedKey === '__raw__' ? 'Copied' : 'Copy Raw Text'}
                </button>
              </div>

              {showRawText && (
                <pre className="p-3 text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap break-words font-mono max-h-48 overflow-y-auto select-text">
                  {result.rawText.trim() || 'No readable text found in this image.'}
                </pre>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default BetaOcrPanel;
