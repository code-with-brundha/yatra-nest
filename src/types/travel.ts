export interface StateRecord {
  stateId: string;
  stateName: string;
  stateSlug: string;
  stateDescription: string;
  stateImage: string;
  isActive: boolean;
  isSampleSeed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CityRecord {
  cityId: string;
  cityName: string;
  citySlug: string;
  stateId: string;
  stateName: string;
  description: string;
  isActive: boolean;
  isSampleSeed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DestinationLocation {
  region: string;
  districtOrArea: string;
  nearestHub: string;
}

export interface DestinationRecord {
  destinationId: string;
  destinationName: string;
  slug: string;
  stateId: string;
  stateName: string;
  cityId: string;
  cityName: string;
  shortDescription: string;
  fullDescription: string;
  coverImage: string;
  galleryImages: string[];
  destinationType: string;
  bestTimeToVisit: string;
  recommendedDuration: string;
  highlights: string[];
  activities: string[];
  popularAttractions: string[];
  travelTips: string[];
  location: DestinationLocation;
  isFeatured: boolean;
  isPublished: boolean;
  isSampleSeed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const DESTINATION_TYPES: string[] = [
  'Hill Station',
  'Heritage & Culture',
  'Beach & Coast',
  'Waterfalls & Nature',
  'Wildlife & Forest',
  'Spiritual & Temple',
  'Adventure & Trek',
  'Backwaters',
];

export type DestinationSortOrder = 'name-asc' | 'name-desc' | 'featured-first';

export interface DestinationFilterOptions {
  searchQuery?: string;
  stateId?: string;
  cityId?: string;
  destinationType?: string;
  featuredOnly?: boolean;
  sortOrder?: DestinationSortOrder;
}

// ---------------------------------------------------------------------------
// Phase 4: Dynamic Travel Packages & Package Enquiries
// ---------------------------------------------------------------------------

export type PackageTier = 'standard' | 'premium' | 'luxury';
export type PackagePricingType = 'per_person' | 'per_package';
export type PackageTransportOption = 'shared' | 'private';

export interface PackageDurationOption {
  days: number;
  nights: number;
}

export interface PackagePricing {
  currency: 'INR';
  pricingType: PackagePricingType;
  basePrice: number | null;
  additionalTravellerPrice: number | null;
  childPrice: number | null;
  priceIncludesTaxes: boolean;
}

export interface PackageAccommodation {
  type: PackageTier;
  description: string;
  included: boolean;
}

export interface PackageMeals {
  included: boolean;
  description: string;
}

export interface PackageTransport {
  availableOptions: PackageTransportOption[];
  pickupIncluded: boolean;
  dropIncluded: boolean;
  description: string;
}

export interface PackageSightseeing {
  included: boolean;
  description: string;
  attractions: string[];
}

export interface PackageAvailability {
  isAvailable: boolean;
  availableFrom: string | null;
  availableUntil: string | null;
  availableDates: string[];
  maxTravellers: number;
}

export interface TravelPackageRecord {
  packageId: string;
  packageName: string;
  slug: string;
  destinationId: string;
  destinationName: string;
  destinationSlug: string;
  stateId: string;
  stateName: string;
  tier: PackageTier;
  shortDescription: string;
  fullDescription: string;
  coverImage: string;
  galleryImages: string[];
  durationOptions: PackageDurationOption[];
  pricing: PackagePricing;
  accommodation: PackageAccommodation;
  meals: PackageMeals;
  transport: PackageTransport;
  sightseeing: PackageSightseeing;
  additionalInclusions: string[];
  exclusions: string[];
  travelConditions: string[];
  importantNotes: string;
  availability: PackageAvailability;
  isFeatured: boolean;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PackageSortOrder =
  | 'featured'
  | 'price-asc'
  | 'price-desc'
  | 'duration-asc'
  | 'duration-desc';

export type PackagePriceRange =
  | 'all'
  | 'under-15000'
  | '15000-35000'
  | 'above-35000'
  | 'price-on-request';

export type PackageDurationFilter = 'all' | '1-2' | '3-4' | '5-plus';

export interface PackageFilterOptions {
  searchQuery?: string;
  destinationId?: string;
  stateId?: string;
  tier?: PackageTier | 'all';
  durationBucket?: PackageDurationFilter;
  priceRange?: PackagePriceRange;
  transportType?: PackageTransportOption | 'all';
  featuredOnly?: boolean;
  sortOrder?: PackageSortOrder;
}

export type PackageEnquiryStatus = 'pending' | 'under_review' | 'responded' | 'closed';

export interface PackageEnquiryRecord {
  enquiryId: string;
  referenceCode: string;
  userId: string;
  packageId: string;
  packageName: string;
  packageSlug: string;
  packageTier: PackageTier;
  destinationId: string;
  destinationName: string;
  stateName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  preferredTravelDate: string;
  preferredDuration: string;
  transportPreference: string;
  adultsCount: number;
  childrenCount: number;
  travellersCount: number;
  additionalRequirements: string;
  displayedEstimateSummary: string;
  status: PackageEnquiryStatus;
  adminNotes: string;
  adminResponse: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ---------------------------------------------------------------------------
// Phase 5: Complete Booking Management System
// ---------------------------------------------------------------------------

export type BookingStatus =
  | 'pending'
  | 'under_review'
  | 'proposal_sent'
  | 'awaiting_customer_approval'
  | 'changes_requested'
  | 'confirmed'
  | 'rejected'
  | 'cancellation_requested'
  | 'cancelled'
  | 'expired';

export type CustomerApprovalStatus =
  | 'not_applicable'
  | 'pending'
  | 'approved'
  | 'changes_requested'
  | 'declined'
  | 'expired';

export interface BookingTravellerDetail {
  fullName: string;
  age: number | null;
  notes: string;
}

export interface BookingEmergencyContact {
  name: string;
  phone: string;
  relation: string;
}

export interface BookingInitialEstimate {
  hasPrice: boolean;
  amount: number | null;
  priceIncludesTaxes: boolean;
  summaryText: string;
}

export interface BookingProposalBreakdown {
  accommodationCost: number;
  transportationCost: number;
  mealCost: number;
  sightseeingCost: number;
  activityCost: number;
  additionalCharges: number;
  taxes: number;
  discount: number;
}

export interface BookingProposalRecord {
  version: number;
  breakdown: BookingProposalBreakdown;
  totalAmount: number;
  currency: 'INR';
  inclusions: string[];
  exclusions: string[];
  importantTerms: string;
  expiresAt: string; // YYYY-MM-DD
  expiresAtMs: number;
  messageToCustomer: string;
  sentAtIso: string;
  sentByUid: string;
  customerDecision: 'pending' | 'approved' | 'changes_requested' | 'declined' | 'superseded' | 'expired';
  customerDecisionNote: string;
  decidedAtIso: string | null;
  decidedByUid: string | null;
}

export interface BookingCancellationRequest {
  reason: string;
  additionalComments: string;
  requestedAtIso: string;
  requestedByUid: string;
  adminDecision: 'pending' | 'approved' | 'rejected';
  adminResponse: string;
  cancellationFeeInr: number | null;
  cancellationTerms: string;
  processedAtIso: string | null;
  processedByUid: string | null;
}

export type BookingTimelineEventType =
  | 'booking_submitted'
  | 'under_review'
  | 'proposal_sent'
  | 'proposal_revised'
  | 'changes_requested'
  | 'proposal_approved'
  | 'proposal_declined'
  | 'booking_confirmed'
  | 'booking_rejected'
  | 'cancellation_requested'
  | 'cancellation_approved'
  | 'cancellation_rejected'
  | 'proposal_expired'
  | 'itinerary_updated';

export interface BookingTimelineEvent {
  eventId: string;
  type: BookingTimelineEventType;
  title: string;
  description: string;
  actorRole: 'customer' | 'admin' | 'system';
  timestampIso: string;
}

export interface BookingRecord {
  bookingId: string;
  bookingReference: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  additionalTravellers: BookingTravellerDetail[];
  emergencyContact: BookingEmergencyContact;
  packageId: string;
  packageName: string;
  packageSlug: string;
  packageTier: PackageTier;
  destinationId: string;
  destinationName: string;
  stateName: string;
  departureCity: string;
  travelDate: string;
  returnDate: string;
  duration: string;
  adultsCount: number;
  childrenCount: number;
  travellersCount: number;
  transportPreference: PackageTransportOption;
  accommodationPreference: string;
  specialRequirements: string;
  dietaryPreferences: string;
  accessibilityRequirements: string;
  enquiryId: string | null;
  initialEstimate: BookingInitialEstimate;
  finalQuotedAmount: number | null;
  customerApprovedAmount: number | null;
  currency: 'INR';
  proposalVersion: number;
  activeProposal: BookingProposalRecord | null;
  proposalHistory: BookingProposalRecord[];
  status: BookingStatus;
  customerApprovalStatus: CustomerApprovalStatus;
  customerChangeOrDeclineReason: string;
  cancellationRequest: BookingCancellationRequest | null;
  rejectionReason: string;
  itineraryId: string | null;
  adminNotes: string; // Always '' in public booking doc; private notes live in bookingAdminNotes
  timeline: BookingTimelineEvent[];
  createdAt?: unknown;
  updatedAt?: unknown;
  confirmedAt?: unknown;
  cancelledAt?: unknown;
}

export interface BookingAdminNotesRecord {
  bookingId: string;
  notes: string;
  updatedByUid: string;
  updatedAt?: unknown;
}

export interface ItineraryDayItem {
  dayId: string;
  dayNumber: number;
  date: string;
  title: string;
  description: string;
  location: string;
  activities: string[];
  meals: string;
  transport: string;
  accommodation: string;
  notes: string;
}

export interface BookingItineraryRecord {
  itineraryId: string;
  bookingId: string;
  bookingReference: string;
  userId: string;
  packageName: string;
  destinationName: string;
  summary: string;
  days: ItineraryDayItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BookingEmailEventType =
  | 'booking_submitted'
  | 'booking_received_admin'
  | 'under_review'
  | 'proposal_sent'
  | 'proposal_revised'
  | 'changes_requested'
  | 'proposal_accepted'
  | 'proposal_declined'
  | 'booking_confirmed'
  | 'booking_rejected'
  | 'cancellation_requested'
  | 'cancellation_approved'
  | 'cancellation_rejected'
  | 'itinerary_updated';

export interface BookingEmailLogRecord {
  logId: string;
  bookingId: string;
  bookingReference: string;
  userId: string;
  eventType: BookingEmailEventType;
  idempotencyKey: string;
  recipientEmail: string;
  status: 'sent' | 'failed';
  attempts: number;
  messageId: string;
  errorMessage: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ---------------------------------------------------------------------------
// Phase 6: Payments, Reviews, Offers, Notifications, Support, Wishlist, i18n
// ---------------------------------------------------------------------------

export type AppLanguage = 'en' | 'kn' | 'hi';

export type PaymentStatus = 'paid' | 'refund_initiated' | 'refunded' | 'failed';

export interface PaymentRecord {
  paymentId: string;
  bookingId: string;
  bookingReference: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  packageId: string;
  packageName: string;
  destinationName: string;
  gateway: 'razorpay';
  razorpayOrderId: string;
  razorpayPaymentId: string;
  amountInr: number;
  discountInr: number;
  couponCode: string;
  currency: 'INR';
  status: PaymentStatus;
  receiptNumber: string;
  refundId: string;
  refundAmountInr: number;
  refundReason: string;
  refundedAtIso: string;
  paidAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReviewTargetType = 'package' | 'destination';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewRecord {
  reviewId: string;
  userId: string;
  authorName: string;
  bookingId: string;
  targetType: ReviewTargetType;
  targetId: string;
  targetSlug: string;
  targetName: string;
  rating: number;
  title: string;
  comment: string;
  travelMonth: string;
  status: ReviewStatus;
  adminNote: string;
  isVerifiedBooking: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OfferDiscountType = 'percentage' | 'flat';

export interface OfferRecord {
  offerId: string;
  code: string;
  title: string;
  description: string;
  discountType: OfferDiscountType;
  discountValue: number;
  minBookingAmount: number;
  maxDiscountInr: number;
  applicableTier: PackageTier | 'all';
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  isFeatured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NotificationType = 'booking' | 'payment' | 'support' | 'offer' | 'system';

export interface NotificationRecord {
  notificationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationPreferencesRecord {
  userId: string;
  emailBookingUpdates: boolean;
  emailPromotions: boolean;
  whatsappUpdates: boolean;
  inAppAlerts: boolean;
  preferredLanguage: AppLanguage;
  updatedAt?: unknown;
}

export type SupportTicketCategory =
  | 'booking'
  | 'payment'
  | 'cancellation'
  | 'package'
  | 'technical'
  | 'general';

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface SupportTicketRecord {
  ticketId: string;
  ticketNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  bookingReference: string;
  status: SupportTicketStatus;
  adminResponse: string;
  respondedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WishlistItemType = 'destination' | 'package';

export interface WishlistItemRecord {
  wishlistId: string;
  userId: string;
  itemType: WishlistItemType;
  itemId: string;
  slug: string;
  title: string;
  subtitle: string;
  image: string;
  stateName: string;
  createdAt?: unknown;
}


