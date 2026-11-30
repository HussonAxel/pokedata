import { orpc } from "@/utils/orpc";

/* Statistiques mensuelles, rechargées par `ingest:strategy` : une heure de fraîcheur suffit. */
const STRATEGY_STALE_TIME = 60 * 60 * 1000;

export const formatsOptions = () =>
  orpc.strategy.formats.queryOptions({ staleTime: STRATEGY_STALE_TIME });

export const formatUsageOptions = (formatId: string) =>
  orpc.strategy.usage.queryOptions({
    input: { formatId, locale: "fr" },
    staleTime: STRATEGY_STALE_TIME,
  });

export const pokemonFormatsOptions = (identifier: string) =>
  orpc.strategy.pokemonFormats.queryOptions({
    input: { identifier },
    staleTime: STRATEGY_STALE_TIME,
  });

export const pokemonAnalysisOptions = (formatId: string, identifier: string) =>
  orpc.strategy.analysis.queryOptions({
    input: { formatId, identifier, locale: "fr" },
    staleTime: STRATEGY_STALE_TIME,
  });
