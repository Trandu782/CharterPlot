'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Code2,
  Download,
  Image as ImageIcon,
  Link2,
  Share2,
} from 'lucide-react';
import {
  blobToBase64,
  downloadBlob,
  exportContainerAsSvg,
  renderChartToPngBlob,
} from '@/engine/export-svg-png';
import { computeShareHash } from '@/engine/url-codec';
import { userStatePort } from '@/ports/user-state.port';

interface ExportPopoverProps {
  visualizerId: string;
  slug: string;
  schemaVersion: number;
  title: string;
  subtitle: string;
  getParams: () => Record<string, number>;
  getEncodedQuery: () => string;
  chartContainerRef: React.RefObject<HTMLDivElement | null>;
}

function ExportPopoverInner({
  visualizerId,
  slug,
  schemaVersion,
  title,
  subtitle,
  getParams,
  getEncodedQuery,
  chartContainerRef,
}: ExportPopoverProps) {
  const [open, setOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage((curr) => (curr === msg ? null : curr)), 3200);
  };

  const getShareUrl = () => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?p=${getEncodedQuery()}`;
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(getShareUrl());
      showStatus('URL copied to clipboard');
    } catch {
      showStatus('Copy failed — use address bar URL');
    }
  };

  const handleCopyEmbed = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const snippet = `<iframe src="${origin}/embed/${slug}?p=${getEncodedQuery()}&theme=light" width="100%" height="460" style="border:1px solid #e5dfd3;border-radius:12px;" title="${title}"></iframe>`;
    try {
      await navigator.clipboard.writeText(snippet);
      showStatus('Embed iframe copied');
    } catch {
      showStatus('Unable to copy embed code');
    }
  };

  const handleDownloadSvg = async () => {
    const ok = await exportContainerAsSvg(chartContainerRef.current, `${slug}.svg`);
    showStatus(ok ? 'SVG downloaded' : 'Switch to 2D view to export SVG');
  };

  const handleDownloadPng = async () => {
    setBusy(true);
    try {
      const blob = await renderChartToPngBlob(chartContainerRef.current, {
        title,
        subtitle,
      });
      if (blob) {
        downloadBlob(blob, `${slug}.png`);
        showStatus('PNG downloaded');
      } else {
        showStatus('Unable to render PNG');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePermalink = async () => {
    setBusy(true);
    try {
      const params = getParams();
      const blob = await renderChartToPngBlob(chartContainerRef.current, {
        title,
        subtitle,
      });
      const pngBase64 = blob ? await blobToBase64(blob) : '';
      const shareHash = await computeShareHash(visualizerId, schemaVersion, params);

      const res = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visualizerId,
          schemaVersion,
          params,
          shareHash,
          pngBase64,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { shareUrl?: string };
        if (data.shareUrl) {
          await navigator.clipboard.writeText(data.shareUrl);
          showStatus('Permalink created and copied');
          return;
        }
      }

      // Graceful Guest Mode fallback to URL-encoded state
      await navigator.clipboard.writeText(getShareUrl());
      showStatus('Cloud storage unset — direct URL copied');
    } catch {
      showStatus('Unable to reach export endpoint');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveScenario = async () => {
    setBusy(true);
    try {
      const saved = await userStatePort.saveScenario({
        visualizerId,
        schemaVersion,
        title: `${title} snapshot`,
        params: getParams(),
      });
      showStatus(
        saved.source === 'cloud'
          ? 'Saved to synced library'
          : 'Saved to local library',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={popoverRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
      >
        <Share2 className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
        Export
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-11 z-40 w-64 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5"
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleCopyUrl}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
          >
            <Link2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            Copy shareable URL
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={handleCreatePermalink}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-50"
          >
            <Share2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            Create snapshot permalink
          </button>
          <div className="my-1 border-t border-[var(--border-hairline)]" />
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={handleDownloadPng}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-50"
          >
            <ImageIcon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            Download PNG (1200×630)
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleDownloadSvg}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
          >
            <Download className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            Download SVG vector
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleCopyEmbed}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
          >
            <Code2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            Copy embed iframe
          </button>
          <div className="my-1 border-t border-[var(--border-hairline)]" />
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={handleSaveScenario}
            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-50"
          >
            <BookmarkPlus className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            Save to library
          </button>

          {statusMessage && (
            <div className="mt-1 flex items-center gap-1.5 rounded-[6px] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px] text-[var(--text-primary)]">
              <Check className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-positive)]" strokeWidth={1.5} />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const ExportPopover = React.memo(ExportPopoverInner);
