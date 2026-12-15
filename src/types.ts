export type AppView =
  | 'directory'
  | 'locations'
  | 'payments'
  | 'number-booking'
  | 'bookings'
  | 'safety'
  | 'legal'
  | 'admin';

export type EventCategory =
  | 'Networking & Conferences'
  | 'City Guide & Museums'
  | 'Cultural & Theater'
  | 'Public Dinners & Galas';

export type VerificationStatus = 'verified' | 'pending_kyc' | 'suspended';

export interface Companion {
  id: string;
  name: string;
  title: string;
  city: string;
  neighborhood: string;
  languages: string[];
  eventTypes: EventCategory[];
  interests: string[];
  hourlyRate: number;
  minHours: number;
  availability: string;
  bio: string;
  publicVenues: string[];
  verificationStatus: VerificationStatus;
  kycDetails: {
    govIdVerified: boolean;
    backgroundCheckCleared: boolean;
    safetyTrainingCompleted: string;
    ageVerified18Plus: boolean;
  };
  imageUrl?: string;
  initials: string;
  completedSessions: number;
  avgReplyMinutes: number;
  onTimeRate: number;
}

export type BookingStatus =
  | 'confirmed'
  | 'checked_in'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export interface Booking {
  id: string;
  invoiceNumber: string;
  companionId: string;
  companionName: string;
  companionImageUrl?: string;
  venueImageUrl?: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  companionCode?: string;
  hotelCode?: string;
  clientAgeConfirmed: boolean;
  eventType: EventCategory;
  publicVenueName: string;
  publicVenueAddress: string;
  date: string;
  startTime: string;
  durationHours: number;
  hourlyRate: number;
  platformSafetyFee: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod:
    | 'UPI Instant (GPay / PhonePe / Paytm)'
    | 'Debit / Credit Card (RuPay / Visa / Mastercard)'
    | 'NetBanking (SBI / HDFC / ICICI / Axis)'
    | 'Corporate Card (On-Platform)'
    | 'Personal Credit Card (On-Platform)'
    | 'UPI / NEFT Bank Invoice';
  paymentReference?: string;
  fraudCheckStatus: 'Cleared' | 'Review Requested';
  status: BookingStatus;
  safetyCheckInAt?: string;
  lastWellnessCheckAt?: string;
  sosTriggeredAt?: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  consentChecklistAccepted: boolean;
  notes?: string;
  createdAt: string;
}

export type ReportCategory =
  | 'Prohibited Sexual Solicitation'
  | 'Off-Platform Payment Request'
  | 'Private Location Request'
  | 'Harassment or Disrespect'
  | 'Profile Inaccuracy';

export interface ModerationReport {
  id: string;
  targetCompanionId: string;
  targetCompanionName: string;
  reporterName: string;
  category: ReportCategory;
  description: string;
  severity: 'high' | 'medium' | 'low';
  status: 'open' | 'investigating' | 'resolved_suspended' | 'dismissed';
  createdAt: string;
  resolutionNote?: string;
}

export type ComplianceActionType =
  | 'AGE_VERIFIED'
  | 'KYC_VERIFIED'
  | 'BOOKING_CONSENT'
  | 'SAFETY_CHECKIN'
  | 'SOS_ESCALATION'
  | 'REPORT_FILED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_REINSTATED'
  | 'ACCOUNT_BLOCKED'
  | 'INVOICE_ISSUED'
  | 'DISPUTE_REFUNDED';

export interface ComplianceLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actionType: ComplianceActionType;
  target: string;
  summary: string;
}

export interface SafetySettings {
  age18Verified: boolean;
  verifiedUserName: string;
  verifiedUserEmail: string;
  verifiedAt?: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  safetyPin?: string;
  shareUpdatesWithEmergencyContact?: boolean;
  blockedCompanionIds: string[];
}

export interface HotelReview {
  id: string;
  hotelName: string;
  city: 'Bhubaneswar' | 'Puri' | 'Cuttack';
  publicArea: string;
  rating: number;
  reviewerName: string;
  eventType: EventCategory;
  date: string;
  comment: string;
  safetyVerified: boolean;
}

export interface PaymentPreferences {
  preferredMethod: Booking['paymentMethod'];
  upiApp: 'PhonePe' | 'Paytm' | 'Google Pay' | 'BHIM UPI';
  upiId: string;
  upiMobile?: string;
  cardNetwork: 'RuPay' | 'Visa' | 'Mastercard';
  cardLast4: string;
  cardExpiry: string;
  netBankName: string;
  corporateGstin: string;
}
