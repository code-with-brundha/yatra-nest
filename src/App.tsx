import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { MainLayout } from './layouts/MainLayout';
import { Home } from './pages/Home';

const Destinations = lazy(() =>
  import('./pages/Destinations').then((m) => ({ default: m.Destinations }))
);
const DestinationDetails = lazy(() =>
  import('./pages/DestinationDetails').then((m) => ({ default: m.DestinationDetails }))
);
const States = lazy(() => import('./pages/States').then((m) => ({ default: m.States })));
const StateDetails = lazy(() =>
  import('./pages/StateDetails').then((m) => ({ default: m.StateDetails }))
);
const CityDetails = lazy(() =>
  import('./pages/CityDetails').then((m) => ({ default: m.CityDetails }))
);
const Packages = lazy(() => import('./pages/Packages').then((m) => ({ default: m.Packages })));
const PackageDetails = lazy(() =>
  import('./pages/PackageDetails').then((m) => ({ default: m.PackageDetails }))
);
const Offers = lazy(() => import('./pages/Offers').then((m) => ({ default: m.Offers })));
const Support = lazy(() => import('./pages/Support').then((m) => ({ default: m.Support })));
const About = lazy(() => import('./pages/About').then((m) => ({ default: m.About })));
const Contact = lazy(() => import('./pages/Contact').then((m) => ({ default: m.Contact })));

const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));
const Signup = lazy(() => import('./pages/Signup').then((m) => ({ default: m.Signup })));
const VerifyEmail = lazy(() =>
  import('./pages/VerifyEmail').then((m) => ({ default: m.VerifyEmail }))
);
const ForgotPassword = lazy(() =>
  import('./pages/ForgotPassword').then((m) => ({ default: m.ForgotPassword }))
);
const ResetPassword = lazy(() =>
  import('./pages/ResetPassword').then((m) => ({ default: m.ResetPassword }))
);
const AuthAction = lazy(() =>
  import('./pages/AuthAction').then((m) => ({ default: m.AuthAction }))
);

const Dashboard = lazy(() =>
  import('./pages/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const MyTrips = lazy(() => import('./pages/MyTrips').then((m) => ({ default: m.MyTrips })));
const MyTripDetails = lazy(() =>
  import('./pages/MyTripDetails').then((m) => ({ default: m.MyTripDetails }))
);
const BookPackage = lazy(() =>
  import('./pages/BookPackage').then((m) => ({ default: m.BookPackage }))
);
const Wishlist = lazy(() => import('./pages/Wishlist').then((m) => ({ default: m.Wishlist })));
const Notifications = lazy(() =>
  import('./pages/Notifications').then((m) => ({ default: m.Notifications }))
);
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })));

const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminBookings = lazy(() =>
  import('./pages/AdminBookings').then((m) => ({ default: m.AdminBookings }))
);
const AdminBookingDetails = lazy(() =>
  import('./pages/AdminBookingDetails').then((m) => ({ default: m.AdminBookingDetails }))
);
const AdminDestinations = lazy(() =>
  import('./pages/AdminDestinations').then((m) => ({ default: m.AdminDestinations }))
);
const AdminDestinationForm = lazy(() =>
  import('./pages/AdminDestinationForm').then((m) => ({ default: m.AdminDestinationForm }))
);
const AdminLocations = lazy(() =>
  import('./pages/AdminLocations').then((m) => ({ default: m.AdminLocations }))
);
const AdminPackages = lazy(() =>
  import('./pages/AdminPackages').then((m) => ({ default: m.AdminPackages }))
);
const AdminPackageForm = lazy(() =>
  import('./pages/AdminPackageForm').then((m) => ({ default: m.AdminPackageForm }))
);
const AdminPackageEnquiries = lazy(() =>
  import('./pages/AdminPackageEnquiries').then((m) => ({ default: m.AdminPackageEnquiries }))
);
const AdminOffers = lazy(() =>
  import('./pages/AdminOffers').then((m) => ({ default: m.AdminOffers }))
);
const AdminReviews = lazy(() =>
  import('./pages/AdminReviews').then((m) => ({ default: m.AdminReviews }))
);
const AdminSupport = lazy(() =>
  import('./pages/AdminSupport').then((m) => ({ default: m.AdminSupport }))
);

const RouteFallback: React.FC = () => (
  <div className="min-h-[50vh] flex items-center justify-center gap-2.5 text-sm text-[#525B58] bg-[#FFF9EF]">
    <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
    <span>Loading YatraNest...</span>
  </div>
);

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          {mapsQuotaExceeded && (
            <div
              role="alert"
              className="bg-[#9B3B1E] text-[#FFF9EF] px-4 py-2.5 text-xs flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 max-w-6xl mx-auto">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#E98B32]" aria-hidden="true" />
                <span>
                  Google Maps quota exceeded for the current key. Please check your Google Cloud project quota or billing settings.{' '}
                  <a
                    href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-semibold"
                  >
                    Learn more
                  </a>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMapsQuotaExceeded(false)}
                aria-label="Dismiss Google Maps quota warning"
                className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route element={<MainLayout />}>
                  {/* Public browsing routes */}
                  <Route path="/" element={<Home />} />
                  <Route path="/destinations" element={<Destinations />} />
                  <Route path="/destinations/:slug" element={<DestinationDetails />} />
                  <Route path="/states" element={<States />} />
                  <Route path="/states/:stateSlug" element={<StateDetails />} />
                  <Route path="/cities/:citySlug" element={<CityDetails />} />
                  <Route path="/packages" element={<Packages />} />
                  <Route path="/packages/:slug" element={<PackageDetails />} />
                  <Route path="/offers" element={<Offers />} />
                  <Route path="/support" element={<Support />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/contact" element={<Contact />} />

                  {/* Public-only authentication routes */}
                  <Route
                    path="/login"
                    element={
                      <PublicOnlyRoute>
                        <Login />
                      </PublicOnlyRoute>
                    }
                  />
                  <Route
                    path="/signup"
                    element={
                      <PublicOnlyRoute>
                        <Signup />
                      </PublicOnlyRoute>
                    }
                  />
                  <Route
                    path="/forgot-password"
                    element={
                      <PublicOnlyRoute>
                        <ForgotPassword />
                      </PublicOnlyRoute>
                    }
                  />

                  {/* Verification & Firebase Auth action routes */}
                  <Route path="/verify-email" element={<VerifyEmail />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/auth/action" element={<AuthAction />} />

                  {/* Verified customer routes */}
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute allowedRoles={['customer', 'admin']}>
                        <Dashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/book/:slug"
                    element={
                      <ProtectedRoute allowedRoles={['customer', 'admin']}>
                        <BookPackage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-trips"
                    element={
                      <ProtectedRoute allowedRoles={['customer', 'admin']}>
                        <MyTrips />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-trips/:bookingId"
                    element={
                      <ProtectedRoute allowedRoles={['customer', 'admin']}>
                        <MyTripDetails />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/wishlist"
                    element={
                      <ProtectedRoute allowedRoles={['customer', 'admin']}>
                        <Wishlist />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/notifications"
                    element={
                      <ProtectedRoute allowedRoles={['customer', 'admin']}>
                        <Notifications />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute allowedRoles={['customer', 'admin']}>
                        <Profile />
                      </ProtectedRoute>
                    }
                  />

                  {/* Verified admin-only routes */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminDashboard section="overview" />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/bookings"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminBookings />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/bookings/:bookingId"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminBookingDetails />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/destinations"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminDestinations />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/destinations/add"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminDestinationForm />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/destinations/edit/:destinationId"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminDestinationForm />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/locations"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminLocations />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/packages"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminPackages />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/packages/add"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminPackageForm />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/packages/edit/:packageId"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminPackageForm />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/package-enquiries"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminPackageEnquiries />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/offers"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminOffers />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/reviews"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminReviews />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/support"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AdminSupport />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
