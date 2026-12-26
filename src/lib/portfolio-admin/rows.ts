export async function allRows<T>(
  read: (start: number, end: number) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await read(rows.length, rows.length + 199);
    if (error || !Array.isArray(data)) throw Error('Unable to load records');
    rows.push(...data);
    if (data.length < 200) return rows;
  }
}
