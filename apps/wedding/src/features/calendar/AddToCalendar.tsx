'use client';

import { CalendarPlus, Download } from 'lucide-react';
import type { WeddingEvent } from '@repo/types';
import { buildGoogleCalendarUrl, buildIcsContent } from '@repo/utils';

interface AddToCalendarProps {
  event: WeddingEvent;
  coupleLabel: string;
}

export function AddToCalendar({ event, coupleLabel }: AddToCalendarProps) {
  const googleUrl = buildGoogleCalendarUrl(event, coupleLabel, 3);

  const handleDownloadIcs = () => {
    const ics = buildIcsContent(event, coupleLabel, 3);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${event.id}-${coupleLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <a
        href={googleUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="wedding-btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-medium tracking-wide transition-transform active:scale-95"
      >
        <CalendarPlus className="h-3.5 w-3.5" />
        Google Calendar
      </a>
      <button
        type="button"
        onClick={handleDownloadIcs}
        className="wedding-btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-medium tracking-wide transition-transform active:scale-95"
      >
        <Download className="h-3.5 w-3.5" />
        Simpan .ics
      </button>
    </div>
  );
}
