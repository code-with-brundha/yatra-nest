import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Image as ImageIcon,
  Loader2,
  Save,
  Trash2,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { listAllCitiesForAdmin } from '../services/cityService';
import {
  getDestinationByIdForAdmin,
  saveDestinationForAdmin,
} from '../services/destinationService';
import {
  getImageAssetByPath,
  isApprovedLocalImagePath,
  listAvailableImages,
  resolveImageUrl,
} from '../services/imageService';
import { listAllStatesForAdmin } from '../services/stateService';
import { CityRecord, DESTINATION_TYPES, StateRecord } from '../types/travel';
import { toSlug } from '../utils/slug';
import { ImageWithFallback } from '../components/ImageWithFallback';

function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export const AdminDestinationForm: React.FC = () => {
  const { destinationId } = useParams<{ destinationId?: string }>();
  const isEditing = Boolean(destinationId);
  const navigate = useNavigate();

  useDocumentTitle(isEditing ? 'Edit Destination · Admin' : 'Add Destination · Admin');

  const imageLibrary = useMemo(() => listAvailableImages(), []);

  const [states, setStates] = useState<StateRecord[]>([]);
  const [cities, setCities] = useState<CityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [destinationName, setDestinationName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [stateId, setStateId] = useState('');
  const [cityId, setCityId] = useState('');
  const [destinationType, setDestinationType] = useState(DESTINATION_TYPES[0]);
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [bestTimeToVisit, setBestTimeToVisit] = useState('');
  const [recommendedDuration, setRecommendedDuration] = useState('');
  const [region, setRegion] = useState('');
  const [districtOrArea, setDistrictOrArea] = useState('');
  const [nearestHub, setNearestHub] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [attractionsText, setAttractionsText] = useState('');
  const [activitiesText, setActivitiesText] = useState('');
  const [tipsText, setTipsText] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const [stateList, cityList] = await Promise.all([
          listAllStatesForAdmin(),
          listAllCitiesForAdmin(),
        ]);
        if (!active) return;

        setStates(stateList);
        setCities(cityList);

        if (destinationId) {
          const existing = await getDestinationByIdForAdmin(destinationId);
          if (!active) return;
          if (!existing) {
            setLoadError('Destination record could not be found.');
            setLoading(false);
            return;
          }

          setDestinationName(existing.destinationName);
          setSlug(existing.slug);
          setSlugManuallyEdited(true);
          setStateId(existing.stateId);
          setCityId(existing.cityId);
          setDestinationType(existing.destinationType || DESTINATION_TYPES[0]);
          setShortDescription(existing.shortDescription);
          setFullDescription(existing.fullDescription);
          setCoverImage(resolveImageUrl(existing.coverImage));
          setGalleryImages(
            (existing.galleryImages || [])
              .map((img) => resolveImageUrl(img))
              .filter((img) => isApprovedLocalImagePath(img))
          );
          setBestTimeToVisit(existing.bestTimeToVisit);
          setRecommendedDuration(existing.recommendedDuration);
          setRegion(existing.location?.region || '');
          setDistrictOrArea(existing.location?.districtOrArea || '');
          setNearestHub(existing.location?.nearestHub || '');
          setHighlightsText((existing.highlights || []).join('\n'));
          setAttractionsText((existing.popularAttractions || []).join('\n'));
          setActivitiesText((existing.activities || []).join('\n'));
          setTipsText((existing.travelTips || []).join('\n'));
          setIsFeatured(Boolean(existing.isFeatured));
          setIsPublished(Boolean(existing.isPublished));
        } else if (stateList.length > 0) {
          const defaultState = stateList[0];
          setStateId(defaultState.stateId);
          const firstCity = cityList.find((c) => c.stateId === defaultState.stateId);
          if (firstCity) setCityId(firstCity.cityId);
          setCoverImage(imageLibrary[0]?.path || '');
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load form data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [destinationId, imageLibrary]);

  const filteredCities = useMemo(() => {
    return cities.filter((c) => c.stateId === stateId);
  }, [cities, stateId]);

  const handleStateChange = (newStateId: string) => {
    setStateId(newStateId);
    const firstCityInState = cities.find((c) => c.stateId === newStateId);
    setCityId(firstCityInState ? firstCityInState.cityId : '');
  };

  const handleNameChange = (value: string) => {
    setDestinationName(value);
    if (!isEditing && !slugManuallyEdited) {
      setSlug(toSlug(value, 140));
    }
  };

  const handleToggleGalleryImage = (path: string) => {
    setFormError('');
    setGalleryImages((prev) => {
      if (prev.includes(path)) {
        return prev.filter((item) => item !== path);
      }
      if (prev.length >= 12) {
        setFormError('Maximum of 12 gallery images allowed.');
        return prev;
      }
      return [...prev, path];
    });
  };

  const handleRemoveGalleryImage = (index: number) => {
    setGalleryImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const selectedState = states.find((s) => s.stateId === stateId);
    const selectedCity = cities.find((c) => c.cityId === cityId);

    if (!destinationName.trim()) {
      setFormError('Destination name is required.');
      return;
    }
    if (!toSlug(slug || destinationName)) {
      setFormError('Please provide a valid URL slug.');
      return;
    }
    if (!selectedState || !selectedCity) {
      setFormError('Please choose both a valid state and city. Create them in States & Cities if needed.');
      return;
    }
    if (!shortDescription.trim() || !fullDescription.trim()) {
      setFormError('Both short description and full description are required.');
      return;
    }
    if (!coverImage || !isApprovedLocalImagePath(coverImage)) {
      setFormError('Please select a cover image from the YatraNest destination photo library.');
      return;
    }
    if (!bestTimeToVisit.trim() || !recommendedDuration.trim()) {
      setFormError('Please specify best time to visit and recommended duration.');
      return;
    }

    setSaving(true);
    try {
      await saveDestinationForAdmin({
        destinationId: isEditing ? destinationId : undefined,
        destinationName: destinationName.trim(),
        slug: toSlug(slug || destinationName, 140),
        stateId: selectedState.stateId,
        stateName: selectedState.stateName,
        cityId: selectedCity.cityId,
        cityName: selectedCity.cityName,
        shortDescription: shortDescription.trim(),
        fullDescription: fullDescription.trim(),
        coverImage: resolveImageUrl(coverImage),
        galleryImages: galleryImages
          .map((img) => resolveImageUrl(img))
          .filter((img) => isApprovedLocalImagePath(img)),
        destinationType: destinationType.trim() || 'Hill Station',
        bestTimeToVisit: bestTimeToVisit.trim(),
        recommendedDuration: recommendedDuration.trim(),
        highlights: parseLines(highlightsText),
        popularAttractions: parseLines(attractionsText),
        activities: parseLines(activitiesText),
        travelTips: parseLines(tipsText),
        location: {
          region: region.trim(),
          districtOrArea: districtOrArea.trim(),
          nearestHub: nearestHub.trim(),
        },
        isFeatured,
        isPublished,
        isSampleSeed: false,
      });

      navigate('/admin/destinations');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save destination.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 bg-[#FFF9EF] flex items-center justify-center gap-2 text-sm text-[#525B58]">
        <Loader2 className="w-5 h-5 animate-spin text-[#E98B32]" aria-hidden="true" />
        Loading destination editor...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="py-16 bg-[#FFF9EF]">
        <div className="max-w-xl mx-auto px-4 text-center space-y-4">
          <p className="text-sm text-[#9B3B1E]">{loadError}</p>
          <Link
            to="/admin/destinations"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Destinations
          </Link>
        </div>
      </div>
    );
  }

  const selectedCoverMeta = getImageAssetByPath(coverImage);

  return (
    <div className="py-10 sm:py-14 bg-[#FFF9EF]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to="/admin/destinations"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C3C] hover:text-[#E98B32] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Destination Manager
            </Link>
            <h1 className="font-display text-3xl font-bold text-[#174C3C]">
              {isEditing ? `Edit: ${destinationName}` : 'Add New Destination'}
            </h1>
          </div>
        </div>

        {(states.length === 0 || cities.length === 0) && (
          <div className="rounded-xl bg-[#F7EFE2] border border-[#E98B32]/40 p-4 text-sm text-[#252B29] flex flex-wrap items-center justify-between gap-3">
            <span>
              You need at least one state and one city before creating a destination.
            </span>
            <Link
              to="/admin/locations"
              className="px-3.5 py-2 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-xs font-semibold"
            >
              Go to States & Cities
            </Link>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white rounded-2xl border border-[#174C3C]/12 p-6 sm:p-8 space-y-8"
        >
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-[#C96F48]/10 border border-[#C96F48]/40 p-4 text-sm text-[#9B3B1E] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Core Identity */}
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Basic Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Destination Name *
                </label>
                <input
                  type="text"
                  value={destinationName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. Kodagu (Coorg)"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  URL Slug *
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setSlug(toSlug(e.target.value, 140));
                  }}
                  maxLength={140}
                  placeholder="e.g. kodagu"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  State *
                </label>
                <select
                  value={stateId}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                >
                  <option value="">Select state</option>
                  {states.map((s) => (
                    <option key={s.stateId} value={s.stateId}>
                      {s.stateName} {!s.isActive ? '(Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  City / Hub *
                </label>
                <select
                  value={cityId}
                  onChange={(e) => setCityId(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                >
                  <option value="">Select city</option>
                  {filteredCities.map((c) => (
                    <option key={c.cityId} value={c.cityId}>
                      {c.cityName} {!c.isActive ? '(Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Destination Category *
                </label>
                <select
                  value={destinationType}
                  onChange={(e) => setDestinationType(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                >
                  {DESTINATION_TYPES.map((typeName) => (
                    <option key={typeName} value={typeName}>
                      {typeName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Best Time to Visit *
                </label>
                <input
                  type="text"
                  value={bestTimeToVisit}
                  onChange={(e) => setBestTimeToVisit(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. October – March"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Recommended Duration *
                </label>
                <input
                  type="text"
                  value={recommendedDuration}
                  onChange={(e) => setRecommendedDuration(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. 3–4 Days"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#174C3C]">
                  Short Summary *
                </label>
                <span className="text-xs text-[#525B58] tabular-nums">
                  {shortDescription.length}/500
                </span>
              </div>
              <textarea
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                maxLength={500}
                placeholder="Concise summary displayed on destination cards..."
                className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                Full Destination Overview *
              </label>
              <textarea
                rows={5}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                maxLength={5000}
                placeholder="Rich travel description for the destination details page..."
                className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
              />
            </div>
          </div>

          {/* Static Local Destination Photography Selection */}
          <div className="space-y-6 pt-6 border-t border-[#174C3C]/10">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#174C3C] flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#E98B32]" aria-hidden="true" />
                Destination Photography Library
              </h2>
              <p className="text-xs text-[#525B58] mt-1">
                Select verified local photographs from the YatraNest destination library. Selected asset paths are stored directly in Cloud Firestore.
              </p>
            </div>

            {/* Cover Image Selection */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-[#174C3C]">
                  Selected Cover Image *
                </label>
                {coverImage && (
                  <button
                    type="button"
                    onClick={() => setCoverImage('')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#9B3B1E] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove cover selection
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center bg-[#FFF9EF] p-4 rounded-xl border border-[#174C3C]/12">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F7EFE2] border border-[#174C3C]/12">
                  {coverImage ? (
                    <ImageWithFallback
                      src={coverImage}
                      alt={selectedCoverMeta?.alt || 'Selected cover preview'}
                      artworkVariant="kodagu-ridges"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#525B58]">
                      No cover selected
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <p className="text-sm font-semibold text-[#174C3C]">
                    {selectedCoverMeta ? selectedCoverMeta.label : 'Choose a cover photograph below'}
                  </p>
                  {coverImage && (
                    <p className="text-xs font-mono text-[#525B58] break-all">
                      {coverImage}
                    </p>
                  )}
                  <p className="text-xs text-[#525B58]">
                    Click any photograph in the library grid below to set it as the cover image.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {imageLibrary.map((asset) => {
                  const isSelected = coverImage === asset.path;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        setCoverImage(asset.path);
                        setFormError('');
                      }}
                      className={`group relative text-left rounded-xl overflow-hidden border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32] ${
                        isSelected
                          ? 'border-[#174C3C] ring-2 ring-[#E98B32] bg-[#F7EFE2]'
                          : 'border-[#174C3C]/15 bg-white hover:border-[#174C3C]/40'
                      }`}
                    >
                      <div className="relative aspect-[4/3] bg-[#F7EFE2] overflow-hidden">
                        <ImageWithFallback
                          src={asset.path}
                          alt={asset.alt}
                          artworkVariant="kodagu-ridges"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        {isSelected && (
                          <span
                            aria-label="Selected cover"
                            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#174C3C] text-[#FFF9EF] flex items-center justify-center shadow"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="text-xs font-semibold text-[#174C3C] truncate">
                          {asset.label}
                        </p>
                        <p className="text-[11px] text-[#525B58] truncate">{asset.region}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gallery Images Multi-Select */}
            <div className="space-y-4 pt-4 border-t border-[#174C3C]/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#174C3C] tabular-nums">
                  Gallery Images ({galleryImages.length}/12 selected)
                </label>
                {galleryImages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setGalleryImages([])}
                    className="text-xs font-semibold text-[#9B3B1E] hover:underline cursor-pointer"
                  >
                    Clear gallery selection
                  </button>
                )}
              </div>

              {galleryImages.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FFF9EF] p-3.5 rounded-xl border border-[#174C3C]/12">
                  {galleryImages.map((imgPath, idx) => {
                    const meta = getImageAssetByPath(imgPath);
                    return (
                      <div
                        key={`${imgPath}-${idx}`}
                        className="relative rounded-xl overflow-hidden bg-white border border-[#174C3C]/12"
                      >
                        <div className="aspect-[4/3] bg-[#F7EFE2]">
                          <ImageWithFallback
                            src={imgPath}
                            alt={meta?.alt || `Gallery image ${idx + 1}`}
                            artworkVariant="kodagu-ridges"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveGalleryImage(idx)}
                          aria-label={`Remove ${meta?.label || `gallery image ${idx + 1}`}`}
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#252B29]/80 text-[#FFF9EF] hover:bg-[#9B3B1E] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <p className="p-2 text-[11px] font-medium text-[#174C3C] truncate">
                          {meta?.label || imgPath}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#525B58] bg-[#FFF9EF] p-3.5 rounded-xl border border-[#174C3C]/10">
                  No gallery photographs selected yet. Click thumbnails below to add or remove gallery photos.
                </p>
              )}

              <div>
                <p className="text-xs font-medium text-[#525B58] mb-2">
                  Toggle images to include in this destination’s gallery:
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {imageLibrary.map((asset) => {
                    const inGallery = galleryImages.includes(asset.path);
                    return (
                      <button
                        key={`gal-${asset.id}`}
                        type="button"
                        onClick={() => handleToggleGalleryImage(asset.path)}
                        className={`relative text-left rounded-lg overflow-hidden border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E98B32] ${
                          inGallery
                            ? 'border-[#174C3C] ring-2 ring-[#174C3C]'
                            : 'border-[#174C3C]/15 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="relative aspect-[4/3] bg-[#F7EFE2]">
                          <ImageWithFallback
                            src={asset.path}
                            alt={asset.alt}
                            artworkVariant="kodagu-ridges"
                            className="w-full h-full object-cover"
                          />
                          {inGallery && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#E98B32] text-[#252B29] flex items-center justify-center shadow">
                              <Check className="w-3 h-3" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <p className="px-2 py-1.5 text-[11px] font-medium text-[#174C3C] truncate bg-white">
                          {asset.label.split(' · ')[0]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Highlights, Attractions, Activities & Tips */}
          <div className="space-y-4 pt-6 border-t border-[#174C3C]/10">
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Itinerary Notes & Highlights (One per line)
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Key Highlights (max 12)
                </label>
                <textarea
                  rows={4}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder="One highlight per line..."
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Popular Attractions (max 15)
                </label>
                <textarea
                  rows={4}
                  value={attractionsText}
                  onChange={(e) => setAttractionsText(e.target.value)}
                  placeholder="One attraction per line..."
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Activities & Experiences (max 15)
                </label>
                <textarea
                  rows={4}
                  value={activitiesText}
                  onChange={(e) => setActivitiesText(e.target.value)}
                  placeholder="One activity per line..."
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Travel Tips (max 12)
                </label>
                <textarea
                  rows={4}
                  value={tipsText}
                  onChange={(e) => setTipsText(e.target.value)}
                  placeholder="One practical tip per line..."
                  className="w-full p-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>
            </div>
          </div>

          {/* Regional Location Metadata */}
          <div className="space-y-4 pt-6 border-t border-[#174C3C]/10">
            <h2 className="font-display text-xl font-semibold text-[#174C3C]">
              Location & Access Details
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Region
                </label>
                <input
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Southern Western Ghats"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  District / Area
                </label>
                <input
                  type="text"
                  value={districtOrArea}
                  onChange={(e) => setDistrictOrArea(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Kodagu District, Karnataka"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#174C3C] mb-1.5">
                  Nearest Transit Corridors
                </label>
                <input
                  type="text"
                  value={nearestHub}
                  onChange={(e) => setNearestHub(e.target.value)}
                  maxLength={160}
                  placeholder="e.g. Mysuru & Bengaluru corridors"
                  className="w-full h-11 px-3 rounded-lg border border-[#174C3C]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#E98B32]"
                />
              </div>
            </div>
          </div>

          {/* Publishing & Visibility */}
          <div className="pt-6 border-t border-[#174C3C]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2.5 text-sm font-medium text-[#174C3C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 accent-[#174C3C]"
                />
                <span>Featured Destination</span>
              </label>

              <label className="flex items-center gap-2.5 text-sm font-medium text-[#174C3C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#174C3C]"
                />
                <span>Published (Visible to Travellers)</span>
              </label>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/admin/destinations"
                className="px-4 py-2.5 rounded-lg border border-[#174C3C]/20 text-sm font-semibold text-[#174C3C] hover:bg-[#F7EFE2]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C3C] hover:bg-[#10372B] text-[#FFF9EF] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
                {isEditing ? 'Save Changes' : 'Create Destination'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
