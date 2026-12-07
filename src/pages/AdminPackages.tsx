import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Package,
  Plus,
  Search,
  Shield,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { PACKAGE_TIER_LABELS } from '../data/packageTemplates';
import { listAllDestinationsForAdmin } from '../services/destinationService';
import {
  deletePackageForAdmin,
  formatDurationOption,
  formatInr,
  hasValidPackagePrice,
  listAllPackagesForAdmin,
  setPackageAvailabilityForAdmin,
  setPackagePublishStatusForAdmin,
} from '../services/packageService';
import {
  DestinationRecord,
  PackageTier,
  TravelPackageRecord,
} from '../types/travel';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { AdminHeaderNav } from '../components/AdminHeaderNav';

export const AdminPackages: React.FC = () => {
  useDocumentTitle('Manage Packages · Admin');

  const [packages, setPackages] = useState<TravelPackageRecord[]>([]);
  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [destinationFilter, setDestinationFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState<PackageTier | 'all'>('all');
  const [publishFilter, setPublishFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<
    'all' | 'available' | 'unavailable'
  >('all');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TravelPackageRecord | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [pkgList, destList] = await Promise.all([
        listAllPackagesForAdmin(),
        listAllDestinationsForAdmin(),
      ]);
      setPackages(pkgList);
      setDestinations(destList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load travel packages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const stats = useMemo(() => {
    const published = packages.filter((p) => p.isPublished).length;
    const drafts = packages.length - published;
    const unavailable = packages.filter((p) => !p.availability?.isAvailable).length;
    const standard = packages.filter((p) => p.tier === 'standard').length;
    const premium = packages.filter((p) => p.tier === 'premium').length;
    const luxury = packages.filter((p) => p.tier === 'luxury').length;
    return {
      total: packages.length,
      published,
      drafts,
      unavailable,
      standard,
      premium,
      luxury,
    };
  }, [packages]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return packages.filter((pkg) => {
      if (destinationFilter !== 'all' && pkg.destinationId !== destinationFilter) {
        return false;
      }
      if (tierFilter !== 'all' && pkg.tier !== tierFilter) return false;
      if (publishFilter === 'published' && !pkg.isPublished) return false;
      if (publishFilter === 'draft' && pkg.isPublished) return false;
      if (availabilityFilter === 'available' && !pkg.availability?.isAvailable) return false;
      if (availabilityFilter === 'unavailable' && pkg.availability?.isAvailable) return false;
      if (q) {
        const hay = `${pkg.packageName} ${pkg.destinationName} ${pkg.stateName} ${pkg.tier} ${pkg.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    packages,
    searchQuery,
    destinationFilter,
    tierFilter,
    publishFilter,
    availabilityFilter,
  ]);

  const handleTogglePublish = async (pkg: TravelPackageRecord) => {
    setBusyId(pkg.packageId);
    setFeedback(null);
    const next = !pkg.isPublished;
    try {
      await setPackagePublishStatusForAdmin(pkg.packageId, next);
      setPackages((prev) =>
        prev.map((item) =>
          item.packageId === pkg.packageId ? { ...item, isPublished: next } : item
        )
      );
      setFeedback({
        type: 'success',
        text: `"${pkg.packageName}" is now ${next ? 'published' : 'hidden as a draft'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update publish status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAvailability = async (pkg: TravelPackageRecord) => {
    setBusyId(pkg.packageId);
    setFeedback(null);
    const nextAvailable = !pkg.availability?.isAvailable;
    const nextAvailability = {
      ...pkg.availability,
      isAvailable: nextAvailable,
    };
    try {
      await setPackageAvailabilityForAdmin(pkg.packageId, nextAvailability);
      setPackages((prev) =>
        prev.map((item) =>
          item.packageId === pkg.packageId
            ? { ...item, availability: nextAvailability }
            : item
        )
      );
      setFeedback({
        type: 'success',
        text: `"${pkg.packageName}" marked as ${nextAvailable ? 'Available' : 'Unavailable'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update availability.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.packageId);
    setFeedback(null);
    try {
      await deletePackageForAdmin(target.packageId);
      setPackages((prev) => prev.filter((p) => p.packageId !== target.packageId));
      setDeleteTarget(null);
      setFeedback({
        type: 'success',
        text: `Deleted package "${target.packageName}". Linked destination "${target.destinationName}" remains intact.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete package.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Header & Admin Nav */}
        <div>
          <p className="text-sm font-medium text-[#C96F48] mb-1 inline-flex items-center gap-1.5">
            <Shield className="w-4 h-4" aria-hidden="true" />
            Authorised Administrator Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
            Travel Package Management
          </h1>
        </div>

        <AdminHeaderNav />

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Total Packages</p>
            <p className="font-display text-2xl font-bold text-[#174C3C] mt-1 tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Published</p>
            <p className="font-display text-2xl font-bold text-[#174C3C] mt-1 tabular-nums">
              {stats.published}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Unpublished Drafts</p>
            <p className="font-display text-2xl font-bold text-[#C96F48] mt-1 tabular-nums">
              {stats.drafts}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4">
            <p className="text-xs font-medium text-[#525B58]">Marked Unavailable</p>
            <p className="font-display text-2xl font-bold text-[#9B3B1E] mt-1 tabular-nums">
              {stats.unavailable}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-4 col-span-2 lg:col-span-1">
            <p className="text-xs font-medium text-[#525B58]">By Tier (Std / Prem / Lux)</p>
            <p className="font-display text-xl font-bold text-[#174C3C] mt-1.5 tabular-nums">
              {stats.standard} · {stats.premium} · {stats.luxury}
            </p>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/admin/packages/add"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Package
              </Link>
              <Link
                to="/admin/package-enquiries"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                Review Customer Enquiries
              </Link>
            </div>
            <p className="text-xs text-[#525B58]">
              Every package links to an existing Firestore destination.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-3 pt-2 border-t border-[#174C3C]/10">
            <div className="md:col-span-2 relative">
              <Search
                className="w-4 h-4 text-[#525B58] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search package, destination, or slug..."
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <select
              value={destinationFilter}
              onChange={(e) => setDestinationFilter(e.target.value)}
              aria-label="Filter by destination"
              className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="all">All Destinations</option>
              {destinations.map((d) => (
                <option key={d.destinationId} value={d.destinationId}>
                  {d.destinationName}
                </option>
              ))}
            </select>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as PackageTier | 'all')}
              aria-label="Filter by tier"
              className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="all">All Tiers</option>
              <option value="standard">Standard</option>
              <option value="premium">Premium</option>
              <option value="luxury">Luxury</option>
            </select>

            <select
              value={publishFilter}
              onChange={(e) =>
                setPublishFilter(e.target.value as 'all' | 'published' | 'draft')
              }
              aria-label="Filter by publish status"
              className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="all">All Publish States</option>
              <option value="published">Published Only</option>
              <option value="draft">Drafts Only</option>
            </select>

            <select
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(
                  e.target.value as 'all' | 'available' | 'unavailable'
                )
              }
              aria-label="Filter by availability"
              className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="all">All Availability</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl p-4 border flex items-start gap-2.5 text-sm ${
              feedback.type === 'error'
                ? 'bg-[#C96F48]/10 border-[#C96F48]/40 text-[#9B3B1E]'
                : 'bg-[#174C3C]/8 border-[#174C3C]/25 text-[#174C3C]'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Table / Empty / Loading */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-12 flex items-center justify-center gap-2 text-sm text-[#525B58]">
            <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
            Loading packages from Cloud Firestore...
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-[#C96F48]/30 p-8 text-center">
            <p className="text-sm text-[#9B3B1E] mb-4">{error}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-10 text-center space-y-3">
            <Package className="w-9 h-9 text-[#E98B32] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              {packages.length === 0
                ? 'No travel packages configured yet'
                : 'No packages match your current filters'}
            </h2>
            <p className="text-sm text-[#525B58] max-w-lg mx-auto leading-relaxed">
              {packages.length === 0
                ? 'Create Standard, Premium, or Luxury packages linked to your published Firestore destinations.'
                : 'Try clearing one of the filters or search terms above.'}
            </p>
            {packages.length === 0 && (
              <div className="pt-2">
                <Link
                  to="/admin/packages/add"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Create First Package
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F7EFE2] border-b border-[#174C3C]/12 text-xs text-[#525B58]">
                    <th className="py-3.5 px-4 font-semibold">Package</th>
                    <th className="py-3.5 px-4 font-semibold">Destination & Tier</th>
                    <th className="py-3.5 px-4 font-semibold">Pricing & Durations</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#174C3C]/10">
                  {filtered.map((pkg) => {
                    const isBusy = busyId === pkg.packageId;
                    const priced = hasValidPackagePrice(pkg);
                    return (
                      <tr key={pkg.packageId} className="hover:bg-[#FFF9EF]/60">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-[230px]">
                            <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#F7EFE2] shrink-0">
                              <ImageWithFallback
                                src={pkg.coverImage}
                                alt={pkg.packageName}
                                artworkVariant="kodagu-ridges"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="font-display font-semibold text-[#174C3C] flex items-center gap-1.5">
                                <span>{pkg.packageName}</span>
                                {pkg.isFeatured && (
                                  <Sparkles
                                    className="w-3.5 h-3.5 text-[#E98B32]"
                                    aria-label="Featured"
                                  />
                                )}
                              </p>
                              <p className="text-xs text-[#525B58] font-mono">/{pkg.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#174C3C]">
                            {pkg.destinationName}
                          </p>
                          <p className="text-xs text-[#525B58]">
                            {pkg.stateName} · {PACKAGE_TIER_LABELS[pkg.tier]} Tier
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#174C3C] tabular-nums">
                            {priced && pkg.pricing.basePrice !== null
                              ? `${formatInr(pkg.pricing.basePrice)} (${
                                  pkg.pricing.pricingType === 'per_package'
                                    ? 'per package'
                                    : 'per person'
                                })`
                              : 'Price on request'}
                          </p>
                          <p className="text-xs text-[#525B58] mt-0.5 tabular-nums">
                            {pkg.durationOptions.map(formatDurationOption).join(' · ') ||
                              'No durations'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="space-y-1 text-xs font-semibold">
                            <p className={pkg.isPublished ? 'text-[#174C3C]' : 'text-[#9B3B1E]'}>
                              {pkg.isPublished ? 'Published' : 'Draft (Hidden)'}
                            </p>
                            <p
                              className={
                                pkg.availability?.isAvailable
                                  ? 'text-[#525B58]'
                                  : 'text-[#C96F48]'
                              }
                            >
                              {pkg.availability?.isAvailable ? 'Available' : 'Unavailable'}
                            </p>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-2">
                            {pkg.isPublished && (
                              <Link
                                to={`/packages/${pkg.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                title="View public package page"
                                className="p-2 rounded-lg text-[#525B58] hover:text-[#174C3C] hover:bg-[#F7EFE2] transition-colors"
                              >
                                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                              </Link>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleAvailability(pkg)}
                              title={
                                pkg.availability?.isAvailable
                                  ? 'Mark package unavailable'
                                  : 'Mark package available'
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              {pkg.availability?.isAvailable ? (
                                <>
                                  <ToggleRight className="w-3.5 h-3.5 text-[#174C3C]" aria-hidden="true" />
                                  Available
                                </>
                              ) : (
                                <>
                                  <ToggleLeft className="w-3.5 h-3.5 text-[#C96F48]" aria-hidden="true" />
                                  Unavailable
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTogglePublish(pkg)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              {pkg.isPublished ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                  Unpublish
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  Publish
                                </>
                              )}
                            </button>

                            <Link
                              to={`/admin/packages/edit/${pkg.packageId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32] text-xs font-semibold text-[#174C3C] hover:text-[#252B29] transition-colors whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              Edit
                            </Link>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setDeleteTarget(pkg)}
                              aria-label={`Delete ${pkg.packageName}`}
                              className="p-2 rounded-lg text-[#9B3B1E] hover:bg-[#C96F48]/15 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252B29]/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-pkg-title"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md bg-[#FFF9EF] rounded-2xl p-6 shadow-2xl border border-[#174C3C]/15 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-pkg-title"
              className="font-display text-xl font-bold text-[#174C3C]"
            >
              Delete “{deleteTarget.packageName}”?
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              This permanently removes only this travel package from Cloud Firestore. The linked destination ({deleteTarget.destinationName}) will remain unchanged.
            </p>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] hover:bg-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.packageId}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9B3B1E] hover:bg-[#7D2E16] text-[#FFF9EF] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyId === deleteTarget.packageId && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                Delete Package
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
