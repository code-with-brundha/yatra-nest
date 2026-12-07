import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { buildWishlistDocId, wishlistService } from '../services/wishlistService';
import type { WishlistItemType } from '../types/travel';

interface WishlistButtonProps {
  itemType: WishlistItemType;
  itemId: string;
  slug: string;
  title: string;
  subtitle: string;
  image: string;
  stateName: string;
  className?: string;
}

export const WishlistButton: React.FC<WishlistButtonProps> = ({
  itemType,
  itemId,
  slug,
  title,
  subtitle,
  image,
  stateName,
  className = '',
}) => {
  const navigate = useNavigate();
  const { currentUser, isAuthenticated, isEmailVerified } = useAuth();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (!currentUser || !isEmailVerified) {
      setSaved(false);
      return;
    }
    const targetId = buildWishlistDocId(currentUser.uid, itemType, itemId);
    wishlistService
      .listUserWishlist(currentUser.uid)
      .then((items) => {
        if (active) {
          setSaved(items.some((item) => item.wishlistId === targetId));
        }
      })
      .catch(() => {
        if (active) setSaved(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isEmailVerified, itemId, itemType]);

  const handleToggle = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (!isEmailVerified || !currentUser) {
      navigate('/verify-email');
      return;
    }

    setBusy(true);
    try {
      if (saved) {
        await wishlistService.removeItem(currentUser.uid, itemType, itemId);
        setSaved(false);
      } else {
        await wishlistService.addItem({
          itemType,
          itemId,
          slug,
          title,
          subtitle,
          image,
          stateName,
        });
        setSaved(true);
      }
    } catch {
      // Errors logged in service handler
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      aria-label={saved ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
      title={saved ? 'Saved in Wishlist' : 'Save to Wishlist'}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-all cursor-pointer disabled:opacity-60 ${
        saved
          ? 'bg-[#C96F48] border-[#C96F48] text-[#FFF9EF] shadow-sm'
          : 'bg-[#FFF9EF]/90 border-[#174C3C]/15 text-[#174C3C] hover:border-[#C96F48] hover:text-[#C96F48]'
      } ${className}`}
    >
      <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
    </button>
  );
};
