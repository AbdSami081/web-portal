"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { ArrowRight, Loader2, Search, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { getDocumentsList } from "@/api+/sap/common/documentService";
import { getDocumentSeriesList } from "@/api+/sap/master/seriesService";
import { listCustomizableDocuments, type UicDocumentOption } from "@/lib/config/uiCustomization/documentCatalog";
import { useAuth } from "@/context/authContext";
import { useDocumentFieldAccess } from "@/hooks/useDocumentFieldAccess";

// This page's own menu entry (lib/menu-data.ts, "Open Items List") carries
// objectCode 900001 - a made-up code (no real SAP document behind this report)
// used only as the docType key for the Administration > Fields Access page,
// so admins can restrict which of the columns below a user sees.
const OPEN_ITEMS_FIELD_ACCESS_DOCTYPE = "900001";

/* ----------------------------- Helpers ----------------------------- */

const PAGE_SIZE = 20;
const SKELETON_ROWS = 10;

// Data columns in the order they render - keyed the same as OPEN_ITEMS_REPORT_FIELDS
// (lib/config/documentFieldsConfig.ts) so isColumnVisible(key) can hide any of them.
const DATA_COLUMNS: { key: string; title: string }[] = [
  { key: "DocNum", title: "Doc No." },
  { key: "Series", title: "Series" },
  { key: "CardCode", title: "BP Code" },
  { key: "CardName", title: "BP Name" },
  { key: "DocDate", title: "Posting Date" },
  { key: "DocDueDate", title: "Due Date" },
  { key: "DocTotal", title: "Total" },
  { key: "BalanceDue", title: "Balance Due" },
];

const money = (n: number, currency = "AUD") =>
  `${currency} ${Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (iso?: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y.slice(2)}`;
};

// SAP Service Layer resource name (same names getDocumentsList/api/Documents/
// getAll and components/Custom/HeaderAction.tsx's arrow navigation already use)
// for each document's edit-page url. listCustomizableDocuments() - the same
// allowed-documents catalog the UI Customization template editor's "Document
// Layout" tab uses (app/dashboard/ui-customization/templates/[code]/page.tsx)
// - gives the allowed, module-grouped document list; this just adds the
// resource name each one needs to fetch its open documents. Several urls
// intentionally share a resource (e.g. "InventoryGenExits" for both Good
// Issue and Issue For Production) because that is how the SAP object itself
// is split by use, not by a different Service Layer resource.
const RESOURCE_BY_URL: Record<string, string> = {
  "/dashboard/sales/quotation/new": "Quotations",
  "/dashboard/sales/order": "Orders",
  "/dashboard/sales/delivery": "DeliveryNotes",
  "/dashboard/sales/invoice": "Invoices",
  "/dashboard/sales/return": "Returns",
  "/dashboard/sales/return_request": "ReturnRequest",
  "/dashboard/sales/ar_creditmemo": "CreditNotes",
  "/dashboard/sales/dp_request": "DownPayments",
  "/dashboard/sales/dp_invoice": "DownPayments",

  "/dashboard/purchase/request/new": "PurchaseRequests",
  "/dashboard/purchase/quotation/new": "PurchaseQuotations",
  "/dashboard/purchase/order/new": "PurchaseOrders",
  "/dashboard/purchase/grpo/new": "PurchaseDeliveryNotes",
  "/dashboard/purchase/invoice/new": "PurchaseInvoices",
  "/dashboard/purchase/reserve-invoice/new": "ReservePurchaseInvoices",
  "/dashboard/purchase/apcreditmemo": "PurchaseCreditNotes",
  "/dashboard/purchase/apdownpaymentrequest": "PurchaseDownPayments",
  "/dashboard/purchase/apdownpaymentinvoice": "PurchaseDownPayments",
  "/dashboard/purchase/goodsreturnrequest": "GoodsReturnRequest",
  "/dashboard/purchase/goodsreturn": "PurchaseReturns",

  "/dashboard/inventory/transfer-request": "InventoryTransferRequests",
  "/dashboard/inventory/transfer": "StockTransfers",
  "/dashboard/inventory/Good_Issue": "InventoryGenExits",
  "/dashboard/inventory/good_receipt": "InventoryGenEntries",

  "/dashboard/production/production-order": "ProductionOrders",
  "/dashboard/production/issue-for-production": "InventoryGenExits",
  "/dashboard/production/receipt-from-production": "InventoryGenEntries",
};

interface OpenItemRow {
  docEntry: number;
  docNum: number;
  series: number;
  cardCode: string;
  cardName: string;
  docDate: string;
  docDueDate: string;
  docTotal: number;
  balanceDue: number;
  currency: string;
}

const normalizeRow = (d: any): OpenItemRow => ({
  docEntry: Number(d.DocEntry),
  docNum: Number(d.DocNum),
  series: Number(d.Series ?? 0),
  cardCode: d.CardCode ?? "",
  cardName: d.CardName ?? "",
  docDate: d.DocDate ?? "",
  docDueDate: d.DocDueDate ?? "",
  docTotal: Number(d.DocTotal ?? 0),
  balanceDue: Number(d.DocTotal ?? 0) - Number(d.PaidToDate ?? 0),
  currency: d.DocCurrency ?? "AUD",
});

export default function OpenItemsReportPage() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isPermissionsLoading } = useAuth();

  // Per-user column visibility, same mechanism document pages use (Administration
  // > Fields Access). Not yet configured for a user (list empty) means "show
  // everything" - it only starts hiding columns once an admin explicitly picks
  // a subset for that user, so this never blanks the report by default.
  const [fieldAccess, setFieldAccess] = React.useState<string[]>([]);
  useDocumentFieldAccess(user?.empId, pathname, OPEN_ITEMS_FIELD_ACCESS_DOCTYPE, setFieldAccess);
  const isColumnVisible = React.useCallback(
    (key: string) => fieldAccess.length === 0 || fieldAccess.includes(key),
    [fieldAccess]
  );

  // Dropdown only offers document types the logged-in user's module
  // permissions allow - the exact same catalog + filtering the UI
  // Customization template editor's "Document Layout" tab uses to list
  // "Edit UI" targets (app/dashboard/ui-customization/templates/[code]/page.tsx).
  const permissionsPending =
    isPermissionsLoading && (!user?.allowedModules || user.allowedModules.length === 0);

  const allowedDocTypes = React.useMemo(
    () => listCustomizableDocuments(user?.allowedModules).filter((d) => RESOURCE_BY_URL[d.url]),
    [user?.allowedModules]
  );
  const groups = React.useMemo(
    () => Array.from(new Set(allowedDocTypes.map((t) => t.module))),
    [allowedDocTypes]
  );

  const [docType, setDocType] = React.useState<UicDocumentOption | null>(null);
  // Series number -> its display name (e.g. "Primary", branch-specific series),
  // same lookup hooks/useSeriesName.ts uses for a single document, batched
  // once per selected document type instead of once per row.
  const [seriesMap, setSeriesMap] = React.useState<Record<number, string>>({});
  const [rows, setRows] = React.useState<OpenItemRow[]>([]);
  const [skip, setSkip] = React.useState(0);
  const [hasMore, setHasMore] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");

  // Pick a default once the allowed list is known, and keep the current
  // selection if it is still allowed (e.g. permissions re-resolve).
  React.useEffect(() => {
    if (!allowedDocTypes.length) {
      setDocType(null);
      return;
    }
    setDocType((prev) => (prev && allowedDocTypes.includes(prev) ? prev : allowedDocTypes[0]));
  }, [allowedDocTypes]);

  // getDocumentsList (api/Documents/getAll/{resource}) returns every document
  // of that resource regardless of status - this page's whole point is
  // "open only", so the Open filter is applied client-side here. There is no
  // server-side open-items filter for this generic list API yet.
  const fetchOpenItems = React.useCallback(
    async (nextSkip: number, append: boolean) => {
      if (!docType) return;
      const resource = RESOURCE_BY_URL[docType.url];
      if (!resource) return;
      append ? setLoadingMore(true) : setLoading(true);
      setError("");
      try {
        const raw = (await getDocumentsList(resource, nextSkip, PAGE_SIZE)) || [];
        const openOnly = raw.filter((d: any) => d.DocumentStatus === "bost_Open");
        const mapped = openOnly.map(normalizeRow);
        setRows((prev) => (append ? [...prev, ...mapped] : mapped));
        setSkip(nextSkip + raw.length);
        setHasMore(raw.length === PAGE_SIZE);
      } catch (err) {
        console.error("[Open Items] load error", err);
        setError("Open items load failed. Please try again later.");
      } finally {
        append ? setLoadingMore(false) : setLoading(false);
      }
    },
    [docType]
  );

  React.useEffect(() => {
    if (!docType) {
      setLoading(false);
      return;
    }
    setRows([]);
    setSkip(0);
    setHasMore(true);
    fetchOpenItems(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docType]);

  React.useEffect(() => {
    if (!docType?.objectCode) {
      setSeriesMap({});
      return;
    }
    let cancelled = false;
    getDocumentSeriesList(docType.objectCode)
      .then((list) => {
        if (cancelled) return;
        const map: Record<number, string> = {};
        for (const s of list) map[Number(s.Series)] = s.Name;
        setSeriesMap(map);
      })
      .catch(() => {
        if (!cancelled) setSeriesMap({});
      });
    return () => {
      cancelled = true;
    };
  }, [docType?.objectCode]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.cardCode, r.cardName, String(r.docNum)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [rows, query]);

  const handleOpen = (r: OpenItemRow) => {
    if (!docType) return;
    router.push(`${docType.url}?docEntry=${r.docEntry}`);
  };

  if (permissionsPending) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!allowedDocTypes.length) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-2 bg-background text-center">
        <p className="text-sm font-medium text-foreground">No document type is available to you here.</p>
        <p className="text-xs text-muted-foreground">
          Contact your IT administrator to request module clearance.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Page header */}
      <header className="flex items-center justify-between gap-4 border-b px-6 py-3.5">
        <h1 className="text-base font-semibold text-foreground">Open Items List</h1>

        <div className="flex items-center gap-2">
          <select
            value={docType?.id ?? ""}
            onChange={(e) => {
              const found = allowedDocTypes.find((t) => t.id === e.target.value);
              if (found) setDocType(found);
            }}
            className="h-9 rounded-lg border bg-background px-2 text-sm"
          >
            {groups.map((group) => (
              <optgroup key={group} label={group}>
                {allowedDocTypes.filter((t) => t.module === group).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by BP code/name or doc no..."
              className="rounded-lg bg-background pl-9 pr-8"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Table card */}
      <main className="flex min-h-0 flex-1 flex-col gap-3 p-6">
        <div className="min-h-0 flex-1 overflow-auto rounded-lg border bg-background">
          <Table className="w-max min-w-full border-separate border-spacing-0 text-sm">
            <TableHeader className="sticky top-0 z-10">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12 bg-brand-dark-soft text-center text-xs font-semibold text-white">
                  S#
                </TableHead>
                <TableHead className="w-16 bg-brand-dark-soft text-center text-xs font-semibold text-white">
                  Actions
                </TableHead>
                {isColumnVisible("DocNum") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[130px]">
                    Doc No.
                  </TableHead>
                )}
                {isColumnVisible("Series") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[130px]">
                    Series
                  </TableHead>
                )}
                {isColumnVisible("CardCode") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[130px]">
                    BP Code
                  </TableHead>
                )}
                {isColumnVisible("CardName") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[190px]">
                    BP Name
                  </TableHead>
                )}
                {isColumnVisible("DocDate") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[120px]">
                    Posting Date
                  </TableHead>
                )}
                {isColumnVisible("DocDueDate") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[120px]">
                    Due Date
                  </TableHead>
                )}
                {isColumnVisible("DocTotal") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[150px] text-right">
                    Total
                  </TableHead>
                )}
                {isColumnVisible("BalanceDue") && (
                  <TableHead className="bg-brand-dark-soft text-xs font-semibold text-white min-w-[150px] text-right">
                    Balance Due
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading &&
                Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="odd:bg-background even:bg-muted/40">
                    <TableCell className="py-2 text-center">
                      <Skeleton className="mx-auto h-4 w-4" />
                    </TableCell>
                    <TableCell className="py-2 text-center">
                      <Skeleton className="mx-auto h-6 w-6 rounded-full" />
                    </TableCell>
                    {DATA_COLUMNS.filter((c) => isColumnVisible(c.key)).map((c) => (
                      <TableCell key={c.key} className="py-2">
                        <Skeleton className="h-4 w-full max-w-[140px]" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}

              {!loading && (error || filtered.length === 0) && (
                <TableRow>
                  <TableCell
                    colSpan={2 + DATA_COLUMNS.filter((c) => isColumnVisible(c.key)).length}
                    className="h-32 text-center text-muted-foreground"
                  >
                    {error || `No open ${(docType?.title ?? "").toLowerCase()} documents found.`}
                  </TableCell>
                </TableRow>
              )}

              {!loading &&
                filtered.map((r, idx) => (
                  <TableRow
                    key={r.docEntry}
                    onDoubleClick={() => handleOpen(r)}
                    className="cursor-pointer odd:bg-background even:bg-muted/40 hover:bg-emerald-50"
                  >
                    <TableCell className="py-1.5 text-center text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="py-1.5 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpen(r);
                        }}
                        aria-label={`Open ${docType?.title ?? "document"} ${r.docNum}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#0D0D0D] transition-colors hover:bg-[#0D0D0D] hover:text-white"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </TableCell>
                    {isColumnVisible("DocNum") && (
                      <TableCell className="py-1.5 font-medium">{r.docNum}</TableCell>
                    )}
                    {isColumnVisible("Series") && (
                      <TableCell className="py-1.5">{seriesMap[r.series] ?? (r.series ? String(r.series) : "")}</TableCell>
                    )}
                    {isColumnVisible("CardCode") && <TableCell className="py-1.5">{r.cardCode}</TableCell>}
                    {isColumnVisible("CardName") && <TableCell className="py-1.5">{r.cardName}</TableCell>}
                    {isColumnVisible("DocDate") && (
                      <TableCell className="py-1.5">{formatDate(r.docDate)}</TableCell>
                    )}
                    {isColumnVisible("DocDueDate") && (
                      <TableCell className="py-1.5">{formatDate(r.docDueDate)}</TableCell>
                    )}
                    {isColumnVisible("DocTotal") && (
                      <TableCell className="py-1.5 text-right tabular-nums">{money(r.docTotal, r.currency)}</TableCell>
                    )}
                    {isColumnVisible("BalanceDue") && (
                      <TableCell className="py-1.5 text-right tabular-nums">{money(r.balanceDue, r.currency)}</TableCell>
                    )}
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>

        {!loading && !error && hasMore && (
          <div className="flex justify-center">
            <Button variant="outline" disabled={loadingMore} onClick={() => fetchOpenItems(skip, true)}>
              {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : "Load More"}
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
