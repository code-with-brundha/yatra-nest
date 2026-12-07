import React from 'react';
import {
  Ban,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Map,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import { BookingTimelineEvent } from '../types/travel';

interface BookingTimelineProps {
  events: BookingTimelineEvent[];
}

function formatEventDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getEventIcon(type: BookingTimelineEvent['type']) {
  switch (type) {
    case 'booking_submitted':
      return CalendarPlus;
    case 'under_review':
      return ClipboardCheck;
    case 'proposal_sent':
    case 'proposal_revised':
      return FileText;
    case 'changes_requested':
      return MessageSquare;
    case 'proposal_approved':
    case 'booking_confirmed':
      return CheckCircle2;
    case 'proposal_declined':
    case 'booking_rejected':
    case 'cancellation_approved':
      return XCircle;
    case 'proposal_expired':
      return Ban;
    case 'itinerary_updated':
      return Map;
    default:
      return Clock;
  }
}

export const BookingTimeline: React.FC<BookingTimelineProps> = ({ events }) => {
  const ordered = [...(events || [])].sort((a, b) =>
    (a.timestampIso || '').localeCompare(b.timestampIso || '')
  );

  if (ordered.length === 0) {
    return (
      <p className="text-sm text-[#525B58]">
        No timeline events recorded yet for this booking.
      </p>
    );
  }

  return (
    <ol className="space-y-4">
      {ordered.map((evt, index) => {
        const Icon = getEventIcon(evt.type);
        const isLast = index === ordered.length - 1;
        const isPositive =
          evt.type === 'booking_confirmed' || evt.type === 'proposal_approved';
        const isNegative =
          evt.type === 'booking_rejected' ||
          evt.type === 'cancellation_approved' ||
          evt.type === 'proposal_declined';

        return (
          <li key={evt.eventId || `${evt.type}-${index}`} className="relative flex gap-3.5">
            <div className="flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${
                  isPositive
                    ? 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]'
                    : isNegative
                      ? 'bg-[#C96F48]/15 text-[#9B3B1E] border-[#C96F48]/35'
                      : 'bg-[#F7EFE2] text-[#174C3C] border-[#174C3C]/15'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
              {!isLast && (
                <div className="w-px flex-1 bg-[#174C3C]/15 my-1 min-h-[18px]" aria-hidden="true" />
              )}
            </div>

            <div className="pb-2 flex-1 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-[#174C3C]">{evt.title}</p>
                <time className="text-xs text-[#525B58] tabular-nums">
                  {formatEventDate(evt.timestampIso)}
                </time>
              </div>
              <p className="text-xs text-[#525B58] mt-1 leading-relaxed">{evt.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
};
