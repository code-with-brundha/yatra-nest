import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

type PolicyType = 'privacy' | 'terms' | 'cancellation' | null;

const POLICY_CONTENT: Record<
  Exclude<PolicyType, null>,
  { title: string; summary: string; points: string[] }
> = {
  privacy: {
    title: 'Privacy Policy',
    summary:
      'YatraNest collects traveller account, booking request, and support details solely to verify trip availability, process verified payments, and coordinate travel plans.',
    points: [
      'Customer bookings, payment records, and support tickets are isolated by Firebase Authentication and Firestore Security Rules.',
      'Email updates and promotional notifications respect the communication preferences saved in your YatraNest Profile.',
      'YatraNest never sells or distributes traveller contact records to unrelated third parties.',
    ],
  },
  terms: {
    title: 'Terms and Conditions',
    summary:
      'All YatraNest itineraries across Standard, Premium, and Luxury tiers are reviewed for live accommodation and transport availability before confirmation.',
    points: [
      'Online Razorpay checkout unlocks only after a customer reviews and approves the coordinator price proposal.',
      'Published coupon codes and seasonal offers apply according to tier eligibility and validity windows.',
      'Travellers must carry valid government-issued photo identification during domestic travel across India.',
    ],
  },
  cancellation: {
    title: 'Cancellation & Refund Policy',
    summary:
      'Cancellation requests submitted from My Trips are reviewed against partner stay and transport terms before any cancellation fee or Razorpay refund is issued.',
    points: [
      'Pending requests withdrawn before coordinator confirmation carry zero cancellation obligation.',
      'Approved Razorpay refunds are returned to the original payment method within 5–7 business days.',
      'Weather or seasonal highland closures are handled collaboratively with reschedule options wherever feasible.',
    ],
  },
};

const POPULAR_FOOTER_DESTINATIONS = [
  { id: 'kodagu', label: 'Kodagu (Coorg)' },
  { id: 'chikmagalur', label: 'Chikkamagaluru' },
  { id: 'hampi', label: 'Hampi' },
  { id: 'gokarna', label: 'Gokarna' },
  { id: 'mysuru', label: 'Mysuru' },
  { id: 'jog-falls', label: 'Jog Falls' },
];

export const Footer: React.FC = () => {
  const [activePolicy, setActivePolicy] = useState<PolicyType>(null);
  const whatsappRaw = (import.meta.env.VITE_WHATSAPP_BUSINESS_PHONE || '').replace(/[^\d]/g, '');

  return (
    <footer className="bg-[#174C3C] text-[#FFF9EF] border-t border-[#FFF9EF]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link
              to="/"
              className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32] rounded-md"
            >
              <BrandMark variant="light" />
            </Link>
            <p className="text-sm font-medium text-[#E98B32]">
              Every Journey Finds Its Way.
            </p>
            <p className="text-sm text-[#FFF9EF]/75 leading-relaxed">
              An India-focused travel platform designed to help travellers explore regional landscapes, customise Standard, Premium &amp; Luxury packages, and book verified journeys.
            </p>
            <PWAInstallButton variant="light" />
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-[#FFF9EF] mb-4">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm text-[#FFF9EF]/80">
              <li>
                <Link to="/destinations" className="hover:text-[#E98B32] transition-colors">
                  Explore Destinations
                </Link>
              </li>
              <li>
                <Link to="/states" className="hover:text-[#E98B32] transition-colors">
                  Browse by State
                </Link>
              </li>
              <li>
                <Link to="/packages" className="hover:text-[#E98B32] transition-colors">
                  Travel Packages
                </Link>
              </li>
              <li>
                <Link to="/offers" className="hover:text-[#E98B32] transition-colors">
                  Offers &amp; Coupons
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-[#E98B32] transition-colors">
                  Wishlist &amp; Picks
                </Link>
              </li>
              <li>
                <Link to="/support" className="hover:text-[#E98B32] transition-colors">
                  Help Center &amp; FAQs
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#E98B32] transition-colors">
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-[#FFF9EF] mb-4">
              Popular Destinations
            </h3>
            <ul className="space-y-2.5 text-sm text-[#FFF9EF]/80">
              {POPULAR_FOOTER_DESTINATIONS.map((dest) => (
                <li key={dest.id}>
                  <Link
                    to={`/destinations/${dest.id}`}
                    className="hover:text-[#E98B32] transition-colors"
                  >
                    {dest.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-base font-semibold text-[#FFF9EF] mb-4">
              Traveller Support
            </h3>
            <div className="space-y-2 text-sm text-[#FFF9EF]/80">
              <p>Region: Bengaluru &amp; Karnataka Hub, India</p>
              <p>
                Email:{' '}
                <a
                  href="mailto:yatranest123@gmail.com"
                  className="text-[#E98B32] hover:underline"
                >
                  yatranest123@gmail.com
                </a>
              </p>
              <p>
                Support Portal:{' '}
                <Link to="/support" className="underline hover:text-[#E98B32]">
                  Raise a Ticket
                </Link>{' '}
                or{' '}
                <Link to="/contact" className="underline hover:text-[#E98B32]">
                  Contact Us
                </Link>
              </p>
            </div>

            {whatsappRaw && (
              <a
                href={`https://wa.me/${whatsappRaw}?text=${encodeURIComponent(
                  'Hello YatraNest! I need travel assistance.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#25D366] text-[#0E291B] text-xs font-bold hover:brightness-95 transition-all"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>WhatsApp Concierge</span>
              </a>
            )}
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#FFF9EF]/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#FFF9EF]/70">
          <p>© {new Date().getFullYear()} YatraNest. Every Journey Finds Its Way.</p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setActivePolicy('privacy')}
              className="hover:text-[#E98B32] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setActivePolicy('terms')}
              className="hover:text-[#E98B32] transition-colors cursor-pointer"
            >
              Terms and Conditions
            </button>
            <button
              type="button"
              onClick={() => setActivePolicy('cancellation')}
              className="hover:text-[#E98B32] transition-colors cursor-pointer"
            >
              Cancellation &amp; Refund Policy
            </button>
          </div>
        </div>
      </div>

      {activePolicy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252B29]/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
          onClick={() => setActivePolicy(null)}
        >
          <div
            className="w-full max-w-lg bg-[#FFF9EF] text-[#252B29] rounded-2xl p-6 sm:p-7 shadow-2xl border border-[#174C3C]/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <h2
                id="policy-modal-title"
                className="font-display text-xl font-bold text-[#174C3C]"
              >
                {POLICY_CONTENT[activePolicy].title}
              </h2>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                aria-label="Close policy modal"
                className="w-9 h-9 rounded-lg text-[#525B58] hover:bg-[#174C3C]/10 hover:text-[#174C3C] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#252B29]/85 leading-relaxed mb-4">
              {POLICY_CONTENT[activePolicy].summary}
            </p>
            <ul className="space-y-2.5 text-sm text-[#525B58] mb-6 list-disc pl-5">
              {POLICY_CONTENT[activePolicy].points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
