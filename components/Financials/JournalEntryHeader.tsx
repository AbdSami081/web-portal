import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useShallow } from "zustand/react/shallow";
import { useJournalEntryDocument } from "@/stores/financial/useJournalEntryDocument";
import { useDefaultSeries } from "@/hooks/useDefaultSeries";
import { getTransactionCodes } from "@/api+/sap/financial/financialService";
import { getBusinessPartnerProjects, getFactoringIndicators } from "@/api+/sap/BusinessPartner/BPService";
import { getRemarksTemplates, RemarksTemplate } from "@/api+/sap/master-data";
import { FieldLookupButton } from "@/components/shared/FieldLookupButton";
import { GenericModal } from "@/modals/GenericModal";
import { UicFieldGrid, UicFieldSlot } from "@/components/ui-customization/UicFieldSlot";

const ALWAYS_LOCKED_ONCE_POSTED = new Set(["Series", "PostingDate", "TaxDate"]);
const JOURNAL_ENTRY_OBJECT_CODE = "30";

// SAP stores Origin as a TransTypesEnum member ("ttGeneralReleaseFromStock") naming the
// document that generated this journal entry. Show the readable document name instead.
const formatOrigin = (value: string) =>
  value ? value.replace(/^tt/, "").replace(/([a-z])([A-Z])/g, "$1 $2") : "";

type JournalEntryHeaderProps = {
  isFieldVisible: (field: string) => boolean;
  isPosted: boolean;
  isEditing: boolean;
};

export function JournalEntryHeader({ isFieldVisible, isPosted, isEditing }: JournalEntryHeaderProps) {
  const header = useJournalEntryDocument(
    useShallow((s) => ({
      DocEntry: s.DocEntry,
      Series: s.Series,
      PostingDate: s.PostingDate,
      DueDate: s.DueDate,
      TaxDate: s.TaxDate,
      Memo: s.Memo,
      Reference: s.Reference,
      Reference2: s.Reference2,
      Reference3: s.Reference3,
      TransactionCode: s.TransactionCode,
      ProjectCode: s.ProjectCode,
      Indicator: s.Indicator,
      BlanketAgreementNumber: s.BlanketAgreementNumber,
      Origin: s.Origin,
      OriginNo: s.OriginNo,
    }))
  );
  const setField = useJournalEntryDocument((s) => s.setField);

  const [transactionCodes, setTransactionCodes] = useState<{ Code: string; Name: string }[]>([]);
  const [indicators, setIndicators] = useState<{ IndicatorCode: string; IndicatorName: string }[]>([]);
  const [projects, setProjects] = useState<{ Code: string; Name: string }[]>([]);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [remarksTemplates, setRemarksTemplates] = useState<RemarksTemplate[]>([]);
  const [remarksTemplateCode, setRemarksTemplateCode] = useState("");
  const [remarksTemplateModalOpen, setRemarksTemplateModalOpen] = useState(false);
  const [remarksTemplatesLoading, setRemarksTemplatesLoading] = useState(false);

  useEffect(() => {
    getTransactionCodes()
      .then(setTransactionCodes)
      .catch(() => setTransactionCodes([]));
    getFactoringIndicators()
      .then(setIndicators)
      .catch(() => setIndicators([]));
  }, []);

  const loadProjects = () => {
    if (projects.length > 0 || projectsLoading) return;
    setProjectsLoading(true);
    getBusinessPartnerProjects()
      .then((rows) => setProjects(rows as { Code: string; Name: string }[]))
      .catch(() => setProjects([]))
      .finally(() => setProjectsLoading(false));
  };

  const loadRemarksTemplates = () => {
    if (remarksTemplates.length > 0 || remarksTemplatesLoading) return;
    setRemarksTemplatesLoading(true);
    getRemarksTemplates()
      .then(setRemarksTemplates)
      .catch(() => setRemarksTemplates([]))
      .finally(() => setRemarksTemplatesLoading(false));
  };

  const seriesResult = useDefaultSeries(JOURNAL_ENTRY_OBJECT_CODE, { skip: isPosted });
  useEffect(() => {
    if (!isPosted && seriesResult.series != null) {
      setField("Series", String(seriesResult.series));
    }
  }, [isPosted, seriesResult.series, setField]);

  const fieldDisabled = (key: string) => {
    if (!isPosted) return false;
    if (ALWAYS_LOCKED_ONCE_POSTED.has(key)) return true;
    return !isEditing;
  };

  return (
    <UicFieldGrid variant="columns" columns={2} className="grid grid-cols-4 gap-x-4 gap-y-2 p-4 border rounded-md">
      {isFieldVisible("Series") && (
        <UicFieldSlot fieldKey="Series" defaultOrder={10}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Series">Series</label>
            <Input id="Series" name="Series" className="h-8 bg-slate-50 cursor-not-allowed" value={header.Series}
              disabled title={seriesResult.seriesName ?? undefined} readOnly />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("PostingDate") && (
        <UicFieldSlot fieldKey="PostingDate" defaultOrder={20}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="PostingDate">Posting Date</label>
            <Input id="PostingDate" name="PostingDate" type="date" className="h-8" value={header.PostingDate}
              disabled={fieldDisabled("PostingDate")}
              onChange={(e) => setField("PostingDate", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("DueDate") && (
        <UicFieldSlot fieldKey="DueDate" defaultOrder={30}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="DueDate">Due Date</label>
            <Input id="DueDate" name="DueDate" type="date" className="h-8" value={header.DueDate}
              disabled={fieldDisabled("DueDate")}
              onChange={(e) => setField("DueDate", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("TaxDate") && (
        <UicFieldSlot fieldKey="TaxDate" defaultOrder={40}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="TaxDate">Doc. Date</label>
            <Input id="TaxDate" name="TaxDate" type="date" className="h-8" value={header.TaxDate}
              disabled={fieldDisabled("TaxDate")}
              onChange={(e) => setField("TaxDate", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("RemarksTemplate") && (
        <UicFieldSlot fieldKey="RemarksTemplate" defaultOrder={45}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="RemarksTemplate">Remarks Template</label>
            <div className="flex items-center gap-1 w-full">
              <Input id="RemarksTemplate" name="RemarksTemplate" className="h-8 bg-slate-50 cursor-not-allowed"
                value={remarksTemplateCode} disabled readOnly />
              <FieldLookupButton
                hasValue={Boolean(remarksTemplateCode)}
                onSearch={() => {
                  loadRemarksTemplates();
                  setRemarksTemplateModalOpen(true);
                }}
                onClear={() => setRemarksTemplateCode("")}
                disabled={fieldDisabled("Memo")}
                className="h-8 w-8 shrink-0"
              />
            </div>
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Memo") && (
        <UicFieldSlot fieldKey="Memo" defaultOrder={50}>
          <div className="col-span-4">
            <label className="text-xs text-gray-500" htmlFor="Memo">Remarks</label>
            <Input id="Memo" name="Memo" className="h-8" value={header.Memo}
              disabled={fieldDisabled("Memo")}
              onChange={(e) => setField("Memo", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Origin") && (
        <UicFieldSlot fieldKey="Origin" defaultOrder={60}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Origin">Origin</label>
            <Input id="Origin" name="Origin" className="h-8 bg-slate-50 cursor-not-allowed" value={formatOrigin(header.Origin)} disabled readOnly />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("OriginNo") && (
        <UicFieldSlot fieldKey="OriginNo" defaultOrder={70}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="OriginNo">Origin No.</label>
            <Input id="OriginNo" name="OriginNo" className="h-8 bg-slate-50 cursor-not-allowed" value={header.OriginNo} disabled readOnly />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("TransNo") && (
        <UicFieldSlot fieldKey="TransNo" defaultOrder={80}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="TransNo">Trans. No.</label>
            <Input id="TransNo" name="TransNo" className="h-8 bg-slate-50 cursor-not-allowed" value={header.DocEntry ? String(header.DocEntry) : ""} disabled readOnly />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("TransactionCode") && (
        <UicFieldSlot fieldKey="TransactionCode" defaultOrder={90}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="TransactionCode">Trans. Code</label>
            <Select
              value={header.TransactionCode || undefined}
              disabled={fieldDisabled("TransactionCode")}
              onValueChange={(value) => setField("TransactionCode", value)}
            >
              <SelectTrigger id="TransactionCode" name="TransactionCode" className="h-8 w-full">
                <SelectValue placeholder="-" />
              </SelectTrigger>
              <SelectContent>
                {transactionCodes.map((tc) => (
                  <SelectItem key={tc.Code} value={tc.Code}>{tc.Name || tc.Code}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("ProjectCode") && (
        <UicFieldSlot fieldKey="ProjectCode" defaultOrder={100}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="ProjectCode">Project</label>
            <div className="flex items-center gap-1 w-full">
              <Input id="ProjectCode" name="ProjectCode" className="h-8 bg-slate-50 cursor-not-allowed"
                value={header.ProjectCode} disabled readOnly />
              <FieldLookupButton
                hasValue={Boolean(header.ProjectCode)}
                onSearch={() => {
                  loadProjects();
                  setProjectModalOpen(true);
                }}
                onClear={() => setField("ProjectCode", "")}
                disabled={fieldDisabled("ProjectCode")}
                className="h-8 w-8 shrink-0"
              />
            </div>
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Indicator") && (
        <UicFieldSlot fieldKey="Indicator" defaultOrder={110}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Indicator">Indicator</label>
            <Select
              value={header.Indicator || undefined}
              disabled={fieldDisabled("Indicator")}
              onValueChange={(value) => setField("Indicator", value)}
            >
              <SelectTrigger id="Indicator" name="Indicator" className="h-8 w-full">
                <SelectValue placeholder="-" />
              </SelectTrigger>
              <SelectContent>
                {indicators.map((ind) => (
                  <SelectItem key={ind.IndicatorCode} value={ind.IndicatorCode}>
                    {ind.IndicatorCode} - {ind.IndicatorName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Reference") && (
        <UicFieldSlot fieldKey="Reference" defaultOrder={120}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Reference">Ref. 1</label>
            <Input id="Reference" name="Reference" className="h-8" value={header.Reference}
              disabled={fieldDisabled("Reference")}
              onChange={(e) => setField("Reference", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Reference2") && (
        <UicFieldSlot fieldKey="Reference2" defaultOrder={130}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Reference2">Ref. 2</label>
            <Input id="Reference2" name="Reference2" className="h-8" value={header.Reference2}
              disabled={fieldDisabled("Reference2")}
              onChange={(e) => setField("Reference2", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("Reference3") && (
        <UicFieldSlot fieldKey="Reference3" defaultOrder={140}>
          <div>
            <label className="text-xs text-gray-500" htmlFor="Reference3">Ref. 3</label>
            <Input id="Reference3" name="Reference3" className="h-8" value={header.Reference3}
              disabled={fieldDisabled("Reference3")}
              onChange={(e) => setField("Reference3", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}
      {isFieldVisible("BlanketAgreementNumber") && (
        <UicFieldSlot fieldKey="BlanketAgreementNumber" defaultOrder={150}>
          <div className="col-span-4">
            <label className="text-xs text-gray-500" htmlFor="BlanketAgreementNumber">Blanket Agreement</label>
            <Input id="BlanketAgreementNumber" name="BlanketAgreementNumber" className="h-8" value={header.BlanketAgreementNumber}
              disabled={fieldDisabled("BlanketAgreementNumber")}
              onChange={(e) => setField("BlanketAgreementNumber", e.target.value)} />
          </div>
        </UicFieldSlot>
      )}

      <GenericModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        data={projects}
        isLoading={projectsLoading}
        onSelect={(value) => {
          const selected = projects.find((p) => p.Code === value);
          if (!selected) return;
          setField("ProjectCode", selected.Code);
          setProjectModalOpen(false);
        }}
        columns={[
          { key: "Code", label: "Project Code" },
          { key: "Name", label: "Project Name" },
        ]}
        title="List of Projects"
        getSelectValue={(item: any) => item.Code}
      />

      <GenericModal
        open={remarksTemplateModalOpen}
        onClose={() => setRemarksTemplateModalOpen(false)}
        data={remarksTemplates}
        isLoading={remarksTemplatesLoading}
        onSelect={(value) => {
          const selected = remarksTemplates.find((t) => t.Code === value);
          if (!selected) return;
          setRemarksTemplateCode(selected.Code);
          setField("Memo", selected.Text || selected.Name);
          setRemarksTemplateModalOpen(false);
        }}
        columns={[
          { key: "Code", label: "Code" },
          { key: "Name", label: "Name" },
          { key: "Text", label: "Remarks" },
        ]}
        title="Remarks Templates"
        getSelectValue={(item: any) => item.Code}
      />
    </UicFieldGrid>
  );
}
