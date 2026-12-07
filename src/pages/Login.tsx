import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import {
  loginWithEmail,
  mapFirebaseAuthError,
  signInWithGoogle,
} from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import { isValidEmail } from '../utils/validation';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthLayout } from '../components/AuthLayout';

export const Login: React.FC = () => {
  useDocumentTitle('Login');
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshAuthAndProfile, setWelcomeEmailFeedback } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const redirectPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isGoogleLoading) return;

    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMessage('Please enter your registered email address.');
      return;
    }
    if (!isValidEmail(trimmed)) {
      setErrorMessage(
        'Please enter your registered email address (phone OTP sign-in is not active; use your email or Google account).'
      );
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const result = await loginWithEmail({
        email: trimmed,
        password,
        rememberMe,
      });

      await refreshAuthAndProfile();

      if (!result.emailVerified) {
        navigate('/verify-email', { replace: true });
        return;
      }

      const target =
        result.profile?.role === 'admin'
          ? redirectPath?.startsWith('/admin')
            ? redirectPath
            : '/admin'
          : redirectPath && !redirectPath.startsWith('/admin')
            ? redirectPath
            : '/dashboard';

      navigate(target, { replace: true });
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isSubmitting || isGoogleLoading) return;
    setErrorMessage('');
    setIsGoogleLoading(true);
    try {
      const { profile, welcomeEmailResult } = await signInWithGoogle();
      if (welcomeEmailResult) setWelcomeEmailFeedback(welcomeEmailResult);
      await refreshAuthAndProfile();

      const target =
        profile?.role === 'admin'
          ? '/admin'
          : redirectPath && !redirectPath.startsWith('/admin')
            ? redirectPath
            : '/dashboard';

      navigate(target, { replace: true });
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Welcome Back"
      title="Sign In to YatraNest"
      subtitle="Access your verified traveller profile, review your upcoming journeys, or continue planning across India."
      imageUrl="/images/destinations/jaipur/cover.jpg"
      imageAlt="Golden sandstone palace facade in Jaipur, Rajasthan"
      quote="From serene coastal bays to royal sandstone courtyards, welcome back to your journey."
      quoteLocation="Jaipur · Rajasthan"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-identifier" className="block text-xs font-semibold text-[#174C3C] mb-1.5">
            Email / Phone No
          </label>
          <input
            id="login-identifier"
            type="email"
            autoComplete="email"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (errorMessage) setErrorMessage('');
            }}
            placeholder="you@example.com"
            className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[#174C3C]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#C96F48] hover:text-[#174C3C] transition-colors"
            >
              Forgot password?
            </Link>
          </div>

          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMessage) setErrorMessage('');
              }}
              placeholder="Enter your password"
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
        </div>

        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-2 text-xs text-[#525B58] cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 accent-[#174C3C] rounded"
            />
            <span>Remember my session on this device</span>
          </label>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 text-xs font-medium text-[#9B3B1E] bg-[#C96F48]/10 border border-[#C96F48]/30 rounded-lg px-3.5 py-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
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
              Signing In...
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Login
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
        onClick={handleGoogleSignIn}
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
        Sign in with Google
      </button>

      <p className="mt-6 text-center text-sm text-[#525B58]">
        New to YatraNest?{' '}
        <Link to="/signup" className="font-semibold text-[#174C3C] hover:text-[#E98B32]">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
};
