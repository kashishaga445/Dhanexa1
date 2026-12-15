import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Delete,
  FileText,
  Hash,
  Pencil,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Booking,
  Companion,
  EventCategory,
  PaymentPreferences,
  SafetySettings,
} from '../types';
import {
  EVENT_CATEGORIES,
  EVENT_VENUE_IMAGES,
  formatINR,
  isValidIndianPhone,
  MERCHANT_UPI_ID,
  MERCHANT_UPI_PHONE,
  RECOMMENDED_HOTELS,
} from '../data/seedData';
import { getLobbyHandshakeCode } from '../utils/safetyHelpers';

interface NumberBookingViewProps {
  companions: Companion[];
  bookings: Booking[];
  safetySettings: SafetySettings;
  paymentPreferences: PaymentPreferences;
  onCreateBooking: (booking: Booking, updatedSafety: Partial<SafetySettings>) => void;
  onCheckIn: (bookingId: string) => void;
  onCancelBooking: (bookingId: string) => void;
  onUpdateBookingNumbers: (
    bookingId: string,
    clientPhone: string,
    emergencyPhone: string,
  ) => void;
  onNavigateBookings: () => void;
}

const PAYMENT_CODE_OPTIONS: {
  code: '01' | '02' | '03' | '04' | '05';
  method: Booking['paymentMethod'];
  shortLabel: string;
}[] = [
  { code: '01', method: 'UPI Instant (GPay / PhonePe / Paytm)', shortLabel: '01 · UPI Instant' },
  {
    code: '02',
    method: 'Debit / Credit Card (RuPay / Visa / Mastercard)',
    shortLabel: '02 · Card (4 Digits)',
  },
  { code: '03', method: 'NetBanking (SBI / HDFC / ICICI / Axis)', shortLabel: '03 · NetBanking' },
  { code: '04', method: 'Corporate Card (On-Platform)', shortLabel: '04 · Corporate' },
  { code: '05', method: 'UPI / NEFT Bank Invoice', shortLabel: '05 · NEFT / IMPS' },
];

type KeypadField = 'clientPhone' | 'emergencyPhone' | 'companionCode' | 'hotelCode' | 'birthYear' | 'paymentDigits';

export const NumberBookingView: React.FC<NumberBookingViewProps> = ({
  companions,
  bookings,
  safetySettings,
  paymentPreferences,
  onCreateBooking,
  onCheckIn,
  onCancelBooking,
  onUpdateBookingNumbers,
  onNavigateBookings,
}) => {
  const verifiedCompanions = useMemo(
    () =>
      companions
        .filter(
          (c) =>
            c.verificationStatus === 'verified' &&
            !safetySettings.blockedCompanionIds.includes(c.id),
        )
        .map((c, idx) => ({
          code: String(idx + 1).padStart(2, '0'),
          companion: c,
        })),
    [companions, safetySettings.blockedCompanionIds],
  );

  const numberedHotels = useMemo(
    () =>
      RECOMMENDED_HOTELS.map((hotel, idx) => ({
        code: String(101 + idx),
        hotel,
      })),
    [],
  );

  const [companionCodeInput, setCompanionCodeInput] = useState<string>('01');
  const [hotelCityFilter, setHotelCityFilter] = useState<'All' | 'Bhubaneswar' | 'Puri' | 'Cuttack'>('All');
  const [hotelCodeInput, setHotelCodeInput] = useState<string>('101');
  const [eventCode, setEventCode] = useState<number>(1);
  const [date, setDate] = useState<string>('2026-12-18');
  const [startTime, setStartTime] = useState<string>('16:00');
  const [durationHours, setDurationHours] = useState<number>(2);

  const [clientPhone, setClientPhone] = useState<string>(
    paymentPreferences.upiMobile || '',
  );
  const [emergencyPhone, setEmergencyPhone] = useState<string>(
    safetySettings.emergencyContactPhone || '',
  );
  const [birthYear, setBirthYear] = useState<string>(
    safetySettings.age18Verified ? '1996' : '',
  );
  const [consentPublicChecked, setConsentPublicChecked] = useState<boolean>(false);

  const [paymentCode, setPaymentCode] = useState<'01' | '02' | '03' | '04' | '05'>('01');
  const [paymentDigits, setPaymentDigits] = useState<string>(
    paymentPreferences.cardLast4 || '',
  );
  const [cardExpiryDigits, setCardExpiryDigits] = useState<string>(
    paymentPreferences.cardExpiry || '08/29',
  );
  const [bankCode, setBankCode] = useState<'01' | '02' | '03' | '04'>('01');

  const [activeKeypadField, setActiveKeypadField] = useState<KeypadField>('clientPhone');
  const [showKeypad, setShowKeypad] = useState<boolean>(true);
  const [formError, setFormError] = useState<string>('');
  const [latestCreated, setLatestCreated] = useState<Booking | null>(null);
  const [copiedKey, setCopiedKey] = useState<string>('');

  // Lookup by number state
  const [numberLookup, setNumberLookup] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'past'>('all');
  const [pinEntryMap, setPinEntryMap] = useState<Record<string, string>>({});
  const [pinErrorMap, setPinErrorMap] = useState<Record<string, string>>({});
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [editClientDigits, setEditClientDigits] = useState<string>('');
  const [editSosDigits, setEditSosDigits] = useState<string>('');
  const [editPhoneError, setEditPhoneError] = useState<string>('');
  const [editPhoneSuccess, setEditPhoneSuccess] = useState<string>('');

  const selectedCompanionEntry = useMemo(
    () =>
      verifiedCompanions.find((item) => item.code === companionCodeInput.padStart(2, '0')) ||
      verifiedCompanions[0],
    [verifiedCompanions, companionCodeInput],
  );

  const selectedHotelEntry = useMemo(
    () =>
      numberedHotels.find((item) => item.code === hotelCodeInput) ||
      numberedHotels[0],
    [numberedHotels, hotelCodeInput],
  );

  const filteredDirectoryHotels = useMemo(() => {
    return numberedHotels.filter(
      (item) => hotelCityFilter === 'All' || item.hotel.city === hotelCityFilter,
    );
  }, [numberedHotels, hotelCityFilter]);

  const selectedEventCategory: EventCategory =
    EVENT_CATEGORIES[eventCode - 1] || EVENT_CATEGORIES[0];

  const pricing = useMemo(() => {
    const rate = selectedCompanionEntry?.companion.hourlyRate || 3500;
    const subtotal = rate * durationHours;
    const platformSafetyFee = Number((subtotal * 0.1).toFixed(2));
    const taxAmount = Number(((subtotal + platformSafetyFee) * 0.08).toFixed(2));
    const totalAmount = Number((subtotal + platformSafetyFee + taxAmount).toFixed(2));
    return { rate, subtotal, platformSafetyFee, taxAmount, totalAmount };
  }, [selectedCompanionEntry, durationHours]);

  const upiQrPayload = useMemo(() => {
    const city = selectedHotelEntry?.hotel.city || 'Odisha';
    return `upi://pay?pa=${MERCHANT_UPI_ID}&pn=Linden%20Social&am=${pricing.totalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Linden ${city} #${hotelCodeInput}`)}`;
  }, [selectedHotelEntry, pricing.totalAmount, hotelCodeInput]);

  const handleCopy = (label: string, value: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const applyKeypadDigit = (digit: string) => {
    setFormError('');
    if (activeKeypadField === 'clientPhone') {
      setClientPhone((prev) => (prev.replace(/\D/g, '').length < 10 ? prev + digit : prev));
    } else if (activeKeypadField === 'emergencyPhone') {
      setEmergencyPhone((prev) => (prev.replace(/\D/g, '').length < 10 ? prev + digit : prev));
    } else if (activeKeypadField === 'companionCode') {
      setCompanionCodeInput((prev) => (prev.length >= 2 ? digit : prev + digit));
    } else if (activeKeypadField === 'hotelCode') {
      setHotelCodeInput((prev) => (prev.length >= 3 ? digit : prev + digit));
    } else if (activeKeypadField === 'birthYear') {
      setBirthYear((prev) => (prev.length >= 4 ? digit : prev + digit));
    } else if (activeKeypadField === 'paymentDigits') {
      setPaymentDigits((prev) => (prev.length < 16 ? prev + digit : prev));
    }
  };

  const handleKeypadBackspace = () => {
    setFormError('');
    if (activeKeypadField === 'clientPhone') {
      setClientPhone((prev) => prev.slice(0, -1));
    } else if (activeKeypadField === 'emergencyPhone') {
      setEmergencyPhone((prev) => prev.slice(0, -1));
    } else if (activeKeypadField === 'companionCode') {
      setCompanionCodeInput((prev) => prev.slice(0, -1));
    } else if (activeKeypadField === 'hotelCode') {
      setHotelCodeInput((prev) => prev.slice(0, -1));
    } else if (activeKeypadField === 'birthYear') {
      setBirthYear((prev) => prev.slice(0, -1));
    } else if (activeKeypadField === 'paymentDigits') {
      setPaymentDigits((prev) => prev.slice(0, -1));
    }
  };

  const handleSubmitNumberBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const normalizedCompanion = verifiedCompanions.find(
      (item) => item.code === companionCodeInput.padStart(2, '0'),
    );
    if (!normalizedCompanion) {
      setFormError(
        `Enter a valid Companion Code from 01 to ${String(verifiedCompanions.length).padStart(2, '0')}.`,
      );
      return;
    }

    const normalizedHotel = numberedHotels.find((item) => item.code === hotelCodeInput.trim());
    if (!normalizedHotel) {
      setFormError(
        `Enter a valid 3-digit Public Hotel Code from 101 to ${100 + numberedHotels.length}.`,
      );
      return;
    }

    const cleanClientDigits = clientPhone.replace(/\D/g, '').slice(-10);
    const cleanEmergencyDigits = emergencyPhone.replace(/\D/g, '').slice(-10);
    if (!isValidIndianPhone(cleanClientDigits)) {
      setFormError('Enter your valid 10-digit Indian mobile number (+91, starting 6–9).');
      return;
    }
    if (!isValidIndianPhone(cleanEmergencyDigits)) {
      setFormError('Enter a valid 10-digit emergency contact mobile number (+91).');
      return;
    }

    const parsedYear = Number(birthYear.trim());
    const currentYear = new Date().getFullYear();
    if (!/^\d{4}$/.test(birthYear.trim()) || parsedYear < 1925 || currentYear - parsedYear < 18) {
      setFormError('Enter a valid 4-digit birth year confirming age 18+ (2008 or earlier).');
      return;
    }

    if (!consentPublicChecked) {
      setFormError(
        'Confirm the 18+ and strictly non-sexual public-venue-only requirement to generate your booking number.',
      );
      return;
    }

    const paymentMeta =
      PAYMENT_CODE_OPTIONS.find((p) => p.code === paymentCode) || PAYMENT_CODE_OPTIONS[0];
    const cleanedPayDigits = paymentDigits.replace(/\D/g, '');
    let paymentReference = '';

    if (paymentCode === '01') {
      if (cleanedPayDigits && (cleanedPayDigits.length < 8 || cleanedPayDigits.length > 16)) {
        setFormError('Optional UPI UTR number must be 8–16 digits (or leave blank for instant QR code ref).');
        return;
      }
      const utrNum =
        cleanedPayDigits || String(Math.floor(100000000000 + Math.random() * 899999999999));
      paymentReference = `PhonePe/UPI #${cleanClientDigits.slice(-4)} · UTR ${utrNum}`;
    } else if (paymentCode === '02') {
      if (cleanedPayDigits.length < 4) {
        setFormError('Enter at least the last 4 digits of your card for Payment Code 02.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiryDigits.trim())) {
        setFormError('Enter card expiry as MM/YY (e.g., 08/29).');
        return;
      }
      paymentReference = `Card •••• ${cleanedPayDigits.slice(-4)} (Exp ${cardExpiryDigits.trim()})`;
    } else if (paymentCode === '03') {
      const bankNames: Record<string, string> = {
        '01': 'SBI',
        '02': 'HDFC',
        '03': 'ICICI',
        '04': 'Axis',
      };
      paymentReference = `NetBanking Code ${bankCode} (${bankNames[bankCode] || 'SBI'})`;
    } else if (paymentCode === '04') {
      if (cleanedPayDigits.length < 4) {
        setFormError('Enter a numeric Corporate Account / Card ID (4+ digits).');
        return;
      }
      paymentReference = `Corporate #${cleanedPayDigits}`;
    } else {
      const neftNum =
        cleanedPayDigits || String(Math.floor(1000000000 + Math.random() * 8999999999));
      paymentReference = `NEFT Ref #${neftNum}`;
    }

    const invoiceNum = `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const formattedClientPhone = `+91 ${cleanClientDigits.slice(0, 5)} ${cleanClientDigits.slice(5)}`;
    const formattedEmergencyPhone = `+91 ${cleanEmergencyDigits.slice(0, 5)} ${cleanEmergencyDigits.slice(5)}`;

    const newBooking: Booking = {
      id: `bk-num-${Date.now()}`,
      invoiceNumber: invoiceNum,
      companionId: normalizedCompanion.companion.id,
      companionName: normalizedCompanion.companion.name,
      companionImageUrl: normalizedCompanion.companion.imageUrl,
      venueImageUrl: EVENT_VENUE_IMAGES[selectedEventCategory],
      clientName: safetySettings.verifiedUserName || `Member +91 ${cleanClientDigits}`,
      clientEmail: safetySettings.verifiedUserEmail || `${cleanClientDigits}@mobile.lindensocial.in`,
      clientPhone: formattedClientPhone,
      companionCode: normalizedCompanion.code,
      hotelCode: normalizedHotel.code,
      clientAgeConfirmed: true,
      eventType: selectedEventCategory,
      publicVenueName: `${normalizedHotel.hotel.hotelName} — ${normalizedHotel.hotel.publicArea}`,
      publicVenueAddress: normalizedHotel.hotel.locality,
      date,
      startTime,
      durationHours: Math.max(normalizedCompanion.companion.minHours, durationHours),
      hourlyRate: normalizedCompanion.companion.hourlyRate,
      platformSafetyFee: pricing.platformSafetyFee,
      taxAmount: pricing.taxAmount,
      totalAmount: pricing.totalAmount,
      paymentMethod: paymentMeta.method,
      paymentReference,
      fraudCheckStatus: 'Cleared',
      status: 'confirmed',
      emergencyContactName: safetySettings.emergencyContactName || `Emergency +91 ${cleanEmergencyDigits.slice(-4)}`,
      emergencyContactPhone: formattedEmergencyPhone,
      consentChecklistAccepted: true,
      notes: `Number-Only Booking · Companion #${normalizedCompanion.code} · Hotel #${normalizedHotel.code} · Client ${formattedClientPhone}`,
      createdAt: new Date().toISOString(),
    };

    onCreateBooking(newBooking, {
      age18Verified: true,
      verifiedAt: safetySettings.verifiedAt || new Date().toISOString(),
      emergencyContactPhone: formattedEmergencyPhone,
    });
    setLatestCreated(newBooking);
    setNumberLookup(invoiceNum.replace(/\D/g, '').slice(-4));
  };

  const handlePinCheckIn = (booking: Booking) => {
    const expectedPin = getLobbyHandshakeCode(booking.invoiceNumber);
    const entered = (pinEntryMap[booking.id] || '').trim();
    if (entered !== expectedPin) {
      setPinErrorMap((prev) => ({
        ...prev,
        [booking.id]: `Enter exact 4-digit Handshake PIN (${expectedPin}) to confirm check-in.`,
      }));
      return;
    }
    setPinErrorMap((prev) => {
      const next = { ...prev };
      delete next[booking.id];
      return next;
    });
    onCheckIn(booking.id);
  };

  const startEditBookingNumbers = (booking: Booking) => {
    const currentClient = (booking.clientPhone || booking.emergencyContactPhone)
      .replace(/\D/g, '')
      .slice(-10);
    const currentSos = booking.emergencyContactPhone.replace(/\D/g, '').slice(-10);
    setEditingBookingId(booking.id);
    setEditClientDigits(currentClient);
    setEditSosDigits(currentSos);
    setEditPhoneError('');
    setEditPhoneSuccess('');
  };

  const saveEditBookingNumbers = (booking: Booking) => {
    const cleanClient = editClientDigits.replace(/\D/g, '').slice(-10);
    const cleanSos = editSosDigits.replace(/\D/g, '').slice(-10);
    if (!isValidIndianPhone(cleanClient) || !isValidIndianPhone(cleanSos)) {
      setEditPhoneError('Enter valid 10-digit Indian mobile numbers starting with 6–9.');
      return;
    }
    onUpdateBookingNumbers(booking.id, cleanClient, cleanSos);
    if (latestCreated?.id === booking.id) {
      setLatestCreated((prev) =>
        prev
          ? {
              ...prev,
              clientPhone: `+91 ${cleanClient.slice(0, 5)} ${cleanClient.slice(5)}`,
              emergencyContactPhone: `+91 ${cleanSos.slice(0, 5)} ${cleanSos.slice(5)}`,
            }
          : null,
      );
    }
    setEditingBookingId(null);
    setEditPhoneError('');
    setEditPhoneSuccess(
      `Updated numbers for ${booking.invoiceNumber} to +91 ${cleanClient.slice(0, 5)} ${cleanClient.slice(5)} (SOS: +91 ${cleanSos.slice(0, 5)} ${cleanSos.slice(5)}).`,
    );
  };

  const downloadNumericReceipt = (booking: Booking) => {
    const pin = getLobbyHandshakeCode(booking.invoiceNumber);
    const lines = [
      'LINDEN SOCIAL — NUMERIC BOOKING RECEIPT',
      `Booking Number: ${booking.invoiceNumber}`,
      `Lobby Handshake PIN: ${pin}`,
      `Client Mobile: ${booking.clientPhone || booking.emergencyContactPhone}`,
      `Emergency Mobile: ${booking.emergencyContactPhone}`,
      `Companion Code: #${booking.companionCode || '01'} (${booking.companionName})`,
      `Hotel Code: #${booking.hotelCode || '101'} (${booking.publicVenueName})`,
      ...(selectedHotelEntry?.hotel.contactPhone &&
      selectedHotelEntry.code === booking.hotelCode
        ? [`Hotel Desk Number: ${selectedHotelEntry.hotel.contactPhone}`]
        : []),
      `Date & Time: ${booking.date} · ${booking.startTime} (${booking.durationHours} hrs)`,
      `Total INR: ${formatINR(booking.totalAmount, true)}`,
      `Payment Ref: ${booking.paymentReference || booking.paymentMethod}`,
      `Status: ${booking.status.toUpperCase()}`,
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${booking.invoiceNumber}-numeric.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const numericMetrics = useMemo(() => {
    const valid = bookings.filter((b) => b.status !== 'cancelled');
    const activePins = bookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'checked_in',
    ).length;
    const totalHours = valid.reduce((sum, b) => sum + b.durationHours, 0);
    const totalAmount = valid.reduce((sum, b) => sum + b.totalAmount, 0);
    return {
      totalCount: bookings.length,
      activePins,
      totalHours,
      totalAmount,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const digitQuery = numberLookup.replace(/\D/g, '');
    return bookings.filter((b) => {
      if (
        statusFilter === 'active' &&
        b.status !== 'confirmed' &&
        b.status !== 'checked_in' &&
        b.status !== 'disputed'
      ) {
        return false;
      }
      if (statusFilter === 'past' && b.status !== 'completed' && b.status !== 'cancelled') {
        return false;
      }
      if (!digitQuery) return true;
      const pin = getLobbyHandshakeCode(b.invoiceNumber);
      const haystackDigits = [
        b.invoiceNumber,
        b.clientPhone || '',
        b.emergencyContactPhone,
        b.companionCode || '',
        b.hotelCode || '',
        pin,
        b.date,
        b.startTime,
        String(Math.round(b.totalAmount)),
        b.paymentReference || '',
      ]
        .join(' ')
        .replace(/\D/g, '');
      return haystackDigits.includes(digitQuery);
    });
  }, [bookings, numberLookup, statusFilter]);

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-12 space-y-10">
      {/* Header */}
      <div className="border-b border-[#E5E1D8] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#1B4D3E]">
            Express Number-Only Desk · Odisha (+91 Mobile, Codes &amp; PINs)
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#18181B] tracking-tight mt-1">
            Bookings Using Number Only
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Book a compliant public-venue session or look up and check in to existing reservations
            using only numbers—your +91 mobile number, 2-digit companion code, 3-digit hotel code,
            booking invoice digits, and 4-digit handshake PIN.
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateBookings}
          className="px-4 py-2.5 text-sm font-medium text-[#18181B] bg-[#F3F1EC] border border-[#D6D1C7] rounded-lg hover:bg-[#E7E3DA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          View Full Bookings ({bookings.length})
        </button>
      </div>

      {/* Numeric KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Total Booking Numbers</p>
          <p className="mt-1 text-2xl font-semibold font-mono text-[#18181B] tabular-nums">
            {String(numericMetrics.totalCount).padStart(2, '0')}
          </p>
          <p className="mt-1 text-xs text-[#1B4D3E] tabular-nums">
            {numberedHotels.length} hotel codes · {verifiedCompanions.length} companion codes
          </p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Active 4-Digit PINs</p>
          <p className="mt-1 text-2xl font-semibold font-mono text-[#18181B] tabular-nums">
            {String(numericMetrics.activePins).padStart(2, '0')}
          </p>
          <p className="mt-1 text-xs text-[#52525B]">Lobby arrival verification ready</p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Booked Session Hours</p>
          <p className="mt-1 text-2xl font-semibold font-mono text-[#18181B] tabular-nums">
            {numericMetrics.totalHours} hrs
          </p>
          <p className="mt-1 text-xs text-[#52525B]">Minimum 2 hrs per booking</p>
        </div>
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Total Numeric Ledger (INR)</p>
          <p className="mt-1 text-2xl font-semibold font-mono text-[#18181B] tabular-nums">
            {formatINR(numericMetrics.totalAmount, true)}
          </p>
          <p className="mt-1 text-xs text-[#1B4D3E] tabular-nums">UPI {MERCHANT_UPI_PHONE}</p>
        </div>
      </div>

      {/* Main Split: Express Number-Only Booking Form + Clickable Number Code Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Number-Only Express Booking Form */}
        <form
          onSubmit={handleSubmitNumberBooking}
          className="lg:col-span-7 bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F1EC] pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18181B]">
                01. Create Booking With Numbers
              </h2>
              <p className="text-xs text-[#52525B]">
                Select or dial your numbers below—no long forms needed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowKeypad((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1B4D3E] bg-[#F3F1EC] border border-[#D6D1C7] rounded-lg hover:bg-[#E7E3DA] transition-colors cursor-pointer"
            >
              <Hash className="w-3.5 h-3.5" />
              {showKeypad ? 'Hide 0–9 Dialpad' : 'Show 0–9 Dialpad'}
            </button>
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-[#B91C1C] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {latestCreated && (
            <div className="p-4 rounded-xl bg-[#F3F1EC] border border-[#D6D1C7] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4D3E]">
                  <CheckCircle2 className="w-4 h-4" />
                  Numeric Booking Issued
                </span>
                <span className="font-mono text-xs font-semibold text-[#18181B] tabular-nums">
                  {latestCreated.invoiceNumber} · PIN {getLobbyHandshakeCode(latestCreated.invoiceNumber)}
                </span>
              </div>
              <p className="text-xs text-[#3F3F46] tabular-nums">
                Mobile {latestCreated.clientPhone} · Companion #{latestCreated.companionCode} · Hotel #
                {latestCreated.hotelCode} · {formatINR(latestCreated.totalAmount, true)}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'receipt',
                      `${latestCreated.invoiceNumber} | PIN ${getLobbyHandshakeCode(latestCreated.invoiceNumber)} | ${latestCreated.clientPhone} | ${formatINR(latestCreated.totalAmount, true)}`,
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedKey === 'receipt' ? 'Copied Numbers' : 'Copy Booking Numbers'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadNumericReceipt(latestCreated)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B] hover:underline cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download Numeric Receipt
                </button>
              </div>
            </div>
          )}

          {/* Primary Numeric Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Your Mobile Number (+91, 10 digits)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#52525B]">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={clientPhone.replace(/\D/g, '').slice(-10)}
                  onFocus={() => setActiveKeypadField('clientPhone')}
                  onChange={(e) =>
                    setClientPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="9861044192"
                  className={`w-full pl-11 pr-3 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg ${
                    activeKeypadField === 'clientPhone'
                      ? 'border-[#1B4D3E] ring-1 ring-[#1B4D3E]/20'
                      : 'border-[#D6D1C7]'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Emergency Contact Mobile (+91, 10 digits)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#52525B]">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={emergencyPhone.replace(/\D/g, '').slice(-10)}
                  onFocus={() => setActiveKeypadField('emergencyPhone')}
                  onChange={(e) =>
                    setEmergencyPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="9437088210"
                  className={`w-full pl-11 pr-3 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg ${
                    activeKeypadField === 'emergencyPhone'
                      ? 'border-[#1B4D3E] ring-1 ring-[#1B4D3E]/20'
                      : 'border-[#D6D1C7]'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Companion Code (01–{String(verifiedCompanions.length).padStart(2, '0')})
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={companionCodeInput}
                onFocus={() => setActiveKeypadField('companionCode')}
                onChange={(e) =>
                  setCompanionCodeInput(e.target.value.replace(/\D/g, '').slice(0, 2))
                }
                placeholder="01"
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg ${
                  activeKeypadField === 'companionCode'
                    ? 'border-[#1B4D3E] ring-1 ring-[#1B4D3E]/20'
                    : 'border-[#D6D1C7]'
                }`}
              />
              {selectedCompanionEntry && (
                <p className="mt-1 text-[11px] text-[#52525B] truncate tabular-nums">
                  #{selectedCompanionEntry.code} · {selectedCompanionEntry.companion.name} (
                  {formatINR(selectedCompanionEntry.companion.hourlyRate)}/hr)
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Public Hotel Code (101–{100 + numberedHotels.length})
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={hotelCodeInput}
                onFocus={() => setActiveKeypadField('hotelCode')}
                onChange={(e) =>
                  setHotelCodeInput(e.target.value.replace(/\D/g, '').slice(0, 3))
                }
                placeholder="101"
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border rounded-lg ${
                  activeKeypadField === 'hotelCode'
                    ? 'border-[#1B4D3E] ring-1 ring-[#1B4D3E]/20'
                    : 'border-[#D6D1C7]'
                }`}
              />
              {selectedHotelEntry && (
                <p className="mt-1 text-[11px] text-[#52525B] truncate tabular-nums">
                  #{selectedHotelEntry.code} · {selectedHotelEntry.hotel.hotelName} (
                  {selectedHotelEntry.hotel.city})
                  {selectedHotelEntry.hotel.contactPhone
                    ? ` · ${selectedHotelEntry.hotel.contactPhone}`
                    : ''}
                </p>
              )}
            </div>
          </div>

          {/* Interactive On-Screen 0-9 Numeric Keypad */}
          {showKeypad && (
            <div className="p-4 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#18181B]">
                  0–9 Numeric Pad Target:{' '}
                  <span className="font-mono text-[#1B4D3E]">
                    {activeKeypadField === 'clientPhone'
                      ? 'Your +91 Mobile'
                      : activeKeypadField === 'emergencyPhone'
                        ? 'Emergency +91 Mobile'
                        : activeKeypadField === 'companionCode'
                          ? `Companion Code (01–${String(verifiedCompanions.length).padStart(2, '0')})`
                          : activeKeypadField === 'hotelCode'
                            ? `Hotel Code (101–${100 + numberedHotels.length})`
                            : activeKeypadField === 'birthYear'
                              ? 'Birth Year (YYYY)'
                              : 'UTR / Card Digits'}
                  </span>
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'clientPhone', label: 'Mobile' },
                      { id: 'emergencyPhone', label: 'SOS Mobile' },
                      { id: 'companionCode', label: 'Comp #' },
                      { id: 'hotelCode', label: 'Hotel #' },
                      { id: 'birthYear', label: 'Year' },
                      { id: 'paymentDigits', label: 'Pay Ref #' },
                    ] as const
                  ).map((target) => (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => setActiveKeypadField(target.id)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                        activeKeypadField === target.id
                          ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                          : 'bg-white text-[#52525B] border-[#D6D1C7]'
                      }`}
                    >
                      {target.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => applyKeypadDigit(digit)}
                    className="h-10 font-mono text-sm font-semibold text-[#18181B] bg-white border border-[#D6D1C7] rounded-lg hover:border-[#1B4D3E] hover:bg-[#F3F1EC] transition-colors cursor-pointer tabular-nums"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleKeypadBackspace}
                  aria-label="Backspace digit"
                  className="col-span-2 h-10 inline-flex items-center justify-center gap-1 text-xs font-medium text-[#18181B] bg-[#F3F1EC] border border-[#D6D1C7] rounded-lg hover:bg-[#E7E3DA] transition-colors cursor-pointer"
                >
                  <Delete className="w-3.5 h-3.5" />
                  Del
                </button>
              </div>
            </div>
          )}

          {/* Numeric Date, Time, Hours, Birth Year & Event Code */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-mono tabular-nums bg-white border border-[#D6D1C7] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Time (24h)
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-mono tabular-nums bg-white border border-[#D6D1C7] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Hours (2–6)
              </label>
              <div className="flex items-center gap-1">
                {[2, 3, 4, 5, 6].map((hr) => (
                  <button
                    key={hr}
                    type="button"
                    onClick={() => setDurationHours(hr)}
                    className={`flex-1 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer tabular-nums ${
                      durationHours === hr
                        ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                        : 'bg-white text-[#18181B] border-[#D6D1C7] hover:bg-[#F3F1EC]'
                    }`}
                  >
                    {hr}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18181B] mb-1">
                Birth Year (18+)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={birthYear}
                onFocus={() => setActiveKeypadField('birthYear')}
                onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="1995"
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border rounded-lg ${
                  activeKeypadField === 'birthYear'
                    ? 'border-[#1B4D3E] ring-1 ring-[#1B4D3E]/20'
                    : 'border-[#D6D1C7]'
                }`}
              />
            </div>
          </div>

          {/* Event Category Number Selector (1-4) */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#18181B]">
              Session Code (1–4)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EVENT_CATEGORIES.map((cat, index) => {
                const codeNum = index + 1;
                const active = eventCode === codeNum;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setEventCode(codeNum)}
                    className={`p-2.5 text-left rounded-lg border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                        : 'bg-white text-[#3F3F46] border-[#D6D1C7] hover:bg-[#F3F1EC]'
                    }`}
                  >
                    <span className="font-mono font-semibold block">0{codeNum}</span>
                    <span className="block truncate mt-0.5">{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Code (01-05) */}
          <div className="space-y-3 pt-2 border-t border-[#F3F1EC]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#18181B]">
                Payment Mode Code (01–05)
              </p>
              <span className="text-xs font-mono font-semibold text-[#1B4D3E] tabular-nums">
                Total: {formatINR(pricing.totalAmount, true)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PAYMENT_CODE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    setPaymentCode(opt.code);
                    setFormError('');
                  }}
                  className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-left tabular-nums ${
                    paymentCode === opt.code
                      ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                      : 'bg-white text-[#52525B] border-[#D6D1C7] hover:text-[#18181B]'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            {paymentCode === '01' && (
              <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl flex flex-col sm:flex-row items-center gap-4">
                <div className="p-2 bg-white border border-[#E5E1D8] rounded-lg shrink-0">
                  <QRCodeSVG value={upiQrPayload} size={96} level="M" />
                </div>
                <div className="flex-1 w-full space-y-2 text-xs">
                  <p className="text-[#18181B] font-medium tabular-nums">
                    UPI Phone Number: <span className="font-mono">{MERCHANT_UPI_PHONE}</span> ·{' '}
                    <span className="font-mono">{MERCHANT_UPI_ID}</span>
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={16}
                    value={paymentDigits}
                    onFocus={() => setActiveKeypadField('paymentDigits')}
                    onChange={(e) =>
                      setPaymentDigits(e.target.value.replace(/\D/g, '').slice(0, 16))
                    }
                    placeholder="Optional 12-digit UTR number (e.g., 434618920412)"
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#D6D1C7] rounded-lg"
                  />
                </div>
              </div>
            )}

            {paymentCode === '02' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={paymentDigits}
                  onFocus={() => setActiveKeypadField('paymentDigits')}
                  onChange={(e) =>
                    setPaymentDigits(e.target.value.replace(/\D/g, '').slice(0, 16))
                  }
                  placeholder="Card last 4–16 digits (e.g., 4821)"
                  className="px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#D6D1C7] rounded-lg"
                />
                <input
                  type="text"
                  maxLength={5}
                  value={cardExpiryDigits}
                  onChange={(e) => setCardExpiryDigits(e.target.value)}
                  placeholder="MM/YY (e.g., 08/29)"
                  className="px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#D6D1C7] rounded-lg"
                />
              </div>
            )}

            {paymentCode === '03' && (
              <div className="grid grid-cols-4 gap-2">
                {[
                  { code: '01' as const, label: '01 · SBI' },
                  { code: '02' as const, label: '02 · HDFC' },
                  { code: '03' as const, label: '03 · ICICI' },
                  { code: '04' as const, label: '04 · Axis' },
                ].map((bank) => (
                  <button
                    key={bank.code}
                    type="button"
                    onClick={() => setBankCode(bank.code)}
                    className={`py-2 px-2 text-xs font-mono rounded-lg border cursor-pointer ${
                      bankCode === bank.code
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-white text-[#52525B] border-[#D6D1C7]'
                    }`}
                  >
                    {bank.label}
                  </button>
                ))}
              </div>
            )}

            {(paymentCode === '04' || paymentCode === '05') && (
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={paymentDigits}
                onFocus={() => setActiveKeypadField('paymentDigits')}
                onChange={(e) =>
                  setPaymentDigits(e.target.value.replace(/\D/g, '').slice(0, 16))
                }
                placeholder={
                  paymentCode === '04'
                    ? 'Corporate numeric card / GST ID digits'
                    : 'Optional NEFT / IMPS reference digits'
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#D6D1C7] rounded-lg"
              />
            )}
          </div>

          {/* 18+ & Non-Sexual Agreement + Price Line */}
          <label className="flex items-start gap-2.5 text-xs text-[#3F3F46] p-3 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={consentPublicChecked}
              onChange={(e) => setConsentPublicChecked(e.target.checked)}
              className="mt-0.5 accent-[#1B4D3E]"
            />
            <span>
              I confirm <strong>18+ age</strong>, verified <strong>public hotel lobby/dining only</strong>{' '}
              (#{selectedHotelEntry?.code || '101'}), and <strong>strictly non-sexual</strong>{' '}
              companionship.
            </span>
          </label>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-[#52525B] tabular-nums">
              Base {formatINR(pricing.subtotal)} + 10% Safety ({formatINR(pricing.platformSafetyFee, true)}) +
              8% Tax ({formatINR(pricing.taxAmount, true)}) ={' '}
              <strong className="text-[#18181B] text-sm">
                {formatINR(pricing.totalAmount, true)}
              </strong>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap cursor-pointer"
            >
              Generate Booking Number
            </button>
          </div>
        </form>

        {/* Right: Clickable Companion & Public Hotel Code Directory */}
        <div className="lg:col-span-5 space-y-6">
          {/* Companion Number Index (01 - 08) */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-2.5">
              <h3 className="font-display text-lg font-semibold text-[#18181B]">
                02. Companion Code List
              </h3>
              <span className="text-xs font-mono text-[#52525B] tabular-nums">
                01–{String(verifiedCompanions.length).padStart(2, '0')}
              </span>
            </div>
            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
              {verifiedCompanions.map(({ code, companion }) => {
                const selected = companionCodeInput.padStart(2, '0') === code;
                return (
                  <button
                    key={companion.id}
                    type="button"
                    onClick={() => setCompanionCodeInput(code)}
                    className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1B4D3E] bg-[#F3F1EC]'
                        : 'border-[#E5E1D8] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#18181B] truncate">
                        <span className="font-mono text-[#1B4D3E] mr-2">#{code}</span>
                        {companion.name}
                      </p>
                      <p className="text-[11px] text-[#52525B] truncate">
                        {companion.city} · {companion.languages.join('/')}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#18181B] tabular-nums shrink-0">
                      {formatINR(companion.hourlyRate)}/hr
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hotel Number Index (101 - 142) */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F1EC] pb-2.5">
              <h3 className="font-display text-lg font-semibold text-[#18181B]">
                03. Hotel Code List ({filteredDirectoryHotels.length})
              </h3>
              <div className="flex items-center gap-1 p-0.5 bg-[#F3F1EC] border border-[#E5E1D8] rounded-lg">
                {(['All', 'Bhubaneswar', 'Puri', 'Cuttack'] as const).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setHotelCityFilter(city)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                      hotelCityFilter === city
                        ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {city === 'Bhubaneswar' ? 'BBSR' : city}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
              {filteredDirectoryHotels.map(({ code, hotel }) => {
                const selected = hotelCodeInput === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setHotelCodeInput(code)}
                    className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1B4D3E] bg-[#F3F1EC]'
                        : 'border-[#E5E1D8] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#18181B] truncate">
                        <span className="font-mono text-[#1B4D3E] mr-2">#{code}</span>
                        {hotel.hotelName}
                      </p>
                      <p className="text-[11px] text-[#52525B] truncate">
                        {hotel.city} · {hotel.locality}
                      </p>
                      {hotel.contactPhone && (
                        <p className="text-[11px] font-mono text-[#1B4D3E] tabular-nums truncate">
                          {hotel.contactPhone}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-[#52525B] tabular-nums shrink-0">
                      {hotel.priceTier === 'Luxury' ? '5-Star' : 'Normal'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Numeric Booking Lookup & PIN Check-In Ledger */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#F3F1EC] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#18181B]">
              04. Find &amp; Check In by Number
            </h2>
            <p className="text-xs text-[#52525B] mt-0.5">
              Search any booking by invoice digits (e.g., 4812), mobile number (e.g., 98610),
              hotel/companion code, or 4-digit Handshake PIN.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                inputMode="numeric"
                value={numberLookup}
                onChange={(e) => setNumberLookup(e.target.value.replace(/[^0-9+\-\s]/g, ''))}
                placeholder="Enter booking # or +91 phone..."
                aria-label="Search bookings by number"
                className="pl-9 pr-3 py-2 text-xs sm:text-sm font-mono tabular-nums bg-white border border-[#D6D1C7] rounded-lg w-60"
              />
            </div>

            {numberLookup && (
              <button
                type="button"
                onClick={() => setNumberLookup('')}
                className="px-3 py-2 text-xs font-medium text-[#52525B] bg-[#F3F1EC] rounded-lg hover:text-[#18181B] cursor-pointer"
              >
                Clear
              </button>
            )}

            <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] border border-[#E5E1D8] rounded-lg">
              {(['all', 'active', 'past'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-white text-[#18181B] border border-[#E5E1D8]'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'active' ? 'Active' : 'Past'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {editPhoneSuccess && (
          <div className="p-3 bg-[#F3F1EC] border border-[#D6D1C7] rounded-xl text-xs text-[#1B4D3E] flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">{editPhoneSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => setEditPhoneSuccess('')}
              className="text-[11px] font-medium hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {filteredBookings.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#18181B]">
              No booking numbers matched &ldquo;{numberLookup}&rdquo;
            </p>
            <p className="text-xs text-[#52525B]">
              Try entering the last 4 digits of an invoice (e.g., 4812) or emergency phone number
              digits (e.g., 98610).
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E1D8] text-[#52525B] font-medium">
                  <th className="py-3 pr-3">#</th>
                  <th className="py-3 pr-4">Booking No.</th>
                  <th className="py-3 pr-4">Mobile Number</th>
                  <th className="py-3 pr-4">Codes &amp; Venue</th>
                  <th className="py-3 pr-4">Date &amp; Hrs</th>
                  <th className="py-3 pr-4">PIN</th>
                  <th className="py-3 pr-4 text-right">Amount</th>
                  <th className="py-3 text-right">Numeric Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F1EC]">
                {filteredBookings.map((booking, index) => {
                  const pin = getLobbyHandshakeCode(booking.invoiceNumber);
                  return (
                    <tr key={booking.id} className="hover:bg-[#FAF9F6] transition-colors align-top">
                      <td className="py-3.5 pr-3 font-mono text-[#71717A] tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <p className="font-mono font-semibold text-[#18181B] tabular-nums">
                          {booking.invoiceNumber}
                        </p>
                        <p className="text-[11px] text-[#1B4D3E]">
                          {booking.status === 'confirmed'
                            ? 'Confirmed'
                            : booking.status === 'checked_in'
                              ? 'Checked In'
                              : booking.status === 'completed'
                                ? 'Completed'
                                : booking.status === 'cancelled'
                                  ? 'Cancelled'
                                  : 'Disputed'}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-mono tabular-nums whitespace-nowrap text-[#18181B]">
                        {editingBookingId === booking.id ? (
                          <div className="space-y-1.5 min-w-[205px]">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-[#52525B] w-8">Mob</span>
                              <input
                                type="tel"
                                inputMode="numeric"
                                maxLength={10}
                                value={editClientDigits}
                                onChange={(e) =>
                                  setEditClientDigits(e.target.value.replace(/\D/g, '').slice(0, 10))
                                }
                                placeholder="10-digit mobile"
                                aria-label={`Edit mobile number for ${booking.invoiceNumber}`}
                                className="flex-1 px-2 py-1 text-xs font-mono bg-white border border-[#1B4D3E] rounded"
                              />
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-[#52525B] w-8">SOS</span>
                              <input
                                type="tel"
                                inputMode="numeric"
                                maxLength={10}
                                value={editSosDigits}
                                onChange={(e) =>
                                  setEditSosDigits(e.target.value.replace(/\D/g, '').slice(0, 10))
                                }
                                placeholder="10-digit SOS"
                                aria-label={`Edit SOS number for ${booking.invoiceNumber}`}
                                className="flex-1 px-2 py-1 text-xs font-mono bg-white border border-[#D6D1C7] rounded"
                              />
                            </div>
                            {editPhoneError && (
                              <p className="text-[10px] text-[#B91C1C] whitespace-normal">
                                {editPhoneError}
                              </p>
                            )}
                            <div className="flex items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                onClick={() => saveEditBookingNumbers(booking)}
                                className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#1B4D3E] rounded hover:bg-[#143B2F] cursor-pointer"
                              >
                                Save Number
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBookingId(null);
                                  setEditPhoneError('');
                                }}
                                className="px-2 py-1 text-[11px] text-[#52525B] hover:text-[#18181B] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <p>{booking.clientPhone || booking.emergencyContactPhone}</p>
                            <p className="text-[11px] text-[#71717A]">
                              SOS: {booking.emergencyContactPhone}
                            </p>
                            {booking.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => startEditBookingNumbers(booking)}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-sans font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                Change Number
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 max-w-[240px]">
                        <p className="font-medium text-[#18181B] truncate">
                          {booking.companionCode ? `#${booking.companionCode} ` : ''}
                          {booking.companionName}
                        </p>
                        <p className="text-[11px] text-[#52525B] truncate">
                          {booking.hotelCode ? `#${booking.hotelCode} ` : ''}
                          {booking.publicVenueName}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-mono tabular-nums whitespace-nowrap text-[#3F3F46]">
                        <p>{booking.date}</p>
                        <p className="text-[11px] text-[#71717A]">
                          {booking.startTime} · {booking.durationHours}h
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-mono font-semibold text-[#1B4D3E] tabular-nums whitespace-nowrap">
                        {pin}
                      </td>
                      <td className="py-3.5 pr-4 font-mono font-semibold text-[#18181B] text-right tabular-nums whitespace-nowrap">
                        {formatINR(booking.totalAmount, true)}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1.5">
                          {booking.status === 'confirmed' && (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                value={pinEntryMap[booking.id] || ''}
                                onChange={(e) =>
                                  setPinEntryMap((prev) => ({
                                    ...prev,
                                    [booking.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                                  }))
                                }
                                placeholder={`PIN ${pin}`}
                                aria-label={`Enter 4-digit PIN for ${booking.invoiceNumber}`}
                                className="w-20 px-2 py-1 text-[11px] font-mono tabular-nums bg-white border border-[#D6D1C7] rounded"
                              />
                              <button
                                type="button"
                                onClick={() => handlePinCheckIn(booking)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#1B4D3E] rounded hover:bg-[#143B2F] cursor-pointer"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                Verify PIN
                              </button>
                            </div>
                          )}
                          {pinErrorMap[booking.id] && (
                            <p className="text-[10px] text-[#B91C1C]">
                              {pinErrorMap[booking.id]}
                            </p>
                          )}
                          <div className="flex items-center gap-3">
                            {booking.status !== 'cancelled' && editingBookingId !== booking.id && (
                              <button
                                type="button"
                                onClick={() => startEditBookingNumbers(booking)}
                                className="text-[11px] font-medium text-[#18181B] hover:text-[#1B4D3E] hover:underline cursor-pointer"
                              >
                                Change Number
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => downloadNumericReceipt(booking)}
                              className="text-[11px] font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                            >
                              Receipt
                            </button>
                            {booking.status === 'confirmed' && (
                              <button
                                type="button"
                                onClick={() => onCancelBooking(booking.id)}
                                className="text-[11px] text-[#52525B] hover:text-[#B91C1C] hover:underline cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
