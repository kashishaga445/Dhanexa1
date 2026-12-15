import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { Booking, SafetySettings } from '../types';
import { EVENT_VENUE_IMAGES, formatINR, isValidIndianPhone } from '../data/seedData';
import { ActiveSafetyPanel } from './ActiveSafetyPanel';
import { getLobbyHandshakeCode } from '../utils/safetyHelpers';

interface BookingsViewProps {
  bookings: Booking[];
  safetySettings: SafetySettings;
  onCheckIn: (bookingId: string) => void;
  onConfirmWellness: (bookingId: string) => void;
  onTriggerSos: (bookingId: string, note: string) => void;
  onCancelBooking: (bookingId: string) => void;
  onDisputeBooking: (bookingId: string, reason: string) => void;
  onUpdateBookingNumbers?: (
    bookingId: string,
    clientPhone: string,
    emergencyPhone: string,
  ) => void;
  onBrowseCompanions: () => void;
  onOpenNumberBooking?: () => void;
}

const BookingVenuePhoto: React.FC<{ booking: Booking }> = ({ booking }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = booking.venueImageUrl || EVENT_VENUE_IMAGES[booking.eventType];

  if (!src || imgFailed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#EFECE4] to-[#E3DFD4] text-center">
        <MapPin className="w-6 h-6 text-[#1B4D3E] mb-2" />
        <p className="text-xs font-medium text-[#18181B]">{booking.publicVenueName}</p>
        <p className="text-[11px] text-[#52525B] mt-0.5">{booking.eventType}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${booking.publicVenueName} — ${booking.eventType}`}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-full h-full object-cover"
    />
  );
};

export const BookingsView: React.FC<BookingsViewProps> = ({
  bookings,
  safetySettings,
  onCheckIn,
  onConfirmWellness,
  onTriggerSos,
  onCancelBooking,
  onDisputeBooking,
  onUpdateBookingNumbers,
  onBrowseCompanions,
  onOpenNumberBooking,
}) => {
  const [disputeTargetId, setDisputeTargetId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'past'>('all');
  const [editingNumberId, setEditingNumberId] = useState<string | null>(null);
  const [editClientPhone, setEditClientPhone] = useState('');
  const [editSosPhone, setEditSosPhone] = useState('');
  const [editNumberError, setEditNumberError] = useState('');

  const metrics = useMemo(() => {
    const valid = bookings.filter((b) => b.status !== 'cancelled');
    const activeCount = bookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'checked_in',
    ).length;
    const totalHours = valid.reduce((sum, b) => sum + b.durationHours, 0);
    const totalSpend = valid.reduce((sum, b) => sum + b.totalAmount, 0);
    const checkedCount = valid.filter(
      (b) => b.status === 'checked_in' || b.status === 'completed',
    ).length;
    const checkInEligible = valid.filter(
      (b) => b.status === 'checked_in' || b.status === 'completed' || b.status === 'disputed',
    ).length;
    const checkInRate =
      checkInEligible > 0 ? Math.round((checkedCount / checkInEligible) * 100) : 100;
    return { activeCount, totalHours, totalSpend, checkInRate, totalValid: valid.length };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'active') {
      return bookings.filter(
        (b) => b.status === 'confirmed' || b.status === 'checked_in' || b.status === 'disputed',
      );
    }
    if (statusFilter === 'past') {
      return bookings.filter((b) => b.status === 'completed' || b.status === 'cancelled');
    }
    return bookings;
  }, [bookings, statusFilter]);

  const downloadInvoice = (booking: Booking) => {
    const text = [
      'LINDEN SOCIAL — COMPLIANT SOCIAL COMPANIONSHIP INVOICE',
      `Invoice Number: ${booking.invoiceNumber}`,
      `Status: ${booking.status.toUpperCase()}`,
      `Issued: ${new Date(booking.createdAt).toLocaleString()}`,
      '--------------------------------------------------------',
      `Client: ${booking.clientName} (${booking.clientEmail})`,
      `Companion: ${booking.companionName}`,
      `Event Category: ${booking.eventType}`,
      `Public Venue: ${booking.publicVenueName}`,
      `Address: ${booking.publicVenueAddress}`,
      `Schedule: ${booking.date} at ${booking.startTime} (${booking.durationHours} hrs)`,
      '--------------------------------------------------------',
      `Base Companionship Fee: ${formatINR(booking.durationHours * booking.hourlyRate, true)}`,
      `Platform Safety & Check-In Fee: ${formatINR(booking.platformSafetyFee, true)}`,
      `Tax & Processing: ${formatINR(booking.taxAmount, true)}`,
      `Total Charged (${booking.paymentMethod}): ${formatINR(booking.totalAmount, true)}`,
      ...(booking.paymentReference ? [`Payment Reference: ${booking.paymentReference}`] : []),
      `Fraud Monitoring: ${booking.fraudCheckStatus}`,
      '--------------------------------------------------------',
      'This platform does not facilitate sexual services.',
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${booking.invoiceNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatStatusLabel = (status: Booking['status']) => {
    switch (status) {
      case 'confirmed':
        return 'Confirmed · Check-In Ready';
      case 'checked_in':
        return 'Checked In · Safe';
      case 'completed':
        return 'Completed · Verified';
      case 'cancelled':
        return 'Cancelled (Refunded)';
      case 'disputed':
        return 'Under Dispute & Moderation Review';
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E1D8] pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#18181B] tracking-tight">
            Bookings, Invoices &amp; Check-Ins
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Manage active public-venue sessions, complete safety check-ins, and download itemized
            invoices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenNumberBooking && (
            <button
              type="button"
              onClick={onOpenNumberBooking}
              className="px-4 py-2.5 text-sm font-medium text-[#18181B] bg-[#F3F1EC] border border-[#D6D1C7] rounded-lg hover:bg-[#E7E3DA] transition-colors whitespace-nowrap cursor-pointer"
            >
              Book by Number Only
            </button>
          )}
          <button
            type="button"
            onClick={onBrowseCompanions}
            className="px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book Another Companion
          </button>
        </div>
      </div>

      {/* Real-numbers Operational Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Active &amp; Upcoming</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {metrics.activeCount}
          </p>
          <p className="mt-1 text-xs text-[#1B4D3E] tabular-nums">
            {metrics.totalValid} total valid sessions
          </p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Total Hours Booked</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {metrics.totalHours} hrs
          </p>
          <p className="mt-1 text-xs text-[#52525B]">100% public venues</p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Total Invoiced Spend</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {formatINR(metrics.totalSpend, true)}
          </p>
          <p className="mt-1 text-xs text-[#52525B]">Traceable on-platform billing</p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Arrival Check-In Rate</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {metrics.checkInRate}%
          </p>
          <p className="mt-1 text-xs text-[#1B4D3E]">Verified emergency coverage</p>
        </div>
      </div>

      {/* Active Session Live Safety & SOS Panel */}
      {bookings
        .filter((b) => b.status === 'checked_in')
        .map((activeBooking) => (
          <ActiveSafetyPanel
            key={activeBooking.id}
            booking={activeBooking}
            safetySettings={safetySettings}
            onConfirmWellness={onConfirmWellness}
            onTriggerSos={onTriggerSos}
          />
        ))}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl w-fit">
        {(
          [
            { id: 'all', label: `All Sessions (${bookings.length})` },
            {
              id: 'active',
              label: `Upcoming & Active (${bookings.filter((b) => b.status === 'confirmed' || b.status === 'checked_in' || b.status === 'disputed').length})`,
            },
            {
              id: 'past',
              label: `Completed & Past (${bookings.filter((b) => b.status === 'completed' || b.status === 'cancelled').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === tab.id
                ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredBookings.length === 0 ? (
        <div className="p-12 bg-white border border-[#E5E1D8] rounded-2xl text-center space-y-3">
          <Calendar className="w-8 h-8 text-[#71717A] mx-auto" />
          <h2 className="font-display text-xl font-medium text-[#18181B]">
            No bookings in this view
          </h2>
          <p className="text-sm text-[#52525B] max-w-md mx-auto">
            Browse verified social companions for museums, networking events, and public cultural
            dinners.
          </p>
          <button
            type="button"
            onClick={onBrowseCompanions}
            className="mt-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
          >
            Browse Companions
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredBookings.map((booking) => (
            <article
              key={booking.id}
              className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
            >
              {/* Aesthetic Public Venue Photograph */}
              <div className="lg:col-span-4 relative min-h-[220px] lg:min-h-full bg-[#EFECE4] border-b lg:border-b-0 lg:border-r border-[#E5E1D8]">
                <BookingVenuePhoto booking={booking} />
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
                  <p className="text-xs font-medium opacity-90">{booking.eventType}</p>
                  <p className="text-sm font-semibold truncate">{booking.publicVenueName}</p>
                </div>
              </div>

              {/* Booking Details & Actions */}
              <div className="lg:col-span-8 p-6 space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#52525B]">
                        <span className="font-mono font-medium text-[#18181B]">
                          {booking.invoiceNumber}
                        </span>
                        <span>·</span>
                        <span
                          className={`font-medium ${
                            booking.status === 'disputed'
                              ? 'text-[#B91C1C]'
                              : booking.status === 'cancelled'
                                ? 'text-[#71717A]'
                                : 'text-[#1B4D3E]'
                          }`}
                        >
                          {formatStatusLabel(booking.status)}
                        </span>
                        <span>·</span>
                        <span>Fraud Check: {booking.fraudCheckStatus}</span>
                        {(booking.status === 'confirmed' || booking.status === 'checked_in') && (
                          <>
                            <span>·</span>
                            <span className="font-mono font-semibold text-[#1B4D3E] tabular-nums">
                              Handshake PIN: {getLobbyHandshakeCode(booking.invoiceNumber)}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        {booking.companionImageUrl && (
                          <img
                            src={booking.companionImageUrl}
                            alt={booking.companionName}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover object-top border border-[#E5E1D8] shrink-0"
                          />
                        )}
                        <div>
                          <h2 className="font-display text-xl font-semibold text-[#18181B]">
                            {booking.companionName}
                          </h2>
                          <p className="text-xs text-[#52525B] flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#1B4D3E] shrink-0" />
                            <span>{booking.publicVenueAddress}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="text-left md:text-right tabular-nums shrink-0">
                      <p className="text-xl font-semibold text-[#18181B]">
                        {formatINR(booking.totalAmount, true)}
                      </p>
                      <p className="text-xs text-[#52525B]">
                        {booking.date} · {booking.startTime} ({booking.durationHours} hrs)
                      </p>
                      <p className="text-xs text-[#71717A] mt-0.5">
                        {formatINR(booking.hourlyRate)}/hr + {formatINR(booking.platformSafetyFee, true)} safety +{' '}
                        {formatINR(booking.taxAmount, true)} tax
                      </p>
                    </div>
                  </div>

                  {booking.notes && (
                    <p className="text-sm text-[#3F3F46] leading-relaxed">{booking.notes}</p>
                  )}

                  <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#52525B]">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-[#18181B]">Mobile &amp; Emergency Contact</p>
                        {onUpdateBookingNumbers &&
                          booking.status !== 'cancelled' &&
                          editingNumberId !== booking.id && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNumberId(booking.id);
                                setEditClientPhone(
                                  (booking.clientPhone || booking.emergencyContactPhone)
                                    .replace(/\D/g, '')
                                    .slice(-10),
                                );
                                setEditSosPhone(
                                  booking.emergencyContactPhone.replace(/\D/g, '').slice(-10),
                                );
                                setEditNumberError('');
                              }}
                              className="text-[11px] font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                            >
                              Change Number
                            </button>
                          )}
                      </div>
                      {editingNumberId === booking.id && onUpdateBookingNumbers ? (
                        <div className="mt-1.5 space-y-1.5">
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={editClientPhone}
                            onChange={(e) =>
                              setEditClientPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                            }
                            placeholder="Client 10-digit mobile"
                            className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#D6D1C7] rounded"
                          />
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={editSosPhone}
                            onChange={(e) =>
                              setEditSosPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                            }
                            placeholder="SOS 10-digit mobile"
                            className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#D6D1C7] rounded"
                          />
                          {editNumberError && (
                            <p className="text-[10px] text-[#B91C1C]">{editNumberError}</p>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  !isValidIndianPhone(editClientPhone) ||
                                  !isValidIndianPhone(editSosPhone)
                                ) {
                                  setEditNumberError('Enter valid 10-digit Indian numbers (6–9).');
                                  return;
                                }
                                onUpdateBookingNumbers(booking.id, editClientPhone, editSosPhone);
                                setEditingNumberId(null);
                                setEditNumberError('');
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#1B4D3E] rounded cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNumberId(null);
                                setEditNumberError('');
                              }}
                              className="px-2 py-1 text-[11px] text-[#52525B] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-0.5 tabular-nums space-y-0.5">
                          {booking.clientPhone && <p>Mobile: {booking.clientPhone}</p>}
                          <p>
                            {booking.emergencyContactName} · {booking.emergencyContactPhone}
                          </p>
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-[#18181B]">Payment Channel</p>
                      <p className="mt-0.5">{booking.paymentMethod}</p>
                      {booking.paymentReference && (
                        <p className="mt-0.5 text-[11px] font-mono text-[#71717A]">
                          {booking.paymentReference}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-[#18181B]">Safety Check-In Log</p>
                      <p className="mt-0.5 tabular-nums">
                        {booking.safetyCheckInAt
                          ? `Checked in at ${new Date(booking.safetyCheckInAt).toLocaleTimeString()}`
                          : 'Awaiting arrival check-in'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F3F1EC]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {booking.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => onCheckIn(booking.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Confirm Arrival Check-In
                      </button>
                    )}

                    {(booking.status === 'checked_in' || booking.status === 'completed') && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1B4D3E] bg-[#F3F1EC] rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Safety Check-In Recorded
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => downloadInvoice(booking)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F3F1EC] rounded-lg hover:bg-[#E7E3DA] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Download Invoice
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    {(booking.status === 'confirmed' || booking.status === 'checked_in') && (
                      <>
                        <button
                          type="button"
                          onClick={() => setDisputeTargetId(booking.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] hover:underline cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Report Incident / Dispute
                        </button>
                        {booking.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => onCancelBooking(booking.id)}
                            className="text-xs font-medium text-[#52525B] hover:text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            Cancel Session
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {disputeTargetId === booking.id && (
                  <div className="p-4 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl space-y-3">
                    <p className="text-xs font-semibold text-[#18181B]">
                      Open Refund Dispute or Safety Incident
                    </p>
                    <textarea
                      rows={2}
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="Describe the boundary concern, no-show, or billing dispute..."
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeTargetId(null);
                          setDisputeReason('');
                        }}
                        className="px-3 py-1.5 text-xs text-[#52525B] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!disputeReason.trim()) return;
                          onDisputeBooking(booking.id, disputeReason.trim());
                          setDisputeTargetId(null);
                          setDisputeReason('');
                        }}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-red-800 cursor-pointer"
                      >
                        Submit Dispute &amp; Freeze Payout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
