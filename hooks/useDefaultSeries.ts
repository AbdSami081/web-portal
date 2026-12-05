import { useEffect, useState } from "react";
import { getDefaultSeries } from "@/api+/sap/master/seriesService";
import { getSapErrorMessage } from "@/lib/errorHelper";

export interface UseDefaultSeriesResult {
  series: number | null;
  seriesName: string | null;
  loading: boolean;
  error: string | null;
}

/**
 * Fetches the current user's default SAP numbering series for a document type.
 * Deliberately uncached (no sessionStorage, no in-memory map): the caller must pass
 * `skip: true` while editing an existing document so this never re-fetches or overwrites
 * an already-saved Series, and every "new document" mount gets a fresh, per-user fetch.
 */
export function useDefaultSeries(
  objectCode: string | number | null | undefined,
  options: { skip?: boolean } = {}
): UseDefaultSeriesResult {
  const { skip = false } = options;
  const [state, setState] = useState<UseDefaultSeriesResult>({
    series: null,
    seriesName: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (skip || objectCode === null || objectCode === undefined || objectCode === "") {
      return;
    }

    let cancelled = false;
    setState({ series: null, seriesName: null, loading: true, error: null });

    getDefaultSeries(objectCode)
      .then((result) => {
        if (cancelled) return;
        if (!result.hasSeries) {
          setState({
            series: null,
            seriesName: null,
            loading: false,
            error: result.error || "No default series is configured for this document type.",
          });
          return;
        }
        setState({ series: result.series, seriesName: result.seriesName, loading: false, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ series: null, seriesName: null, loading: false, error: getSapErrorMessage(err) });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objectCode, skip]);

  return state;
}
