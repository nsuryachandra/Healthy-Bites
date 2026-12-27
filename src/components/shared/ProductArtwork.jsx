import { cn } from '@/lib/cn';
import heroImg from '@/assets/images/greens-bowl.jpg';
import mediumFruitImg from '@/assets/images/medium-fruit-box.jpg';
import largeFruitImg from '@/assets/images/hero.jpg';
import freshJuiceImg from '@/assets/images/fresh-juice.jpg';
import chickenBowlImg from '@/assets/images/chicken-bowl.jpg';

const LOCAL_PHOTO_MAP = {
  hero: heroImg,
  'medium-fruit-box': mediumFruitImg,
  'large-fruit-box': largeFruitImg,
  'fresh-juice': freshJuiceImg,
  'chicken-bowl': chickenBowlImg,
};

/**
 * Editorial food photography renderer.
 * Always prioritizes genuine product photos uploaded via Admin (`imageUrl`),
 * falling back to verified local high-resolution photography (offline-ready in Android APK).
 */
export function ProductArtwork({ imageUrl, imageKey, alt, className, eager = false }) {
  const src = imageUrl || LOCAL_PHOTO_MAP[imageKey] || heroImg;
  return (
    <img
      src={src}
      alt={alt || 'Healthy Bites fresh food subscription'}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn('h-full w-full object-cover', className)}
    />
  );
}
