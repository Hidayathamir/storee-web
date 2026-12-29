import {
  Baby,
  BookOpen,
  Car,
  CookingPot,
  Cpu,
  Dumbbell,
  Gamepad2,
  LayoutGrid,
  PawPrint,
  Pencil,
  Shirt,
  Smartphone,
  Sofa,
  Sparkles,
  Tag,
  Utensils,
  Watch,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { Category } from '@/types/api';

import { useCategories } from '../api/get-categories';

// The reason the icon comes from the name is because a category has no picture of its own, and the shop names are English or Indonesian.
const ICONS: [RegExp, React.ElementType][] = [
  [/phone|handphone|\bhp\b|gadget/i, Smartphone],
  [/elek|elec|komputer|computer|laptop/i, Cpu],
  [/rumah|home|dapur|kitchen/i, CookingPot],
  [/furnitur|mebel/i, Sofa],
  [/fashion|pakaian|baju|cloth|shirt/i, Shirt],
  [/tulis|stationer|kantor|office/i, Pencil],
  [/buku|book/i, BookOpen],
  [/bayi|baby|anak|kid/i, Baby],
  [/sport|olahraga|fitness/i, Dumbbell],
  [/game|mainan|toy|hobi|hobby/i, Gamepad2],
  [/makan|minum|food|drink|grocer/i, Utensils],
  [/cantik|beauty|kosmetik|cosmetic|health|sehat/i, Sparkles],
  [/mobil|motor|otomotif|auto/i, Car],
  [/hewan|pet/i, PawPrint],
  [/jam|watch|aksesori|accessor/i, Watch],
];
const iconOf = (name: string) =>
  ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? Tag;

const MAX_TILES = 8;
const tile =
  'flex h-full min-h-28 w-full flex-col items-center justify-start gap-2 rounded-lg border bg-card px-1 py-3 text-center text-xs font-medium transition-colors hover:border-primary sm:px-3 sm:text-sm';
const bubble =
  'flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-primary';

const CategoryTile = ({ category }: { category: Category }) => {
  const Icon = iconOf(category.name);
  return (
    <Link
      to={{
        pathname: paths.products.getHref(),
        search: `?category_id=${category.id}`,
      }}
      className={tile}
    >
      <span className={bubble}>
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <span className="line-clamp-2 w-full break-words">{category.name}</span>
    </Link>
  );
};

export const CategoryTiles = () => {
  const [showAll, setShowAll] = useState(false);
  const categories = useCategories().data ?? [];
  if (categories.length === 0) return null;
  const hasMore = !showAll && categories.length > MAX_TILES;
  const shown = hasMore ? categories.slice(0, MAX_TILES - 1) : categories;
  return (
    <section aria-labelledby="home-categories" className="mb-8">
      <h2 id="home-categories" className="mb-3 text-lg font-semibold">
        Categories
      </h2>
      <ul className="grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
        {shown.map((category) => (
          <li key={category.id}>
            <CategoryTile category={category} />
          </li>
        ))}
        {hasMore && (
          <li>
            <button
              type="button"
              className={tile}
              onClick={() => setShowAll(true)}
            >
              <span className={bubble}>
                <LayoutGrid className="size-6" aria-hidden="true" />
              </span>
              Show all
            </button>
          </li>
        )}
      </ul>
    </section>
  );
};
