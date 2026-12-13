import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/** Free-to-use photos from Unsplash (unsplash.com/license). */
const PHOTOS = [
  'photo-1470229722913-7c0e2dbbafd3', // concert lights
  'photo-1574629810360-7efbbe195018', // football
  'photo-1503095396549-807759245b35', // theatre stage
  'photo-1540575467063-178a50c2df87', // conference
  'photo-1501386761578-eac5c94b800a', // concert crowd
].map((id) => `https://images.unsplash.com/${id}?w=1920&q=70&auto=format&fit=crop`);

const SLIDE_MS = 6000;

/** Faded photos of concerts, sports and shows that crossfade behind the top of the page. */
export function HeroBackdrop() {
  const { pathname } = useLocation();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % PHOTOS.length), SLIDE_MS);
    return () => clearInterval(id);
  }, []);
  // Only the browse pages; event, checkout and booking pages have their own photos.
  if (pathname !== '/' && pathname !== '/events') return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[85vh] overflow-hidden">
      {PHOTOS.map((src, i) => (
        <div
          key={src}
          className={`hero-slide absolute inset-0 bg-cover bg-center transition-opacity duration-[1500ms] ease-in-out ${i === index ? 'opacity-40' : 'opacity-0'}`}
          style={{ backgroundImage: `url(${src})` }}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/50 to-black" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-transparent to-black/40" />
    </div>
  );
}
