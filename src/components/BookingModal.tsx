import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Landmark,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Booking, Companion, EventCategory, PaymentPreferences, SafetySettings } from '../types';
import {
  CURATED_PUBLIC_VENUES,
  DEFAULT_PAYMENT_PREFERENCES,
  detectComplianceViolation,
  EVENT_CATEGORIES,
  EVENT_VENUE_IMAGES,
  formatINR,
  isValidIndianPhone,
  MERCHANT_UPI_ID,
  MERCHANT_UPI_PHONE,
  RECOMMENDED_HOTELS,
} from '../data/seedData';

import { BookingPrefill } from './ItineraryPlanner';
import { getLobbyHandshakeCode } from '../utils/safetyHelpers';

interface BookingModalProps {
  companion: Companion;
  safetySettings: SafetySettings;
  paymentPreferences?: PaymentPreferences;
  initialPrefill?: BookingPrefill | null;
  onClose: () => void;
  onCompleteBooking: (
    booking: Booking,
    updatedSafety: Partial<SafetySettings>,
  ) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  companion,
  safetySettings,
  paymentPreferences = DEFAULT_PAYMENT_PREFERENCES,
  initialPrefill,
  onClose,
  onCompleteBooking,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Event & Public Venue
  const [eventType, setEventType] = useState<EventCategory>(
    initialPrefill?.eventType || companion.eventTypes[0] || EVENT_CATEGORIES[0],
  );
  const cityVenues = CURATED_PUBLIC_VENUES[companion.city] || [];
  const luxuryCityHotels = RECOMMENDED_HOTELS.filter(
    (h) => h.city === companion.city && h.priceTier === 'Luxury',
  );
  const normalPriceCityHotels = RECOMMENDED_HOTELS.filter(
    (h) => h.city === companion.city && h.priceTier === 'Normal Price',
  );
  const categorizedLabels = new Set([
    ...luxuryCityHotels.map((h) => h.fullVenueLabel),
    ...normalPriceCityHotels.map((h) => h.fullVenueLabel),
  ]);
  const otherCityVenues = cityVenues.filter((v) => !categorizedLabels.has(v));
  const defaultVenue =
    initialPrefill?.venueLabel && cityVenues.includes(initialPrefill.venueLabel)
      ? initialPrefill.venueLabel
      : luxuryCityHotels[0]?.fullVenueLabel ||
        normalPriceCityHotels[0]?.fullVenueLabel ||
        cityVenues[0] ||
        'Custom Public Venue';
  const [selectedVenuePreset, setSelectedVenuePreset] = useState<string>(defaultVenue);
  const [customVenueName, setCustomVenueName] = useState<string>('');
  const [customVenueAddress, setCustomVenueAddress] = useState<string>('');
  const [date, setDate] = useState<string>('2026-12-18');
  const [startTime, setStartTime] = useState<string>('15:00');
  const [durationHours, setDurationHours] = useState<number>(
    Math.max(companion.minHours, initialPrefill?.durationHours || 2),
  );
  const [notes, setNotes] = useState<string>(initialPrefill?.notes || '');
  const [stepError, setStepError] = useState<string>('');

  // Step 2: 18+ Age Verification, Emergency Contact, Mutual Consent Checklist
  const [clientName, setClientName] = useState<string>(
    safetySettings.verifiedUserName || '',
  );
  const [clientEmail, setClientEmail] = useState<string>(
    safetySettings.verifiedUserEmail || '',
  );
  const [ageConfirmed, setAgeConfirmed] = useState<boolean>(
    safetySettings.age18Verified,
  );
  const [emergencyName, setEmergencyName] = useState<string>(
    safetySettings.emergencyContactName || '',
  );
  const [emergencyPhone, setEmergencyPhone] = useState<string>(
    safetySettings.emergencyContactPhone || '',
  );
  const [consentPublicOnly, setConsentPublicOnly] = useState<boolean>(false);
  const [consentNonSexual, setConsentNonSexual] = useState<boolean>(false);
  const [consentRespectful, setConsentRespectful] = useState<boolean>(false);
  const [consentCheckIn, setConsentCheckIn] = useState<boolean>(false);

  // Step 3: Payment & Invoicing
  const [paymentMethod, setPaymentMethod] = useState<Booking['paymentMethod']>(
    paymentPreferences.preferredMethod,
  );
  const [upiMode, setUpiMode] = useState<'qr' | 'vpa'>(
    paymentPreferences.upiId ? 'vpa' : 'qr',
  );
  const [upiApp, setUpiApp] = useState<'Paytm' | 'PhonePe' | 'Google Pay' | 'BHIM UPI'>(
    paymentPreferences.upiApp,
  );
  const [upiId, setUpiId] = useState<string>(paymentPreferences.upiId);
  const [upiUtr, setUpiUtr] = useState<string>('');
  const [upiQrConfirmed, setUpiQrConfirmed] = useState<boolean>(false);
  const [upiCopied, setUpiCopied] = useState<boolean>(false);
  const [cardNetwork, setCardNetwork] = useState<'RuPay' | 'Visa' | 'Mastercard'>(
    paymentPreferences.cardNetwork,
  );
  const [cardNumber, setCardNumber] = useState<string>(paymentPreferences.cardLast4);
  const [cardExpiry, setCardExpiry] = useState<string>(paymentPreferences.cardExpiry);
  const [netBankName, setNetBankName] = useState<string>(paymentPreferences.netBankName);
  const [corporateRef, setCorporateRef] = useState<string>(paymentPreferences.corporateGstin);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  const pricing = useMemo(() => {
    const subtotal = companion.hourlyRate * durationHours;
    const platformSafetyFee = Number((subtotal * 0.1).toFixed(2));
    const taxAmount = Number(((subtotal + platformSafetyFee) * 0.08).toFixed(2));
    const totalAmount = Number((subtotal + platformSafetyFee + taxAmount).toFixed(2));
    return { subtotal, platformSafetyFee, taxAmount, totalAmount };
  }, [companion.hourlyRate, durationHours]);

  const merchantUpiId = MERCHANT_UPI_ID;
  const upiQrPayload = useMemo(() => {
    const note = `Linden ${companion.city} Social Session`;
    return `upi://pay?pa=${merchantUpiId}&pn=Linden%20Social&am=${pricing.totalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
  }, [companion.city, pricing.totalAmount]);

  const handleCopyUpiId = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(merchantUpiId).catch(() => {});
    }
    setUpiCopied(true);
    setTimeout(() => setUpiCopied(false), 1800);
  };

  const resolvedVenueName =
    selectedVenuePreset === 'Custom Public Venue'
      ? customVenueName.trim()
      : selectedVenuePreset.split(',')[0].trim();

  const resolvedVenueAddress =
    selectedVenuePreset === 'Custom Public Venue'
      ? customVenueAddress.trim()
      : selectedVenuePreset;

  const handleStep1Next = () => {
    setStepError('');
    if (!date || !startTime) {
      setStepError('Please select a valid date and start time.');
      return;
    }
    if (selectedVenuePreset === 'Custom Public Venue') {
      if (!customVenueName.trim() || !customVenueAddress.trim()) {
        setStepError('Please enter both a public venue name and street address.');
        return;
      }
    }
    const violation = detectComplianceViolation(
      `${resolvedVenueName} ${resolvedVenueAddress} ${notes}`,
    );
    if (violation) {
      setStepError(
        `Compliance block: "${violation}" is not permitted. Only non-sexual social companionship in verified public venues is allowed.`,
      );
      return;
    }
    setStep(2);
  };

  const handleStep2Next = () => {
    setStepError('');
    if (!clientName.trim() || !clientEmail.includes('@')) {
      setStepError('Please provide your full name and a valid email address for invoicing.');
      return;
    }
    if (!ageConfirmed) {
      setStepError('18+ age verification is mandatory before booking.');
      return;
    }
    if (!emergencyName.trim() || !emergencyPhone.trim()) {
      setStepError('An emergency contact name and Indian phone number (+91) are required for session safety.');
      return;
    }
    if (!isValidIndianPhone(emergencyPhone)) {
      setStepError('Please enter a valid 10-digit Indian mobile number (e.g., +91 98610 44192).');
      return;
    }
    if (!consentPublicOnly || !consentNonSexual || !consentRespectful || !consentCheckIn) {
      setStepError('Please acknowledge all four safety and mutual consent pledges.');
      return;
    }
    setStep(3);
  };

  const handleConfirmPayment = () => {
    setStepError('');
    let paymentReference = '';

    if (paymentMethod === 'UPI Instant (GPay / PhonePe / Paytm)') {
      if (upiMode === 'qr') {
        const cleanedUtr = upiUtr.trim();
        if (!upiQrConfirmed && !cleanedUtr) {
          setStepError(
            `Scan the QR code in ${upiApp} and check the confirmation box (or enter your 12-digit UTR number) to continue.`,
          );
          return;
        }
        if (cleanedUtr && !/^[a-zA-Z0-9]{8,22}$/.test(cleanedUtr)) {
          setStepError('Enter a valid 8–22 character UPI UTR / reference number (e.g., 434618920412).');
          return;
        }
        const utrDisplay =
          cleanedUtr || `QR${Math.floor(100000000000 + Math.random() * 899999999999)}`;
        paymentReference = `${upiApp} QR · UTR ${utrDisplay}`;
      } else {
        const cleanedUpi = upiId.trim();
        if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(cleanedUpi)) {
          setStepError('Please enter a valid UPI ID (e.g., ankit.das@okicici or 9861044192@ybl).');
          return;
        }
        paymentReference = `${upiApp} · ${cleanedUpi}`;
      }
    } else if (paymentMethod === 'Debit / Credit Card (RuPay / Visa / Mastercard)') {
      const digitsOnly = cardNumber.replace(/\D/g, '');
      if (digitsOnly.length < 4 || digitsOnly.length > 16) {
        setStepError('Enter your card number or last 4 digits to issue a masked card receipt.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setStepError('Enter card expiry in MM/YY format (e.g., 08/29).');
        return;
      }
      const last4 = digitsOnly.slice(-4);
      paymentReference = `${cardNetwork} •••• ${last4} (Exp ${cardExpiry.trim()})`;
    } else if (paymentMethod === 'NetBanking (SBI / HDFC / ICICI / Axis)') {
      paymentReference = `${netBankName} · Verified Portal`;
    } else if (paymentMethod === 'Corporate Card (On-Platform)') {
      paymentReference = corporateRef.trim()
        ? `Company Ref / GSTIN: ${corporateRef.trim()}`
        : 'Verified Corporate Card';
    } else {
      paymentReference = 'Traceable NEFT / IMPS Settlement';
    }

    const invoiceNum = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newBooking: Booking = {
      id: `bk-${Date.now()}`,
      invoiceNumber: invoiceNum,
      companionId: companion.id,
      companionName: companion.name,
      companionImageUrl: companion.imageUrl,
      venueImageUrl: EVENT_VENUE_IMAGES[eventType],
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim(),
      clientAgeConfirmed: true,
      eventType,
      publicVenueName: resolvedVenueName,
      publicVenueAddress: resolvedVenueAddress,
      date,
      startTime,
      durationHours,
      hourlyRate: companion.hourlyRate,
      platformSafetyFee: pricing.platformSafetyFee,
      taxAmount: pricing.taxAmount,
      totalAmount: pricing.totalAmount,
      paymentMethod,
      paymentReference,
      fraudCheckStatus: 'Cleared',
      status: 'confirmed',
      emergencyContactName: emergencyName.trim(),
      emergencyContactPhone: emergencyPhone.trim(),
      consentChecklistAccepted: true,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    setCreatedBooking(newBooking);
    onCompleteBooking(newBooking, {
      age18Verified: true,
      verifiedUserName: clientName.trim(),
      verifiedUserEmail: clientEmail.trim(),
      verifiedAt: new Date().toISOString(),
      emergencyContactName: emergencyName.trim(),
      emergencyContactPhone: emergencyPhone.trim(),
    });
    setStep(4);
  };

  const handleDownloadInvoice = () => {
    if (!createdBooking) return;
    const invoiceText = [
      'LINDEN SOCIAL — COMPLIANT SOCIAL COMPANIONSHIP INVOICE',
      `Invoice Number: ${createdBooking.invoiceNumber}`,
      `Lobby Handshake PIN: ${getLobbyHandshakeCode(createdBooking.invoiceNumber)}`,
      `Issued: ${new Date(createdBooking.createdAt).toLocaleString()}`,
      '--------------------------------------------------------',
      `Client: ${createdBooking.clientName} (${createdBooking.clientEmail})`,
      `18+ Age Verified: YES`,
      `Companion: ${createdBooking.companionName} (KYC Verified)`,
      `Event Category: ${createdBooking.eventType}`,
      `Public Venue: ${createdBooking.publicVenueName}`,
      `Address: ${createdBooking.publicVenueAddress}`,
      `Date & Time: ${createdBooking.date} at ${createdBooking.startTime} (${createdBooking.durationHours} hrs)`,
      '--------------------------------------------------------',
      `Companionship Fee (${createdBooking.durationHours}h x ${formatINR(createdBooking.hourlyRate)}/hr): ${formatINR(createdBooking.durationHours * createdBooking.hourlyRate, true)}`,
      `Platform Safety & Check-In Fee (10%): ${formatINR(createdBooking.platformSafetyFee, true)}`,
      `Estimated Tax & Processing (8%): ${formatINR(createdBooking.taxAmount, true)}`,
      `TOTAL PAID (${createdBooking.paymentMethod}): ${formatINR(createdBooking.totalAmount, true)}`,
      ...(createdBooking.paymentReference
        ? [`Payment Reference: ${createdBooking.paymentReference}`]
        : []),
      `Fraud Screening: ${createdBooking.fraudCheckStatus}`,
      '--------------------------------------------------------',
      'COMPLIANCE NOTICE: This platform does not facilitate sexual services.',
      'All sessions occur exclusively in public venues under mutual consent.',
    ].join('\n');

    const blob = new Blob([invoiceText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${createdBooking.invoiceNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="bg-white border border-[#E5E1D8] rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white border-b border-[#E5E1D8] px-6 py-4 flex items-center justify-between">
          <div>
            <h2
              id="booking-modal-title"
              className="font-display text-xl font-semibold text-[#18181B]"
            >
              Book {companion.name}
            </h2>
            <p className="text-xs text-[#52525B] tabular-nums">
              Step {step} of 4 · Public Venue &amp; Non-Sexual Agreement
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#52525B] hover:bg-[#F3F1EC] hover:text-[#18181B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Progress steps */}
          <div className="grid grid-cols-4 gap-2 text-xs">
            {[
              { n: 1, label: '01. Venue & Time' },
              { n: 2, label: '02. Safety & Consent' },
              { n: 3, label: '03. Invoice & Pay' },
              { n: 4, label: '04. Confirmed' },
            ].map((item) => (
              <div
                key={item.n}
                className={`py-2 px-2.5 rounded-lg border text-center font-medium whitespace-nowrap truncate ${
                  step === item.n
                    ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                    : step > item.n
                      ? 'bg-[#F3F1EC] text-[#1B4D3E] border-[#D6D1C7]'
                      : 'bg-white text-[#71717A] border-[#E5E1D8]'
                }`}
              >
                {item.label}
              </div>
            ))}
          </div>

          {stepError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-[#B91C1C] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{stepError}</span>
            </div>
          )}

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="relative h-40 w-full rounded-xl overflow-hidden border border-[#E5E1D8] bg-[#EFECE4]">
                <img
                  src={EVENT_VENUE_IMAGES[eventType]}
                  alt={`${eventType} public venue atmosphere`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">{eventType}</p>
                    <p className="text-[11px] opacity-90 truncate max-w-[360px]">
                      {resolvedVenueName || companion.city}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium tabular-nums">
                    {formatINR(companion.hourlyRate)}/hr · Min {companion.minHours}h
                  </span>
                </div>
              </div>

              <div className="p-3.5 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl text-xs text-[#3F3F46]">
                <strong>Public-Place-Only Rule:</strong> All sessions must take place in public
                venues such as museum cafes, public hotel lobbies, restaurants, convention halls, or
                dining terraces. Private residences and hotel guest rooms are automatically rejected.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Event Type
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as EventCategory)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Duration (Min {companion.minHours} hrs)
                  </label>
                  <select
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                  >
                    {[2, 3, 4, 5, 6]
                      .filter((h) => h >= companion.minHours)
                      .map((h) => (
                        <option key={h} value={h}>
                          {h} hours ({formatINR(h * companion.hourlyRate)})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                  Verified Public Hotel Lounge or Venue ({companion.city})
                </label>
                <select
                  value={selectedVenuePreset}
                  onChange={(e) => setSelectedVenuePreset(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                >
                  {luxuryCityHotels.length > 0 && (
                    <optgroup label={`5-Star & Luxury Hotels (${companion.city})`}>
                      {luxuryCityHotels.map((hotel) => (
                        <option key={hotel.hotelName} value={hotel.fullVenueLabel}>
                          ★ {hotel.fullVenueLabel}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {normalPriceCityHotels.length > 0 && (
                    <optgroup label={`Normal Price & Mid-Range Hotels (${companion.city})`}>
                      {normalPriceCityHotels.map((hotel) => (
                        <option key={hotel.hotelName} value={hotel.fullVenueLabel}>
                          {hotel.hotelName} ({hotel.cafeSpendNote}) — {hotel.publicArea}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherCityVenues.length > 0 && (
                    <optgroup label={`Additional Verified Public Venues (${companion.city})`}>
                      {otherCityVenues.map((venue) => (
                        <option key={venue} value={venue}>
                          {venue}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <option value="Custom Public Venue">Enter another public venue...</option>
                </select>
              </div>

              {selectedVenuePreset === 'Custom Public Venue' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                      Public Venue Name
                    </label>
                    <input
                      type="text"
                      value={customVenueName}
                      onChange={(e) => setCustomVenueName(e.target.value)}
                      placeholder="e.g., Odisha State Museum Cafe, Bhubaneswar"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                      Public Street Address
                    </label>
                    <input
                      type="text"
                      value={customVenueAddress}
                      onChange={(e) => setCustomVenueAddress(e.target.value)}
                      placeholder="Bhubaneswar, Puri, or Cuttack address"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                  Session Agenda &amp; Public Activity Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe the exhibition, conference reception, or conversation topics..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleStep1Next}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
                >
                  Continue to Safety &amp; Consent
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Your Full Legal Name
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Full name for ID & invoice"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Billing &amp; Safety Email
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    placeholder="Trusted contact name"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Emergency Contact Phone
                  </label>
                  <input
                    type="tel"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    placeholder="+91 98610 44192"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="p-4 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl space-y-3">
                <p className="text-sm font-semibold text-[#18181B] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1B4D3E]" />
                  18+ Age Verification &amp; Mutual Consent Safety Checklist
                </p>

                <label className="flex items-start gap-3 text-sm text-[#3F3F46] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                    className="mt-1 accent-[#1B4D3E]"
                  />
                  <span>
                    I confirm I am at least <strong>18 years of age</strong> and hold valid
                    government-issued identification matching my booking name.
                  </span>
                </label>

                <label className="flex items-start gap-3 text-sm text-[#3F3F46] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentNonSexual}
                    onChange={(e) => setConsentNonSexual(e.target.checked)}
                    className="mt-1 accent-[#1B4D3E]"
                  />
                  <span>
                    I acknowledge that Linden Social is <strong>strictly non-sexual</strong>. Any
                    request for sexual, intimate, or romantic services is prohibited and causes
                    immediate account termination and legal reporting where required.
                  </span>
                </label>

                <label className="flex items-start gap-3 text-sm text-[#3F3F46] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentPublicOnly}
                    onChange={(e) => setConsentPublicOnly(e.target.checked)}
                    className="mt-1 accent-[#1B4D3E]"
                  />
                  <span>
                    I agree to meet strictly in the specified <strong>public venue</strong> and will
                    not request relocation to any private residence, vehicle, or hotel room.
                  </span>
                </label>

                <label className="flex items-start gap-3 text-sm text-[#3F3F46] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentRespectful}
                    onChange={(e) => setConsentRespectful(e.target.checked)}
                    className="mt-1 accent-[#1B4D3E]"
                  />
                  <span>
                    I pledge mutual respect, clear verbal boundaries, and adherence to the Community
                    Guidelines and Non-Sexual Service Policy.
                  </span>
                </label>

                <label className="flex items-start gap-3 text-sm text-[#3F3F46] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentCheckIn}
                    onChange={(e) => setConsentCheckIn(e.target.checked)}
                    className="mt-1 accent-[#1B4D3E]"
                  />
                  <span>
                    I enable scheduled <strong>in-app safety check-ins</strong> and agree to
                    transparent on-platform invoicing with zero cash solicitation.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 text-sm font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleStep2Next}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
                >
                  Review Price &amp; Invoice
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="p-5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl space-y-3">
                <p className="text-sm font-semibold text-[#18181B]">
                  Transparent Price Breakdown
                </p>
                <div className="space-y-2 text-sm text-[#3F3F46] tabular-nums">
                  <div className="flex justify-between">
                    <span>
                      Social Companionship ({durationHours} hrs &times; {formatINR(companion.hourlyRate)}/hr)
                    </span>
                    <span>{formatINR(pricing.subtotal, true)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Platform Safety, KYC &amp; Check-In Fee (10%)</span>
                    <span>{formatINR(pricing.platformSafetyFee, true)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Applicable Tax &amp; Payment Processing (8%)</span>
                    <span>{formatINR(pricing.taxAmount, true)}</span>
                  </div>
                  <div className="pt-2 border-t border-[#E5E1D8] flex justify-between font-semibold text-[#18181B] text-base">
                    <span>Total Invoiced Amount</span>
                    <span>{formatINR(pricing.totalAmount, true)}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18181B] mb-2">
                  Traceable On-Platform Payment Method (INR · No Cash or Anonymous Channels)
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      {
                        id: 'UPI Instant (GPay / PhonePe / Paytm)' as const,
                        subtitle: 'Instant QR / VPA collect via NPCI UPI',
                        icon: Smartphone,
                      },
                      {
                        id: 'Debit / Credit Card (RuPay / Visa / Mastercard)' as const,
                        subtitle: '3D-Secure Indian debit or credit card',
                        icon: CreditCard,
                      },
                      {
                        id: 'NetBanking (SBI / HDFC / ICICI / Axis)' as const,
                        subtitle: 'Direct bank portal authentication',
                        icon: Landmark,
                      },
                      {
                        id: 'Corporate Card (On-Platform)' as const,
                        subtitle: 'Company card with GST-ready invoice',
                        icon: Building2,
                      },
                      {
                        id: 'UPI / NEFT Bank Invoice' as const,
                        subtitle: 'Traceable NEFT / RTGS / IMPS transfer',
                        icon: FileText,
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const selected = paymentMethod === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-lg border transition-colors ${
                          selected
                            ? 'border-[#1B4D3E] bg-[#F3F1EC]/70'
                            : 'border-[#E5E1D8] bg-white'
                        }`}
                      >
                        <label className="flex items-center justify-between p-3 cursor-pointer">
                          <span className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="paymentMethod"
                              checked={selected}
                              onChange={() => {
                                setPaymentMethod(item.id);
                                setStepError('');
                              }}
                              className="accent-[#1B4D3E]"
                            />
                            <Icon className="w-4 h-4 text-[#1B4D3E] shrink-0" />
                            <span>
                              <span className="block text-sm font-medium text-[#18181B]">
                                {item.id}
                              </span>
                              <span className="block text-[11px] text-[#52525B]">
                                {item.subtitle}
                              </span>
                            </span>
                          </span>
                          <Lock className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                        </label>

                        {selected && item.id === 'UPI Instant (GPay / PhonePe / Paytm)' && (
                          <div className="px-3.5 pb-4 pt-3 border-t border-[#E5E1D8]/80 space-y-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="inline-flex p-1 bg-white border border-[#E5E1D8] rounded-lg">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUpiMode('qr');
                                    setStepError('');
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                                    upiMode === 'qr'
                                      ? 'bg-[#1B4D3E] text-white'
                                      : 'text-[#52525B] hover:text-[#18181B]'
                                  }`}
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  Scan UPI QR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUpiMode('vpa');
                                    setStepError('');
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                                    upiMode === 'vpa'
                                      ? 'bg-[#1B4D3E] text-white'
                                      : 'text-[#52525B] hover:text-[#18181B]'
                                  }`}
                                >
                                  <Smartphone className="w-3.5 h-3.5" />
                                  Enter UPI ID
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {(['PhonePe', 'Paytm', 'Google Pay', 'BHIM UPI'] as const).map(
                                  (app) => (
                                    <button
                                      key={app}
                                      type="button"
                                      onClick={() => setUpiApp(app)}
                                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                                        upiApp === app
                                          ? 'bg-[#18181B] text-white border-[#18181B]'
                                          : 'bg-white text-[#52525B] border-[#D6D1C7] hover:border-[#18181B]'
                                      }`}
                                    >
                                      {app}
                                    </button>
                                  ),
                                )}
                              </div>
                            </div>

                            {upiMode === 'qr' ? (
                              <div className="p-4 bg-white border border-[#E5E1D8] rounded-xl flex flex-col sm:flex-row items-center gap-5">
                                <div className="p-3 bg-white border border-[#E5E1D8] rounded-xl shrink-0">
                                  <QRCodeSVG
                                    value={upiQrPayload}
                                    size={148}
                                    level="M"
                                    bgColor="#FFFFFF"
                                    fgColor="#18181B"
                                  />
                                </div>
                                <div className="flex-1 space-y-3 text-xs w-full">
                                  <div>
                                    <p className="font-semibold text-sm text-[#18181B]">
                                      Scan with {upiApp} or any UPI app
                                    </p>
                                    <p className="text-[#52525B] mt-0.5 tabular-nums">
                                      Payable amount:{' '}
                                      <strong className="text-[#1B4D3E]">
                                        {formatINR(pricing.totalAmount, true)}
                                      </strong>{' '}
                                      to Linden Social Verified Escrow
                                    </p>
                                  </div>

                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FAF9F6] border border-[#E5E1D8] rounded-lg">
                                      <span className="font-mono text-[11px] text-[#18181B]">
                                        {merchantUpiId}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={handleCopyUpiId}
                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                                      >
                                        <Copy className="w-3 h-3" />
                                        {upiCopied ? 'Copied' : 'Copy UPI ID'}
                                      </button>
                                    </div>
                                    <p className="text-[11px] text-[#52525B] tabular-nums px-1">
                                      PhonePe / Paytm Number:{' '}
                                      <span className="font-mono font-medium text-[#18181B]">
                                        {MERCHANT_UPI_PHONE}
                                      </span>
                                    </p>
                                  </div>

                                  <div>
                                    <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                                      12-Digit UTR / Transaction Ref (Optional if confirmed below)
                                    </label>
                                    <input
                                      type="text"
                                      value={upiUtr}
                                      onChange={(e) => setUpiUtr(e.target.value)}
                                      placeholder="e.g., 434618920412"
                                      className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg font-mono tabular-nums"
                                    />
                                  </div>

                                  <label className="flex items-start gap-2 text-[11px] text-[#3F3F46] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={upiQrConfirmed}
                                      onChange={(e) => setUpiQrConfirmed(e.target.checked)}
                                      className="mt-0.5 accent-[#1B4D3E]"
                                    />
                                    <span>
                                      I have scanned this QR code in {upiApp} and authorized the
                                      traceable payment of {formatINR(pricing.totalAmount, true)}.
                                    </span>
                                  </label>
                                </div>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                                    Selected UPI App
                                  </label>
                                  <input
                                    type="text"
                                    readOnly
                                    value={upiApp}
                                    className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#D6D1C7] rounded-lg text-[#18181B]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                                    Your UPI ID (VPA)
                                  </label>
                                  <input
                                    type="text"
                                    value={upiId}
                                    onChange={(e) => setUpiId(e.target.value)}
                                    placeholder="e.g., rohan.das@ybl or 9861044192@paytm"
                                    className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {selected &&
                          item.id === 'Debit / Credit Card (RuPay / Visa / Mastercard)' && (
                            <div className="px-3 pb-3 pt-1 border-t border-[#E5E1D8]/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                                  Network
                                </label>
                                <select
                                  value={cardNetwork}
                                  onChange={(e) =>
                                    setCardNetwork(e.target.value as 'RuPay' | 'Visa' | 'Mastercard')
                                  }
                                  className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg"
                                >
                                  <option value="RuPay">RuPay</option>
                                  <option value="Visa">Visa</option>
                                  <option value="Mastercard">Mastercard</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                                  Card Last 4 or 16 Digits
                                </label>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={19}
                                  value={cardNumber}
                                  onChange={(e) => setCardNumber(e.target.value)}
                                  placeholder="•••• 4821"
                                  className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                                  Expiry (MM/YY)
                                </label>
                                <input
                                  type="text"
                                  maxLength={5}
                                  value={cardExpiry}
                                  onChange={(e) => setCardExpiry(e.target.value)}
                                  placeholder="08/29"
                                  className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                                />
                              </div>
                            </div>
                          )}

                        {selected && item.id === 'NetBanking (SBI / HDFC / ICICI / Axis)' && (
                          <div className="px-3 pb-3 pt-1 border-t border-[#E5E1D8]/80">
                            <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                              Select Indian Bank
                            </label>
                            <select
                              value={netBankName}
                              onChange={(e) => setNetBankName(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg"
                            >
                              <option value="State Bank of India (SBI)">State Bank of India (SBI)</option>
                              <option value="HDFC Bank">HDFC Bank</option>
                              <option value="ICICI Bank">ICICI Bank</option>
                              <option value="Axis Bank">Axis Bank</option>
                              <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                              <option value="Canara Bank">Canara Bank</option>
                            </select>
                          </div>
                        )}

                        {selected && item.id === 'Corporate Card (On-Platform)' && (
                          <div className="px-3 pb-3 pt-1 border-t border-[#E5E1D8]/80">
                            <label className="block text-[11px] font-medium text-[#18181B] mb-1">
                              Company Name or GSTIN (Optional)
                            </label>
                            <input
                              type="text"
                              value={corporateRef}
                              onChange={(e) => setCorporateRef(e.target.value)}
                              placeholder="e.g., 21AABCU9603R1ZM"
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl text-xs text-[#3F3F46] space-y-1">
                <p className="font-semibold text-[#18181B]">Cancellation &amp; Dispute Policy</p>
                <p>
                  100% refund for cancellations &ge;24 hours before start time; 50% refund between
                  12–24 hours. Full refund plus immediate moderation review if a safety or
                  compliance violation occurs. Cash payments and off-platform transfers are strictly
                  prohibited.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 text-sm font-medium text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
                >
                  Authorize &amp; Issue Invoice
                </button>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && createdBooking && (
            <div className="space-y-5">
              <div className="p-5 bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#1B4D3E] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#18181B]">
                    Session Confirmed &amp; Logged
                  </h3>
                  <p className="text-sm text-[#3F3F46] mt-0.5">
                    Invoice <span className="font-mono">{createdBooking.invoiceNumber}</span> has
                    been issued and logged with our fraud-monitoring and safety check-in system.
                  </p>
                </div>
              </div>

              <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#52525B]">Companion</span>
                  <span className="font-medium text-[#18181B]">{createdBooking.companionName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52525B]">Event Type</span>
                  <span className="font-medium text-[#18181B]">{createdBooking.eventType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52525B]">Public Venue</span>
                  <span className="font-medium text-[#18181B] text-right">
                    {createdBooking.publicVenueName}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-[#52525B]">Date &amp; Time</span>
                  <span className="font-medium text-[#18181B]">
                    {createdBooking.date} · {createdBooking.startTime} ({createdBooking.durationHours}h)
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-[#52525B]">Mutual Lobby Handshake PIN</span>
                  <span className="font-mono font-semibold text-[#1B4D3E]">
                    {getLobbyHandshakeCode(createdBooking.invoiceNumber)}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums pt-2 border-t border-[#F3F1EC]">
                  <span className="text-[#52525B]">Total Paid ({createdBooking.paymentMethod})</span>
                  <span className="font-semibold text-[#18181B]">
                    {formatINR(createdBooking.totalAmount, true)}
                  </span>
                </div>
                {createdBooking.paymentReference && (
                  <div className="flex justify-between text-xs text-[#52525B]">
                    <span>Payment Reference</span>
                    <span className="font-mono text-[#18181B]">{createdBooking.paymentReference}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadInvoice}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#18181B] bg-[#F3F1EC] border border-[#D6D1C7] rounded-lg hover:bg-[#E7E3DA] transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  Download Invoice ({createdBooking.invoiceNumber})
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
