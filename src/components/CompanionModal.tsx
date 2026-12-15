import React from 'react';
import { Ban, CheckCircle2, Flag, MapPin, ShieldCheck, X } from 'lucide-react';
import { Companion } from '../types';
import { formatINR } from '../data/seedData';
import { HotelVenuePhoto } from './HotelVenuePhoto';

interface CompanionModalProps {
  companion: Companion;
  onClose: () => void;
  onBook: (companion: Companion) => void;
  onReport: (companion: Companion) => void;
  onBlock: (companion: Companion) => void;
}

export const CompanionModal: React.FC<CompanionModalProps> = ({
  companion,
  onClose,
  onBook,
  onReport,
  onBlock,
}) => {
  const rawVenue = companion.publicVenues[0] || '';
  const hotelName = rawVenue.split('—')[0].split('(')[0].trim() || `${companion.city} Hotel`;
  const hotelQuery = `${hotelName}, ${companion.city}, Odisha, India`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="companion-modal-title"
    >
      <div className="bg-white border border-[#E5E1D8] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white border-b border-[#E5E1D8] px-6 py-4 flex items-center justify-between">
          <div>
            <h2
              id="companion-modal-title"
              className="font-display text-xl font-semibold text-[#18181B]"
            >
              {companion.name}
            </h2>
            <p className="text-xs text-[#52525B]">{companion.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F3F1EC] hover:text-[#18181B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
            <div className="sm:col-span-5 aspect-[4/3] rounded-xl overflow-hidden bg-[#EFECE4] border border-[#E5E1D8]">
              <HotelVenuePhoto
                hotelQuery={hotelQuery}
                hotelLabel={hotelName}
                fallbackSrc={companion.imageUrl}
                fallbackInitials={companion.initials}
                fallbackCity={companion.city}
                className="w-full h-full"
                showCaption={true}
              />
            </div>

            <div className="sm:col-span-7 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-[#1B4D3E] inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  18+ KYC &amp; Background Verified
                </span>
                <span className="text-lg font-semibold text-[#18181B] tabular-nums">
                  {formatINR(companion.hourlyRate)}/hr
                </span>
              </div>

              <div className="text-xs text-[#52525B] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {companion.city} ({companion.neighborhood})
                </span>
                <span>·</span>
                <span className="tabular-nums">Min {companion.minHours} hrs</span>
                <span>·</span>
                <span className="tabular-nums">{companion.completedSessions} completed sessions</span>
              </div>

              <p className="text-sm text-[#3F3F46] leading-relaxed">{companion.bio}</p>
            </div>
          </div>

          {/* KYC & Safety Credentials */}
          <div className="p-4 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#18181B]">
              <ShieldCheck className="w-4 h-4 text-[#1B4D3E]" />
              Verification &amp; Compliance Credentials
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#3F3F46]">
              <p>Government Photo ID: {companion.kycDetails.govIdVerified ? 'Verified' : 'Pending'}</p>
              <p>
                Criminal Background Screen:{' '}
                {companion.kycDetails.backgroundCheckCleared ? 'Cleared' : 'Pending'}
              </p>
              <p>Age 18+ Attestation: {companion.kycDetails.ageVerified18Plus ? 'Confirmed' : 'Pending'}</p>
              <p className="tabular-nums">
                Safety &amp; Boundaries Training: {companion.kycDetails.safetyTrainingCompleted}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div className="space-y-2">
              <p className="font-semibold text-[#18181B]">Event Categories</p>
              <ul className="space-y-1 text-[#52525B]">
                {companion.eventTypes.map((evt) => (
                  <li key={evt}>{evt}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-[#18181B]">Languages &amp; Interests</p>
              <p className="text-[#52525B]">
                <span className="text-[#18181B] font-medium">Languages: </span>
                {companion.languages.join(', ')}
              </p>
              <p className="text-[#52525B]">
                <span className="text-[#18181B] font-medium">Interests: </span>
                {companion.interests.join(', ')}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <p className="font-semibold text-[#18181B]">Approved Public Venues</p>
            <p className="text-xs text-[#52525B]">
              All engagements must occur strictly at these or equivalent verified public venues:
            </p>
            <ul className="space-y-1 text-sm text-[#3F3F46] list-disc list-inside">
              {companion.publicVenues.map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl text-xs text-[#52525B]">
            This platform does not facilitate sexual services. Any request for sexual services,
            intimate contact, or private-residence meetings is strictly prohibited and will result in
            account termination.
          </div>

          <div className="pt-4 border-t border-[#E5E1D8] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onReport(companion)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#B91C1C] bg-[#F3F1EC] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                Report Concern
              </button>
              <button
                type="button"
                onClick={() => {
                  onBlock(companion);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] bg-[#F3F1EC] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                Block Profile
              </button>
            </div>

            <button
              type="button"
              onClick={() => onBook(companion)}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap cursor-pointer"
            >
              Book Public Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
