/**
 * Provenance for the footer. CI and the Dockerfile pass GIT_SHA and BUILD_TIME as build-time
 * environment variables. Local builds fall back to "dev" and the current time.
 */
const rawSha = process.env.GIT_SHA?.trim() ?? "";
const rawTime = process.env.BUILD_TIME?.trim() ?? "";

const parsed = rawTime ? new Date(rawTime) : new Date();
const builtAt = Number.isNaN(parsed.getTime()) ? new Date() : parsed;

export const buildInfo = {
  sha: /^[0-9a-f]{7,40}$/i.test(rawSha) ? rawSha.slice(0, 7) : "dev",
  fullSha: /^[0-9a-f]{7,40}$/i.test(rawSha) ? rawSha : "",
  builtAt,
  builtAtIso: builtAt.toISOString(),
  builtAtLabel: builtAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }),
};
