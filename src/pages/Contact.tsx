import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  LifeBuoy,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react';
import { supportService } from '../services/supportService';
import { isValidEmail } from '../utils/validation';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export const Contact: React.FC = () => {
  useDocumentTitle('Contact Us');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const whatsappRaw = (import.meta.env.VITE_WHATSAPP_BUSINESS_PHONE || '').replace(/[^\d]/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim().length < 2) {
      setError('Please enter your full name.');
      setStatusMessage('');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      setStatusMessage('');
      return;
    }
    if (!message.trim() || message.trim().length < 5) {
      setError('Please share your travel question or itinerary details (at least 5 characters).');
      setStatusMessage('');
      return;
    }

    setError('');
    setStatusMessage('');
    setSubmitting(true);
    try {
      const res = await supportService.sendGuestContactEmail({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        subject: subject.trim() || 'General Travel Inquiry',
        message: message.trim(),
      });
      setStatusMessage(res.message);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send your inquiry right now. Please try again or email yatranest123@gmail.com.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-medium text-[#C96F48] mb-2">
            Reach the YatraNest team
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#174C3C] tracking-tight mb-4">
            Contact Us
          </h1>
          <p className="text-base text-[#525B58] leading-relaxed">
            Have questions about custom routes, group transport, or seasonal availability? Send us a direct email below or raise a tracked support ticket.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Direct YatraNest Support Desk */}
          <div className="bg-[#174C3C] text-[#FFF9EF] rounded-2xl p-7 space-y-6">
            <div>
              <h2 className="font-display text-xl font-semibold mb-2">
                YatraNest Travel Desk
              </h2>
              <p className="text-xs text-[#FFF9EF]/80 leading-relaxed">
                Every contact form submission is routed straight to our coordinator mailbox with instant acknowledgement.
              </p>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#E98B32] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Operations Region</p>
                  <p className="text-[#FFF9EF]/80">Bengaluru &amp; Karnataka Circuit, India</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#E98B32] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Official Support Email</p>
                  <a
                    href="mailto:yatranest123@gmail.com"
                    className="text-[#FFF9EF]/85 hover:text-[#E98B32] underline"
                  >
                    yatranest123@gmail.com
                  </a>
                </div>
              </div>

              {whatsappRaw && (
                <div className="flex items-start gap-3">
                  <MessageCircle className="w-5 h-5 text-[#25D366] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">WhatsApp Concierge</p>
                    <a
                      href={`https://wa.me/${whatsappRaw}?text=${encodeURIComponent(
                        'Hello YatraNest! I would like to plan a trip.'
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F7D7B2] hover:underline"
                    >
                      Start WhatsApp Chat →
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/15">
              <Link
                to="/support"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#E98B32] hover:underline"
              >
                <LifeBuoy className="w-4 h-4" aria-hidden="true" />
                <span>Already have a booking? Open Support Ticket Portal →</span>
              </Link>
            </div>
          </div>

          {/* Live Contact Form */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 sm:p-8 border border-[#174C3C]/12">
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    Your Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    Phone Number (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                    Subject (Optional)
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Custom Karnataka circuit for 6 travellers"
                    className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share preferred destinations, travel month, or questions..."
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 text-xs font-medium text-[#9B3B1E] bg-[#C96F48]/10 border border-[#C96F48]/30 rounded-lg px-3.5 py-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="flex items-start gap-2 text-xs font-medium text-[#174C3C] bg-[#F7EFE2] border border-[#174C3C]/20 rounded-lg px-3.5 py-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#174C3C] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                <p className="text-xs text-[#525B58]">
                  Direct email delivery to our travel coordinators.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#174C3C] hover:bg-[#10372B] disabled:opacity-60 text-[#FFF9EF] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
