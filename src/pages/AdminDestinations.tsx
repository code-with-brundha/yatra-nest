import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  deleteDestinationForAdmin,
  listAllDestinationsForAdmin,
  setDestinationPublishStatusForAdmin,
} from '../services/destinationService';
import {
  seedInitialKarnatakaCatalog,
  seedPanIndiaCatalog,
} from '../services/seedService';
import { listAllStatesForAdmin } from '../services/stateService';
import { DestinationRecord, StateRecord } from '../types/travel';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { AdminHeaderNav } from '../components/AdminHeaderNav';

export const AdminDestinations: React.FC = () => {
  useDocumentTitle('Manage Destinations · Admin');

  const [destinations, setDestinations] = useState<DestinationRecord[]>([]);
  const [states, setStates] = useState<StateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [publishFilter, setPublishFilter] = useState<'all' | 'published' | 'draft'>('all');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedingIndia, setSeedingIndia] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DestinationRecord | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [destList, stateList] = await Promise.all([
        listAllDestinationsForAdmin(),
        listAllStatesForAdmin(),
      ]);
      setDestinations(destList);
      setStates(stateList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load destination catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return destinations.filter((d) => {
      if (stateFilter !== 'all' && d.stateId !== stateFilter) return false;
      if (publishFilter === 'published' && !d.isPublished) return false;
      if (publishFilter === 'draft' && d.isPublished) return false;
      if (q) {
        const hay = `${d.destinationName} ${d.cityName} ${d.stateName} ${d.destinationType} ${d.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [destinations, searchQuery, stateFilter, publishFilter]);

  const handleTogglePublish = async (dest: DestinationRecord) => {
    setBusyId(dest.destinationId);
    setFeedback(null);
    const nextState = !dest.isPublished;
    try {
      await setDestinationPublishStatusForAdmin(dest.destinationId, nextState);
      setDestinations((prev) =>
        prev.map((item) =>
          item.destinationId === dest.destinationId
            ? { ...item, isPublished: nextState }
            : item
        )
      );
      setFeedback({
        type: 'success',
        text: `${dest.destinationName} is now ${nextState ? 'published to travellers' : 'hidden as a draft'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update publish status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.destinationId);
    setFeedback(null);

    try {
      await deleteDestinationForAdmin(target.destinationId);
      setDestinations((prev) =>
        prev.filter((d) => d.destinationId !== target.destinationId)
      );
      setDeleteTarget(null);
      setFeedback({
        type: 'success',
        text: `Deleted "${target.destinationName}" from Cloud Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete destination.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedKarnataka = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      const res = await seedInitialKarnatakaCatalog();
      await loadAll();
      setFeedback({
        type: 'success',
        text: `Karnataka seed complete: added ${res.statesAdded} state, ${res.citiesAdded} cities, and ${res.destinationsAdded} destinations (${res.skippedExisting} existing records preserved).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to seed initial Karnataka data.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedIndia = async () => {
    setSeedingIndia(true);
    setFeedback(null);
    try {
      const res = await seedPanIndiaCatalog();
      await loadAll();
      setFeedback({
        type: 'success',
        text: `Pan-India seed complete: added ${res.statesAdded} states, ${res.citiesAdded} cities, and ${res.destinationsAdded} destinations (${res.skippedExisting} existing records preserved).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to seed Pan-India tourist places.',
      });
    } finally {
      setSeedingIndia(false);
    }
  };

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Top Header */}
        <div>
          <p className="text-sm font-medium text-[#C96F48] mb-1 inline-flex items-center gap-1.5">
            <Shield className="w-4 h-4" aria-hidden="true" />
            Authorised Administrator Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
            Destination Management
          </h1>
        </div>

        <AdminHeaderNav />

        {/* Action Toolbar */}
        <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/admin/destinations/add"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Destination
              </Link>
              <Link
                to="/admin/locations"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-[#E98B32]" aria-hidden="true" />
                Manage States & Cities
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSeedKarnataka}
                disabled={seeding || seedingIndia}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32] text-[#174C3C] hover:text-[#252B29] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {seeding ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Database className="w-4 h-4" aria-hidden="true" />
                )}
                Seed Karnataka
              </button>
              <button
                type="button"
                onClick={handleSeedIndia}
                disabled={seeding || seedingIndia}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E98B32] hover:bg-[#D57920] text-[#252B29] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {seedingIndia ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Database className="w-4 h-4" aria-hidden="true" />
                )}
                Seed Pan-India Places (+12)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-[#174C3C]/10">
            <div className="md:col-span-2 relative">
              <Search
                className="w-4 h-4 text-[#525B58] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by destination, city, state, or slug..."
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              aria-label="Filter by state"
              className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="all">All States</option>
              {states.map((st) => (
                <option key={st.stateId} value={st.stateId}>
                  {st.stateName}
                </option>
              ))}
            </select>

            <select
              value={publishFilter}
              onChange={(e) =>
                setPublishFilter(e.target.value as 'all' | 'published' | 'draft')
              }
              aria-label="Filter by publish status"
              className="h-10 px-3 rounded-lg border border-[#174C3C]/20 text-sm text-[#252B29] bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
            >
              <option value="all">All Statuses ({destinations.length})</option>
              <option value="published">
                Published ({destinations.filter((d) => d.isPublished).length})
              </option>
              <option value="draft">
                Unpublished Drafts ({destinations.filter((d) => !d.isPublished).length})
              </option>
            </select>
          </div>
        </div>

        {/* Feedback Banner */}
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

        {/* Destinations List */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-12 flex items-center justify-center gap-2 text-sm text-[#525B58]">
            <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
            Loading destinations from Cloud Firestore...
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
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              {destinations.length === 0
                ? 'No destinations in Firestore yet'
                : 'No destinations match the current filters'}
            </h2>
            <p className="text-sm text-[#525B58] max-w-lg mx-auto">
              {destinations.length === 0
                ? 'Use "Seed Initial Karnataka Data" above to load the initial Karnataka sample collection safely, or add your own destination manually.'
                : 'Try adjusting your search or filter selections.'}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F7EFE2] border-b border-[#174C3C]/12 text-xs text-[#525B58]">
                    <th className="py-3.5 px-4 font-semibold">Destination</th>
                    <th className="py-3.5 px-4 font-semibold">Location</th>
                    <th className="py-3.5 px-4 font-semibold">Category</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#174C3C]/10">
                  {filtered.map((dest) => {
                    const isBusy = busyId === dest.destinationId;
                    return (
                      <tr key={dest.destinationId} className="hover:bg-[#FFF9EF]/60">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#F7EFE2] shrink-0">
                              <ImageWithFallback
                                src={dest.coverImage}
                                alt={dest.destinationName}
                                artworkVariant="kodagu-ridges"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="font-display font-semibold text-[#174C3C] flex items-center gap-1.5">
                                <span>{dest.destinationName}</span>
                                {dest.isFeatured && (
                                  <Sparkles
                                    className="w-3.5 h-3.5 text-[#E98B32]"
                                    aria-label="Featured"
                                  />
                                )}
                              </p>
                              <p className="text-xs text-[#525B58]">
                                /{dest.slug}
                                {dest.isSampleSeed ? ' · Sample Seed' : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#252B29]">
                          <p className="font-medium">{dest.cityName}</p>
                          <p className="text-xs text-[#525B58]">{dest.stateName}</p>
                        </td>
                        <td className="py-3.5 px-4 text-[#525B58] whitespace-nowrap">
                          {dest.destinationType}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              dest.isPublished ? 'text-[#174C3C]' : 'text-[#9B3B1E]'
                            }`}
                          >
                            {dest.isPublished ? 'Published' : 'Draft (Hidden)'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-2">
                            {dest.isPublished && (
                              <Link
                                to={`/destinations/${dest.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                title="View public destination page"
                                className="p-2 rounded-lg text-[#525B58] hover:text-[#174C3C] hover:bg-[#F7EFE2] transition-colors"
                              >
                                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                              </Link>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleTogglePublish(dest)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#174C3C]/20 text-xs font-semibold text-[#174C3C] hover:bg-[#F7EFE2] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              {dest.isPublished ? (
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
                              to={`/admin/destinations/edit/${dest.destinationId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7EFE2] hover:bg-[#E98B32] text-xs font-semibold text-[#174C3C] hover:text-[#252B29] transition-colors whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              Edit
                            </Link>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setDeleteTarget(dest)}
                              aria-label={`Delete ${dest.destinationName}`}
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
          aria-labelledby="delete-dest-title"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md bg-[#FFF9EF] rounded-2xl p-6 shadow-2xl border border-[#174C3C]/15 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-dest-title"
              className="font-display text-xl font-bold text-[#174C3C]"
            >
              Delete “{deleteTarget.destinationName}”?
            </h2>
            <p className="text-sm text-[#525B58] leading-relaxed">
              This will permanently remove the destination record from Cloud Firestore. Travellers will no longer see this page.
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
                disabled={busyId === deleteTarget.destinationId}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9B3B1E] hover:bg-[#7D2E16] text-[#FFF9EF] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyId === deleteTarget.destinationId && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                Delete Destination
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
