import React, { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { AdminHeaderNav } from '../components/AdminHeaderNav';
import { useAuth } from '../hooks/useAuth';
import { notificationService } from '../services/notificationService';
import { supportService } from '../services/supportService';
import type { SupportTicketRecord, SupportTicketStatus } from '../types/travel';

export const AdminSupport: React.FC = () => {
  const { currentUser } = useAuth();
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [draftStatuses, setDraftStatuses] = useState<Record<string, SupportTicketStatus>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Support Tickets | YatraNest Admin';
    supportService
      .listAllTicketsAdmin()
      .then((list) => {
        setTickets(list);
        const r: Record<string, string> = {};
        const s: Record<string, SupportTicketStatus> = {};
        for (const item of list) {
          r[item.ticketId] = item.adminResponse;
          s[item.ticketId] = item.status;
        }
        setDraftReplies(r);
        setDraftStatuses(s);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleRespond = async (ticket: SupportTicketRecord) => {
    if (!currentUser) return;
    setSavingId(ticket.ticketId);
    const adminResponse = draftReplies[ticket.ticketId] || '';
    const status = draftStatuses[ticket.ticketId] || 'resolved';
    try {
      await supportService.respondToTicket({
        ticketId: ticket.ticketId,
        status,
        adminResponse,
        respondedByUid: currentUser.uid,
      });
      await notificationService.createNotification({
        userId: ticket.userId,
        type: 'support',
        title: `Support Update: ${ticket.ticketNumber}`,
        message: adminResponse.slice(0, 180) || `Your ticket is now ${status}.`,
        link: '/support',
      });
      setTickets((prev) =>
        prev.map((item) =>
          item.ticketId === ticket.ticketId
            ? { ...item, status, adminResponse }
            : item
        )
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4">
          <h1 className="font-display text-3xl font-bold text-[#174C3C]">
            Admin · Customer Support Tickets
          </h1>
          <p className="text-sm text-[#525B58] mt-1">
            Review customer questions, update resolution statuses, and notify travellers by email and in-app alerts.
          </p>
        </div>

        <AdminHeaderNav />

        {loading ? (
          <div className="h-44 rounded-2xl bg-white border border-[#174C3C]/10 animate-pulse" />
        ) : tickets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-10 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-[#E98B32] mx-auto" aria-hidden="true" />
            <p className="text-sm text-[#525B58]">No customer support tickets yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {tickets.map((ticket) => (
              <div
                key={ticket.ticketId}
                className="bg-white rounded-2xl border border-[#174C3C]/15 p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#C96F48] mr-2">
                      {ticket.ticketNumber}
                    </span>
                    <span className="text-xs font-semibold text-[#525B58] capitalize">
                      {ticket.category}
                    </span>
                    {ticket.bookingReference && (
                      <span className="ml-2 text-xs font-mono text-[#174C3C]">
                        · Booking: {ticket.bookingReference}
                      </span>
                    )}
                  </div>
                  <select
                    value={draftStatuses[ticket.ticketId] || ticket.status}
                    onChange={(e) =>
                      setDraftStatuses({
                        ...draftStatuses,
                        [ticket.ticketId]: e.target.value as SupportTicketStatus,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-[#174C3C]/20 bg-[#FFF9EF] text-xs font-semibold text-[#174C3C]"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold text-[#174C3C]">
                    {ticket.subject}
                  </h2>
                  <p className="text-xs text-[#525B58] mb-2">
                    {ticket.customerName} ({ticket.customerEmail})
                  </p>
                  <p className="text-sm text-[#252B29] bg-[#FFF9EF] rounded-xl p-3.5 border border-[#174C3C]/10 whitespace-pre-line">
                    {ticket.message}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#174C3C]">
                    Coordinator Response
                  </label>
                  <textarea
                    rows={3}
                    value={draftReplies[ticket.ticketId] ?? ''}
                    onChange={(e) =>
                      setDraftReplies({
                        ...draftReplies,
                        [ticket.ticketId]: e.target.value,
                      })
                    }
                    placeholder="Write helpful guidance or resolution update..."
                    className="w-full px-3 py-2 rounded-xl border border-[#174C3C]/20 bg-white text-sm"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingId === ticket.ticketId}
                      onClick={() => handleRespond(ticket)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold hover:bg-[#10372B] disabled:opacity-60 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {savingId === ticket.ticketId
                          ? 'Saving & Emailing...'
                          : 'Send Response & Update'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
