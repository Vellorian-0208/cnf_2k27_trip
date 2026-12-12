import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { TripMeta } from '../types/trip';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
  meta: TripMeta;
}

export function RulesModal({ open, onClose, meta }: RulesModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-slate-700/80 bg-[#0b1220] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 p-2 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Group Trip Constraints &amp; Comfort Rules
              </h2>
              <p className="text-xs text-slate-400">
                {meta.groupComposition} · {meta.datesSummary}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {meta.constraints.map((c) => (
            <div
              key={c.parameter}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5 text-xs"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                {c.parameter}
              </div>
              <div className="mt-1 font-semibold text-white">{c.specification}</div>
              <p className="mt-1 leading-relaxed text-slate-400">{c.guideline}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface SetupModalProps {
  open: boolean;
  onClose: () => void;
  scriptUrl: string;
  onSaveScriptUrl: (url: string) => void;
  onRefreshFeedback: () => void;
  onRefreshLiveSheets: () => Promise<void>;
  onUploadXlsx: (file: File) => Promise<void>;
  sheetUrl: string;
  syncedAt: string;
  statusMsg: string | null;
}

export function SetupModal({
  open,
  onClose,
  scriptUrl,
  onSaveScriptUrl,
  onRefreshFeedback,
  onRefreshLiveSheets,
  onUploadXlsx,
  sheetUrl,
  syncedAt,
  statusMsg,
}: SetupModalProps) {
  const [draftUrl, setDraftUrl] = useState(scriptUrl);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const shareUrl =
    draftUrl.trim() && typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?api=${encodeURIComponent(
          draftUrl.trim()
        )}`
      : '';

  async function handleSave() {
    onSaveScriptUrl(draftUrl);
    setBusy(true);
    try {
      await onRefreshFeedback();
    } finally {
      setBusy(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await onUploadXlsx(file);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-700/80 bg-[#0b1220] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/15 p-2 text-amber-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Google Sheet Sync &amp; Apps Script Settings
              </h2>
              <p className="text-xs text-slate-400">
                Bundled snapshot synced {new Date(syncedAt).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          {/* Live Sync + Feedback Endpoint */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-white">
                1. Connected Google Apps Script Endpoint
              </span>
              <a
                href={sheetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
              >
                <span>Open Master Sheet</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <p className="leading-relaxed text-slate-300">
              All friend <strong>Likes &amp; Reviews</strong> save directly into your Google
              Sheet&apos;s <code className="text-amber-300">Feedback</code> tab via this endpoint.
              To post or read reviews, use the <strong>Likes &amp; Reviews</strong> tab in the top
              bar.
            </p>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500"
              />
              <button
                onClick={handleSave}
                disabled={busy}
                className="rounded-xl bg-amber-500 px-4 py-2 font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                Reconnect
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {draftUrl && (
                <button
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onRefreshLiveSheets();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                  <span>Pull Latest Sheet Edits Now</span>
                </button>
              )}

              {shareUrl && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(shareUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/25"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedLink ? 'Copied!' : 'Copy Direct Sync Link'}</span>
                  <Share2 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Optional TypeSafe Jev Server-Side Intelligence */}
          <div className="space-y-2 rounded-2xl border border-violet-500/30 bg-violet-500/5 p-4">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-violet-200">
              <Sparkles className="h-4 w-4 text-violet-400" />
              <span>2. Optional: TypeSafe (Jev System One) Review Tagger</span>
            </div>
            <p className="leading-relaxed text-slate-300">
              <code className="text-amber-300">apps-script/Code.gs</code> supports server-side
              structured review tagging via TypeSafe (<code className="text-violet-300">jev-latest</code>
              : stance, primary topic, blocker check &amp; enthusiasm score). To enable it without
              exposing keys in browser code:
            </p>
            <ol className="list-decimal space-y-1 pl-4 text-slate-400">
              <li>
                Update <code className="text-slate-200">Code.gs</code> in Google Apps Script and
                re-deploy a new version.
              </li>
              <li>
                In Apps Script <strong>Project Settings → Script Properties</strong>, add{' '}
                <code className="text-violet-300">TYPESAFE_API_KEY</code>.
              </li>
            </ol>
          </div>

          {/* Manual XLSX / CSV Import */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="font-display text-sm font-bold text-white">
              3. Manual Workbook Import (.xlsx / .csv)
            </div>
            <p className="text-slate-400">
              Download the Google Sheet as <code>.xlsx</code> and drop it here to preview updated
              overview budgets &amp; notes immediately in your browser.
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-medium text-slate-200 transition hover:border-amber-500/50 hover:text-amber-200">
              <Upload className="h-4 w-4 text-amber-400" />
              <span>Choose .xlsx / .csv file</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {statusMsg && (
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3 text-cyan-200">
              {statusMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
