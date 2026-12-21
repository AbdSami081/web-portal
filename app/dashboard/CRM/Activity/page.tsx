"use client";

import React, { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Controller, FormProvider, useForm, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CRMFooter } from "@/components/CRM/CRMFooter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CalendarIcon, Clock, Eye, FolderClosed, FolderOpen, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CRMDocumentLayout } from "@/components/CRM/CRMDocumentLayout";
import { CRMRecordActions } from "@/components/CRM/CRMRecordActions";
import { getFieldSettings } from "@/lib/config/Client/clientSettings";
import { useAuth } from "@/context/authContext";
import { getBusinessPartnerByCode, getBpChannelContactOptions } from "@/api+/sap/BusinessPartner/BPService";
import { BusinessPartnerLookupDialog } from "@/components/CRM/BusinessPartnerLookupDialog";
import { getActivities, getActivity, getActivityLocations, getActivityStatuses, getActivityTypes, patchActivity, postActivity } from "@/api+/sap/crm/crmService";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { cn } from "@/lib/utils";

const LOCAL_ACTIVITY_STORAGE_KEY = "crm.activity.local-records.v1";

function readLocalActivities(): ActivityRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(LOCAL_ACTIVITY_STORAGE_KEY);
    const records = stored ? JSON.parse(stored) : [];
    return Array.isArray(records)
      ? records.filter((record): record is ActivityRecord =>
          record && typeof record === "object" && typeof record.Number === "string" && !!record.Number,
        )
      : [];
  } catch {
    return [];
  }
}

function storeLocalActivity(record: ActivityRecord) {
  if (typeof window === "undefined") return;
  try {
    const records = readLocalActivities();
    const byNumber = new Map(records.map((item) => [item.Number, item]));
    byNumber.set(record.Number, record);
    window.localStorage.setItem(LOCAL_ACTIVITY_STORAGE_KEY, JSON.stringify(Array.from(byNumber.values())));
  } catch {
    // The API save remains successful even if browser storage is unavailable.
  }
}

export default function ActivityPage() {
  const { user } = useAuth();
  const methods = useForm<ActivityRecord>({ defaultValues: EMPTY_FORM });
  const { reset, setValue, watch } = methods;

  const selectedDocumentType = watch("DocumentType");
  const linkDraft = watch("LinkDraft");
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [searchValue, setSearchValue] = useState("");
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [isBusinessPartnerPickerOpen, setIsBusinessPartnerPickerOpen] = useState(false);
  const [contactPersonDisplayName, setContactPersonDisplayName] = useState("");
  const [contactPersonOptions, setContactPersonOptions] = useState<{ value: string; label: string; cardCode: string }[]>([]);
  const currentBPCode = watch("BPCode");
  const filteredContactPersonOptions = contactPersonOptions.filter((option) => option.cardCode === currentBPCode.trim());
  const [modalSearchValue, setModalSearchValue] = useState("");
  const [selectedListNumber, setSelectedListNumber] = useState<string | null>(null);
  const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
  const [documentModalSearch, setDocumentModalSearch] = useState("");
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const attachmentFileInputRef = React.useRef<HTMLInputElement>(null);
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<number | null>(null);
  const [isExistingDocument, setIsExistingDocument] = useState(false);

  useEffect(() => {
    if (!user) return;
    setValue("AssignedTo", user.sapUserId != null ? String(user.sapUserId) : "");
    setValue("AssignedBy", user.fullName || user.userName || "");
  }, [user, setValue]);

  const generateNextNumber = () => {
    const usedNumbers = new Set(
      activities.map((item) => Number(item.Number)).filter((n) => Number.isFinite(n))
    );
    let nextNumber = 1;
    while (usedNumbers.has(nextNumber)) nextNumber++;
    return String(nextNumber);
  };

  useEffect(() => {
    let cancelled = false;
    const localActivities = readLocalActivities();
    if (localActivities.length) setActivities(localActivities);
    const loadActivities = async () => {
      try {
        const apiActivities = await getActivities();
        if (cancelled) return;
        if (apiActivities.length) {
          const mapped = apiActivities.map((activity: any, index: number) => mapApiActivity(activity, index));
          const byNumber = new Map(mapped.map((activity) => [activity.Number, activity]));
          localActivities.forEach((activity) => byNumber.set(activity.Number, activity));
          setActivities(Array.from(byNumber.values()));
          return;
        }
        setActivities(localActivities);
      } catch (error) {
        if (cancelled) return;
        setActivities(localActivities);
        toast.error(getSapErrorMessage(error) || "Activities could not be loaded from the API.");
      }
    };
    void loadActivities();
    return () => {
      cancelled = true;
    };
  }, []);

  const onValidSubmit = async (data: ActivityRecord) => {
    if (data.BPCode.trim()) {
      try {
        const partner = await getBusinessPartnerByCode(data.BPCode);
        if (!partner) {
          toast.error(`Business Partner "${data.BPCode}" was not found.`);
          return;
        }
        data = { ...data, BPCode: partner.CardCode, BPName: partner.CardName };
        setValue("BPCode", partner.CardCode);
        setValue("BPName", partner.CardName);
      } catch (error) {
        toast.error(getSapErrorMessage(error) || "Business Partner could not be verified.");
        return;
      }
    }
    const nextNumber = data.Number || generateNextNumber();
    const alreadyExists = isExistingDocument
      && !!data.Number
      && activities.some((item) => item.Number === data.Number);
    const activityMap: Record<string, string> = {
      "Phone Call": "cn_PhoneCall",
      Meeting: "cn_Meeting",
      Task: "cn_Task",
      Note: "cn_Note",
      Campaign: "cn_Campaign",
      Conversation: "cn_Conversation",
    };
    const priorityMap: Record<string, string> = {
      Low: "pr_Low",
      Normal: "pr_Normal",
      High: "pr_High",
    };
    const recurrenceMap: Record<string, string> = {
      None: "rpNone",
      Daily: "rpDaily",
      Weekly: "rpWeekly",
      Monthly: "rpMonthly",
      Yearly: "rpYearly",
    };
    const durationSecondsByLabel: Record<string, number> = {
      "15 Minutes": 900,
      "30 Minutes": 1800,
      "1 Hour": 3600,
      "2 Hours": 7200,
    };
    const durationSeconds = durationSecondsByLabel[data.Duration] ?? (() => {
      if (!data.StartTime || !data.EndTime) return 0;
      const [startHour, startMinute] = data.StartTime.split(":").map(Number);
      const [endHour, endMinute] = data.EndTime.split(":").map(Number);
      if ([startHour, startMinute, endHour, endMinute].some(Number.isNaN)) return 0;
      return Math.max(0, (endHour * 60 + endMinute - (startHour * 60 + startMinute)) * 60);
    })();
    const reminderMinutesByLabel: Record<string, number> = {
      "5 Minutes": 5,
      "15 Minutes": 15,
      "30 Minutes": 30,
      "1 Hour": 60,
    };
    const reminderPeriod = reminderMinutesByLabel[data.ReminderValue] ?? 0;
    const startDate = data.StartDate ? `${data.StartDate}T00:00:00Z` : null;
    const endDate = data.EndDate ? `${data.EndDate}T00:00:00Z` : null;
    const payload = {
      Activity: activityMap[data.Activity] ?? data.Activity,
      // These dropdowns contain string values. Keep their selected values intact
      // in the API request so they can be returned when the activity is loaded.
      Type: data.Type || null,
      ActivityType: data.ActivityType || null,
      CardCode: data.BPCode || null,
      ContactPersonCode: data.ContactPerson ? Number(data.ContactPerson) || null : null,
      PersonalFlag: data.Personal ? "tYES" : "tNO",
      HandledBy: data.AssignedTo ? Number(data.AssignedTo) || null : null,
      Subject: data.Subject && data.Subject !== "none" ? Number(data.Subject) || -1 : -1,
      Notes: data.Remarks || null,
      Details: data.Remarks || "",
      StartDate: startDate,
      StartTime: data.StartTime || "",
      EndDueDate: endDate,
      EndTime: data.EndTime || "",
      Duration: durationSeconds,
      DurationType: "du_Seconds",
      Priority: priorityMap[data.Priority] ?? "prNormal",
      Room: data.MeetingLocation || null,
      RecurrencePattern: recurrenceMap[data.Recurrence] ?? "rpNone",
      Reminder: data.ReminderEnabled ? "tYES" : "tNO",
      ReminderPeriod: data.ReminderEnabled ? reminderPeriod : 0,
      ReminderType: "du_Minuts",
      TentativeFlag: data.Tentative ? "tYES" : "tNO",
      InactiveFlag: data.Inactive ? "tYES" : "tNO",
      Closed: data.Closed ? "tYES" : "tNO",
    };
    if (process.env.NODE_ENV === "development") {
      console.log("Activity screen payload:", {
        Details: payload.Details,
        StartDate: payload.StartDate,
        StartTime: payload.StartTime,
        EndDueDate: payload.EndDueDate,
        EndTime: payload.EndTime,
        Duration: payload.Duration,
        Priority: payload.Priority,
        Room: payload.Room,
        RecurrencePattern: payload.RecurrencePattern,
        Reminder: payload.Reminder,
        ReminderPeriod: payload.ReminderPeriod,
        TentativeFlag: payload.TentativeFlag,
        InactiveFlag: payload.InactiveFlag,
        Closed: payload.Closed,
      });
    }
    try {
      const response = alreadyExists
        ? await patchActivity(nextNumber, payload)
        : await postActivity(payload);
      const responseRecord =
        response && typeof response === "object" && !Array.isArray(response)
          ? response as Record<string, unknown>
          : {};
      let savedNumber = String(
        responseRecord.ActivityCode ??
          responseRecord.Code ??
          responseRecord.DocEntry ??
          (alreadyExists ? nextNumber : ""),
      );
      let refreshedRecords: ActivityRecord[] | undefined;
      try {
        const refreshed = await getActivities();
        if (refreshed.length) {
          refreshedRecords = refreshed.map((activity: any, index: number) =>
            mapApiActivity(activity, index),
          );
          if (!savedNumber && !alreadyExists) {
            const existingNumbers = new Set(activities.map((activity) => activity.Number));
            const matchingNewRecords = refreshedRecords.filter((activity) =>
              !existingNumbers.has(activity.Number) &&
              activity.Activity === data.Activity &&
              activity.Subject === data.Subject &&
              activity.BPCode === data.BPCode &&
              activity.StartDate === data.StartDate,
            );
            if (matchingNewRecords.length === 1) {
              savedNumber = matchingNewRecords[0].Number;
            }
          }
        }
      } catch (refreshError) {
        toast.warning(`Activity saved, but the activity list could not be refreshed: ${getSapErrorMessage(refreshError)}`);
      }

      if (!savedNumber) {
        if (refreshedRecords) setActivities(refreshedRecords);
        toast.error("Activity was saved, but the API did not return its Activity Code. Refresh the list before editing it.");
        return;
      }
      const newRecord: ActivityRecord = {
        ...(refreshedRecords?.find((activity) => activity.Number === savedNumber) ??
          { ...data, Number: savedNumber }),
        AssignedBy: user?.fullName || user?.userName || data.AssignedBy,
      };
      storeLocalActivity(newRecord);
      setActivities((current) => {
        const base = refreshedRecords ?? current;
        const alreadyListed = base.some((activity) => activity.Number === savedNumber);
        if (alreadyListed) {
          return base.map((activity) =>
            activity.Number === savedNumber ? newRecord : activity,
          );
        }
        return [...base, newRecord];
      });
      // Keep the saved activity loaded so the next action is an update to this
      // record, rather than silently switching back to a blank Add form.
      setIsExistingDocument(true);
      reset(newRecord);
      setSearchValue(savedNumber);
      toast.success(`Activity ${savedNumber} ${alreadyExists ? "updated" : "added"} successfully!`);
    } catch (error) {
      toast.error(getSapErrorMessage(error) || `Activity ${nextNumber} could not be saved.`);
    }
  };

  const onInvalidSubmit = () => {
    toast.error("Please select an Activity.");
  };

  const handleCancel = () => {
    startNewActivity();
    toast.info("Activity cancelled.");
  };

  const handleChooseBusinessPartner = (
    partner: import("@/api+/sap/BusinessPartner/BPService").BusinessPartnerLookup,
    contact: import("@/api+/sap/BusinessPartner/BPService").BusinessPartnerContactLookup | null,
  ) => {
    setValue("BPCode", partner.CardCode);
    setValue("BPName", partner.CardName);
    setValue("ContactPerson", contact ? String(contact.InternalCode) : "");
    setContactPersonDisplayName(contact?.Name ?? "");
  };

  useEffect(() => {
    let active = true;
    getBpChannelContactOptions().then((contacts) => {
      if (!active) return;
      setContactPersonOptions(contacts.flatMap((contact) => {
        const value = String(contact.InternalCode ?? contact.ContactPersonCode ?? "");
        const label = [contact.FirstName, contact.MiddleName, contact.LastName].filter(Boolean).join(" ") || String(contact.Name ?? value);
        const cardCode = String(contact.CardCode ?? "").trim();
        return value && cardCode ? [{ value, label, cardCode }] : [];
      }));
    }).catch((error) => console.error("Load Activity contacts Error:", error));
    return () => { active = false; };
  }, []);

  const handleFollowUp = () => {
    toast.info("Follow Up activity created.");
  };

  const loadActivityIntoForm = async (item: ActivityRecord, refreshDetails = true) => {
    let record = item;
    if (refreshDetails) {
      try {
        const response = await getActivity(item.Number);
        const responseRecord = response && typeof response === "object" && !Array.isArray(response)
          ? response as Record<string, unknown>
          : {};
        const nested = responseRecord.Value ?? responseRecord.value ?? responseRecord.data ??
          responseRecord.Data ?? responseRecord.result ?? responseRecord.Result ??
          responseRecord.activity ?? responseRecord.Activity;
        const detail = Array.isArray(nested)
          ? nested[0]
          : nested && typeof nested === "object"
            ? nested
            : response;
        if (detail && typeof detail === "object" && !Array.isArray(detail)) {
          record = mapApiActivity({ ...item, ...(detail as Record<string, unknown>) });
        }
      } catch {
        // The list record remains usable if the detail endpoint is unavailable.
      }
    }
    if (record.BPCode && (!record.BPName || record.ContactPerson)) {
      try {
        const partner = await getBusinessPartnerByCode(record.BPCode);
        if (partner) {
          record = { ...record, BPName: record.BPName || partner.CardName };
          const contact = partner.ContactEmployees.find((item) => String(item.InternalCode) === record.ContactPerson);
          setContactPersonDisplayName(contact?.Name ?? "");
        }
      } catch (error) {
        toast.error(getSapErrorMessage(error) || "Business Partner details could not be loaded.");
      }
    }
    reset({
      ...record,
      AssignedBy: user?.fullName || user?.userName || record.AssignedBy,
    });
    setIsExistingDocument(true);
  };

  const startNewActivity = () => {
    reset({
      ...EMPTY_FORM,
      AssignedTo: user?.sapUserId != null ? String(user.sapUserId) : "",
      AssignedBy: user?.fullName || user?.userName || "",
    });
    setIsExistingDocument(false);
  };

  const handleSearch = async () => {
    const search = searchValue.trim();
    if (!search) {
      toast.error("Please enter an Activity Code");
      return;
    }
    let found = activities.find((item) => item.Number === search);
    try {
      const activity = await getActivity(search);
      const responseRecord = activity && typeof activity === "object" && !Array.isArray(activity)
        ? activity as Record<string, unknown>
        : {};
      const nested = responseRecord.Value ?? responseRecord.value ?? responseRecord.data ??
        responseRecord.Data ?? responseRecord.result ?? responseRecord.Result ??
        responseRecord.activity ?? responseRecord.Activity;
      const raw = Array.isArray(nested)
        ? nested[0]
        : nested && typeof nested === "object"
          ? nested
          : Array.isArray(activity)
            ? activity[0]
            : activity;
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        found = mapApiActivity({ ...(found ?? {}), ...(raw as Record<string, unknown>) });
        setActivities((current) => current.some((item) => item.Number === found?.Number)
          ? current.map((item) => item.Number === found?.Number ? found as ActivityRecord : item)
          : [...current, found as ActivityRecord]);
      }
    } catch (error) {
      if (!found) {
        toast.error(getSapErrorMessage(error) || `Activity "${search}" not found.`);
        return;
      }
    }
    if (found) {
      await loadActivityIntoForm(found, false);
      toast.success(`Activity loaded successfully.`);
    } else {
      toast.error(`Activity "${searchValue}" not found.`);
    }
  };

  const openActivityListModal = async () => {
    setModalSearchValue("");
    setSelectedListNumber(null);
    setIsListModalOpen(true);
    try {
      const apiActivities = await getActivities();
      if (apiActivities.length) {
        const apiRecords = apiActivities.map((activity: any, index: number) =>
          mapApiActivity(activity, index),
        );
        setActivities((current) => {
          const recordsByNumber = new Map(current.map((activity) => [activity.Number, activity]));
          apiRecords.forEach((activity) => {
            recordsByNumber.set(activity.Number, {
              ...recordsByNumber.get(activity.Number),
              ...activity,
            });
          });
          return Array.from(recordsByNumber.values());
        });
      }
    } catch (error) {
      toast.error(getSapErrorMessage(error) || "Activities could not be refreshed.");
    }
  };

  const handleActivityModalSearch = async () => {
    const query = modalSearchValue.trim();
    if (!query) return;
    const locallySaved = activities.find((activity) => activity.Number === query);
    if (locallySaved) {
      setSelectedListNumber(locallySaved.Number);
      toast.success("Activity found.");
      return;
    }
    try {
      let mappedMatches: ActivityRecord[] = [];
      if (/^\d+$/.test(query)) {
        try {
          const response = await getActivity(query);
          const responseRecord = response && typeof response === "object" && !Array.isArray(response)
            ? response as Record<string, unknown>
            : {};
          const nested = responseRecord.Value ?? responseRecord.value ?? responseRecord.data ??
            responseRecord.Data ?? responseRecord.result ?? responseRecord.Result;
          const raw = Array.isArray(nested)
            ? nested[0]
            : nested && typeof nested === "object"
              ? nested
              : Array.isArray(response)
                ? response[0]
                : response;
          if (raw && typeof raw === "object" && !Array.isArray(raw)) {
            const candidate = mapApiActivity(raw);
            if (candidate.Number === query) mappedMatches = [candidate];
          }
        } catch {
          // Try the API list search below when the exact-code endpoint misses.
        }
      }
      if (!mappedMatches.length) {
        const apiMatches = await getActivities(0, 100, query);
        mappedMatches = apiMatches.map((activity: any, index: number) => mapApiActivity(activity, index));
      }
      if (!mappedMatches.length) {
        setSelectedListNumber(null);
        toast.error(`No activities found for "${query}".`);
        return;
      }
      setActivities((current) => {
        const byNumber = new Map(current.map((activity) => [activity.Number, activity]));
        mappedMatches.forEach((activity) => byNumber.set(activity.Number, activity));
        return Array.from(byNumber.values());
      });
      if (mappedMatches.length === 1) setSelectedListNumber(mappedMatches[0].Number);
      toast.success(mappedMatches.length === 1 ? "Activity found." : "Activities found.");
    } catch (error) {
      toast.error(getSapErrorMessage(error) || "Activities could not be searched.");
    }
  };

  const filteredListActivities = Array.from(
    new Map(activities.map((item) => [item.Number, item])).values()
  ).filter((item) => {
    const search = modalSearchValue.trim().toLowerCase();
    if (!search) return true;
    return (
      item.Number.toLowerCase().includes(search) ||
      item.BPCode.toLowerCase().includes(search) ||
      item.Remarks.toLowerCase().includes(search) ||
      item.Activity.toLowerCase().includes(search)
    );
  });

  const handleChooseSelectedActivity = async () => {
    const activity = activities.find((item) => item.Number === selectedListNumber);
    if (!activity) {
      toast.error("Select a row first.");
      return;
    }
    await loadActivityIntoForm(activity);
    setSearchValue(activity.Number);
    setIsListModalOpen(false);
    toast.success(`Activity loaded successfully.`);
  };

  const openDocumentSelection = () => {
    if (!selectedDocumentType) {
      toast.info("Select a Document Type first.");
      return;
    }
    setDocumentModalSearch("");
    setSelectedDocumentId(null);
    setIsDocumentModalOpen(true);
  };

  const linkedDocumentRecords = (linkDraft ? DRAFT_LINKED_DOCUMENTS : NORMAL_LINKED_DOCUMENTS)
    .filter((record) => record.documentType === selectedDocumentType);
  const filteredLinkedDocumentRecords = linkedDocumentRecords.filter((record) => {
    const query = documentModalSearch.trim().toLowerCase();
    if (!query) return true;
    return [
      record.number,
      record.date,
      record.businessPartner,
      record.priceMode,
      record.details,
      record.dueDate,
    ].some((value) => value.toLowerCase().includes(query));
  });
  const selectedLinkedDocument = linkedDocumentRecords.find(
    (record) => record.id === selectedDocumentId
  );

  const handleChooseLinkedDocument = () => {
    const record = linkedDocumentRecords.find((item) => item.id === selectedDocumentId);
    if (!record) {
      toast.error("Select a document row first.");
      return;
    }
    setValue("DocumentNumber", record.number);
    setIsDocumentModalOpen(false);
  };

  const handleBrowseAttachment = () => attachmentFileInputRef.current?.click();

  const handleDisplayAttachment = () => {
    const attachment = attachments.find((a) => a.id === selectedAttachmentId);
    if (!attachment) {
      toast.error("Please select an attachment to display.");
      return;
    }
    if (!attachment.file) {
      toast.error("No file available to display for this attachment.");
      return;
    }
    const url = URL.createObjectURL(attachment.file);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleDeleteAttachment = () => {
    if (selectedAttachmentId == null) {
      toast.error("Please select an attachment to delete.");
      return;
    }
    setAttachments((prev) => prev.filter((a) => a.id !== selectedAttachmentId));
    setSelectedAttachmentId(null);
    toast.info("Attachment deleted.");
  };

  const handleAttachmentFieldChange = (id: number, field: "FreeText", value: string) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  };

  const handleAttachmentCopyToTargetChange = (id: number, value: boolean) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, CopyToTarget: value } : a)));
  };

  const handleRemoveAttachmentRow = (id: number) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    setSelectedAttachmentId((prev) => (prev === id ? null : prev));
  };

  const handleAttachmentFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const newAttachment: Attachment = {
      id: attachments.length ? attachments[attachments.length - 1].id + 1 : 1,
      TargetPath: `C:\\Program Files\\SAP\\SAP Business One`,
      FileName: file.name,
      AttachmentDate: toAttachmentDateFormat(new Date()),
      FreeText: "",
      CopyToTarget: false,
      file,
    };

    setAttachments((prev) => [...prev, newAttachment]);
    setSelectedAttachmentId(newAttachment.id);
    toast.success("Attachment added.");
    e.target.value = "";
  };

  
  return (
    <FormProvider {...methods}>
      <CRMDocumentLayout
        title="Activity"
        defaultValues={EMPTY_FORM}
        reset={reset}
        actions={
          <CRMRecordActions
            value={searchValue}
            onValueChange={setSearchValue}
            onSearch={handleSearch}
            onOpenList={openActivityListModal}
          />
        }
      >

      <Dialog open={isListModalOpen} onOpenChange={setIsListModalOpen}>
        <DialogContent className="max-w-xl p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle className="text-lg font-semibold">Select Activity</DialogTitle>
          </DialogHeader>

          <div className="px-6 pt-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search Activity..."
                  value={modalSearchValue}
                  onChange={(e) => setModalSearchValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleActivityModalSearch();
                    }
                  }}
                  className="h-9 pl-9"
                />
              </div>
              <Button type="button" variant="outline" size="icon" onClick={handleActivityModalSearch} className="h-9 w-9 shrink-0">
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="max-h-[50vh] overflow-auto px-6 py-3">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-[#1f2a44]">
                  <th className="border-b px-3 py-2">Activity No.</th>
                  <th className="border-b px-3 py-2">BP Code</th>
                  <th className="border-b px-3 py-2">Start Date</th>
                  <th className="border-b px-3 py-2">Activity</th>
                  <th className="border-b px-3 py-2">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {filteredListActivities.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-muted-foreground">
                      No activities found.
                    </td>
                  </tr>
                ) : (
                  filteredListActivities.map((activity) => {
                    const isSelected = selectedListNumber === activity.Number;
                    return (
                      <tr
                        key={activity.Number}
                        onClick={() => setSelectedListNumber(activity.Number)}
                        onDoubleClick={handleChooseSelectedActivity}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-muted" : "hover:bg-muted/50"
                        }`}
                      >
                        <td className="border-b px-3 py-2">{activity.Number}</td>
                        <td className="border-b px-3 py-2">{activity.BPCode}</td>
                        <td className="border-b px-3 py-2">
                          {activity.StartDate ? formatDateDisplay(activity.StartDate) : ""}
                        </td>
                        <td className="border-b px-3 py-2">{activity.Activity}</td>
                        <td className="border-b px-3 py-2">{activity.Remarks}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => setIsListModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleChooseSelectedActivity} disabled={selectedListNumber == null}>
              Choose Selected
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isDocumentModalOpen} onOpenChange={setIsDocumentModalOpen}>
        <DialogContent className="flex max-h-[85vh] max-w-5xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-6 py-4">
            <DialogTitle className="text-lg font-semibold">
              {linkDraft
                ? `List of ${LINKED_DOCUMENT_TYPES[selectedDocumentType]?.listTitle ?? "Documents"} - Drafts`
                : `List of ${LINKED_DOCUMENT_TYPES[selectedDocumentType]?.listTitle ?? "Documents"}`}
            </DialogTitle>
          </DialogHeader>

          <div className="flex shrink-0 items-center gap-3 border-b bg-muted/30 px-6 py-3">
            <label htmlFor="linked-document-find" className="text-xs font-medium text-black">
              Find
            </label>
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="linked-document-find"
                value={documentModalSearch}
                onChange={(event) => setDocumentModalSearch(event.target.value)}
                className="h-8 pl-9"
                autoFocus
              />
            </div>
            <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
              {filteredLinkedDocumentRecords.length}{" "}
              {filteredLinkedDocumentRecords.length === 1 ? "record" : "records"}
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-auto px-6 py-3">
            <Table className="min-w-[680px] border-collapse text-sm">
              <TableHeader className="sticky top-0 z-10 bg-[#1f1f1f]">
                <TableRow className="text-left text-xs font-semibold uppercase tracking-wide text-white hover:bg-[#1f1f1f]">
                  <TableHead className="border-b px-3 py-2 text-white">#</TableHead>
                  <TableHead className="border-b px-3 py-2 text-white">#</TableHead>
                  <TableHead className="border-b px-3 py-2 text-white">Date</TableHead>
                  <TableHead className="border-b px-3 py-2 text-white">
                    {LINKED_DOCUMENT_TYPES[selectedDocumentType]?.partnerLabel ?? "BP"}
                  </TableHead>
                  <TableHead className="border-b px-3 py-2 text-white">Price Mode</TableHead>
                  <TableHead className="border-b px-3 py-2 text-white">
                    {LINKED_DOCUMENT_TYPES[selectedDocumentType]?.detailsLabel ?? "Details"}
                  </TableHead>
                  <TableHead className="border-b px-3 py-2 text-white">Due Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLinkedDocumentRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-40 text-center text-muted-foreground">
                      No documents found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLinkedDocumentRecords.map((record, index) => (
                    <TableRow
                      key={record.id}
                      data-state={selectedDocumentId === record.id ? "selected" : undefined}
                      onClick={() => setSelectedDocumentId(record.id)}
                      onDoubleClick={handleChooseLinkedDocument}
                      className="cursor-pointer transition-colors hover:bg-muted/50"
                    >
                      <TableCell className="border-b px-3 py-2">{index + 1}</TableCell>
                      <TableCell className="border-b px-3 py-2">{record.number}</TableCell>
                      <TableCell className="border-b px-3 py-2">{record.date}</TableCell>
                      <TableCell className="border-b px-3 py-2">{record.businessPartner}</TableCell>
                      <TableCell className="border-b px-3 py-2">{record.priceMode}</TableCell>
                      <TableCell className="border-b px-3 py-2">{record.details}</TableCell>
                      <TableCell className="border-b px-3 py-2">{record.dueDate}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-4 border-t px-6 py-4">
            <span className="min-w-0 truncate text-xs text-muted-foreground">
              {selectedLinkedDocument
                ? `Selected document: ${selectedLinkedDocument.number}`
                : "Select a row to link a document."}
            </span>
            <div className="flex shrink-0 items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDocumentModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleChooseLinkedDocument}
                disabled={selectedDocumentId == null}
              >
                Choose
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <BusinessPartnerLookupDialog
        open={isBusinessPartnerPickerOpen}
        onOpenChange={setIsBusinessPartnerPickerOpen}
        onSelect={handleChooseBusinessPartner}
      />

      <ActivityForm
        onValidSubmit={onValidSubmit}
        isExistingDocument={isExistingDocument}
        openBusinessPartnerPicker={() => setIsBusinessPartnerPickerOpen(true)}
        contactPersonDisplayName={contactPersonDisplayName}
        contactPersonOptions={filteredContactPersonOptions}
        onInvalidSubmit={onInvalidSubmit}
        handleCancel={handleCancel}
        handleFollowUp={handleFollowUp}
        openDocumentSelection={openDocumentSelection}
        setSelectedDocumentId={setSelectedDocumentId}
        attachments={attachments}
        attachmentFileInputRef={attachmentFileInputRef}
        selectedAttachmentId={selectedAttachmentId}
        setSelectedAttachmentId={setSelectedAttachmentId}
        handleBrowseAttachment={handleBrowseAttachment}
        handleDisplayAttachment={handleDisplayAttachment}
        handleDeleteAttachment={handleDeleteAttachment}
        handleAttachmentFieldChange={handleAttachmentFieldChange}
        handleAttachmentCopyToTargetChange={handleAttachmentCopyToTargetChange}
        handleRemoveAttachmentRow={handleRemoveAttachmentRow}
        handleAttachmentFileSelected={handleAttachmentFileSelected}
      />

      </CRMDocumentLayout>
    </FormProvider>
  );
}

type Activity = {
  id: number;

  // Header - left
  Activity: string;
  Type: string;
  Subject: string;
  AssignedToRole: string;
  AssignedTo: string;
  AssignedBy: string;
  Personal: boolean;

  // Header - right
  Number: string;
  BPCode: string;
  BPName: string;
  ContactPerson: string;
  TelephoneNo: string;

  // General tab
  Remarks: string;
  StartDate: string;
  StartTime: string;
  EndDate: string;
  EndTime: string;
  Duration: string;
  Priority: string;
  MeetingLocation: string;
  Recurrence: string;

  ReminderEnabled: boolean;
  ReminderValue: string;

  Inactive: boolean;
  Closed: boolean;
};

const EMPTY_FORM = {
  Activity: "",
  Type: "",
  Subject: "",
  AssignedToRole: "User",
  AssignedTo: "",
  AssignedBy: "",
  Personal: false,

  ResourceNo: "",
  ActivityType: "",
  CostItem: "",
  FinancialProject: "",
  ProjectNo: "",
  SubprojectNo: "",
  Stage: "",

  LinkDraft: false,
  DocumentType: "",
  DocumentNumber: "",
  ShowDocumentsRelatedToBP: true,
  SourceObjectType: "",
  SourceObjectNo: "",
  PreviousActivity: "",

  Number: "",
  BPCode: "",
  BPName: "",
  ContactPerson: "",
  TelephoneNo: "",

  Remarks: "",
  StartDate: "",
  StartTime: "",
  EndDate: "",
  EndTime: "",
  Duration: "",
  Priority: "Normal",
  MeetingLocation: "",
  Recurrence: "None",

  ReminderEnabled: false,
  ReminderValue: "15 Minutes",
  Tentative: false,
  Inactive: false,
  Closed: false,
};

type ActivityRecord = typeof EMPTY_FORM;

type LinkedDocumentRecord = {
  id: string;
  documentType: string;
  number: string;
  date: string;
  businessPartner: string;
  priceMode: string;
  details: string;
  dueDate: string;
};

const LINKED_DOCUMENT_TYPES: Record<
  string,
  { listTitle: string; partnerLabel: string; detailsLabel: string }
> = {
  "Sales Quotation": { listTitle: "Sales Quotations", partnerLabel: "Customer", detailsLabel: "Details" },
  "Sales Order": { listTitle: "Sales Orders", partnerLabel: "Customer", detailsLabel: "Details" },
  Deliveries: { listTitle: "Deliveries", partnerLabel: "Customer", detailsLabel: "Remarks" },
  "Return Request": { listTitle: "Return Requests", partnerLabel: "Customer", detailsLabel: "Remarks" },
  Returns: { listTitle: "Returns", partnerLabel: "Customer", detailsLabel: "Remarks" },
  "A/R Invoices": { listTitle: "A/R Invoices", partnerLabel: "Customer", detailsLabel: "Remarks" },
  "A/R Credit Memos": { listTitle: "A/R Credit Memos", partnerLabel: "Customer", detailsLabel: "Remarks" },
  "A/R Down Payments": { listTitle: "A/R Down Payments", partnerLabel: "Customer", detailsLabel: "Remarks" },
  "Purchase Request": { listTitle: "Purchase Requests", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Purchase Quotation": { listTitle: "Purchase Quotations", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Purchase Order": { listTitle: "Purchase Orders", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Goods Receipt PO": { listTitle: "Goods Receipt PO", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Goods Return Request": { listTitle: "Goods Return Requests", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Goods Return": { listTitle: "Goods Returns", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "A/P Invoices": { listTitle: "A/P Invoices", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "A/P Credit Memos": { listTitle: "A/P Credit Memos", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Landed Costs": { listTitle: "Landed Costs", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "A/P Down Payments": { listTitle: "A/P Down Payments", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Incoming Payments": { listTitle: "Incoming Payments", partnerLabel: "Customer", detailsLabel: "Remarks" },
  "Outgoing Payments": { listTitle: "Outgoing Payments", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  Deposits: { listTitle: "Deposits", partnerLabel: "Account", detailsLabel: "Details" },
  "Checks for Payment": { listTitle: "Checks for Payment", partnerLabel: "Vendor", detailsLabel: "Remarks" },
  "Journal Entries": { listTitle: "Journal Entries", partnerLabel: "Account", detailsLabel: "Remarks" },
};

const createMockLinkedDocuments = (draft: boolean): LinkedDocumentRecord[] =>
  Object.keys(LINKED_DOCUMENT_TYPES).flatMap((documentType, typeIndex) => {
    const numberBase = 1338 + typeIndex * 10 + (draft ? 5000 : 0);
    const partners = draft
      ? ["Gulf Hotels Group", "Vision Care Distributor"]
      : ["Medpoint Distributor", "Vision Care Distributor"];
    return [0, 1].map((rowIndex) => ({
      id: `${draft ? "draft" : "normal"}-${documentType}-${rowIndex}`,
      documentType,
      number: String(numberBase + rowIndex),
      date: rowIndex === 0 ? "08.07.26" : "14.07.26",
      businessPartner: partners[rowIndex],
      priceMode: "",
      details: draft ? "Based on Sales Quotations" : "",
      dueDate: rowIndex === 0 ? "07.08.26" : "15.07.26",
    }));
  });

const NORMAL_LINKED_DOCUMENTS = createMockLinkedDocuments(false);
const DRAFT_LINKED_DOCUMENTS = createMockLinkedDocuments(true);

type Attachment = {
  id: number;
  TargetPath: string;
  FileName: string;
  AttachmentDate: string;
  FreeText: string;
  CopyToTarget: boolean;
  file?: File;
};

function mapApiActivity(activity: any, index = 0): ActivityRecord {
  // SAP responses can use both the Service Layer names and the OCLG field
  // names (and some deployments serialize enum fields as their short codes).
  const read = (...keys: string[]) => {
    for (const key of keys) {
      const match = Object.keys(activity ?? {}).find(
        (candidate) => candidate.toLowerCase() === key.toLowerCase(),
      );
      if (match && activity[match] != null && activity[match] !== "") return activity[match];
    }
    return undefined;
  };
  const duration = Number(read("Duration", "DurationMinutes"));
  const durationLabel = duration === 900
    ? "15 Minutes"
    : duration === 1800
      ? "30 Minutes"
      : duration === 3600
        ? "1 Hour"
        : duration === 7200
          ? "2 Hours"
          : "";
  const rawActivity = String(read("Activity", "Action") ?? "");
  const activityCode = rawActivity.toLowerCase().replace(/[^a-z]/g, "");
  const activityType = ["cnphonecall", "phonecall", "c"].includes(activityCode)
    ? "Phone Call"
    : ["cnmeeting", "meeting", "m"].includes(activityCode)
      ? "Meeting"
      : ["cntask", "task", "t"].includes(activityCode)
        ? "Task"
        : ["cnnote", "note", "e"].includes(activityCode)
          ? "Note"
          : ["cncampaign", "campaign", "p"].includes(activityCode)
            ? "Campaign"
            : ["cnother", "other", "n"].includes(activityCode)
              ? "Other"
              : ["cnconversation", "conversation", "0"].includes(activityCode)
                ? "Conversation"
                : rawActivity;
  const reminderPeriod = Number(read("ReminderPeriod", "Recontact"));
  const reminderValue = reminderPeriod === 5
    ? "5 Minutes"
    : reminderPeriod === 30
      ? "30 Minutes"
      : reminderPeriod === 60
        ? "1 Hour"
        : reminderPeriod === 15
          ? "15 Minutes"
          : "15 Minutes";
  const startDate = read("StartDate", "ActivityDate");
  const endDate = read("EndDueDate", "EndDuedate", "EndDate");
  const priority = String(read("Priority") ?? "");
  const recurrence = String(read("RecurrencePattern", "Recurrence") ?? "");
  const subject = read("Subject");
  const activityTypeValue = read("ActivityType", "CntctType");
  return {
    ...EMPTY_FORM,
    Number: String(read("ActivityCode", "Code", "DocEntry", "Number", "DocNum") ?? index + 1),
    Activity: activityType,
    Type: String(read("Type") ?? ""),
    ActivityType: activityTypeValue != null && activityTypeValue !== -1
      ? String(activityTypeValue)
      : "",
    Subject: subject == null ? "" : Number(subject) === -1 ? "none" : String(subject),
    BPCode: String(read("CardCode", "BPCode") ?? ""),
    BPName: String(read("CardName", "BPName", "BusinessPartnerName") ?? ""),
    ContactPerson: read("ContactPersonCode", "CntctCode") != null ? String(read("ContactPersonCode", "CntctCode")) : "",
    AssignedTo: read("HandledBy", "UserCode") != null ? String(read("HandledBy", "UserCode")) : "",
    Personal: ["tYES", true, "Y"].includes(read("PersonalFlag", "Personal") as never),
    Remarks: String(read("Details", "Remarks", "Notes") ?? ""),
    StartDate: (startDate ?? "").toString().split("T")[0],
    StartTime: String(read("StartTime") ?? ""),
    EndDate: (endDate ?? "").toString().split("T")[0],
    EndTime: String(read("EndTime") ?? ""),
    Duration: durationLabel,
    Priority: ["pr_Low", "prLow", "-1"].includes(priority)
      ? "Low"
      : ["pr_High", "prHigh", "2"].includes(priority)
        ? "High"
        : "Normal",
    MeetingLocation: String(read("Room", "MeetingLocation") ?? ""),
    Recurrence: ["rpDaily", "recDaily", "1"].includes(recurrence)
      ? "Daily"
      : ["rpWeekly", "recWeekly", "2"].includes(recurrence)
        ? "Weekly"
        : ["rpMonthly", "recMonthly", "3"].includes(recurrence)
          ? "Monthly"
          : ["rpYearly", "recYearly", "4"].includes(recurrence)
            ? "Yearly"
            : "None",
    ReminderEnabled: ["tYES", true, "Y"].includes(read("Reminder", "ReminderEnabled") as never),
    ReminderValue: reminderValue,
    Closed: ["tYES", true, "Y"].includes(read("Closed") as never),
    Inactive: ["tYES", true, "Y"].includes(read("InactiveFlag", "Inactive") as never),
    Tentative: ["tYES", true, "Y"].includes(read("TentativeFlag", "Tentative") as never),
  };
}

const SEED_ACTIVITIES: ActivityRecord[] = [
  {
    ...EMPTY_FORM,
    Number: "1",
    Activity: "Campaign",
    BPCode: "C20000",
    StartDate: "2021-05-03",
    StartTime: "12:51",
    EndDate: "2021-05-03",
    EndTime: "13:06",
    Duration: "15 Minutes",
    Priority: "Normal",
    Remarks: "Test",
    ContactPerson: "1",
    AssignedTo: "1",
  },
];

const parseDateValue = (value: string): Date | undefined => {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

const toISODateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDateDisplay = (value: string): string => {
  const date = parseDateValue(value);
  if (!date) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}.${month}.${year}`;
};

const toAttachmentDateFormat = toISODateString;

const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => {
  const totalMinutes = i * 15;
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
});

function DatePickerField({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-7 justify-start px-2 text-left font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-1.5 h-3.5 w-4.5 shrink-0" />
          <span className="truncate">{value ? formatDateDisplay(value) : "DD.MM.YYYY"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={parseDateValue(value)}
          onSelect={(date) => onChange(date ? toISODateString(date) : "")}
        />
      </PopoverContent>
    </Popover>
  );
}

function TimePickerField({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={cn(
          "h-7 [&>svg]:hidden",
          className
        )}
      >
        <div className="flex items-center gap-1.5 truncate">
          <Clock className="h-3.5 w-2.5 shrink-0 text-muted-foreground" />
          <SelectValue placeholder="HH:MM" />
        </div>
      </SelectTrigger>

      <SelectContent className="max-h-60">
        {TIME_OPTIONS.map((time) => (
          <SelectItem key={time} value={time}>
            {time}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type ActivityGeneralTabProps = { onFollowUp: () => void; StatusCheckbox: React.ComponentType<{ name: "Tentative" | "Inactive" | "Closed"; label: string }> };
function ActivityGeneralTab({ onFollowUp, StatusCheckbox }: ActivityGeneralTabProps) {
  const { register, control } = useFormContext<ActivityRecord>();
  const [activityLocations, setActivityLocations] = useState<{ value: string; label: string }[]>([]);
  useEffect(() => {
    let active = true;
    getActivityLocations().then((locations) => {
      if (!active) return;
      setActivityLocations(locations.map((item) => ({ value: String(item.Code), label: item.Name })));
    }).catch((error) => console.error("Load Activity locations Error:", error));
    return () => { active = false; };
  }, []);
  return (
            <div className="rounded-md border bg-white p-4">
              <div className="grid grid-cols-2 gap-x-10">
                <div className="space-y-3">
                  <div className="grid grid-cols-[100px_1fr] items-center gap-2">
                    <label className="text-sm">Remarks</label>
                    <Input {...register("Remarks")} disabled={getFieldSettings(33, "headerFieds", "Remarks").enable === false} className="h-7 w-65 focus-visible:bg-white" />
                  </div>

                  <div className="grid grid-cols-[100px_1fr] items-center gap-2">
                    <label className="text-sm">Start Time</label>
                    <div className="flex items-center gap-1">
                      <Controller
                        control={control}
                        name="StartDate"
                        render={({ field }) => <DatePickerField value={field.value} onChange={field.onChange} className="w-35" />}
                      />
                      <Controller
                        control={control}
                        name="StartTime"
                        render={({ field }) => <TimePickerField value={field.value} onChange={field.onChange} className="w-30" />}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-[100px_1fr] items-center gap-2">
                    <label className="text-sm">End Time</label>
                    <div className="flex items-center gap-1">
                      <Controller
                        control={control}
                        name="EndDate"
                        render={({ field }) => <DatePickerField value={field.value} onChange={field.onChange} className="w-35" />}
                      />
                      <Controller
                        control={control}
                        name="EndTime"
                        render={({ field }) => <TimePickerField value={field.value} onChange={field.onChange} className="w-30" />}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-[100px_1fr] items-center gap-2">
                    <label className="text-sm">Duration</label>
                    <Controller
                      control={control}
                      name="Duration"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="h-7 w-40">
                            <SelectValue placeholder="Select Duration" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="15 Minutes">15 Minutes</SelectItem>
                            <SelectItem value="30 Minutes">30 Minutes</SelectItem>
                            <SelectItem value="1 Hour">1 Hour</SelectItem>
                            <SelectItem value="2 Hours">2 Hours</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                </div>

                <div className="space-y-3 absolute right-8 top--4">
                  <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                    <label className="text-sm">Priority</label>
                    <Controller
                      control={control}
                      name="Priority"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="h-7 w-40">
                            <SelectValue placeholder="Select Priority" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Low">Low</SelectItem>
                            <SelectItem value="Normal">Normal</SelectItem>
                            <SelectItem value="High">High</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                    <label className="text-sm">Meeting Location</label>
                    <Controller
                      control={control}
                      name="MeetingLocation"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="h-7 w-40">
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                          <SelectContent>
                            {activityLocations.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                            {field.value && !activityLocations.some((option) => option.value === field.value) && <SelectItem value={field.value}>{field.value}</SelectItem>}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-[100px_1fr] items-center gap-2">
                <label className="text-sm">Recurrence</label>
                <Controller
                  control={control}
                  name="Recurrence"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-7 w-40">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="None">None</SelectItem>
                        <SelectItem value="Daily">Daily</SelectItem>
                        <SelectItem value="Weekly">Weekly</SelectItem>
                        <SelectItem value="Monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="mt-10 flex items-end justify-between">
                <div className="flex items-center gap-2">
                  <Controller
                    control={control}
                    name="ReminderEnabled"
                    render={({ field }) => <Checkbox checked={field.value} onCheckedChange={field.onChange} />}
                  />
                  <label className="text-sm">Reminder</label>
                  <Controller
                    control={control}
                    name="ReminderValue"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="h-7 w-40">
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5 Minutes">5 Minutes</SelectItem>
                          <SelectItem value="15 Minutes">15 Minutes</SelectItem>
                          <SelectItem value="30 Minutes">30 Minutes</SelectItem>
                          <SelectItem value="1 Hour">1 Hour</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="flex items-center gap-6 ">
                  <StatusCheckbox name="Tentative" label="Tentative" />
                  <StatusCheckbox name="Inactive" label="Inactive" />
                  <StatusCheckbox name="Closed" label="Closed" />

                  <Button type="button" variant="outline" size="sm" onClick={onFollowUp} className="h-8 font-medium">
                    Follow Up
                  </Button>
                </div>
              </div>
            </div>
  );
}

function ActivityOtherDetailsTab() {
  const { register, control } = useFormContext<ActivityRecord>();
  return (
            <div className="rounded-md border bg-white p-4 pb-10">
              <div className="grid grid-cols-2 gap-x-20">
                <div className="space-y-4">
                  <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                    <label className="text-sm">Resource No.</label>
                    <Input {...register("ResourceNo")} disabled={getFieldSettings(33, "headerFieds", "ResourceNo").enable === false} className="h-7 w-40" />
                  </div>

                  <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                    <label className="text-sm">Activity Type</label>
                    <Controller
                      control={control}
                      name="ActivityType"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="h-7 w-40">
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Meeting">Meeting</SelectItem>
                            <SelectItem value="Phone Call">Phone Call</SelectItem>
                            <SelectItem value="Task">Task</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                            {field.value && !["Meeting", "Phone Call", "Task", "Other"].includes(field.value) && <SelectItem value={field.value}>{field.value}</SelectItem>}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                    <label className="text-sm">Cost Item</label>
                    <Input {...register("CostItem")} disabled={getFieldSettings(33, "headerFieds", "CostItem").enable === false} className="h-7 w-40" />
                  </div>
                </div>

                <div className="space-y-4 absolute right-8 top--4">
                  <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                    <label className="text-sm">Financial Project</label>
                    <Input {...register("FinancialProject")} disabled={getFieldSettings(33, "headerFieds", "FinancialProject").enable === false} className="h-7 w-40" />
                  </div>

                  <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                    <label className="text-sm">Project No.</label>
                    <Input {...register("ProjectNo")} disabled={getFieldSettings(33, "headerFieds", "ProjectNo").enable === false} className="h-7 w-40" />
                  </div>

                  <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                    <label className="text-sm">Subproject No.</label>
                    <Input {...register("SubprojectNo")} disabled={getFieldSettings(33, "headerFieds", "SubprojectNo").enable === false} className="h-7 w-40" />
                  </div>

                  <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                    <label className="text-sm">Stage</label>
                    <Input {...register("Stage")} disabled={getFieldSettings(33, "headerFieds", "Stage").enable === false} className="h-7 w-40" />
                  </div>
                </div>
              </div>
            </div>
  );
}

type ActivityLinkedDocumentTabProps = { openDocumentSelection: () => void; setSelectedDocumentId: (id: string | null) => void };
function ActivityLinkedDocumentTab({ openDocumentSelection, setSelectedDocumentId }: ActivityLinkedDocumentTabProps) {
  const { register, control, setValue } = useFormContext<ActivityRecord>();
  return (
            <div className="rounded-md border bg-white p-4">
              <div className="grid grid-cols-2 gap-x-20">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Controller
                      control={control}
                      name="LinkDraft"
                      render={({ field }) => <Checkbox checked={field.value} onCheckedChange={field.onChange} className="border-gray-500 data-[state=checked]:border-gray-700" />}
                    />
                    <label className="text-sm">Link Draft</label>
                  </div>

                  <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                    <label className="text-sm">Document Type</label>
                    <Controller
                      control={control}
                      name="DocumentType"
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value);
                            setValue("DocumentNumber", "");
                            setSelectedDocumentId(null);
                          }}
                        >
                          <SelectTrigger className="h-7 w-50">
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                          <SelectContent className="max-h-[500px]">
                            <SelectGroup>
                              <SelectItem value="Sales Quotation">Sales Quotations</SelectItem>
                              <SelectItem value="Sales Order">Sales Orders</SelectItem>
                              <SelectItem value="Deliveries">Deliveries</SelectItem>
                              <SelectItem value="Return Request">Return Request</SelectItem>
                              <SelectItem value="Returns">Returns</SelectItem>
                              <SelectItem value="A/R Invoices">A/R Invoices</SelectItem>
                              <SelectItem value="A/R Credit Memos">A/R Credit Memos</SelectItem>
                              <SelectItem value="A/R Down Payments">A/R Down Payment</SelectItem>
                            </SelectGroup>

                            <SelectSeparator />

                            <SelectGroup>
                              <SelectItem value="Purchase Request">Purchase Request</SelectItem>
                              <SelectItem value="Purchase Quotation">Purchase Quotation</SelectItem>
                              <SelectItem value="Purchase Order">Purchase Orders</SelectItem>
                              <SelectItem value="Goods Receipt PO">Goods Receipt PO</SelectItem>
                              <SelectItem value="Goods Return Request">Goods Return Request</SelectItem>
                              <SelectItem value="Goods Return">Goods Return</SelectItem>
                              <SelectItem value="A/P Invoices">A/P Invoices</SelectItem>
                              <SelectItem value="A/P Credit Memos">A/P Credit Memos</SelectItem>
                              <SelectItem value="Landed Costs">Landed Costs</SelectItem>
                              <SelectItem value="A/P Down Payments">A/P Down Payment</SelectItem>
                            </SelectGroup>

                            <SelectSeparator />

                            <SelectGroup>
                              <SelectItem value="Incoming Payments">Incoming Payments</SelectItem>
                              <SelectItem value="Outgoing Payments">Outgoing Payments</SelectItem>
                              <SelectItem value="Deposits">Deposits</SelectItem>
                              <SelectItem value="Checks for Payment">Checks for Payment</SelectItem>
                            </SelectGroup>

                            <SelectSeparator />

                            <SelectGroup>
                              <SelectItem value="Journal Entries">Journal Entries</SelectItem>
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                    <label className="text-sm">Document Number</label>
                    <div className="flex w-50">
                      <Input
                        {...register("DocumentNumber")}
                        readOnly
                        onClick={openDocumentSelection}
                        className="h-7 rounded-r-none"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        aria-label="Select Document Number"
                        onClick={openDocumentSelection}
                        className="h-7 w-8 shrink-0 rounded-l-none px-1"
                      >
                        <Search className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Controller
                      control={control}
                      name="ShowDocumentsRelatedToBP"
                      render={({ field }) => <Checkbox checked={field.value} onCheckedChange={field.onChange} className="border-gray-500 data-[state=checked]:border-gray-700" />}
                    />
                    <label className="text-sm">Show Documents Related to the BP</label>
                  </div>
                </div>

                <div className="space-y-3 absolute right-8 top--4">
                  <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <label className="text-sm">Source Object Type</label>
                    <Input {...register("SourceObjectType")} disabled={getFieldSettings(33, "headerFieds", "SourceObjectType").enable === false} className="h-7 w-40" />
                  </div>

                  <div className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <label className="text-sm">Source Object No.</label>
                    <Input {...register("SourceObjectNo")} disabled={getFieldSettings(33, "headerFieds", "SourceObjectNo").enable === false} className="h-7 w-40" />
                  </div>

                </div>
              </div>

              <div className="mt-8">
                <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                  <label className="text-sm">Previous Activity</label>
                  <Input {...register("PreviousActivity")} disabled={getFieldSettings(33, "headerFieds", "PreviousActivity").enable === false} className="h-7 w-40" />
                </div>
              </div>
            </div>
  );
}

type ActivityAttachmentsTabProps = {
  attachments: Attachment[]; attachmentFileInputRef: React.RefObject<HTMLInputElement | null>;
  selectedAttachmentId: number | null; setSelectedAttachmentId: (id: number | null) => void;
  handleBrowseAttachment: () => void; handleDisplayAttachment: () => void; handleDeleteAttachment: () => void;
  handleAttachmentFieldChange: (id: number, field: "FreeText", value: string) => void;
  handleAttachmentCopyToTargetChange: (id: number, value: boolean) => void; handleRemoveAttachmentRow: (id: number) => void;
  handleAttachmentFileSelected: (event: React.ChangeEvent<HTMLInputElement>) => void;
};
function ActivityAttachmentsTab({ attachments, attachmentFileInputRef, selectedAttachmentId, setSelectedAttachmentId, handleBrowseAttachment, handleDisplayAttachment, handleDeleteAttachment, handleAttachmentFieldChange, handleAttachmentCopyToTargetChange, handleRemoveAttachmentRow, handleAttachmentFileSelected }: ActivityAttachmentsTabProps) {
  return (
            <div className="rounded-md border bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-muted text-left text-xs font-semibold uppercase tracking-wide text-[#1f2a44]">
                      <th className="w-10 border-b px-3 py-3 text-center">#</th>
                      <th className="border-b px-3 py-3">Target Path</th>
                      <th className="border-b px-3 py-3">File Name</th>
                      <th className="border-b px-3 py-3">Attachment Date</th>
                      <th className="border-b px-3 py-3">Free Text</th>
                      <th className="border-b px-3 py-3 text-center">Copy to Target</th>
                      <th className="w-10 border-b px-3 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {attachments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-16">
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                            <FolderClosed className="h-10 w-10 opacity-30" />
                            <span className="text-xs font-medium uppercase tracking-wide">No Attachments Found</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      attachments.map((attachment, idx) => {
                        const isSelected = selectedAttachmentId === attachment.id;
                        return (
                          <tr
                            key={attachment.id}
                            onClick={() => setSelectedAttachmentId(attachment.id)}
                            className={`cursor-pointer transition-colors hover:bg-muted/50 ${isSelected ? "bg-muted" : ""}`}
                          >
                            <td className="border-b px-3 py-2 text-center text-muted-foreground">{idx + 1}</td>
                            <td className="border-b px-3 py-2 text-xs italic text-black-700">{attachment.TargetPath}</td>
                            <td className="border-b px-3 py-2 text-xs font-semibold text-foreground">{attachment.FileName}</td>
                            <td className="border-b px-3 py-2 text-xs text-muted-foreground">{attachment.AttachmentDate}</td>
                            <td className="border-b px-2 py-1" onClick={(e) => e.stopPropagation()}>
                              <Input
                                value={attachment.FreeText}
                                onChange={(e) => handleAttachmentFieldChange(attachment.id, "FreeText", e.target.value)}
                                placeholder="Add comments..."
                                className="h-7 rounded-none border-0 border-b border-input bg-transparent px-1 focus-visible:ring-0 focus-visible:border-primary placeholder:text-muted-foreground/70"
                              />
                            </td>
                            <td className="border-b px-3 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={attachment.CopyToTarget}
                                onCheckedChange={(v) => handleAttachmentCopyToTargetChange(attachment.id, !!v)}
                                className="opacity-60"
                              />
                            </td>
                            <td className="border-b px-2 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => handleRemoveAttachmentRow(attachment.id)}
                                title="Remove attachment"
                              >
                                <Trash2 className="h-4 w-4 text-muted-foreground" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <input ref={attachmentFileInputRef} type="file" className="hidden" onChange={handleAttachmentFileSelected} />

              <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
                <Button type="button" variant="outline" size="sm" onClick={handleBrowseAttachment} className="h-8 rounded-full">
                  <FolderOpen className="mr-1 h-4 w-4 text-amber-500" />
                  Browse
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDisplayAttachment}
                  disabled={selectedAttachmentId == null}
                  className="h-8 rounded-full"
                >
                  <Eye className="mr-1 h-4 w-4 text-blue-500" />
                  Display
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDeleteAttachment}
                  disabled={selectedAttachmentId == null}
                  className="h-8 rounded-full"
                >
                  <Trash2 className="mr-1 h-4 w-4 text-red-500" />
                  Delete
                </Button>
              </div>
            </div>
  );
}

type ActivityFormProps = {
  onValidSubmit: (data: ActivityRecord) => void; onInvalidSubmit: () => void;
  isExistingDocument: boolean;
  openBusinessPartnerPicker: () => void;
  contactPersonDisplayName: string;
  contactPersonOptions: { value: string; label: string; cardCode: string }[];
  handleCancel: () => void; handleFollowUp: () => void; openDocumentSelection: () => void;
  setSelectedDocumentId: (id: string | null) => void; attachments: Attachment[];
  attachmentFileInputRef: React.RefObject<HTMLInputElement | null>;
  selectedAttachmentId: number | null; setSelectedAttachmentId: (id: number | null) => void;
  handleBrowseAttachment: () => void; handleDisplayAttachment: () => void; handleDeleteAttachment: () => void;
  handleAttachmentFieldChange: (id: number, field: "FreeText", value: string) => void;
  handleAttachmentCopyToTargetChange: (id: number, value: boolean) => void;
  handleRemoveAttachmentRow: (id: number) => void;
  handleAttachmentFileSelected: (event: React.ChangeEvent<HTMLInputElement>) => void;
};

function ActivityForm({
  onValidSubmit, onInvalidSubmit, isExistingDocument, handleCancel, handleFollowUp, openDocumentSelection,
  openBusinessPartnerPicker, contactPersonDisplayName, contactPersonOptions,
  setSelectedDocumentId, attachments, attachmentFileInputRef, selectedAttachmentId,
  setSelectedAttachmentId, handleBrowseAttachment, handleDisplayAttachment,
  handleDeleteAttachment, handleAttachmentFieldChange, handleAttachmentCopyToTargetChange,
  handleRemoveAttachmentRow, handleAttachmentFileSelected,
}: ActivityFormProps) {
  const { register, handleSubmit, control, setValue } = useFormContext<ActivityRecord>();
  const { user } = useAuth();
  const [activityTypes, setActivityTypes] = useState<{ value: string; label: string }[]>([]);
  const [activityStatusOptions, setActivityStatusOptions] = useState<{ value: string; label: string }[]>([]);
  useEffect(() => {
    let active = true;
    getActivityTypes().then((types) => {
      if (active) setActivityTypes(types.map((item) => ({ value: String(item.Code), label: item.Name })));
    }).catch((error) => console.error("Load Activity types Error:", error));
    getActivityStatuses().then((statuses) => {
      if (active) setActivityStatusOptions(statuses.map((item) => ({ value: String(item.StatusId), label: item.StatusName })));
    }).catch((error) => console.error("Load Activity statuses Error:", error));
    return () => { active = false; };
  }, []);
  const resolveBusinessPartnerName = async (code: string) => {
    const normalizedCode = code.trim();
    if (!normalizedCode) {
      setValue("BPName", "");
      return;
    }
    try {
      const partner = await getBusinessPartnerByCode(normalizedCode);
      setValue("BPName", partner?.CardName ?? "");
      if (partner) setValue("BPCode", partner.CardCode);
    } catch (error) {
      toast.error(getSapErrorMessage(error) || "Business Partner details could not be loaded.");
    }
  };
  const StatusCheckbox = ({
    name,
    label,
  }: {
    name: "Tentative" | "Inactive" | "Closed";
    label: string;
  }) => (
    <div className="flex items-center gap-2">
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Checkbox
            checked={field.value}
            onCheckedChange={(v) => {
              field.onChange(!!v);
              if (v) {
                (["Tentative", "Inactive", "Closed"] as const)
                  .filter((n) => n !== name)
                  .forEach((n) => setValue(n, false));
              }
            }}
            className="border-gray-500 data-[state=checked]:border-gray-700"
          />
        )}
      />
      <label className="text-sm">{label}</label>
    </div>
  );

  return (
      <form onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)}>
        <div className="bg-white px-6 py-6">
          <div className="grid grid-cols-2 gap-x-10">
            <div className="space-y-3">
              <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                <label className="text-sm">Activity</label>
                <Controller
                  control={control}
                  name="Activity"
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-7 w-56">
                        <SelectValue placeholder="Select Activity" />
                      </SelectTrigger>
                      <SelectContent>
                        {activityStatusOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                        {field.value && !activityStatusOptions.some((option) => option.value === field.value) && <SelectItem value={field.value}>{field.value}</SelectItem>}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                <label className="text-sm">Type</label>
                <Controller
                  control={control}
                  name="Type"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-7 w-56">
                        <SelectValue placeholder="Select Type" />
                      </SelectTrigger>
                      <SelectContent>
                        {activityTypes.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                        {field.value && !activityTypes.some((option) => option.value === field.value) && <SelectItem value={field.value}>{field.value}</SelectItem>}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                <label className="text-sm">Subject</label>
                <Controller
                  control={control}
                  name="Subject"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-7 w-56">
                        <SelectValue placeholder="Select Subject" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {field.value && field.value !== "none" && (
                          <SelectItem value={field.value}>{field.value}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                <label className="text-sm">Assigned To</label>
                <div className="flex items-center gap-1">
                  <Controller
                    control={control}
                    name="AssignedToRole"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="h-7 w-24">
                          <SelectValue placeholder="Role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="User">User</SelectItem>
                          <SelectItem value="Team">Team</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <Controller
                    control={control}
                    name="AssignedTo"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="h-7 w-32">
                          <SelectValue placeholder="Select User" />
                        </SelectTrigger>
                        <SelectContent>
                          {user?.sapUserId != null && (
                            <SelectItem value={String(user.sapUserId)}>
                              {user.fullName || user.userName}
                            </SelectItem>
                          )}
                          {field.value && String(field.value) !== String(user?.sapUserId ?? "") && (
                            <SelectItem value={field.value}>{field.value}</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                <label className="text-sm">Assigned By</label>
                <Input {...register("AssignedBy")} disabled={getFieldSettings(33, "headerFieds", "AssignedBy").enable === false} className="h-7 w-56 bg-muted" />
              </div>

              <div className="grid grid-cols-[110px_1fr] items-center gap-2">
                <span />
                <div className="flex items-center gap-2">
                  <Controller
                    control={control}
                    name="Personal"
                    render={({ field }) => <Checkbox checked={field.value} onCheckedChange={field.onChange} className="border-gray-500 data-[state=checked]:border-gray-700" />}
                  />
                  <label className="text-sm">Personal</label>
                </div>
              </div>
            </div>

            <div className="space-y-3 absolute right-5 top--4">
              <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                <label className="text-sm">Number</label>
                <Input {...register("Number")} disabled={getFieldSettings(33, "headerFieds", "Number").enable === false} className="h-7 w-40 bg-muted" readOnly />
              </div>

<div className="grid grid-cols-[130px_1fr] items-center gap-2">
  <label className="text-sm">BP Code</label>

  <div className="flex items-center gap-2">
    <Input
      {...register("BPCode", {
        onBlur: (event) => {
          void resolveBusinessPartnerName(event.target.value);
        },
      })}
      disabled={getFieldSettings(33, "headerFieds", "BPCode").enable === false}
      className="h-7 w-40"
    />

    <Button
      type="button"
      variant="outline"
      size="icon"
      className="h-7 w-7 shrink-0"
      onClick={openBusinessPartnerPicker}
      aria-label="Select Business Partner"
    >
      <Search className="h-3.5 w-3.5" />
    </Button>
  </div>
</div>


              <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                <label className="text-sm">BP Name</label>
                <Input {...register("BPName")} disabled={getFieldSettings(33, "headerFieds", "BPName").enable === false} className="h-7 w-40 bg-muted" />
              </div>

              <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                <label className="text-sm">Contact Person</label>
                <Controller
                  control={control}
                  name="ContactPerson"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="h-7 w-40">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {contactPersonOptions.map((contact) => <SelectItem key={contact.value} value={contact.value}>{contact.label}</SelectItem>)}
                        {field.value && field.value !== "none" && !contactPersonOptions.some((contact) => contact.value === field.value) && <SelectItem value={field.value}>{contactPersonDisplayName || field.value}</SelectItem>}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="grid grid-cols-[130px_1fr] items-center gap-2">
                <label className="text-sm">Telephone No.</label>
                <Input {...register("TelephoneNo")} disabled={getFieldSettings(33, "headerFieds", "TelephoneNo").enable === false} className="h-7 w-40" />
              </div>
            </div>
          </div>
        </div>

        <Tabs defaultValue="general" className="mt-2 bg-white px-6 pb-6">
          <TabsList className="h-11 w-fit rounded-xl bg-[#1f1f1f] p-1">
            <TabsTrigger value="general" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              General
            </TabsTrigger>
            <TabsTrigger value="other-details" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              Other Details
            </TabsTrigger>
            <TabsTrigger value="linked-document" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              Linked Document
            </TabsTrigger>
            <TabsTrigger value="attachments" className="rounded-lg px-4 font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white data-[state=active]:shadow-none">
              Attachments
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <ActivityGeneralTab onFollowUp={handleFollowUp} StatusCheckbox={StatusCheckbox} />
          </TabsContent>

          <TabsContent value="other-details">
            <ActivityOtherDetailsTab />
          </TabsContent>

          <TabsContent value="linked-document">
            <ActivityLinkedDocumentTab openDocumentSelection={openDocumentSelection} setSelectedDocumentId={setSelectedDocumentId} />
          </TabsContent>

          <TabsContent value="attachments">
            <ActivityAttachmentsTab attachments={attachments} attachmentFileInputRef={attachmentFileInputRef} selectedAttachmentId={selectedAttachmentId} setSelectedAttachmentId={setSelectedAttachmentId} handleBrowseAttachment={handleBrowseAttachment} handleDisplayAttachment={handleDisplayAttachment} handleDeleteAttachment={handleDeleteAttachment} handleAttachmentFieldChange={handleAttachmentFieldChange} handleAttachmentCopyToTargetChange={handleAttachmentCopyToTargetChange} handleRemoveAttachmentRow={handleRemoveAttachmentRow} handleAttachmentFileSelected={handleAttachmentFileSelected} />
          </TabsContent>
        </Tabs>

        <CRMFooter
          onCancel={handleCancel}
          addLabel={isExistingDocument ? "Update" : "Add"}
        />
      </form>
  );
}
