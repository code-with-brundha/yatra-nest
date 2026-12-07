import React from 'react';
import { NavLink } from 'react-router-dom';

const ADMIN_TABS = [
  { to: '/admin', label: 'Analytics & Overview', end: true },
  { to: '/admin/bookings', label: 'Bookings', end: false },
  { to: '/admin/destinations', label: 'Destinations', end: false },
  { to: '/admin/locations', label: 'States & Cities', end: false },
  { to: '/admin/packages', label: 'Packages', end: false },
  { to: '/admin/package-enquiries', label: 'Enquiries', end: false },
  { to: '/admin/offers', label: 'Offers & Coupons', end: false },
  { to: '/admin/reviews', label: 'Reviews', end: false },
  { to: '/admin/support', label: 'Support Tickets', end: false },
];

export const AdminHeaderNav: React.FC = () => {
  return (
    <nav
      aria-label="Admin sections"
      className="flex flex-wrap gap-2 pb-4 mb-6 border-b border-[#174C3C]/15"
    >
      {ADMIN_TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              isActive
                ? 'bg-[#174C3C] text-[#FFF9EF]'
                : 'bg-white text-[#174C3C] border border-[#174C3C]/15 hover:border-[#E98B32]'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
};
