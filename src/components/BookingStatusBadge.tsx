import React from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Hourglass,
  MessageSquareWarning,
  XCircle,
} from 'lucide-react';
import { BookingStatus, CustomerApprovalStatus } from '../types/travel';
import { BOOKING_STATUS_LABELS } from '../services/bookingService';

interface BookingStatusBadgeProps {
  status: BookingStatus;
  customerApprovalStatus?: CustomerApprovalStatus;
  compact?: boolean;
}

export const BookingStatusBadge: React.FC<BookingStatusBadgeProps> = ({
  status,
  customerApprovalStatus,
  compact = false,
}) => {
  const isApprovedAwaitingConfirm =
    (status === 'awaiting_customer_approval' || status === 'proposal_sent') &&
    customerApprovalStatus === 'approved';

  const label = isApprovedAwaitingConfirm
    ? 'Proposal Accepted · Ready for Confirmation'
    : BOOKING_STATUS_LABELS[status] || status;

  let style = 'bg-[#F7EFE2] text-[#174C3C] border-[#174C3C]/20';
  let Icon = Clock;

  if (status === 'confirmed') {
    style = 'bg-[#174C3C] text-[#FFF9EF] border-[#174C3C]';
    Icon = CheckCircle2;
  } else if (isApprovedAwaitingConfirm) {
    style = 'bg-[#174C3C]/12 text-[#174C3C] border-[#174C3C]/30';
    Icon = FileCheck2;
  } else if (status === 'awaiting_customer_approval' || status === 'proposal_sent') {
    style = 'bg-[#E98B32]/18 text-[#7A4B11] border-[#E98B32]/40';
    Icon = Hourglass;
  } else if (status === 'under_review') {
    style = 'bg-[#F7EFE2] text-[#174C3C] border-[#174C3C]/25';
    Icon = Eye;
  } else if (status === 'changes_requested') {
    style = 'bg-[#E98B32]/15 text-[#9B5212] border-[#E98B32]/35';
    Icon = MessageSquareWarning;
  } else if (status === 'cancellation_requested') {
    style = 'bg-[#C96F48]/14 text-[#9B3B1E] border-[#C96F48]/35';
    Icon = AlertCircle;
  } else if (status === 'rejected' || status === 'cancelled') {
    style = 'bg-[#C96F48]/12 text-[#9B3B1E] border-[#C96F48]/30';
    Icon = XCircle;
  } else if (status === 'expired') {
    style = 'bg-[#252B29]/8 text-[#525B58] border-[#252B29]/20';
    Icon = Ban;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${style}`}
    >
      <Icon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
