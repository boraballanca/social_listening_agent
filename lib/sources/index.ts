import { blueskyAdapter } from "./bluesky";
import { sampleAdapter } from "./sample";
import type { SourceAdapter, SourceName } from "./types";

// Adding a new platform = write an adapter file and add one line here.
const adapters: Record<SourceName, SourceAdapter> = {
  sample: sampleAdapter,
  bluesky: blueskyAdapter,
};

export function getAdapter(source: SourceName): SourceAdapter {
  return adapters[source];
}
