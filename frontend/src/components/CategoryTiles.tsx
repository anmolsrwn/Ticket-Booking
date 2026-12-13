import { Link } from 'react-router-dom';
import type { Category } from '../api/types';

const ORDER: Category[] = ['concert', 'sports', 'theatre', 'conference'];
import { CATEGORY_BLURBS, CATEGORY_TITLES, categoryPhoto } from '../lib/eventMedia';

/** Big photo tiles; each opens the page for one type of event. */
export function CategoryTiles() {
  return (
    <nav aria-label="Browse by type" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {ORDER.map((category) => (
        <Link
          key={category}
          to={`/category/${category}`}
          className="group relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl border border-white/10 p-4 hover:border-white/30 sm:aspect-[5/4] sm:p-5"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-cover bg-center opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-90"
            style={{ backgroundImage: `url(${categoryPhoto(category)})` }}
          />
          <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/40 to-transparent" />
          <span className="text-xl font-semibold tracking-tight sm:text-2xl">{CATEGORY_TITLES[category]}</span>
          <span className="mt-0.5 text-sm text-neutral-300">{CATEGORY_BLURBS[category]}</span>
        </Link>
      ))}
    </nav>
  );
}
