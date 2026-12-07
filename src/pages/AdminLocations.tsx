import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  deleteCityForAdmin,
  listAllCitiesForAdmin,
  saveCityForAdmin,
} from '../services/cityService';
import {
  isApprovedLocalImagePath,
  listAvailableImages,
  resolveImageUrl,
} from '../services/imageService';
import {
  deleteStateForAdmin,
  listAllStatesForAdmin,
  saveStateForAdmin,
} from '../services/stateService';
import { CityRecord, StateRecord } from '../types/travel';
import { toSlug } from '../utils/slug';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { AdminHeaderNav } from '../components/AdminHeaderNav';

export const AdminLocations: React.FC = () => {
  useDocumentTitle('Manage States & Cities · Admin');

  const imageLibrary = useMemo(() => listAvailableImages(), []);

  const [states, setStates] = useState<StateRecord[]>([]);
  const [cities, setCities] = useState<CityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // State form
  const [editingStateId, setEditingStateId] = useState<string | undefined>(undefined);
  const [stateName, setStateName] = useState('');
  const [stateSlug, setStateSlug] = useState('');
  const [stateDescription, setStateDescription] = useState('');
  const [stateImage, setStateImage] = useState(imageLibrary[0]?.path || '');
  const [stateActive, setStateActive] = useState(true);
  const [savingState, setSavingState] = useState(false);

  // City form
  const [editingCityId, setEditingCityId] = useState<string | undefined>(undefined);
  const [cityName, setCityName] = useState('');
  const [citySlug, setCitySlug] = useState('');
  const [cityStateId, setCityStateId] = useState('');
  const [cityDescription, setCityDescription] = useState('');
  const [cityActive, setCityActive] = useState(true);
  const [savingCity, setSavingCity] = useState(false);

  const loadLocations = async () => {
    setLoading(true);
    try {
      const [sList, cList] = await Promise.all([
        listAllStatesForAdmin(),
        listAllCitiesForAdmin(),
      ]);
      setStates(sList);
      setCities(cList);
      if (!cityStateId && sList.length > 0) {
        setCityStateId(sList[0].stateId);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load states and cities.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLocations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetStateForm = () => {
    setEditingStateId(undefined);
    setStateName('');
    setStateSlug('');
    setStateDescription('');
    setStateImage(imageLibrary[0]?.path || '');
    setStateActive(true);
  };

  const resetCityForm = () => {
    setEditingCityId(undefined);
    setCityName('');
    setCitySlug('');
    setCityStateId(states[0]?.stateId || '');
    setCityDescription('');
    setCityActive(true);
  };

  const handleSaveState = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!stateName.trim() || !stateDescription.trim()) {
      setFeedback({
        type: 'error',
        text: 'Please provide both a state name and description.',
      });
      return;
    }

    if (stateImage && !isApprovedLocalImagePath(stateImage)) {
      setFeedback({
        type: 'error',
        text: 'Please select a valid cover photograph from the local image library.',
      });
      return;
    }

    setSavingState(true);
    try {
      await saveStateForAdmin({
        stateId: editingStateId,
        stateName: stateName.trim(),
        stateSlug: toSlug(stateSlug || stateName, 120),
        stateDescription: stateDescription.trim(),
        stateImage: stateImage ? resolveImageUrl(stateImage) : '',
        isActive: stateActive,
        isSampleSeed: false,
      });
      await loadLocations();
      const savedName = stateName.trim();
      resetStateForm();
      setFeedback({
        type: 'success',
        text: `State "${savedName}" saved successfully.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save state.',
      });
    } finally {
      setSavingState(false);
    }
  };

  const handleDeleteState = async (st: StateRecord) => {
    setFeedback(null);
    try {
      await deleteStateForAdmin(st.stateId);
      setStates((prev) => prev.filter((s) => s.stateId !== st.stateId));
      setFeedback({
        type: 'success',
        text: `Deleted state "${st.stateName}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete state.',
      });
    }
  };

  const handleSaveCity = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parentState = states.find((s) => s.stateId === cityStateId);
    if (!parentState) {
      setFeedback({ type: 'error', text: 'Please select a valid state for this city.' });
      return;
    }
    if (!cityName.trim() || !cityDescription.trim()) {
      setFeedback({
        type: 'error',
        text: 'Please provide both a city name and description.',
      });
      return;
    }

    setSavingCity(true);
    try {
      await saveCityForAdmin({
        cityId: editingCityId,
        cityName: cityName.trim(),
        citySlug: toSlug(citySlug || cityName, 120),
        stateId: parentState.stateId,
        stateName: parentState.stateName,
        description: cityDescription.trim(),
        isActive: cityActive,
        isSampleSeed: false,
      });
      await loadLocations();
      const savedCity = cityName.trim();
      resetCityForm();
      setFeedback({
        type: 'success',
        text: `City "${savedCity}" saved under ${parentState.stateName}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save city.',
      });
    } finally {
      setSavingCity(false);
    }
  };

  const handleDeleteCity = async (ct: CityRecord) => {
    setFeedback(null);
    try {
      await deleteCityForAdmin(ct.cityId);
      setCities((prev) => prev.filter((c) => c.cityId !== ct.cityId));
      setFeedback({
        type: 'success',
        text: `Deleted city "${ct.cityName}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete city.',
      });
    }
  };

  return (
    <div className="py-12 sm:py-16 bg-[#FFF9EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <p className="text-sm font-medium text-[#C96F48] mb-1 inline-flex items-center gap-1.5">
            <Shield className="w-4 h-4" aria-hidden="true" />
            Authorised Administrator Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#174C3C]">
            States & Cities Manager
          </h1>
        </div>

        <AdminHeaderNav />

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

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#174C3C]/12 p-12 flex items-center justify-center gap-2 text-sm text-[#525B58]">
            <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
            Loading states and cities...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* STATES PANEL */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-[#174C3C] flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                  States ({states.length})
                </h2>
                {editingStateId && (
                  <button
                    type="button"
                    onClick={resetStateForm}
                    className="text-xs font-semibold text-[#C96F48] cursor-pointer"
                  >
                    + New State
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveState} className="space-y-3 bg-[#FFF9EF] p-4 rounded-xl border border-[#174C3C]/10">
                <p className="text-xs font-semibold text-[#174C3C]">
                  {editingStateId ? 'Edit State' : 'Add State'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => {
                      setStateName(e.target.value);
                      if (!editingStateId) setStateSlug(toSlug(e.target.value, 120));
                    }}
                    placeholder="State name (e.g. Kerala)"
                    className="h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                  />
                  <input
                    type="text"
                    value={stateSlug}
                    onChange={(e) => setStateSlug(toSlug(e.target.value, 120))}
                    placeholder="Slug (e.g. kerala)"
                    className="h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm font-mono"
                  />
                </div>
                <textarea
                  rows={2}
                  value={stateDescription}
                  onChange={(e) => setStateDescription(e.target.value)}
                  placeholder="State introduction..."
                  className="w-full p-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                />

                {/* Static State Image Selector */}
                <div className="flex items-center gap-3">
                  <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#F7EFE2] border border-[#174C3C]/15 shrink-0">
                    {stateImage ? (
                      <ImageWithFallback
                        src={stateImage}
                        alt="Selected state preview"
                        artworkVariant="kodagu-ridges"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex-1">
                    <label
                      htmlFor="state-image-select"
                      className="block text-[11px] font-semibold text-[#174C3C] mb-1"
                    >
                      State Cover Photo (Local Library)
                    </label>
                    <select
                      id="state-image-select"
                      value={resolveImageUrl(stateImage)}
                      onChange={(e) => setStateImage(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#174C3C]/20 text-xs text-[#252B29]"
                    >
                      <option value="">No image</option>
                      {imageLibrary.map((asset) => (
                        <option key={asset.id} value={asset.path}>
                          {asset.label} ({asset.region})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#174C3C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stateActive}
                      onChange={(e) => setStateActive(e.target.checked)}
                      className="accent-[#174C3C]"
                    />
                    Active & visible to public
                  </label>
                  <button
                    type="submit"
                    disabled={savingState}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {editingStateId ? 'Update State' : 'Save State'}
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#174C3C]/10">
                {states.map((st) => (
                  <div key={st.stateId} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#174C3C] text-sm">
                        {st.stateName}{' '}
                        <span className="text-xs font-normal text-[#525B58]">
                          ({st.isActive ? 'Active' : 'Inactive'})
                        </span>
                      </p>
                      <p className="text-xs text-[#525B58] line-clamp-2 mt-0.5">
                        {st.stateDescription}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStateId(st.stateId);
                          setStateName(st.stateName);
                          setStateSlug(st.stateSlug);
                          setStateDescription(st.stateDescription);
                          setStateImage(resolveImageUrl(st.stateImage));
                          setStateActive(st.isActive);
                        }}
                        aria-label={`Edit ${st.stateName}`}
                        className="p-2 rounded-lg text-[#174C3C] hover:bg-[#F7EFE2] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteState(st)}
                        aria-label={`Delete ${st.stateName}`}
                        className="p-2 rounded-lg text-[#9B3B1E] hover:bg-[#C96F48]/15 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* CITIES PANEL */}
            <section className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-[#174C3C]">
                  Cities & Hubs ({cities.length})
                </h2>
                {editingCityId && (
                  <button
                    type="button"
                    onClick={resetCityForm}
                    className="text-xs font-semibold text-[#C96F48] cursor-pointer"
                  >
                    + New City
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveCity} className="space-y-3 bg-[#FFF9EF] p-4 rounded-xl border border-[#174C3C]/10">
                <p className="text-xs font-semibold text-[#174C3C]">
                  {editingCityId ? 'Edit City' : 'Add City'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={cityName}
                    onChange={(e) => {
                      setCityName(e.target.value);
                      if (!editingCityId) setCitySlug(toSlug(e.target.value, 120));
                    }}
                    placeholder="City name (e.g. Munnar)"
                    className="h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                  />
                  <input
                    type="text"
                    value={citySlug}
                    onChange={(e) => setCitySlug(toSlug(e.target.value, 120))}
                    placeholder="Slug (e.g. munnar)"
                    className="h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm font-mono"
                  />
                </div>

                <select
                  value={cityStateId}
                  onChange={(e) => setCityStateId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                >
                  <option value="">Select parent state</option>
                  {states.map((s) => (
                    <option key={s.stateId} value={s.stateId}>
                      {s.stateName}
                    </option>
                  ))}
                </select>

                <textarea
                  rows={2}
                  value={cityDescription}
                  onChange={(e) => setCityDescription(e.target.value)}
                  placeholder="City overview..."
                  className="w-full p-3 rounded-lg bg-white border border-[#174C3C]/20 text-sm"
                />

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#174C3C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cityActive}
                      onChange={(e) => setCityActive(e.target.checked)}
                      className="accent-[#174C3C]"
                    />
                    Active & visible to public
                  </label>
                  <button
                    type="submit"
                    disabled={savingCity}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {editingCityId ? 'Update City' : 'Save City'}
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#174C3C]/10 max-h-[460px] overflow-y-auto pr-1">
                {cities.map((ct) => (
                  <div key={ct.cityId} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#174C3C] text-sm">
                        {ct.cityName}{' '}
                        <span className="text-xs font-normal text-[#C96F48]">
                          · {ct.stateName}
                        </span>{' '}
                        <span className="text-xs font-normal text-[#525B58]">
                          ({ct.isActive ? 'Active' : 'Inactive'})
                        </span>
                      </p>
                      <p className="text-xs text-[#525B58] line-clamp-2 mt-0.5">
                        {ct.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCityId(ct.cityId);
                          setCityName(ct.cityName);
                          setCitySlug(ct.citySlug);
                          setCityStateId(ct.stateId);
                          setCityDescription(ct.description);
                          setCityActive(ct.isActive);
                        }}
                        aria-label={`Edit ${ct.cityName}`}
                        className="p-2 rounded-lg text-[#174C3C] hover:bg-[#F7EFE2] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCity(ct)}
                        aria-label={`Delete ${ct.cityName}`}
                        className="p-2 rounded-lg text-[#9B3B1E] hover:bg-[#C96F48]/15 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
