import { useEffect, useState } from "react";
import { getDocumentSeriesList } from "@/api+/sap/master/seriesService";

/**
 * Resolves a raw Series number (all SAP's document GET responses carry) to its display
 * name, by looking it up in that document type's full series list. Used only for an
 * already-loaded document — a new document's Series name comes straight from
 * useDefaultSeries instead, since SeriesService_GetDefaultSeries already returns the name.
 */
export function useSeriesName(
  objectCode: string | number | null | undefined,
  seriesNumber: number | string | null | undefined,
  options: { skip?: boolean } = {}
): { name: string | null; loading: boolean } {
  const { skip = false } = options;
  const [state, setState] = useState<{ name: string | null; loading: boolean }>({
    name: null,
    loading: false,
  });

  useEffect(() => {
    const seriesNum = Number(seriesNumber);
    if (skip || objectCode == null || objectCode === "" || !seriesNum || seriesNum <= 0) {
      setState({ name: null, loading: false });
      return;
    }

    let cancelled = false;
    setState({ name: null, loading: true });

    getDocumentSeriesList(objectCode)
      .then((list) => {
        if (cancelled) return;
        const match = list.find((s) => Number(s.Series) === seriesNum);
        setState({ name: match?.Name ?? null, loading: false });
      })
      .catch(() => {
        if (cancelled) return;
        setState({ name: null, loading: false });
      });

    return () => {
      cancelled = true;
    };
  }, [objectCode, seriesNumber, skip]);

  return state;
}
