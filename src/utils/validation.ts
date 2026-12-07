export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isFutureOrTodayDate(dateStr: string): boolean {
  if (!dateStr) return false;
  return dateStr >= getTodayIsoDate();
}

export function validateSearchParams(input: {
  departureCity: string;
  destination: string;
  travelDate: string;
  travellers: number;
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.departureCity.trim()) {
    errors.departureCity = 'Please select or enter a departure city.';
  }
  if (!input.destination.trim()) {
    errors.destination = 'Please choose a destination to search.';
  }
  if (!input.travelDate) {
    errors.travelDate = 'Please choose a travel date.';
  } else if (!isFutureOrTodayDate(input.travelDate)) {
    errors.travelDate = 'Travel date cannot be in the past.';
  }
  if (!Number.isFinite(input.travellers) || input.travellers < 1 || input.travellers > 20) {
    errors.travellers = 'Travellers must be between 1 and 20.';
  }

  return errors;
}
