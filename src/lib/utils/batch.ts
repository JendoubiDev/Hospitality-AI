/**
 * Run an async op over many items in bounded parallel batches. Used by fan-out
 * crons (email reminders, Stripe charges) to avoid both a slow one-by-one await
 * loop AND an unbounded Promise.all that would blow past provider rate limits or
 * the function's time budget. Mirrors the chunked Promise.allSettled the Stripe
 * crons already use.
 */
export async function runInBatches<T, R>(
  items: T[],
  fn: (item: T, index: number) => Promise<R>,
  size = 10,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = [];
  for (let i = 0; i < items.length; i += size) {
    const batch = items.slice(i, i + size);
    const settled = await Promise.allSettled(batch.map((item, j) => fn(item, i + j)));
    results.push(...settled);
  }
  return results;
}
