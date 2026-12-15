import React, { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Copy,
  MapPin,
  PhoneCall,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Booking, SafetySettings } from '../types';
import { getLobbyHandshakeCode } from '../utils/safetyHelpers';

interface ActiveSafetyPanelProps {
  booking: Booking;
  safetySettings: SafetySettings;
  onConfirmWellness: (bookingId: string) => void;
  onTriggerSos: (bookingId: string, note: string) => void;
  compact?: boolean;
}

export const ActiveSafetyPanel: React.FC<ActiveSafetyPanelProps> = ({
  booking,
  safetySettings,
  onConfirmWellness,
  onTriggerSos,
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [sosNote, setSosNote] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const handshakeCode = getLobbyHandshakeCode(booking.invoiceNumber);

  const handleCopyTrip = async () => {
    const summary = [
      `Linden Social Active Session Safety Summary (${booking.invoiceNumber})`,
      `Companion: ${booking.companionName}`,
      `Lobby Handshake Code: ${handshakeCode}`,
      `Public Venue: ${booking.publicVenueName} — ${booking.publicVenueAddress}`,
      `Date & Time: ${booking.date} at ${booking.startTime} (${booking.durationHours} hrs)`,
      `Emergency Contact: ${booking.emergencyContactName} (${booking.emergencyContactPhone})`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirmSafe = () => {
    setPinError('');
    if (safetySettings.safetyPin && compact === false) {
      onConfirmWellness(booking.id);
      return;
    }
    onConfirmWellness(booking.id);
  };

  const handleSubmitSos = (e: React.FormEvent) => {
    e.preventDefault();
    if (safetySettings.safetyPin && pinInput.trim() !== safetySettings.safetyPin) {
      setPinError('Safety PIN does not match your configured 4-digit PIN.');
      return;
    }
    onTriggerSos(
      booking.id,
      sosNote.trim() || 'User triggered active-session SOS safety escalation.',
    );
    setSosModalOpen(false);
    setSosNote('');
    setPinInput('');
    setPinError('');
  };

  const latestCheck = booking.lastWellnessCheckAt || booking.safetyCheckInAt;

  return (
    <>
      <div
        className={`bg-white border border-[#E5E1D8] rounded-2xl ${
          compact ? 'px-5 py-3.5' : 'p-5 sm:p-6'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#1B4D3E]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Active Session Safety Coverage
              </span>
              <span className="text-[#A1A1AA]">·</span>
              <span className="font-mono text-[#18181B]">{booking.invoiceNumber}</span>
              <span className="text-[#A1A1AA]">·</span>
              <span className="font-mono font-semibold text-[#1B4D3E] tabular-nums">
                Lobby Handshake: {handshakeCode}
              </span>
              {latestCheck && (
                <>
                  <span className="text-[#A1A1AA]">·</span>
                  <span className="text-[#52525B] tabular-nums">
                    Last safe check-in: {new Date(latestCheck).toLocaleTimeString()}
                  </span>
                </>
              )}
            </div>

            <p className="text-sm font-semibold text-[#18181B]">
              {booking.companionName} at {booking.publicVenueName}
            </p>
            {!compact && (
              <p className="text-xs text-[#52525B] flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1B4D3E]" />
                  {booking.publicVenueAddress}
                </span>
                <span className="tabular-nums">
                  Emergency Contact: {booking.emergencyContactName} ({booking.emergencyContactPhone})
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleConfirmSafe}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Confirm I Am Safe
            </button>

            <button
              type="button"
              onClick={handleCopyTrip}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F3F1EC] rounded-lg hover:bg-[#E7E3DA] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Venue Summary Copied' : 'Share Venue Details'}
            </button>

            <button
              type="button"
              onClick={() => setSosModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              Safety SOS
            </button>
          </div>
        </div>
      </div>

      {sosModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sos-modal-title"
        >
          <div className="bg-white border border-[#E5E1D8] rounded-2xl max-w-lg w-full">
            <div className="px-6 py-4 border-b border-[#E5E1D8] flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#B91C1C]">
                <AlertOctagon className="w-5 h-5" />
                <h2 id="sos-modal-title" className="font-display text-lg font-semibold">
                  Emergency &amp; Safety Escalation
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSosModalOpen(false)}
                aria-label="Close SOS dialog"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F3F1EC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitSos} className="p-6 space-y-4">
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl space-y-1.5 text-xs text-[#7F1D1D]">
                <p className="font-semibold text-sm text-[#B91C1C] flex items-center gap-1.5">
                  <PhoneCall className="w-4 h-4" />
                  If you are in immediate physical danger, call 112 or local emergency services first.
                </p>
                <p>
                  Triggering a Safety SOS immediately freezes the session payout, alerts our 24/7
                  Trust &amp; Safety team, logs your venue ({booking.publicVenueName}), and opens a
                  priority incident report.
                </p>
              </div>

              {safetySettings.safetyPin && (
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Enter Your 4-Digit Safety PIN (Optional Security Check)
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="4-digit PIN"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums font-mono"
                  />
                  {pinError && <p className="mt-1 text-xs text-[#B91C1C]">{pinError}</p>}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                  Situation Note for Trust &amp; Safety Desk
                </label>
                <textarea
                  rows={3}
                  value={sosNote}
                  onChange={(e) => setSosNote(e.target.value)}
                  placeholder="Describe what happened or request an immediate callback..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSosModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-red-800 transition-colors cursor-pointer"
                >
                  Trigger Safety SOS &amp; Freeze Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
