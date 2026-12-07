import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import {
  completePasswordReset,
  mapFirebaseAuthError,
  validateResetCode,
} from '../services/authService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthLayout } from '../components/AuthLayout';

export const ResetPassword: React.FC<{ oobCodeOverride?: string }> = ({
  oobCodeOverride,
}) => {
  useDocumentTitle('Set New Password');
  const [searchParams] = useSearchParams();
  const oobCode = oobCodeOverride || searchParams.get('oobCode') || '';

  const [checkingCode, setCheckingCode] = useState(true);
  const [accountEmail, setAccountEmail] = useState('');
  const [codeError, setCodeError] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!oobCode) {
        setCodeError('Missing password reset code. Please request a new reset link.');
        setCheckingCode(false);
        return;
      }
      try {
        const email = await validateResetCode(oobCode);
        if (active) {
          setAccountEmail(email);
          setCheckingCode(false);
        }
      } catch (err) {
        if (active) {
          setCodeError(mapFirebaseAuthError(err));
          setCheckingCode(false);
        }
      }
    }
    void verify();
    return () => {
      active = false;
    };
  }, [oobCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (password.length < 8) {
      setSubmitError('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    try {
      await completePasswordReset(oobCode, password);
      setCompleted(true);
    } catch (err) {
      setSubmitError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Password Update"
      title="Choose a New Password"
      subtitle={
        accountEmail
          ? `Set a fresh password for ${accountEmail}.`
          : 'Secure your YatraNest traveller account.'
      }
    >
      {checkingCode ? (
        <div className="py-8 flex items-center gap-3 text-sm text-[#174C3C]">
          <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
          <span>Validating password reset link...</span>
        </div>
      ) : codeError ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2 text-xs font-medium text-[#9B3B1E] bg-[#C96F48]/10 border border-[#C96F48]/30 rounded-lg px-3.5 py-3"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{codeError}</span>
          </div>
          <Link
            to="/forgot-password"
            className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B]"
          >
            Request New Reset Link
          </Link>
        </div>
      ) : completed ? (
        <div className="space-y-4">
          <div
            role="status"
            className="p-4 rounded-xl bg-[#F7EFE2] border border-[#174C3C]/20 flex items-start gap-3 text-sm"
          >
            <CheckCircle2 className="w-5 h-5 text-[#174C3C] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#174C3C]">Password updated successfully</p>
              <p className="text-[#525B58] mt-1">
                You can now log in to YatraNest with your new password.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B]"
          >
            Continue to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="new-password" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-11 pl-3 pr-10 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#525B58] p-1 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirm-new-password" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
              Confirm New Password
            </label>
            <input
              id="confirm-new-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            />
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
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#174C3C] hover:bg-[#10372B] disabled:opacity-60 text-[#FFF9EF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            )}
            Update Password
          </button>
        </form>
      )}
    </AuthLayout>
  );
};
