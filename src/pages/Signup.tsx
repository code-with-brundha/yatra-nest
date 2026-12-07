import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, UserPlus } from 'lucide-react';
import {
  mapFirebaseAuthError,
  registerWithEmail,
  signInWithGoogle,
} from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import { isValidEmail, isValidPhone } from '../utils/validation';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthLayout } from '../components/AuthLayout';

export const Signup: React.FC = () => {
  useDocumentTitle('Create Account');
  const navigate = useNavigate();
  const { refreshAuthAndProfile, setWelcomeEmailFeedback } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const validate = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!isValidEmail(email)) {
      errs.email = 'Please enter a valid email address.';
    }
    if (phone.trim() && !isValidPhone(phone)) {
      errs.phone = 'If provided, phone number should be 10 to 15 digits.';
    }
    if (password.length < 8) {
      errs.password = 'Password must be at least 8 characters long.';
    }
    if (confirmPassword !== password) {
      errs.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptedPolicies) {
      errs.acceptedPolicies = 'Please accept the Terms and Privacy Policy to continue.';
    }
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isGoogleLoading) return;

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setSubmitError('');
      return;
    }

    setFieldErrors({});
    setSubmitError('');
    setIsSubmitting(true);

    try {
      await registerWithEmail({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      await refreshAuthAndProfile();
      navigate('/verify-email', { replace: true });
    } catch (error) {
      setSubmitError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignup = async () => {
    if (isSubmitting || isGoogleLoading) return;
    setSubmitError('');
    setIsGoogleLoading(true);
    try {
      const { profile, welcomeEmailResult } = await signInWithGoogle();
      if (welcomeEmailResult) setWelcomeEmailFeedback(welcomeEmailResult);
      await refreshAuthAndProfile();
      navigate(profile?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (error) {
      setSubmitError(mapFirebaseAuthError(error));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Join YatraNest"
      title="Create Your Traveller Account"
      subtitle="Register to verify your email, explore destinations across India, and prepare personalised journeys."
      imageUrl="/images/destinations/alleppey/cover.jpg"
      imageAlt="Traditional Kerala houseboat on peaceful Alleppey backwaters"
      quote="Peaceful backwaters, misty coffee hills, and sandstone forts—curated with clarity."
      quoteLocation="Alleppey · Kerala Backwaters"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
              }}
              placeholder="Aarav Sharma"
              className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs text-[#9B3B1E]">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <label htmlFor="signup-phone" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
              Phone Number <span className="font-normal text-[#525B58]">(Optional)</span>
            </label>
            <input
              id="signup-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
              }}
              placeholder="+91 98765 43210"
              className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
            {fieldErrors.phone && (
              <p className="mt-1 text-xs text-[#9B3B1E]">{fieldErrors.phone}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
            Email Address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
            }}
            placeholder="you@example.com"
            className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-[#9B3B1E]">{fieldErrors.email}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="signup-password" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
              Password <span className="font-normal text-[#525B58]">(Min. 8 chars)</span>
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                }}
                placeholder="At least 8 characters"
                className="w-full h-11 pl-3 pr-10 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#525B58] hover:text-[#174C3C] p-1 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-[#9B3B1E]">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label htmlFor="signup-confirm-password" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="signup-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword)
                    setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                }}
                placeholder="Re-enter password"
                className="w-full h-11 pl-3 pr-10 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#525B58] hover:text-[#174C3C] p-1 cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-[#9B3B1E]">{fieldErrors.confirmPassword}</p>
            )}
          </div>
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-xs text-[#525B58] cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedPolicies}
              onChange={(e) => {
                setAcceptedPolicies(e.target.checked);
                if (fieldErrors.acceptedPolicies)
                  setFieldErrors((p) => ({ ...p, acceptedPolicies: '' }));
              }}
              className="mt-0.5 w-4 h-4 accent-[#174C3C] rounded"
            />
            <span>
              I agree to YatraNest’s Terms & Conditions and Privacy Policy, and understand I must verify my email before accessing my traveller dashboard.
            </span>
          </label>
          {fieldErrors.acceptedPolicies && (
            <p className="mt-1 text-xs text-[#9B3B1E]">{fieldErrors.acceptedPolicies}</p>
          )}
        </div>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 text-xs font-medium text-[#9B3B1E] bg-[#C96F48]/10 border border-[#C96F48]/30 rounded-lg px-3.5 py-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isGoogleLoading}
          className="w-full h-11 rounded-lg bg-[#174C3C] hover:bg-[#10372B] disabled:opacity-60 text-[#FFF9EF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Creating Account...
            </>
          ) : (
            <>
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              Create Account & Verify Email
            </>
          )}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#174C3C]/12" />
        <span className="text-xs text-[#525B58]">or continue with</span>
        <div className="h-px flex-1 bg-[#174C3C]/12" />
      </div>

      <button
        type="button"
        onClick={handleGoogleSignup}
        disabled={isSubmitting || isGoogleLoading}
        className="w-full h-11 rounded-lg border border-[#174C3C]/20 bg-white hover:bg-[#F7EFE2] disabled:opacity-60 text-[#252B29] text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
      >
        {isGoogleLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#174C3C]" aria-hidden="true" />
        ) : (
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
        )}
        Continue with Google
      </button>

      <p className="mt-6 text-center text-sm text-[#525B58]">
        Already have a YatraNest account?{' '}
        <Link to="/login" className="font-semibold text-[#174C3C] hover:text-[#E98B32]">
          Login
        </Link>
      </p>
    </AuthLayout>
  );
};
