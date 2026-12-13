import { useState, type FormEvent } from 'react';
import type { EventSearch } from '../api/events';
import { CATEGORIES, type Category } from '../api/types';
import { parsePriceToCents } from '../lib/format';
import { FormField } from './FormField';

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

interface SearchFormProps {
  onSearch(search: EventSearch): void;
  onClear(): void;
}

export function SearchForm({ onSearch, onClear }: SearchFormProps) {
  const [fields, setFields] = useState<Fields>(EMPTY);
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
    <form role="search" aria-label="Search events" noValidate onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Name" value={fields.name} onChange={set('name')} placeholder="e.g. Rock Night" />
        <FormField label="Venue" value={fields.venue} onChange={set('venue')} placeholder="e.g. City Arena" />
        <div>
          <label htmlFor="search-category" className="mb-1 block text-sm font-medium text-slate-700">
            Category
          </label>
          <select
            id="search-category"
            value={fields.category}
            onChange={set('category')}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm capitalize"
          >
            <option value="">Any category</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Min price" inputMode="decimal" value={fields.minPrice} error={errors.minPrice} onChange={set('minPrice')} />
          <FormField label="Max price" inputMode="decimal" value={fields.maxPrice} error={errors.maxPrice} onChange={set('maxPrice')} />
        </div>
        <FormField label="From" type="date" value={fields.from} error={errors.from} onChange={set('from')} />
        <FormField label="To" type="date" value={fields.to} error={errors.to} onChange={set('to')} />
        <div className="flex items-end gap-2 lg:col-span-2">
          <button type="submit" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Search
          </button>
          <button type="button" onClick={clear} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
            Clear
          </button>
        </div>
      </div>
    </form>
  );
}
