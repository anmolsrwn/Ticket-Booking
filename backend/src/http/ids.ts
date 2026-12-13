const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a well-formed UUID. Malformed ids are treated as "not found" by the API. */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

/** Throws `notFound()` unless `id` is a well-formed UUID, so bad ids never reach SQL. */
export function assertUuid(id: string, notFound: () => Error): void {
  if (!isUuid(id)) throw notFound();
}
