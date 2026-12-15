import React from 'react';
import { AppView } from '../types';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-[#E5E1D8] bg-[#F3F1EC]/60 mt-16">
      <div className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
        <div className="p-4 rounded-xl bg-white border border-[#E5E1D8] text-xs sm:text-sm text-[#3F3F46] leading-relaxed">
          <strong className="text-[#18181B]">Non-Sexual Service Commitment: </strong>
          This platform does not facilitate sexual services. Any request for sexual services is
          prohibited and will result in account termination and reporting where required by law.
          All engagements occur exclusively in public venues between consenting adults aged 18+.
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-[#18181B]">Linden Social</p>
            <p className="text-xs text-[#52525B]">
              Compliant Social Companionship &amp; Public Event-Accompaniment Platform
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#52525B]">
            <button
              type="button"
              onClick={() => onNavigate('directory')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Social Companions
            </button>
            <button
              type="button"
              onClick={() => onNavigate('locations')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Location Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Payment Modes
            </button>
            <button
              type="button"
              onClick={() => onNavigate('number-booking')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Bookings by Number
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Bookings &amp; Invoices
            </button>
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Safety &amp; Moderation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Terms &amp; Policies
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="hover:text-[#18181B] cursor-pointer"
            >
              Compliance Console
            </button>
          </nav>
        </div>

        <div className="pt-6 border-t border-[#E5E1D8] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#71717A]">
          <p>&copy; 2026 Linden Social. All rights reserved.</p>
          <p>Requires formal legal review for target jurisdiction prior to commercial launch.</p>
        </div>
      </div>
    </footer>
  );
};
