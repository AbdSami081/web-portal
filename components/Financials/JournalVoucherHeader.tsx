import { Input } from "@/components/ui/input";
import { useShallow } from "zustand/react/shallow";
import { useJournalVoucherDocument } from "@/stores/financial/useJournalVoucherDocument";
import { UicFieldGrid, UicFieldSlot } from "@/components/ui-customization/UicFieldSlot";

type JournalVoucherHeaderProps = {
  isFieldVisible: (field: string) => boolean;
};

export function JournalVoucherHeader({ isFieldVisible }: JournalVoucherHeaderProps) {
  const header = useJournalVoucherDocument(
    useShallow((s) => ({
      PostingDate: s.PostingDate,
      DueDate: s.DueDate,
      TaxDate: s.TaxDate,
      Memo: s.Memo,
      Reference: s.Reference,
      Reference2: s.Reference2,
      Reference3: s.Reference3,
    }))
  );
  const setField = useJournalVoucherDocument((s) => s.setField);

  return (
    <UicFieldGrid variant="columns" columns={2} className="grid grid-cols-3 gap-4 p-4 border rounded-md">
      {isFieldVisible("PostingDate") && (
        <UicFieldSlot fieldKey="PostingDate" defaultOrder={20}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="PostingDate">Posting Date</label>
            <Input id="PostingDate" name="PostingDate" type="date" className="h-8" value={header.PostingDate}
              onChange={(e) => setField("PostingDate", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("DueDate") && (
        <UicFieldSlot fieldKey="DueDate" defaultOrder={30}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="DueDate">Due Date</label>
            <Input id="DueDate" name="DueDate" type="date" className="h-8" value={header.DueDate}
              onChange={(e) => setField("DueDate", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("TaxDate") && (
        <UicFieldSlot fieldKey="TaxDate" defaultOrder={40}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="TaxDate">Document Date</label>
            <Input id="TaxDate" name="TaxDate" type="date" className="h-8" value={header.TaxDate}
              onChange={(e) => setField("TaxDate", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Reference") && (
        <UicFieldSlot fieldKey="Reference" defaultOrder={120}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Reference">Reference 1</label>
            <Input id="Reference" name="Reference" className="h-8" value={header.Reference}
              onChange={(e) => setField("Reference", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Reference2") && (
        <UicFieldSlot fieldKey="Reference2" defaultOrder={130}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Reference2">Reference 2</label>
            <Input id="Reference2" name="Reference2" className="h-8" value={header.Reference2}
              onChange={(e) => setField("Reference2", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Reference3") && (
        <UicFieldSlot fieldKey="Reference3" defaultOrder={140}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Reference3">Reference 3</label>
            <Input id="Reference3" name="Reference3" className="h-8" value={header.Reference3}
              onChange={(e) => setField("Reference3", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Memo") && (
        <UicFieldSlot fieldKey="Memo" defaultOrder={50}>
          <div className="col-span-3">
            <label className="text-xs text-gray-500" htmlFor="Memo">Remarks</label>
            <Input id="Memo" name="Memo" className="h-8" value={header.Memo}
              onChange={(e) => setField("Memo", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
    </UicFieldGrid>
  );
}
