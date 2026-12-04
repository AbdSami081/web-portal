"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BankingDocumentLayout } from "@/components/Banking/BankingDocumentLayout";
import { BankingFooter } from "@/components/Banking/BankingFooter";
import { BankingRecordActions } from "@/components/Banking/BankingRecordActions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

type PaymentDirection = "incoming" | "outgoing";
type PartnerType = "Customer" | "Vendor" | "Account";

type PaymentLine = {
  id: number;
  selected: boolean;
  documentNo: string;
  installment: string;
  documentType: string;
  date: string;
  total: string;
  tax: string;
  balance: string;
  discount: string;
  rounding: string;
  payment: string;
  departments: string;
  lineOfBusiness: string;
};

type PaymentLineField = Exclude<keyof PaymentLine, "id" | "selected">;

type PaymentDocument = {
  code: string;
  name: string;
  partnerType: PartnerType;
  partnerAddressType: string;
  partnerAddress: string;
  contactPerson: string;
  project: string;
  blanketAgreement: string;
  number: string;
  series: string;
  postingDate: string;
  dueDate: string;
  documentDate: string;
  reference: string;
  transactionNo: string;
  taxCode: string;
  taxBase: string;
  branch: string;
  branchRegNo: string;
  displayMatchingBillingAddress: boolean;
  paymentOnAccount: boolean;
  accountAmount: string;
  taxAmount: string;
  totalDue: string;
  remarks: string;
  lines: PaymentLine[];
};

const inputClass = "h-7 rounded-md border border-slate-300 bg-white px-2 text-sm focus-visible:ring-1";
const headerInputClass = `${inputClass} w-40 max-w-full`;
const partnerInputClass = `${inputClass} w-56 max-w-full`;
const mutedInputClass = `${inputClass} bg-slate-100`;
const compactInputClass = `${inputClass} w-full`;
const compactMutedInputClass = `${compactInputClass} bg-slate-100`;
const lineColumns: { key: PaymentLineField | "selected" | "star" | "department"; label: string }[] = [
  { key: "selected", label: "Selected" },
  { key: "documentNo", label: "Document No." },
  { key: "installment", label: "Installment" },
  { key: "documentType", label: "Document Type" },
  { key: "date", label: "Date" },
  { key: "star", label: "*" },
  { key: "total", label: "Total" },
  { key: "tax", label: "WTax Amount" },
  { key: "balance", label: "Balance Due" },
  { key: "discount", label: "Cash Discount %" },
  { key: "rounding", label: "Total Rounding Amount" },
  { key: "payment", label: "Total Payment" },
  { key: "departments", label: "Departments" },
  { key: "lineOfBusiness", label: "Line of Business" },
  { key: "department", label: "Depa…" },
];

const emptyLine = (id: number): PaymentLine => ({
  id,
  selected: false,
  documentNo: "",
  installment: "",
  documentType: "",
  date: "",
  total: "",
  tax: "",
  balance: "",
  discount: "",
  rounding: "",
  payment: "",
  departments: "",
  lineOfBusiness: "",
});

function currentDate() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function emptyPayment(direction: PaymentDirection): PaymentDocument {
  const date = currentDate();
  return {
    code: "",
    name: "",
    partnerType: direction === "incoming" ? "Customer" : "Vendor",
    partnerAddressType: "",
    partnerAddress: "",
    contactPerson: "",
    project: "",
    blanketAgreement: "",
    number: "",
    series: "Primary",
    postingDate: date,
    dueDate: date,
    documentDate: date,
    reference: "",
    transactionNo: "",
    taxCode: "",
    taxBase: "",
    branch: "Al-Khobar HQ",
    branchRegNo: "AKH",
    displayMatchingBillingAddress: false,
    paymentOnAccount: false,
    accountAmount: "0.00",
    taxAmount: "",
    totalDue: "",
    remarks: "",
    lines: Array.from({ length: 4 }, (_, index) => emptyLine(index + 1)),
  };
}

function Field({
  label,
  value,
  onChange,
  disabled = false,
  type = "text",
  compact = false,
  partner = false,
  className = compact ? compactInputClass : inputClass,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  type?: string;
  compact?: boolean;
  partner?: boolean;
  className?: string;
}) {
  return (
    <label
      className={`grid items-center text-slate-700 ${
        partner
          ? "grid-cols-[130px_224px] gap-2 text-sm"
          : compact
          ? "grid-cols-[90px_228px] gap-0 text-sm sm:grid-cols-[110px_256px]"
          : "grid-cols-[110px_minmax(0,1fr)] gap-2 text-sm"
      }`}
    >
      <span className={partner ? "whitespace-nowrap" : undefined}>{label}</span>
      <Input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.value)}
        className={className}
      />
    </label>
  );
}

export function BankingPaymentDocument({ direction }: { direction: PaymentDirection }) {
  const incoming = direction === "incoming";
  const title = incoming ? "Incoming Payments" : "Outgoing Payments";
  const lowerTitle = incoming ? "incoming payment" : "outgoing payment";
  const storageKey = `banking-${direction}-payments`;
  const addressLabel = incoming ? "Bill To" : "Pay To";
  const addressOptions = incoming
    ? ["Primary Address", "Billing Address"]
    : ["Primary", "Payment"];
  const [form, setForm] = useState<PaymentDocument>(() => emptyPayment(direction));
  const [records, setRecords] = useState<PaymentDocument[]>([]);
  const [search, setSearch] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) {
          throw new Error("Saved payment data is not a list.");
        }
        setRecords(parsed as PaymentDocument[]);
      }
    } catch {
      toast.error(`Saved ${title.toLowerCase()} could not be loaded.`);
    }
  }, [storageKey, title]);

  const nextNumber = useMemo(
    () => String(Math.max(0, ...records.map((record) => Number(record.number) || 0)) + 1),
    [records],
  );

  const resetForm = (values: PaymentDocument = emptyPayment(direction)) => setForm(values);

  const update = <K extends keyof PaymentDocument,>(key: K, value: PaymentDocument[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const updateLine = (id: number, key: PaymentLineField, value: string) => {
    setForm((previous) => ({
      ...previous,
      lines: previous.lines.map((line) => line.id === id ? { ...line, [key]: value } : line),
    }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const number = form.number || nextNumber;
    if (records.some((record) => record.number === number)) {
      toast.error(`${title.slice(0, -1)} ${number} already exists.`);
      return;
    }
    const updatedRecords = [...records, { ...form, number }];
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedRecords));
    } catch {
      toast.error(`${title.slice(0, -1)} ${number} could not be saved in this browser.`);
      return;
    }
    setRecords(updatedRecords);
    resetForm();
    setAttachments([]);
    toast.success(`${title.slice(0, -1)} ${number} added.`);
  };

  const searchRecord = () => {
    const query = search.trim().toLowerCase();
    const record = records.find(
      (item) => item.number === search.trim() || item.code.toLowerCase() === query,
    );
    if (!record) {
      toast.error(`${title.slice(0, -1)} was not found.`);
      return;
    }
    resetForm(record);
    toast.success(`${title.slice(0, -1)} ${record.number} loaded.`);
  };

  const openList = () => {
    if (!records.length) {
      toast.info(`No ${title.toLowerCase()} have been saved yet.`);
      return;
    }
    setListOpen(true);
  };

  const chooseRecord = (record: PaymentDocument) => {
    resetForm(record);
    setSearch(record.number);
    setListOpen(false);
    toast.success(`Loaded ${lowerTitle} ${record.number}.`);
  };

  const onCancel = () => {
    resetForm();
    setAttachments([]);
    toast.info(`${title.slice(0, -1)} cleared.`);
  };

  return (
    <BankingDocumentLayout
      title={title}
      defaultValues={emptyPayment(direction)}
      reset={resetForm as (values: any) => void}
      actions={
        <BankingRecordActions
          value={search}
          onValueChange={setSearch}
          onSearch={searchRecord}
          onOpenList={openList}
          placeholder="Search By No."
        />
      }
    >
      <Dialog open={listOpen} onOpenChange={setListOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>List of {title}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 bg-slate-100">
                <tr>
                  {["No.", "Code", "Name", "Posting Date", "Reference", "Total Amount Due"].map((label) => (
                    <th key={label} className="border px-3 py-2 text-left font-medium">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr
                    key={record.number}
                    onClick={() => chooseRecord(record)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="border px-3 py-2">{record.number}</td>
                    <td className="border px-3 py-2">{record.code}</td>
                    <td className="border px-3 py-2">{record.name}</td>
                    <td className="border px-3 py-2">{record.postingDate}</td>
                    <td className="border px-3 py-2">{record.reference}</td>
                    <td className="border px-3 py-2">{record.totalDue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={addressOpen} onOpenChange={setAddressOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{addressLabel} address details</DialogTitle>
          </DialogHeader>
          <textarea
            value={form.partnerAddress}
            onChange={(event) => update("partnerAddress", event.target.value)}
            className="min-h-36 resize-y rounded-md border border-slate-300 p-2 text-sm"
            aria-label={`${addressLabel} address details`}
          />
          <div className="flex justify-end">
            <Button type="button" onClick={() => setAddressOpen(false)}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>

      <form onSubmit={submit}>
        <main className="min-h-[calc(100vh-190px)] bg-white px-6 pb-6 pt-6 text-slate-800">
          <div className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
            <section className="grid content-start gap-y-3" aria-label="Business partner details">
              <div className="grid grid-cols-[minmax(0,362px)_max-content] items-start justify-start gap-x-5">
                <div className="grid min-w-0 content-start gap-y-3">
                  <Field partner label="Code" value={form.code} onChange={(value) => update("code", value)} className={partnerInputClass} />
                  <Field partner label="Name" value={form.name} onChange={(value) => update("name", value)} className={partnerInputClass} />
                  <div className="grid grid-cols-[150px_224px_28px] items-end gap-2">
                    <div className="space-y-1">
                      <label htmlFor={`${direction}-partner-address-type`} className="block text-sm text-slate-700">
                        {addressLabel}
                      </label>
                      <select
                        id={`${direction}-partner-address-type`}
                        value={form.partnerAddressType}
                        onChange={(event) => update("partnerAddressType", event.target.value)}
                        className={`${inputClass} w-full text-xs`}
                      >
                        <option value="">Select address</option>
                        {addressOptions.map((option) => <option key={option}>{option}</option>)}
                      </select>
                    </div>
                    <textarea
                      value={form.partnerAddress}
                      onChange={(event) => update("partnerAddress", event.target.value)}
                      className="h-12 w-full resize-none rounded-md border border-slate-300 bg-white p-2 text-sm"
                      aria-label={`${addressLabel} address`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Open ${addressLabel} address details`}
                      className="h-7 w-7 bg-neutral-900 px-1 text-white hover:bg-neutral-800"
                      onClick={() => setAddressOpen(true)}
                    >
                      …
                    </Button>
                  </div>
                  <Field partner label="Contact Person" value={form.contactPerson} onChange={(value) => update("contactPerson", value)} className={partnerInputClass} />
                  <Field partner label="Project" value={form.project} onChange={(value) => update("project", value)} className={partnerInputClass} />
                  <Field partner label="Blanket Agreement" value={form.blanketAgreement} onChange={(value) => update("blanketAgreement", value)} className={partnerInputClass} />
                  {!incoming && (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.displayMatchingBillingAddress}
                        onChange={(event) => update("displayMatchingBillingAddress", event.target.checked)}
                      />
                      Display Invoices with Matching Billing Address
                    </label>
                  )}
                </div>
                <div className="grid justify-items-start gap-y-1 pt-0.5 text-sm text-slate-700">
                  {(["Customer", "Vendor", "Account"] as const).map((type) => (
                    <label key={type} className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name={`${direction}-partner-type`}
                        checked={form.partnerType === type}
                        onChange={() => update("partnerType", type)}
                      />
                      {type}
                    </label>
                  ))}
                </div>
              </div>
              <label className="mt-10 grid grid-cols-[130px_224px] items-center gap-2 text-sm">
                <span className="whitespace-nowrap">Branch</span>
                <select value={form.branch} onChange={(event) => update("branch", event.target.value)} className={partnerInputClass}>
                  <option>Al-Khobar HQ</option>
                  <option>Riyadh</option>
                  <option>Jeddah</option>
                </select>
              </label>
            </section>

            <section
              className="grid content-start justify-self-end gap-3 w-fit max-w-full"
              aria-label="Payment details"
            >
              <div className="grid grid-cols-[90px_140px_72px] items-center gap-2 text-sm text-slate-700 sm:grid-cols-[110px_160px_80px]">
                <span>No.</span>
                <select value={form.series} onChange={(event) => update("series", event.target.value)} className={headerInputClass}>
                  <option>Primary</option>
                  <option>Manual</option>
                </select>
                <Input value={form.number || nextNumber} onChange={(event) => update("number", event.target.value)} className="h-7 w-20 max-w-full rounded-md border border-slate-300 bg-white px-2 text-sm focus-visible:ring-1" />
              </div>
              <Field compact label="Posting Date" type="date" value={form.postingDate} onChange={(value) => update("postingDate", value)} />
              <Field compact label="Due Date" type="date" value={form.dueDate} onChange={(value) => update("dueDate", value)} />
              <Field compact label="Document Date" type="date" value={form.documentDate} onChange={(value) => update("documentDate", value)} />
              <Field compact label="Reference" value={form.reference} onChange={(value) => update("reference", value)} />
              <Field compact label="Transaction No." value={form.transactionNo} onChange={(value) => update("transactionNo", value)} disabled className={compactMutedInputClass} />
              <Field compact label="WTax Code" value={form.taxCode} onChange={(value) => update("taxCode", value)} disabled className={compactMutedInputClass} />
              <Field compact label="WTax Base Sum" value={form.taxBase} onChange={(value) => update("taxBase", value)} disabled className={compactMutedInputClass} />
              <Field compact label="Branch Reg. No." value={form.branchRegNo} onChange={(value) => update("branchRegNo", value)} />
              <div className="grid grid-cols-[90px_140px] items-center gap-0 text-sm text-slate-700 sm:grid-cols-[110px_160px]">
                <span>Referenced Document</span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-7 w-fit rounded-md px-3 text-sm"
                  onClick={() => toast.info("Choose a business partner first to link a document.")}
                >
                  …
                </Button>
              </div>
            </section>
          </div>

          <Tabs defaultValue="contents" className="mt-2">
            <TabsList className="h-11 w-fit rounded-xl bg-[#1f1f1f] p-1">
              <TabsTrigger
                value="contents"
                className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none"
              >
                Contents
              </TabsTrigger>
              <TabsTrigger
                value="attachments"
                className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none"
              >
                Attachments{attachments.length ? ` (${attachments.length})` : ""}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="contents" className="mt-0 rounded-md border bg-white p-3">
              <div className="overflow-x-auto rounded-md border border-slate-200">
                <table className="w-full min-w-[1180px] border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#1f1f1f]">
                    <tr>
                      {lineColumns.map(({ key, label }) => (
                        <th key={key} className="whitespace-nowrap border border-[#3f3f46] px-2 py-2 text-left font-medium text-white">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {form.lines.map((line) => (
                      <tr key={line.id} className="h-9">
                        {lineColumns.map(({ key }) => (
                          <td key={key} className="border border-slate-200 p-0">
                            {key === "selected" ? (
                              <input
                                aria-label="Select payment row"
                                type="checkbox"
                                checked={line.selected}
                                onChange={(event) => setForm((previous) => ({
                                  ...previous,
                                  lines: previous.lines.map((current) => current.id === line.id
                                    ? { ...current, selected: event.target.checked }
                                    : current),
                                }))}
                                className="mx-auto block"
                              />
                            ) : key === "star" ? (
                              <span className="block text-center">*</span>
                            ) : key === "department" ? (
                              <Input aria-label="Department" className="h-8 min-w-16 rounded-none border-0 px-2 text-xs" />
                            ) : (
                              <Input
                                aria-label={key}
                                type={key === "date" ? "date" : "text"}
                                value={line[key]}
                                onChange={(event) => updateLine(line.id, key, event.target.value)}
                                className="h-8 min-w-20 rounded-none border-0 px-2 text-xs"
                              />
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end pt-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 rounded-md text-sm"
                  onClick={() => setForm((previous) => ({
                    ...previous,
                    lines: [...previous.lines, emptyLine(Math.max(0, ...previous.lines.map((line) => line.id)) + 1)],
                  }))}
                >
                  Add Row
                </Button>
              </div>
            </TabsContent>
            <TabsContent value="attachments" className="mt-0 rounded-md border bg-white p-4">
              <label className="flex w-fit cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-slate-50">
                <span>Add attachment</span>
                <input
                  type="file"
                  className="max-w-56 text-sm"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      setAttachments((current) => [...current, file.name]);
                      toast.success("Attachment added.");
                    }
                  }}
                />
              </label>
              {attachments.length > 0 && (
                <ul className="mt-3 list-inside list-disc text-sm">
                  {attachments.map((name, index) => <li key={`${name}-${index}`}>{name}</li>)}
                </ul>
              )}
            </TabsContent>
          </Tabs>

          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.paymentOnAccount}
                onChange={(event) => update("paymentOnAccount", event.target.checked)}
              />
              Payment on Account
              <Input
                aria-label="Payment on account amount"
                value={form.accountAmount}
                onChange={(event) => update("accountAmount", event.target.value)}
                className={`${inputClass} w-36`}
              />
            </label>
            <div className="grid gap-3 sm:ml-auto sm:w-full sm:max-w-md">
              <Field label="WTax Amount" value={form.taxAmount} disabled className={mutedInputClass} />
              <Field label="Total Amount Due" value={form.totalDue} disabled className={mutedInputClass} />
            </div>
          </div>
          <label className="mt-4 grid gap-2 text-sm sm:max-w-xl">
            <span>Remarks</span>
            <textarea
              value={form.remarks}
              onChange={(event) => update("remarks", event.target.value)}
              className="min-h-16 rounded-md border border-slate-300 p-2 text-sm"
            />
          </label>
          <BankingFooter onCancel={onCancel} />
        </main>
      </form>
    </BankingDocumentLayout>
  );
}
