import { useState, type FormEvent } from 'react';
import type { EventSearch } from '../api/events';
import { CATEGORIES, type Category } from '../api/types';
import { parsePriceToCents } from '../lib/format';
import { FormField } from './FormField';
import { SelectField } from './SelectField';

const EMPTY = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };
type Fields = typeof EMPTY;
type Errors = Partial<Record<keyof Fields, string>>;

/** Turns the form into a search, or returns the field errors. */
export function toSearch(fields: Fields): { search: EventSearch } | { errors: Errors } {
  const errors: Errors = {};
  const priceError = 'Enter a price like 25 or 25.50';
  const minPrice = fields.minPrice.trim() ? parsePriceToCents(fields.minPrice) : undefined;
  const maxPrice = fields.maxPrice.trim() ? parsePriceToCents(fields.maxPrice) : undefined;
  if (minPrice === null) errors.minPrice = priceError;
  if (maxPrice === null) errors.maxPrice = priceError;
  if (minPrice != null && maxPrice != null && maxPrice < minPrice) errors.maxPrice = 'Max price must be at least the min price';
  if (fields.from && fields.to && fields.to < fields.from) errors.to = 'End date must be on or after the start date';
  if (Object.keys(errors).length) return { errors };

  const search: EventSearch = {};
  if (fields.name.trim()) search.name = fields.name.trim();
  if (fields.venue.trim()) search.venue = fields.venue.trim();
  if (fields.category) search.category = fields.category as Category;
  if (fields.from) search.from = fields.from;
  if (fields.to) search.to = fields.to;
  if (minPrice != null) search.minPrice = minPrice;
  if (maxPrice != null) search.maxPrice = maxPrice;
  return { search };
}

/** The form fields for a search, e.g. one made on the front page or a category tile. */
function toFields(search: EventSearch | null): Fields {
  const price = (cents?: number) => (cents == null ? '' : String(cents / 100));
  return {
    name: search?.name ?? '',
    venue: search?.venue ?? '',
    category: search?.category ?? '',
    from: search?.from ?? '',
    to: search?.to ?? '',
    minPrice: price(search?.minPrice),
    maxPrice: price(search?.maxPrice),
  };
}

interface SearchFormProps {
  /** The search to start with. */
  initial?: EventSearch | null;
  /** Leave out the category filter, on a page that is already for one category. */
  hideCategory?: boolean;
  onSearch(search: EventSearch): void;
  onClear(): void;
}

export function SearchForm({ initial = null, hideCategory = false, onSearch, onClear }: SearchFormProps) {
  const [fields, setFields] = useState<Fields>(() => toFields(initial));
  const [errors, setErrors] = useState<Errors>({});

  const set = (key: keyof Fields) => (e: { target: { value: string } }) => setFields((f) => ({ ...f, [key]: e.target.value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = toSearch(fields);
    if ('errors' in result) return setErrors(result.errors);
    setErrors({});
    onSearch(result.search);
  }

  function clear() {
    setFields(EMPTY);
    setErrors({});
    onClear();
  }

  return (
    <form role="search" aria-label="Search events" noValidate onSubmit={submit} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField className="flex-1" label="Name" value={fields.name} onChange={set('name')} placeholder="Search by event name, like Rock Night" />
        <div className="flex gap-2">
          <button type="submit" className="flex-1 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black hover:bg-white/85 sm:flex-none">
            Search
          </button>
          <button type="button" onClick={clear} className="flex-1 rounded-full bg-white/10 px-6 py-2.5 text-sm font-medium hover:bg-white/15 sm:flex-none">
            Clear
          </button>
        </div>
      </div>
      <div className={`grid grid-cols-2 gap-3 border-t border-white/10 pt-4 md:grid-cols-3 ${hideCategory ? 'lg:grid-cols-5' : 'lg:grid-cols-6'}`}>
        <FormField label="Venue" value={fields.venue} onChange={set('venue')} placeholder="Any venue" />
        {!hideCategory && (
          <SelectField
            label="Category"
            value={fields.category}
            onChange={set('category')}
            options={[{ value: '', label: 'Any category' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
          />
        )}
        <FormField label="From" type="date" value={fields.from} error={errors.from} onChange={set('from')} />
        <FormField label="To" type="date" value={fields.to} error={errors.to} onChange={set('to')} />
        <FormField label="Min price" inputMode="decimal" value={fields.minPrice} error={errors.minPrice} onChange={set('minPrice')} placeholder="$0" />
        <FormField label="Max price" inputMode="decimal" value={fields.maxPrice} error={errors.maxPrice} onChange={set('maxPrice')} placeholder="No limit" />
      </div>
    </form>
  );
}
