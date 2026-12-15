import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Landmark,
  Lock,
  Phone,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Booking, PaymentPreferences } from '../types';
import {
  DEFAULT_PAYMENT_PREFERENCES,
  formatINR,
  isValidIndianPhone,
  MERCHANT_UPI_ID,
  MERCHANT_UPI_PHONE,
} from '../data/seedData';

interface PaymentsViewProps {
  paymentPreferences: PaymentPreferences;
  bookings: Booking[];
  onUpdatePaymentPreferences: (updates: PaymentPreferences) => void;
  onStartBooking: () => void;
  onNavigateBookings: () => void;
}

const PAYMENT_CHANNELS: {
  number: string;
  id: Booking['paymentMethod'];
  shortLabel: string;
  tagline: string;
  settlementTime: string;
  txnLimit: string;
  feeNote: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    number: '01',
    id: 'UPI Instant (GPay / PhonePe / Paytm)',
    shortLabel: 'UPI QR & VPA',
    tagline: 'Instant NPCI QR scan, mobile number, or VPA collect via PhonePe, Paytm, GPay, or BHIM',
    settlementTime: 'Instant (< 5 sec)',
    txnLimit: 'Up to ₹1,00,000 / txn',
    feeNote: '0% UPI surcharge',
    icon: Smartphone,
  },
  {
    number: '02',
    id: 'Debit / Credit Card (RuPay / Visa / Mastercard)',
    shortLabel: 'RuPay / Cards',
    tagline: '3D-Secure RBI-tokenized Indian debit & credit cards',
    settlementTime: 'Instant Auth (2–4 sec)',
    txnLimit: 'Up to ₹2,50,000 / txn',
    feeNote: 'Masked 4-digit receipts',
    icon: CreditCard,
  },
  {
    number: '03',
    id: 'NetBanking (SBI / HDFC / ICICI / Axis)',
    shortLabel: 'NetBanking',
    tagline: 'Direct bank portal login across 6 major Indian scheduled banks',
    settlementTime: 'Instant Confirmation',
    txnLimit: 'Up to ₹5,00,000 / txn',
    feeNote: 'Bank-authenticated',
    icon: Landmark,
  },
  {
    number: '04',
    id: 'Corporate Card (On-Platform)',
    shortLabel: 'Corporate GST',
    tagline: 'Company-issued cards for conferences & executive guest hospitality',
    settlementTime: 'Instant + GST PDF',
    txnLimit: 'Up to ₹5,00,000 / txn',
    feeNote: '15-char GSTIN ready',
    icon: Building2,
  },
  {
    number: '05',
    id: 'UPI / NEFT Bank Invoice',
    shortLabel: 'NEFT / IMPS',
    tagline: 'Traceable RTGS, NEFT, or IMPS settlement for multi-day bookings',
    settlementTime: 'IMPS 10s / NEFT 30m',
    txnLimit: 'No upper cap (RTGS ₹2L+)',
    feeNote: '12–22 char UTR tracked',
    icon: FileText,
  },
];

const SUPPORTED_BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Canara Bank',
];

const SUPPORT_NUMBERS = [
  {
    key: 'upi-phone' as const,
    label: 'Merchant PhonePe / Paytm / GPay Number',
    number: MERCHANT_UPI_PHONE,
    hours: '24x7 Instant UPI Transfers · Bhubaneswar Escrow',
  },
  {
    key: 'billing-desk' as const,
    label: 'Bhubaneswar Billing & GST Desk',
    number: '+91 674 254 8810',
    hours: 'Mon–Sat · 09:00 AM to 08:00 PM IST',
  },
  {
    key: 'escrow-helpline' as const,
    label: 'Escrow Refund & Payout Freeze Helpline',
    number: '1800 103 4820',
    hours: 'Toll-Free 24x7 · Instant Dispute Freeze',
  },
  {
    key: 'npci-upi' as const,
    label: 'NPCI / BHIM UPI Dispute Helpline',
    number: '1800 120 1740',
    hours: 'National UPI Settlement & UTR Helpdesk',
  },
];

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  paymentPreferences,
  bookings,
  onUpdatePaymentPreferences,
  onStartBooking,
  onNavigateBookings,
}) => {
  const [draft, setDraft] = useState<PaymentPreferences>(paymentPreferences);
  const [previewRate, setPreviewRate] = useState<number>(2500);
  const [previewHours, setPreviewHours] = useState<number>(2);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const estimator = useMemo(() => {
    const subtotal = previewRate * previewHours;
    const safetyFee = Number((subtotal * 0.1).toFixed(2));
    const taxAmount = Number(((subtotal + safetyFee) * 0.08).toFixed(2));
    const total = Number((subtotal + safetyFee + taxAmount).toFixed(2));
    return { subtotal, safetyFee, taxAmount, total };
  }, [previewRate, previewHours]);

  const upiQrPayload = useMemo(() => {
    const note = `Linden Social ${previewHours}h Booking Preview`;
    return `upi://pay?pa=${MERCHANT_UPI_ID}&pn=Linden%20Social&am=${estimator.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
  }, [estimator.total, previewHours]);

  const billingSummary = useMemo(() => {
    const valid = bookings.filter((b) => b.status !== 'cancelled');
    const settledTotal = valid.reduce((sum, b) => sum + b.totalAmount, 0);
    const upiCount = valid.filter((b) => b.paymentMethod.startsWith('UPI')).length;
    return {
      settledTotal,
      invoiceCount: valid.length,
      upiCount,
    };
  }, [bookings]);

  const handleCopy = (key: string, value: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaveMessage(null);

    if (
      draft.preferredMethod === 'UPI Instant (GPay / PhonePe / Paytm)' &&
      draft.upiId.trim() &&
      !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(draft.upiId.trim())
    ) {
      setFormError('Enter a valid UPI ID (e.g., ankit.das@okicici or 9861044192@ybl).');
      return;
    }

    if (
      draft.preferredMethod === 'UPI Instant (GPay / PhonePe / Paytm)' &&
      draft.upiMobile?.trim() &&
      !isValidIndianPhone(draft.upiMobile.trim())
    ) {
      setFormError('Enter a valid 10-digit Indian mobile number for UPI (e.g., +91 98610 44192).');
      return;
    }

    if (draft.preferredMethod === 'Debit / Credit Card (RuPay / Visa / Mastercard)') {
      const cleanedDigits = draft.cardLast4.replace(/\D/g, '');
      if (cleanedDigits && cleanedDigits.length !== 4) {
        setFormError('Enter exactly the last 4 digits of your card (or leave blank).');
        return;
      }
      if (draft.cardExpiry.trim() && !/^\d{2}\/\d{2}$/.test(draft.cardExpiry.trim())) {
        setFormError('Card expiry must use MM/YY format (e.g., 08/29).');
        return;
      }
    }

    const normalized: PaymentPreferences = {
      ...draft,
      upiId: draft.upiId.trim(),
      upiMobile: (draft.upiMobile || '').trim(),
      cardLast4: draft.cardLast4.replace(/\D/g, '').slice(-4),
      cardExpiry: draft.cardExpiry.trim(),
      corporateGstin: draft.corporateGstin.trim().toUpperCase(),
    };

    setDraft(normalized);
    onUpdatePaymentPreferences(normalized);
    setSaveMessage(
      `Saved "${normalized.preferredMethod}" as your default checkout mode for upcoming bookings.`,
    );
  };

  const handleResetDefaults = () => {
    setDraft(DEFAULT_PAYMENT_PREFERENCES);
    onUpdatePaymentPreferences(DEFAULT_PAYMENT_PREFERENCES);
    setFormError(null);
    setSaveMessage('Payment preferences reset to UPI Instant (PhonePe QR).');
  };

  const activeChannelMeta =
    PAYMENT_CHANNELS.find((c) => c.id === draft.preferredMethod) || PAYMENT_CHANNELS[0];

  const savedChannelMeta =
    PAYMENT_CHANNELS.find((c) => c.id === paymentPreferences.preferredMethod) ||
    PAYMENT_CHANNELS[0];

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-12 space-y-8">
      {/* Page Header */}
      <div className="border-b border-[#E5E1D8] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#1B4D3E]">
            Traceable INR Settlement · Bhubaneswar, Puri &amp; Cuttack
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#18181B] tracking-tight mt-1">
            Payment Modes &amp; Escrow Billing
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Configure your preferred on-platform payment channel, preview live UPI QR session totals,
            and access direct UPI payment and billing helpline numbers. All sessions are 100%
            cashless and invoiced in INR.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartBooking}
          className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Book with Saved Mode
        </button>
      </div>

      {/* 4-Column Financial & Policy Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Default Checkout Mode</p>
          <p className="mt-1 text-lg font-semibold text-[#18181B] truncate tabular-nums">
            {savedChannelMeta.number}. {savedChannelMeta.shortLabel}
          </p>
          <p className="mt-1 text-xs text-[#1B4D3E] truncate tabular-nums">
            {paymentPreferences.preferredMethod === 'UPI Instant (GPay / PhonePe / Paytm)'
              ? `${paymentPreferences.upiApp} · ${paymentPreferences.upiId || paymentPreferences.upiMobile || 'QR Ready'}`
              : paymentPreferences.preferredMethod === 'Debit / Credit Card (RuPay / Visa / Mastercard)'
                ? `${paymentPreferences.cardNetwork}${paymentPreferences.cardLast4 ? ` •••• ${paymentPreferences.cardLast4}` : ''}`
                : paymentPreferences.preferredMethod === 'NetBanking (SBI / HDFC / ICICI / Axis)'
                  ? paymentPreferences.netBankName
                  : savedChannelMeta.feeNote}
          </p>
        </div>

        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Supported Payment Modes</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">5</p>
          <p className="mt-1 text-xs text-[#52525B] tabular-nums">0% UPI fee · 10% safety · 8% GST</p>
        </div>

        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Settled Platform Spend</p>
          <p className="mt-1 text-2xl font-semibold text-[#18181B] tabular-nums">
            {formatINR(billingSummary.settledTotal, true)}
          </p>
          <p className="mt-1 text-xs text-[#52525B] tabular-nums">
            {billingSummary.invoiceCount} invoices · {billingSummary.upiCount} via UPI
          </p>
        </div>

        <div className="p-5 bg-white border border-[#E5E1D8] rounded-xl">
          <p className="text-xs text-[#52525B]">Escrow &amp; Refund Window</p>
          <p className="mt-1 text-2xl font-semibold text-[#1B4D3E] tabular-nums">100%</p>
          <p className="mt-1 text-xs text-[#52525B] tabular-nums">&ge;24h notice (50% 12–24h)</p>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Mode Selector + Configuration + Live UPI QR Calculator */}
        <form
          onSubmit={handleSavePreferences}
          className="lg:col-span-7 bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-6"
        >
          <div>
            <h2 className="font-display text-xl font-semibold text-[#18181B]">
              Choose &amp; Configure Payment Mode (01–05)
            </h2>
            <p className="text-xs text-[#52525B] mt-1">
              Select a channel below to customize your preferences and automatically pre-fill Step 3
              during companion checkout.
            </p>
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#B91C1C] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {saveMessage && (
            <div className="p-3.5 rounded-xl bg-[#F3F1EC] border border-[#1B4D3E]/40 text-xs text-[#1B4D3E] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{saveMessage}</span>
            </div>
          )}

          {/* Channel Selector List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PAYMENT_CHANNELS.map((channel) => {
              const Icon = channel.icon;
              const isSelected = draft.preferredMethod === channel.id;
              return (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, preferredMethod: channel.id }));
                    setFormError(null);
                    setSaveMessage(null);
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'border-[#1B4D3E] bg-[#F3F1EC]/75'
                      : 'border-[#E5E1D8] bg-white hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#18181B] tabular-nums">
                      <Icon className="w-4 h-4 text-[#1B4D3E] shrink-0" />
                      {channel.number}. {channel.shortLabel}
                    </span>
                    <span className="text-[11px] font-medium text-[#1B4D3E] tabular-nums">
                      {channel.settlementTime}
                    </span>
                  </div>
                  <p className="text-xs text-[#52525B] leading-snug">{channel.tagline}</p>
                  <p className="text-[11px] text-[#71717A] tabular-nums">
                    {channel.txnLimit} · {channel.feeNote}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Channel-Specific Configuration & Live Tools */}
          <div className="p-5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E1D8] pb-3">
              <div>
                <p className="text-sm font-semibold text-[#18181B] tabular-nums">
                  {activeChannelMeta.number}. {activeChannelMeta.id}
                </p>
                <p className="text-xs text-[#52525B] tabular-nums">
                  {activeChannelMeta.txnLimit} · {activeChannelMeta.feeNote}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4D3E]">
                <Lock className="w-3.5 h-3.5" />
                On-Platform Escrow
              </span>
            </div>

            {draft.preferredMethod === 'UPI Instant (GPay / PhonePe / Paytm)' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#18181B]">
                    Preferred UPI App
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {(['PhonePe', 'Paytm', 'Google Pay', 'BHIM UPI'] as const).map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, upiApp: app }))}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          draft.upiApp === app
                            ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                            : 'bg-white text-[#52525B] border-[#D6D1C7] hover:text-[#18181B]'
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                      Saved UPI ID / VPA (Optional)
                    </label>
                    <input
                      type="text"
                      value={draft.upiId}
                      onChange={(e) => setDraft((prev) => ({ ...prev, upiId: e.target.value }))}
                      placeholder="e.g., ankit.das@okicici or 9861044192@ybl"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                      Saved UPI Mobile Number (+91)
                    </label>
                    <input
                      type="tel"
                      value={draft.upiMobile || ''}
                      onChange={(e) => setDraft((prev) => ({ ...prev, upiMobile: e.target.value }))}
                      placeholder="e.g., +91 98610 44192"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                {/* Live Interactive UPI QR Preview & Fee Estimator */}
                <div className="p-4 bg-white border border-[#E5E1D8] rounded-xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#18181B] flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-[#1B4D3E]" />
                      Live NPCI UPI QR &amp; Session Fee Preview
                    </p>
                    <span className="text-[11px] text-[#52525B] tabular-nums">
                      Dynamic {draft.upiApp} Payload
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#52525B] mb-1">
                        Companion Hourly Rate
                      </label>
                      <select
                        value={previewRate}
                        onChange={(e) => setPreviewRate(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                      >
                        <option value={2000}>₹2,000 / hr</option>
                        <option value={2500}>₹2,500 / hr</option>
                        <option value={3000}>₹3,000 / hr</option>
                        <option value={3500}>₹3,500 / hr</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#52525B] mb-1">
                        Session Duration
                      </label>
                      <select
                        value={previewHours}
                        onChange={(e) => setPreviewHours(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                      >
                        {[2, 3, 4, 5, 6].map((h) => (
                          <option key={h} value={h}>
                            {h} hours
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-5 pt-2">
                    <div className="p-3 bg-white border border-[#E5E1D8] rounded-xl shrink-0">
                      <QRCodeSVG
                        value={upiQrPayload}
                        size={140}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#18181B"
                      />
                    </div>

                    <div className="flex-1 w-full space-y-2.5 text-xs">
                      <div className="space-y-1 text-[#52525B] tabular-nums">
                        <div className="flex justify-between">
                          <span>Session Fee ({previewHours}h &times; {formatINR(previewRate)})</span>
                          <span>{formatINR(estimator.subtotal, true)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Safety &amp; KYC Fee (10%)</span>
                          <span>{formatINR(estimator.safetyFee, true)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>GST &amp; Processing (8%)</span>
                          <span>{formatINR(estimator.taxAmount, true)}</span>
                        </div>
                        <div className="flex justify-between pt-1.5 border-t border-[#E5E1D8] font-semibold text-[#18181B] text-sm">
                          <span>QR Payable Total</span>
                          <span className="text-[#1B4D3E]">{formatINR(estimator.total, true)}</span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FAF9F6] border border-[#E5E1D8] rounded-lg">
                          <span className="font-mono text-[11px] text-[#18181B]">
                            {MERCHANT_UPI_ID}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('upi', MERCHANT_UPI_ID)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedKey === 'upi' ? 'Copied' : 'Copy UPI ID'}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FAF9F6] border border-[#E5E1D8] rounded-lg">
                          <span className="font-mono text-[11px] text-[#18181B] tabular-nums">
                            PhonePe / Paytm: {MERCHANT_UPI_PHONE}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('upi-phone-box', MERCHANT_UPI_PHONE)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4D3E] hover:underline cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedKey === 'upi-phone-box' ? 'Copied' : 'Copy Number'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {draft.preferredMethod === 'Debit / Credit Card (RuPay / Visa / Mastercard)' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Card Network
                  </label>
                  <select
                    value={draft.cardNetwork}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        cardNetwork: e.target.value as PaymentPreferences['cardNetwork'],
                      }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                  >
                    <option value="RuPay">RuPay</option>
                    <option value="Visa">Visa</option>
                    <option value="Mastercard">Mastercard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Saved Card Last 4 Digits
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={draft.cardLast4}
                    onChange={(e) => setDraft((prev) => ({ ...prev, cardLast4: e.target.value }))}
                    placeholder="4821"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#18181B] mb-1.5">
                    Expiry (MM/YY)
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={draft.cardExpiry}
                    onChange={(e) => setDraft((prev) => ({ ...prev, cardExpiry: e.target.value }))}
                    placeholder="08/29"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg tabular-nums"
                  />
                </div>
                <p className="sm:col-span-3 text-xs text-[#52525B]">
                  Linden Social never stores full PAN numbers or CVVs. 3D-Secure OTP verification is
                  performed during booking authorization.
                </p>
              </div>
            )}

            {draft.preferredMethod === 'NetBanking (SBI / HDFC / ICICI / Axis)' && (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-[#18181B]">
                  Preferred Indian Bank Portal
                </label>
                <select
                  value={draft.netBankName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, netBankName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                >
                  {SUPPORTED_BANKS.map((bank) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#52525B]">
                  Instant redirect authentication via NPCI / bank netbanking gateway with immediate
                  escrow receipt generation.
                </p>
              </div>
            )}

            {draft.preferredMethod === 'Corporate Card (On-Platform)' && (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-[#18181B]">
                  Company Name or 15-Character GSTIN (Auto-filled on Invoices)
                </label>
                <input
                  type="text"
                  value={draft.corporateGstin}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, corporateGstin: e.target.value }))
                  }
                  placeholder="e.g., 21AABCU9603R1ZM · Kalinga Hospitality Pvt Ltd"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D6D1C7] rounded-lg"
                />
                <p className="text-xs text-[#52525B]">
                  Suitable for Bhubaneswar IT conventions, diplomatic hospitality, and corporate dining
                  events requiring itemized tax receipts.
                </p>
              </div>
            )}

            {draft.preferredMethod === 'UPI / NEFT Bank Invoice' && (
              <div className="space-y-3 text-xs">
                <p className="text-[#52525B]">
                  For institutional or multi-day cultural itinerary bookings, transfer funds via
                  IMPS / NEFT / RTGS into the verified Linden Social Escrow account and log your
                  UTR at checkout:
                </p>
                <div className="p-3.5 bg-white border border-[#E5E1D8] rounded-xl space-y-2 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52525B]">Beneficiary</span>
                    <span className="font-medium text-[#18181B]">
                      Linden Social Escrow Services Pvt. Ltd.
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52525B]">Escrow Account No.</span>
                    <span className="inline-flex items-center gap-2 font-mono text-[#18181B]">
                      50200084910214
                      <button
                        type="button"
                        onClick={() => handleCopy('acct', '50200084910214')}
                        className="text-[#1B4D3E] hover:underline cursor-pointer"
                      >
                        {copiedKey === 'acct' ? 'Copied' : 'Copy'}
                      </button>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52525B]">IFSC Code (HDFC Bhubaneswar)</span>
                    <span className="inline-flex items-center gap-2 font-mono text-[#18181B]">
                      HDFC0000240
                      <button
                        type="button"
                        onClick={() => handleCopy('ifsc', 'HDFC0000240')}
                        className="text-[#1B4D3E] hover:underline cursor-pointer"
                      >
                        {copiedKey === 'ifsc' ? 'Copied' : 'Copy'}
                      </button>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#52525B] bg-[#F3F1EC] border border-[#E5E1D8] rounded-lg hover:text-[#18181B] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg hover:bg-[#143B2F] transition-colors cursor-pointer"
            >
              Save Default Payment Mode
            </button>
          </div>
        </form>

        {/* Right 5 Columns: Payment & Billing Numbers, Escrow Terms & Recent Invoices */}
        <div className="lg:col-span-5 space-y-6">
          {/* Payment & Billing Numbers */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Phone className="w-5 h-5 text-[#1B4D3E] shrink-0" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[#18181B]">
                  UPI &amp; Billing Support Numbers
                </h2>
                <p className="text-xs text-[#52525B]">
                  Direct Odisha merchant UPI &amp; 24x7 escrow dispute lines
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {SUPPORT_NUMBERS.map((item) => (
                <div
                  key={item.key}
                  className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#18181B]">{item.label}</p>
                    <p className="text-sm font-mono font-medium text-[#1B4D3E] tabular-nums mt-0.5">
                      {item.number}
                    </p>
                    <p className="text-[11px] text-[#71717A]">{item.hours}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.key, item.number)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#18181B] bg-white border border-[#D6D1C7] rounded-lg hover:bg-[#F3F1EC] shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedKey === item.key ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Escrow & Fee Numbers */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#1B4D3E] shrink-0" />
              <h2 className="font-display text-lg font-semibold text-[#18181B]">
                Escrow Numbers &amp; Refund Terms
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8]">
                <p className="text-[#52525B]">Safety &amp; KYC Fee</p>
                <p className="text-base font-semibold text-[#18181B] mt-0.5">10%</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8]">
                <p className="text-[#52525B]">GST &amp; Processing</p>
                <p className="text-base font-semibold text-[#18181B] mt-0.5">8%</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8]">
                <p className="text-[#52525B]">Refund (&ge;24h Notice)</p>
                <p className="text-base font-semibold text-[#1B4D3E] mt-0.5">100%</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8]">
                <p className="text-[#52525B]">Refund (12–24h Notice)</p>
                <p className="text-base font-semibold text-[#18181B] mt-0.5">50%</p>
              </div>
            </div>

            <p className="text-xs text-[#3F3F46] leading-relaxed">
              Cash payments and off-platform transfers are strictly prohibited. Any safety alert or
              dispute freezes companion payout immediately for audit.
            </p>
          </div>

          {/* Recent Settled Transactions */}
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#F3F1EC] pb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#18181B]">
                  Recent On-Platform Payments
                </h2>
                <p className="text-xs text-[#52525B]">
                  Traceable receipts issued across your sessions
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateBookings}
                className="text-xs font-medium text-[#1B4D3E] hover:underline whitespace-nowrap cursor-pointer"
              >
                All Invoices
              </button>
            </div>

            {bookings.length === 0 ? (
              <p className="text-xs text-[#52525B] py-4 text-center">
                No payment receipts recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {bookings.slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-[#18181B] truncate">
                        {b.companionName} · {b.publicVenueName}
                      </p>
                      <p className="text-[11px] text-[#52525B] truncate">
                        {b.paymentMethod}
                      </p>
                      <p className="text-[11px] font-mono text-[#71717A] truncate">
                        {b.invoiceNumber}
                        {b.paymentReference ? ` · ${b.paymentReference}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-sm font-semibold text-[#18181B]">
                        {formatINR(b.totalAmount, true)}
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          b.status === 'cancelled'
                            ? 'text-[#71717A]'
                            : b.status === 'disputed'
                              ? 'text-[#B91C1C]'
                              : 'text-[#1B4D3E]'
                        }`}
                      >
                        {b.status === 'cancelled'
                          ? 'Refunded'
                          : b.status === 'disputed'
                            ? 'Frozen'
                            : 'Cleared'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
