import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  checkEmailVerificationStatus,
  mapFirebaseAuthError,
  resendVerification,
} from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthLayout } from '../components/AuthLayout';

export const VerifyEmail: React.FC = () => {
  useDocumentTitle('Verify Email');
  const navigate = useNavigate();
  const {
    currentUser,
    userProfile,
    loading,
    isEmailVerified,
    logout,
    refreshAuthAndProfile,
    setWelcomeEmailFeedback,
  } = useAuth();

  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!loading && !currentUser) {
      navigate('/login', { replace: true });
      return;
    }
    if (!loading && currentUser && isEmailVerified) {
      navigate(userProfile?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    }
  }, [loading, currentUser, isEmailVerified, userProfile?.role, navigate]);

  const handleResend = async () => {
    if (resending || checking) return;
    setResending(true);
    setStatusNotice(null);
    try {
      await resendVerification();
      setStatusNotice({
        type: 'success',
        message: `A fresh verification link has been sent to ${currentUser?.email}. Please check your inbox and spam folder.`,
      });
    } catch (error) {
      setStatusNotice({
        type: 'error',
        message: mapFirebaseAuthError(error),
      });
    } finally {
      setResending(false);
    }
  };

  const handleCheckStatus = async () => {
    if (checking || resending) return;
    setChecking(true);
    setStatusNotice(null);
    try {
      const result = await checkEmailVerificationStatus();
      if (!result.verified) {
        setStatusNotice({
          type: 'warning',
          message:
            'Your email is still unverified in Firebase Authentication. Please click the verification link in your inbox first, then check again.',
        });
        return;
      }

      if (result.welcomeEmailResult) {
        setWelcomeEmailFeedback(result.welcomeEmailResult);
      }

      const updatedProfile = await refreshAuthAndProfile();
      navigate(updatedProfile?.role === 'admin' ? '/admin' : '/dashboard', {
        replace: true,
      });
    } catch (error) {
      setStatusNotice({
        type: 'error',
        message: mapFirebaseAuthError(error),
      });
    } finally {
      setChecking(false);
    }
  };

  const handleChangeEmail = async () => {
    await logout();
    navigate('/signup', { replace: true });
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#E98B32]" aria-hidden="true" />
      </div>
    );
  }

  return (
    <AuthLayout
      eyebrow="Email Verification Required"
      title="One More Step Before Your Journey Begins!"
      subtitle="Please verify your email address to activate your YatraNest account."
      imageUrl="/images/destinations/gokarna/cover.jpg"
      imageAlt="Sunset over quiet crescent beach cove in Gokarna, Karnataka"
      quote="Confirm your email once so your personalised welcome guide and travel account stay protected."
      quoteLocation="Gokarna · Karnataka Coast"
    >
      <div className="space-y-5">
        <div className="p-4 rounded-xl bg-[#F7EFE2] border border-[#174C3C]/15 flex items-start gap-3">
          <MailCheck className="w-5 h-5 text-[#174C3C] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm space-y-1">
            <p className="font-semibold text-[#174C3C]">Verification email sent to:</p>
            <p className="font-medium text-[#252B29] break-all">
              {currentUser?.email || 'your registered email'}
            </p>
            <p className="text-xs text-[#525B58] leading-relaxed">
              Open the link in that email to verify your address. Once verified, we will activate your profile and send your welcome email.
            </p>
          </div>
        </div>

        {statusNotice && (
          <div
            role="status"
            className={`flex items-start gap-2 text-xs font-medium rounded-lg px-3.5 py-3 border ${
              statusNotice.type === 'error'
                ? 'text-[#9B3B1E] bg-[#C96F48]/10 border-[#C96F48]/30'
                : statusNotice.type === 'warning'
                  ? 'text-[#7A4B11] bg-[#E98B32]/15 border-[#E98B32]/40'
                  : 'text-[#174C3C] bg-[#F7EFE2] border-[#174C3C]/20'
            }`}
          >
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{statusNotice.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleCheckStatus}
            disabled={checking || resending}
            className="h-11 px-4 rounded-lg bg-[#174C3C] hover:bg-[#10372B] disabled:opacity-60 text-[#FFF9EF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {checking ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            )}
            Check Verification Status
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || checking}
            className="h-11 px-4 rounded-lg border border-[#174C3C]/25 bg-white hover:bg-[#F7EFE2] disabled:opacity-60 text-[#174C3C] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {resending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            Resend Verification Email
          </button>
        </div>

        <div className="pt-4 border-t border-[#174C3C]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={handleChangeEmail}
            className="font-semibold text-[#C96F48] hover:text-[#174C3C] transition-colors cursor-pointer"
          >
            Wrong email? Return to Sign Up
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 font-semibold text-[#525B58] hover:text-[#174C3C] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>
    </AuthLayout>
  );
};
