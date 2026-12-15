import React, { useRef, useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { ChannelAttachment, DocsSessionUser } from '../types';
import { prepareAttachmentUpload } from '../utils/compression';

interface BugReportModalProps {
  user: DocsSessionUser;
  onClose: () => void;
}

const CATEGORIES = [
  'Room Creation',
  'Document Upload',
  'OCR Extraction',
  'Session Timer',
  'Blocklist',
  'Tools / Bookmarklets',
  'Other',
] as const;

type BugCategory = (typeof CATEGORIES)[number];

export const BugReportModal: React.FC<BugReportModalProps> = ({ user, onClose }) => {
  const [category, setCategory] = useState<BugCategory>('Room Creation');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<ChannelAttachment | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsCompressing(true);
    try {
      const prepared = await prepareAttachmentUpload(file, 'bug_screenshot');
      setAttachment(prepared);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process screenshot.');
      setAttachment(null);
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNotes = notes.trim();
    if (!trimmedNotes) {
      setError('Please describe the issue or bottleneck.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'doc_bug_reports'), {
        reporterEmail: (user?.email ?? '').toLowerCase().trim(),
        reporterName: user?.displayName ?? 'Operator',
        role: user?.role ?? 'agent',
        category,
        notes: trimmedNotes,
        screenshotUrl: attachment?.url ?? null,
        screenshotName: attachment?.name ?? null,
        status: 'open',
        createdAt: Date.now(),
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report a Bug"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#F9C80E] border-b border-amber-400 flex items-center justify-between select-none">
          <h2 className="text-sm font-black text-slate-950 tracking-tight">Report Bug / Bottleneck</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white text-slate-950 text-xs font-extrabold cursor-pointer transition-colors select-none"
          >
            Close
          </button>
        </div>

        {submitted ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F9C80E] text-slate-950 flex items-center justify-center text-lg font-black">
              ✓
            </div>
            <div className="space-y-1">
              <p className="text-sm font-black text-slate-900">Report Submitted</p>
              <p className="text-xs font-medium text-slate-600">
                Your report has been logged for review.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer transition-colors select-none"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div data-tour="tour-bug-category">
                <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1 select-none">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BugCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-950"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div data-tour="tour-bug-details" className="space-y-4">
              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1 select-none">
                  Notes / Remarks
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe what happened and steps to reproduce..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-950 resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5 select-none">
                  Screenshot (Optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isCompressing}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-amber-50 text-slate-900 text-xs font-extrabold cursor-pointer transition-colors disabled:opacity-50 select-none"
                  >
                    {isCompressing ? 'Compressing...' : attachment ? 'Replace Screenshot' : 'Attach Screenshot'}
                  </button>
                  {attachment && (
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer select-none"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {attachment?.url && (
                  <div className="mt-2 rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-1.5">
                    <img
                      src={attachment.url}
                      alt="Screenshot preview"
                      className="max-h-32 w-full object-contain rounded-lg"
                    />
                  </div>
                )}
              </div>

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold cursor-pointer select-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isCompressing}
                  className="px-4 py-2 rounded-xl bg-[#F9C80E] hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer transition-colors disabled:opacity-50 select-none"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
