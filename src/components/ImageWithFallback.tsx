import React, { useEffect, useState } from 'react';
import { ArtworkVariant } from '../data/destinations';
import { resolveImageUrl } from '../services/imageService';
import { DestinationArtwork } from './DestinationArtwork';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  artworkVariant: ArtworkVariant;
  className?: string;
  priority?: boolean;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  artworkVariant,
  className = 'w-full h-full object-cover',
  priority = false,
}) => {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = resolveImageUrl(src);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return <DestinationArtwork variant={artworkVariant} title={alt} className={className} />;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
