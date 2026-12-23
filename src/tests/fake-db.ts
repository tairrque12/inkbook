type Result = { data?: unknown; error?: { message: string; code?: string } | null };
export type Call = { table: string; op: string; args: unknown[] };

/** Supabase stand-in: every filter chains, each `from()` takes the next result, all calls are recorded. */
export function fakeDb(...results: Result[]) {
  const calls: Call[] = [];
  const db = {
    from(table: string) {
      const result = { data: null, error: null, ...results.shift() };
      const query: unknown = new Proxy(
        {},
        {
          get(_t, op: string) {
            if (op === "then") return (ok: (r: unknown) => unknown) => Promise.resolve(result).then(ok);
            return (...args: unknown[]) => {
              calls.push({ table, op, args });
              return query;
            };
          },
        }
      );
      return query;
    },
  };
  return {
    db: db as never,
    calls,
    has: (op: string, ...args: unknown[]) =>
      calls.some((c) => c.op === op && JSON.stringify(c.args) === JSON.stringify(args)),
  };
}
