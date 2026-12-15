import React, { useEffect, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';

export interface DocBugReport {
  id: string;
  reporterEmail: string;
  reporterName?: string;
  role: string;
  category: string;
  notes: string;
  screenshotUrl?: string | null;
  screenshotName?: string | null;
  status: 'open' | 'resolved';
  createdAt: number;
  resolvedAt?: number;
}

interface BugReportsModalProps {
  onClose: () => void;
}

export const BugReportsModal: React.FC<BugReportsModalProps> = ({ onClose }) => {
  const [reports, setReports] = useState<DocBugReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'doc_bug_reports'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: DocBugReport[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<DocBugReport, 'id'>) }));
        setReports(list);
        setLoading(false);
      },
      () => {
        setError('Unable to load bug reports.');
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const handleResolve = async (report: DocBugReport) => {
    setUpdatingId(report.id);
    try {
      await updateDoc(doc(db, 'doc_bug_reports', report.id), {
        status: report.status === 'resolved' ? 'open' : 'resolved',
        resolvedAt: report.status === 'resolved' ? null : Date.now(),
      });
    } catch {
      setError('Failed to update report status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bug Reports"
    >
      <div className="w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        <div
          data-tour="tour-bug-reports-header"
          className="px-5 py-3.5 bg-[#F9C80E] border-b border-amber-400 flex items-center justify-between shrink-0 select-none"
        >
          <h2 className="text-sm font-black text-slate-950 tracking-tight">
            Bug Reports ({reports.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
          >
            Close
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {error && (
            <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-xs font-bold text-slate-500">
              Loading reports...
            </div>
          ) : reports.length === 0 ? (
            <div className="py-10 text-center text-xs font-bold text-slate-500">
              No bug reports submitted yet.
            </div>
          ) : (
            reports.map((report) => {
              const isResolved = report.status === 'resolved';
              return (
                <div
                  key={report.id}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    isResolved ? 'border-slate-200 bg-slate-50/70' : 'border-amber-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-[#F9C80E] text-slate-950 text-[10px] font-black uppercase">
                          {report.category ?? 'Other'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-950 text-white text-[10px] font-extrabold uppercase">
                          {report.role ?? 'agent'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            isResolved
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {isResolved ? 'Resolved' : 'Open'}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-700 truncate">
                        {report.reporterEmail || 'Unknown'} •{' '}
                        {report.createdAt
                          ? new Date(report.createdAt).toLocaleString()
                          : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={updatingId === report.id}
                      onClick={() => handleResolve(report)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors shrink-0 disabled:opacity-50 select-none ${
                        isResolved
                          ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                          : 'bg-slate-950 text-white hover:bg-slate-800'
                      }`}
                    >
                      {updatingId === report.id
                        ? 'Updating...'
                        : isResolved
                        ? 'Reopen'
                        : 'Mark Resolved'}
                    </button>
                  </div>

                  <p className="text-xs font-medium text-slate-800 whitespace-pre-wrap break-words">
                    {report.notes}
                  </p>

                  {report.screenshotUrl && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                      <img
                        src={report.screenshotUrl}
                        alt={report.screenshotName ?? 'Bug screenshot'}
                        className="max-h-48 w-full object-contain rounded"
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
