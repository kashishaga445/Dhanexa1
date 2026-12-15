import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppView } from '../types';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onPrimaryBook: () => void;
  bookingCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigate,
  onPrimaryBook,
  bookingCount,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppView; label: string }[] = [
    { id: 'directory', label: 'Companions' },
    { id: 'locations', label: 'Location Map' },
    { id: 'payments', label: 'Payment Modes' },
    { id: 'number-booking', label: 'Number Book' },
    { id: 'bookings', label: bookingCount > 0 ? `Bookings (${bookingCount})` : 'Bookings' },
    { id: 'safety', label: 'Safety' },
    { id: 'legal', label: 'Legal' },
    { id: 'admin', label: 'Admin' },
  ];

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E1D8]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-4 lg:gap-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('directory')}
          className="font-display text-xl font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
        >
          Linden Social
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-5" aria-label="Primary">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#1B4D3E] border-[#1B4D3E]'
                    : 'text-[#52525B] border-transparent hover:text-[#18181B] hover:border-[#D6D1C7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryBook}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book Companion
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#E5E1D8] text-[#18181B] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E5E1D8] bg-[#FAF9F6] px-6 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeView === item.id
                  ? 'bg-[#F3F1EC] text-[#1B4D3E]'
                  : 'text-[#52525B] hover:bg-[#F3F1EC] hover:text-[#18181B]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onPrimaryBook();
            }}
            className="w-full mt-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap cursor-pointer"
          >
            Book Companion
          </button>
        </div>
      )}
    </header>
  );
};
