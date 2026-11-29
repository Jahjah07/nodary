// DGS-10 §8. Only a separately built qualification candidate records local timings.
const enabled = process.env.NEXT_PUBLIC_NODARY_BENCHMARK === "1";

export function benchmarkStart() {
  return enabled ? performance.now() : undefined;
}

export function benchmarkEnd(metric: string, start: number | undefined) {
  if (enabled && start !== undefined) performance.measure(metric, { start, end: performance.now() });
}
