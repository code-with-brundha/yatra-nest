import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, HelpCircle, LifeBuoy, MessageCircle, Search, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../contexts/LanguageContext';
import { supportService, YATRANEST_FAQS } from '../services/supportService';
import type { SupportTicketCategory, SupportTicketRecord } from '../types/travel';

export const Support: React.FC = () => {
  const { currentUser, userProfile, isAuthenticated, isEmailVerified } = useAuth();
  const { t } = useLanguage();
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(YATRANEST_FAQS[0].id);

  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [category, setCategory] = useState<SupportTicketCategory>('booking');
  const [subject, setSubject] = useState('');
  const [bookingReference, setBookingReference] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const whatsappRaw = (import.meta.env.VITE_WHATSAPP_BUSINESS_PHONE || '').replace(/[^\d]/g, '');

  useEffect(() => {
    document.title = 'Help Center & Support Tickets | YatraNest';
  }, []);

  useEffect(() => {
    if (!currentUser || !isEmailVerified) {
      setTickets([]);
      return;
    }
    supportService
      .listUserTickets(currentUser.uid)
      .then(setTickets)
      .catch(() => setTickets([]));
  }, [currentUser?.uid, isEmailVerified]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return YATRANEST_FAQS;
    return YATRANEST_FAQS.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isEmailVerified) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await supportService.createTicket({
        customerName: userProfile?.fullName || currentUser.displayName || 'Traveller',
        customerEmail: userProfile?.email || currentUser.email || '',
        category,
        subject,
        message,
        bookingReference,
      });
      setTickets((prev) => [created, ...prev]);
      setSubject('');
      setBookingReference('');
      setMessage('');
      setFeedback({
        type: 'success',
        text: `Support ticket ${created.ticketNumber} submitted! Our coordinators will respond shortly.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit support ticket.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FFF9EF] min-h-[75vh] py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="bg-gradient-to-br from-[#174C3C] to-[#10372B] text-[#FFF9EF] rounded-3xl p-8 sm:p-10 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E98B32] mb-2">
              <LifeBuoy className="w-4 h-4" aria-hidden="true" />
              <span>24/7 Traveller Assistance</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold mb-2">
              {t('support.title', 'Help Center, FAQs & Support Tickets')}
            </h1>
            <p className="text-sm sm:text-base text-[#FFF9EF]/85">
              Search instant travel answers or open a tracked support ticket linked directly to your YatraNest account.
            </p>
          </div>
          {whatsappRaw && (
            <a
              href={`https://wa.me/${whatsappRaw}?text=${encodeURIComponent(
                'Hello YatraNest Support! I have a question about my trip.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#25D366] text-[#0E291B] text-sm font-bold hover:brightness-95"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>Chat on WhatsApp</span>
            </a>
          )}
        </div>

        {/* Searchable FAQs */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
              <span>Frequently Asked Questions</span>
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#525B58] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search FAQs..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#174C3C]/15 bg-white text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="bg-white rounded-2xl border border-[#174C3C]/15 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div>
                      <span className="text-[11px] font-bold uppercase text-[#C96F48]">
                        {faq.category}
                      </span>
                      <p className="font-display font-bold text-base text-[#174C3C]">
                        {faq.question}
                      </p>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#174C3C] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[#525B58] border-t border-[#174C3C]/10 pt-3">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Support Ticket Portal */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-4">
          <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 sm:p-7">
            <h2 className="font-display text-xl font-bold text-[#174C3C] mb-2">
              Raise a Support Ticket
            </h2>
            <p className="text-xs text-[#525B58] mb-5">
              Verified customers can track ticket status and coordinator responses here. Guests can also use our{' '}
              <Link to="/contact" className="text-[#C96F48] font-semibold underline">
                Contact Form
              </Link>
              .
            </p>

            {!isAuthenticated ? (
              <div className="p-5 rounded-xl bg-[#FFF9EF] border border-[#174C3C]/15 space-y-3">
                <p className="text-sm text-[#252B29]">
                  Sign in to create and track support tickets linked to your bookings.
                </p>
                <div className="flex gap-3">
                  <Link
                    to="/login"
                    className="px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
                  >
                    Login
                  </Link>
                  <Link
                    to="/contact"
                    className="px-4 py-2 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C]"
                  >
                    Guest Contact Form
                  </Link>
                </div>
              </div>
            ) : !isEmailVerified ? (
              <div className="p-5 rounded-xl bg-[#FCEEE6] border border-[#C96F48]/30 space-y-3">
                <p className="text-sm text-[#8E3F20]">
                  Please verify your email address before opening a support ticket.
                </p>
                <Link
                  to="/verify-email"
                  className="inline-block px-4 py-2 rounded-lg bg-[#E98B32] text-[#252B29] text-sm font-semibold"
                >
                  Verify Email
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmitTicket} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                    >
                      <option value="booking">Booking</option>
                      <option value="payment">Payment / Razorpay</option>
                      <option value="cancellation">Cancellation / Refund</option>
                      <option value="package">Package Customisation</option>
                      <option value="technical">Technical Issue</option>
                      <option value="general">General</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                      Booking Reference (Optional)
                    </label>
                    <input
                      type="text"
                      value={bookingReference}
                      onChange={(e) => setBookingReference(e.target.value)}
                      placeholder="YN-BKG-2026-00001"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief summary of your question"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#174C3C] mb-1">
                    Message *
                  </label>
                  <textarea
                    required
                    minLength={5}
                    maxLength={3000}
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share full details so our coordinators can help quickly..."
                    className="w-full px-3 py-2.5 rounded-xl border border-[#174C3C]/20 bg-[#FFF9EF] text-sm"
                  />
                </div>

                {feedback && (
                  <p
                    className={`text-xs font-medium px-3 py-2 rounded-lg ${
                      feedback.type === 'success'
                        ? 'bg-[#E6F4EE] text-[#174C3C]'
                        : 'bg-[#FCEEE6] text-[#8E3F20]'
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] disabled:opacity-60 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}</span>
                </button>
              </form>
            )}
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#174C3C]">
              Your Support Tickets
            </h2>
            {tickets.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#174C3C]/15 p-6 text-sm text-[#525B58]">
                No support tickets submitted yet.
              </div>
            ) : (
              tickets.map((tItem) => (
                <div
                  key={tItem.ticketId}
                  className="bg-white rounded-2xl border border-[#174C3C]/15 p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#C96F48]">
                      {tItem.ticketNumber}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-[#174C3C]/10 text-[#174C3C] text-xs font-semibold capitalize">
                      {tItem.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-[#174C3C]">
                    {tItem.subject}
                  </h3>
                  <p className="text-xs text-[#525B58] whitespace-pre-line">{tItem.message}</p>
                  {tItem.adminResponse && (
                    <div className="mt-2 p-3 rounded-xl bg-[#FFF9EF] border border-[#E98B32]/30">
                      <p className="text-[11px] font-bold uppercase text-[#174C3C] mb-1">
                        Coordinator Reply
                      </p>
                      <p className="text-xs text-[#252B29] whitespace-pre-line">
                        {tItem.adminResponse}
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
