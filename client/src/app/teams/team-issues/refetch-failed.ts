export type LookupQuery = {
  isError(): boolean;
  data(): unknown;
  refetch(): unknown;
};

export function hasFailedWithoutData(queries: readonly LookupQuery[]) {
  return queries.some((query) => query.isError() && query.data() === undefined);
}

export function refetchFailed(queries: readonly LookupQuery[]) {
  for (const query of queries) {
    if (query.isError()) void query.refetch();
  }
}
