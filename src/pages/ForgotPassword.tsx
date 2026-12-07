import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { mapFirebaseAuthError, requestPasswordReset } from '../services/authService';
import { isValidEmail } from '../utils/validation';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthLayout } from '../components/AuthLayout';

export const ForgotPassword: React.FC = () => {
  useDocumentTitle('Forgot Password');

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      await requestPasswordReset(email);
      setSubmitted(true);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      // Avoid disclosing whether an account exists for auth/user-not-found
      if (code === 'auth/user-not-found') {
        setSubmitted(true);
      } else {
        setError(mapFirebaseAuthError(err));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account Recovery"
      title="Reset Your Password"
      subtitle="Enter your email address and we will send password reset instructions if an account matches."
      imageUrl="/images/destinations/manali/cover.jpg"
      imageAlt="Himalayan cedar valley and snow-capped peaks in Manali"
      quote="Every detour is temporary—regain access to your YatraNest account in moments."
      quoteLocation="Manali · Himachal Pradesh"
    >
      {submitted ? (
        <div className="space-y-5">
          <div
            role="status"
            className="p-4 rounded-xl bg-[#F7EFE2] border border-[#174C3C]/20 flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-[#174C3C] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm space-y-1.5">
              <p className="font-semibold text-[#174C3C]">
                Check your inbox for reset instructions
              </p>
              <p className="text-[#252B29]/85 leading-relaxed">
                If an account exists for <span className="font-medium">{email.trim()}</span>, a password reset link has been sent. Please inspect both your primary inbox and spam/promotions folders.
              </p>
            </div>
          </div>

          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#174C3C] hover:text-[#E98B32] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Return to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
              Registered Email Address
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="you@example.com"
              className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs font-medium text-[#9B3B1E] bg-[#C96F48]/10 border border-[#C96F48]/30 rounded-lg px-3.5 py-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 rounded-lg bg-[#174C3C] hover:bg-[#10372B] disabled:opacity-60 text-[#FFF9EF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Sending Reset Link...
              </>
            ) : (
              <>
                <Mail className="w-4 h-4" aria-hidden="true" />
                Send Password Reset Email
              </>
            )}
          </button>

          <div className="pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Login
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
};
