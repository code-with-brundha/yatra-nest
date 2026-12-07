import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import {
  handleEmailVerificationActionCode,
  mapFirebaseAuthError,
} from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthLayout } from '../components/AuthLayout';
import { ResetPassword } from './ResetPassword';
import { WelcomeEmailResponse } from '../services/emailService';

export const AuthAction: React.FC = () => {
  useDocumentTitle('Account Action');
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || '';
  const oobCode = searchParams.get('oobCode') || '';

  const { currentUser, refreshAuthAndProfile, setWelcomeEmailFeedback } = useAuth();

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [welcomeRes, setWelcomeRes] = useState<WelcomeEmailResponse | null>(null);

  useEffect(() => {
    if (mode === 'resetPassword') return;

    let active = true;
    async function processVerification() {
      if (mode !== 'verifyEmail' || !oobCode) {
        if (active) {
          setStatus('error');
          setMessage('Invalid or incomplete authentication action link.');
        }
        return;
      }

      try {
        const result = await handleEmailVerificationActionCode(oobCode);
        await refreshAuthAndProfile();
        if (result.welcomeEmailResult) {
          setWelcomeRes(result.welcomeEmailResult);
          setWelcomeEmailFeedback(result.welcomeEmailResult);
        }
        if (active) {
          setStatus('success');
          setMessage('Your email address has been verified successfully.');
        }
      } catch (err) {
        if (active) {
          setStatus('error');
          setMessage(mapFirebaseAuthError(err));
        }
      }
    }

    void processVerification();
    return () => {
      active = false;
    };
  }, [mode, oobCode, refreshAuthAndProfile, setWelcomeEmailFeedback]);

  if (mode === 'resetPassword') {
    return <ResetPassword oobCodeOverride={oobCode} />;
  }

  return (
    <AuthLayout
      eyebrow="Email Action Handler"
      title={
        status === 'loading'
          ? 'Verifying Your Link...'
          : status === 'success'
            ? 'Email Verified!'
            : 'Verification Link Issue'
      }
      subtitle="Completing your YatraNest account verification via Firebase Authentication."
    >
      {status === 'loading' && (
        <div className="py-6 flex items-center gap-3 text-sm text-[#174C3C]">
          <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
          <span>Confirming verification code with Firebase...</span>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4">
          <div
            role="status"
            className="p-4 rounded-xl bg-[#F7EFE2] border border-[#174C3C]/20 flex items-start gap-3 text-sm"
          >
            <CheckCircle2 className="w-5 h-5 text-[#174C3C] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-[#174C3C]">{message}</p>
              <p className="text-xs text-[#525B58]">
                {currentUser
                  ? 'Your account is now active. You can proceed straight to your dashboard.'
                  : 'Please log in with your verified email address to open your dashboard and trigger your welcome email.'}
              </p>
            </div>
          </div>

          {welcomeRes && (
            <div
              className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
                welcomeRes.delivered || welcomeRes.alreadySent
                  ? 'bg-[#F7EFE2] border-[#174C3C]/20 text-[#174C3C]'
                  : 'bg-[#E98B32]/10 border-[#E98B32]/40 text-[#7A4B11]'
              }`}
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{welcomeRes.message}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Link
              to={currentUser ? '/dashboard' : '/login'}
              className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors"
            >
              {currentUser ? 'Go to Dashboard' : 'Continue to Login'}
            </Link>
            <Link
              to="/destinations"
              className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold hover:bg-[#F7EFE2] transition-colors"
            >
              Explore Destinations
            </Link>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2 text-xs font-medium text-[#9B3B1E] bg-[#C96F48]/10 border border-[#C96F48]/30 rounded-lg px-3.5 py-3"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{message}</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/verify-email"
              className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B]"
            >
              Back to Verification Screen
            </Link>
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-lg border border-[#174C3C]/25 text-[#174C3C] text-sm font-semibold hover:bg-[#F7EFE2]"
            >
              Login
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
};
