import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ResizableTable } from "@/components/Custom/ResizableTable";
import {
  getJournalVouchers,
  getJournalVoucherEntries,
  postJournalVoucherClose,
  JournalVoucherListRow,
  JournalVoucherEntryRow,
} from "@/api+/sap/financial/financialService";

const VOUCHER_COLUMNS = [
  { key: "BatchNum", title: "Journal Voucher No.", width: 170 },
  { key: "Status", title: "Status", width: 100 },
  { key: "DateID", title: "Date", width: 120 },
  { key: "LocTotal", title: "Total (LC)", width: 140 },
  { key: "UserName", title: "User", width: 150 },
  { key: "Remarks", title: "Remarks", width: 260 },
];

const ENTRY_COLUMNS = [
  { key: "TransId", title: "Trans. No.", width: 120 },
  { key: "BtfStatus", title: "Status", width: 100 },
  { key: "LocTotal", title: "Total (LC)", width: 140 },
  { key: "FcTotal", title: "Total (FC)", width: 140 },
  { key: "Memo", title: "Remarks", width: 320 },
  { key: "IsCoEntry", title: "Cost Center Transfer", width: 170 },
];

const formatDate = (value: string) => (value ? String(value).split("T")[0] : "");
const formatAmount = (value: number) => Number(value || 0).toFixed(2);
const formatStatus = (value: string) => (value === "O" ? "Open" : value === "C" ? "Closed" : value || "");
const formatYesNo = (value: string) => (value === "Y" ? "Yes" : "No");

type JournalVoucherListProps = {
  onAddToNewVoucher: () => void;
  reloadToken: number;
};

export function JournalVoucherList({ onAddToNewVoucher, reloadToken }: JournalVoucherListProps) {
  const [openOnly, setOpenOnly] = useState(true);
  const [vouchers, setVouchers] = useState<JournalVoucherListRow[]>([]);
  const [entries, setEntries] = useState<JournalVoucherEntryRow[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPosting, setIsPosting] = useState(false);

  const loadVouchers = (cancelledRef?: { current: boolean }) => {
    setIsLoading(true);
    return getJournalVouchers(openOnly)
      .then((rows) => {
        if (cancelledRef?.current) return;
        setVouchers(rows);
        setSelected(null);
        setEntries([]);
      })
      .catch(() => {
        if (!cancelledRef?.current) toast.error("Failed to load Journal Vouchers.");
      })
      .finally(() => {
        if (!cancelledRef?.current) setIsLoading(false);
      });
  };

  useEffect(() => {
    const cancelledRef = { current: false };
    loadVouchers(cancelledRef);
    return () => {
      cancelledRef.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openOnly, reloadToken]);

  const handleSelect = async (batchNum: number) => {
    setSelected(batchNum);
    try {
      setEntries(await getJournalVoucherEntries(batchNum));
    } catch {
      toast.error("Failed to load voucher entries.");
      setEntries([]);
    }
  };

  const selectedVoucher = vouchers.find((v) => v.BatchNum === selected);

  const handlePostVoucher = async () => {
    if (!selected) return;
    setIsPosting(true);
    try {
      await postJournalVoucherClose(selected);
      toast.success(`Journal Voucher ${selected} posted successfully.`);
      await loadVouchers();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.error?.message?.value ||
          error?.response?.data?.error ||
          "Failed to post Journal Voucher."
      );
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <div className="p-6 flex flex-col gap-4">
      <div className="flex items-center justify-end">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={openOnly} onCheckedChange={(v) => setOpenOnly(!!v)} />
          Open Only
        </label>
      </div>

      <ResizableTable
        columns={VOUCHER_COLUMNS}
        data={vouchers}
        emptyMessage={isLoading ? "Loading..." : "No Journal Vouchers found."}
        rowClassName={(row) =>
          `cursor-pointer ${selected === row.BatchNum ? "bg-emerald-50" : "hover:bg-slate-50"}`
        }
        renderRow={(row) => (
          <>
            <td className="py-2 px-4" onClick={() => handleSelect(row.BatchNum)}>{row.BatchNum}</td>
            <td className="py-2 px-4" onClick={() => handleSelect(row.BatchNum)}>{formatStatus(row.Status)}</td>
            <td className="py-2 px-4" onClick={() => handleSelect(row.BatchNum)}>{formatDate(row.DateID)}</td>
            <td className="py-2 px-4 text-right" onClick={() => handleSelect(row.BatchNum)}>{formatAmount(row.LocTotal)}</td>
            <td className="py-2 px-4" onClick={() => handleSelect(row.BatchNum)}>{row.UserName}</td>
            <td className="py-2 px-4" onClick={() => handleSelect(row.BatchNum)}>{row.Remarks}</td>
          </>
        )}
      />

      <ResizableTable
        columns={ENTRY_COLUMNS}
        data={entries}
        emptyMessage={selected ? "This voucher has no entries." : "Select a Journal Voucher to see its entries."}
        renderRow={(row) => (
          <>
            <td className="py-2 px-4">{row.TransId}</td>
            <td className="py-2 px-4">{formatStatus(row.BtfStatus)}</td>
            <td className="py-2 px-4 text-right">{formatAmount(row.LocTotal)}</td>
            <td className="py-2 px-4 text-right">{formatAmount(row.FcTotal)}</td>
            <td className="py-2 px-4">{row.Memo}</td>
            <td className="py-2 px-4">{formatYesNo(row.IsCoEntry)}</td>
          </>
        )}
      />

      <div className="flex items-center justify-end gap-3">
        <Button type="button" onClick={onAddToNewVoucher}>
          Add Journal Entry to New Voucher
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={!selectedVoucher || selectedVoucher.Status !== "O" || isPosting}
          onClick={handlePostVoucher}
        >
          {isPosting ? "Posting..." : "Post Voucher"}
        </Button>
      </div>
    </div>
  );
}
