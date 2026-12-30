"use client";

import { ui } from "@/lib/ui/classes";
import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useNotifications } from "@/context/NotificationContext";
import { SAPMessage, getMyAlerts, PAGE_SIZE } from "@/api+/sap/notification";
import apiClient from "@/lib/apiClient";
import { rejectApprovalRequest, approveWpInstance, rejectWpInstance } from "@/api+/sap/Templates/approvalTemplate";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Mail, MailOpen, AlertOctagon, Info, Paperclip,
  Trash2, CornerUpRight, Reply, CheckCircle, RefreshCw,
  FolderOpen, ArrowRight, ArrowUpRight, XCircle, Clock, ThumbsUp, User2, FileText, Calendar, Filter, X
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from "@/components/ui/dialog";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { DRAFT_OBJECT_TYPES } from "@/types/master/DocumentType";
import { buildDocumentUrl, getMenuInfoByObjectCode, normalizeObjectCode } from "@/lib/menu-lookup";
import { stageDocNavParams } from "@/lib/docNavParams";
import { documentLinkFromQuery, messageToDocumentLink, resolveMessageDocumentLink } from "@/lib/messages/resolveMessageDocumentLink";
import { alertFieldsFromSapMessage, formatApprovalAlert } from "@/lib/messages/formatApprovalAlert";
import { getPostedDocumentForDraft } from "@/api+/sap/draft/draftService";
import { useApprovalSettings } from "@/hooks/useApprovalSettings";
import { useGlobalRights } from "@/hooks/useDocumentRights";
import { getUserName } from "@/lib/sap/helpers/userNameCache";

import { ApprovalRemarksEntry, PendingApproval } from "@/context/NotificationContext";

export default function MessagesOverviewPage() {
  const {
    messages: contextMessages,
    isLoading,
    refreshNotifications,
    clearUnread,
    pendingApprovals,
    pendingApprovalsTotalCount,
    pendingApprovalsHasMore,
    isLoadingApprovals,
    isLoadingMoreApprovals,
    refreshPendingApprovals,
    loadMorePendingApprovals,
    optimisticRemoveApproval,
    pendingApprovalsDateRange,
  } = useNotifications();
  const [inboxFilterOpen, setInboxFilterOpen] = useState(false);
  const [inboxFromDate, setInboxFromDate] = useState("");
  const [inboxToDate, setInboxToDate] = useState("");
  const [inboxRange, setInboxRange] = useState<{ from: string; to: string }>({ from: "", to: "" });
  const [isInboxFiltering, setIsInboxFiltering] = useState(false);
  const hasActiveInboxFilter = !!(inboxRange.from || inboxRange.to);

  const [filterPopupOpen, setFilterPopupOpen] = useState(false);
  const [filterFromDate, setFilterFromDate] = useState("");
  const [filterToDate, setFilterToDate] = useState("");
  const [isFiltering, setIsFiltering] = useState(false);
  const hasActiveApprovalFilter = !!(pendingApprovalsDateRange.fromDate || pendingApprovalsDateRange.toDate);
  const [messages, setMessages] = useState<SAPMessage[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<SAPMessage | null>(null);
  const [activeTab, setActiveTab] = useState<string>("inbox");
  const [hasMore, setHasMore] = useState(false);
  const [nextSkip, setNextSkip] = useState(PAGE_SIZE);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedApproval, setSelectedApproval] = useState<PendingApproval | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [approveRemarks, setApproveRemarks] = useState("");
  const [isApproving, setIsApproving] = useState(false);
  const [approveDecision, setApproveDecision] = useState<"approve" | "reject">("approve");
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMessageCode = searchParams.get("messageCode");
  const [autoOpenCode, setAutoOpenCode] = useState<string | null>(initialMessageCode);
  const openedMessageRef = useRef<string | null>(null);
  const pendingLinkRef = useRef<ReturnType<typeof documentLinkFromQuery>>(null);
  const refreshAttemptRef = useRef<string | null>(null);
  const [lookupSettledFor, setLookupSettledFor] = useState<string | null>(null);
  const { canUpdateApprovedDocument } = useApprovalSettings();
  const { allowedActions: globalAllowedActions } = useGlobalRights();
  const canSeeApprovals = globalAllowedActions.includes("Bell");
  const [originatorNames, setOriginatorNames] = useState<Record<number, string>>({});

  useEffect(() => {
    const id = selectedApproval?.OriginatorID;
    if (id === undefined || id === null || id < 0 || originatorNames[id] !== undefined) return;
    let cancelled = false;
    getUserName(id).then((name) => {
      if (!cancelled) setOriginatorNames((prev) => ({ ...prev, [id]: name }));
    });
    return () => {
      cancelled = true;
    };
  }, [selectedApproval, originatorNames]);

  const sortedMessages = useMemo(() => {
    return [...messages].sort((a, b) => {
      const timeA = a.ApprovalCreationDate ? new Date(a.ApprovalCreationDate).getTime() : 0;
      const timeB = b.ApprovalCreationDate ? new Date(b.ApprovalCreationDate).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      const codeA = Number(a.MessageCode || 0);
      const codeB = Number(b.MessageCode || 0);
      return codeB - codeA;
    });
  }, [messages]);

  const visibleMessages = useMemo(() => {
    if (!inboxRange.from && !inboxRange.to) return sortedMessages;
    const fromTime = inboxRange.from ? new Date(`${inboxRange.from}T00:00:00`).getTime() : null;
    const toTime = inboxRange.to ? new Date(`${inboxRange.to}T23:59:59.999`).getTime() : null;
    return sortedMessages.filter((msg) => {
      if (!msg.ApprovalCreationDate) return false;
      const time = new Date(msg.ApprovalCreationDate).getTime();
      if (Number.isNaN(time)) return false;
      if (fromTime !== null && time < fromTime) return false;
      if (toTime !== null && time > toTime) return false;
      return true;
    });
  }, [sortedMessages, inboxRange]);

  const sortedPendingApprovals = useMemo(() => {
    return [...pendingApprovals].sort((a, b) => {
      const timeA = a.ApprovalCreationDate ? new Date(a.ApprovalCreationDate).getTime() : 0;
      const timeB = b.ApprovalCreationDate ? new Date(b.ApprovalCreationDate).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      const codeA = Number(a.ApprovalRequestCode || 0);
      const codeB = Number(b.ApprovalRequestCode || 0);
      return codeB - codeA;
    });
  }, [pendingApprovals]);

  useEffect(() => {
    setMessages(contextMessages);
    setHasMore(contextMessages.length === PAGE_SIZE);
    setNextSkip(PAGE_SIZE);
  }, [contextMessages]);

  useEffect(() => {
    clearUnread();
  }, [clearUnread]);

  useEffect(() => {
    if (!canSeeApprovals && activeTab === "approvals") {
      setActiveTab("inbox");
    }
  }, [canSeeApprovals, activeTab]);

  useEffect(() => {
    if (autoOpenCode || visibleMessages.length === 0) return;
    const stillVisible =
      selectedMessage && visibleMessages.some((m) => m.MessageCode === selectedMessage.MessageCode);
    if (!stillVisible) setSelectedMessage(visibleMessages[0]);
  }, [visibleMessages, selectedMessage, autoOpenCode]);

  useEffect(() => {
    const codeParam = searchParams.get("messageCode");
    if (!codeParam || openedMessageRef.current === codeParam) return;
    pendingLinkRef.current = documentLinkFromQuery(searchParams);
    setAutoOpenCode(codeParam);
  }, [searchParams]);

  const handleRefresh = async () => {
    const [okMsg, okAppr] = await Promise.all([
      refreshNotifications(),
      refreshPendingApprovals(true),
    ]);
    if (okMsg || okAppr) {
      toast.success("Messages refreshed successfully");
    } else {
      toast.error("Failed to refresh messages. Please try again.");
    }
  };

  const openFilterPopup = () => {
    setFilterFromDate(pendingApprovalsDateRange.fromDate || "");
    setFilterToDate(pendingApprovalsDateRange.toDate || "");
    setFilterPopupOpen(true);
  };

  const applyApprovalFilter = async () => {
    setIsFiltering(true);
    try {
      const ok = await refreshPendingApprovals(false, {
        fromDate: filterFromDate || undefined,
        toDate: filterToDate || undefined,
      });
      if (ok) {
        setFilterPopupOpen(false);
      } else {
        toast.error("Failed to apply filter. Please try again.");
      }
    } finally {
      setIsFiltering(false);
    }
  };

  const clearApprovalFilter = async () => {
    setFilterFromDate("");
    setFilterToDate("");
    setIsFiltering(true);
    try {
      const ok = await refreshPendingApprovals(false, {});
      if (ok) setFilterPopupOpen(false);
    } finally {
      setIsFiltering(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedApproval) return;
    const reqCode = selectedApproval.ApprovalRequestCode;
    setIsApproving(true);
    try {
      const isWp = selectedApproval.Engine === "WP" && selectedApproval.WddCode;
      if (approveDecision === "reject") {
        optimisticRemoveApproval(reqCode);
        if (isWp) {
          const result = await rejectWpInstance(selectedApproval.WddCode!, approveRemarks || "Rejected");
          toast.success(result?.Message || "Rejection recorded.");
        } else {
          await rejectApprovalRequest(reqCode, approveRemarks || "Rejected");
          toast.success(`Approval request #${reqCode} rejected.`);
        }
      } else {
        optimisticRemoveApproval(reqCode);
        if (isWp) {
          const result = await approveWpInstance(selectedApproval.WddCode!, approveRemarks || "Approved");
          toast.success(
            result?.FullyApproved
              ? "Approved. The document is no longer pending and can be posted."
              : result?.Message || "Your approval was recorded. It is pending for the next approver."
          );
        } else {
          await apiClient.patch(
            `api/Approval/ApprovalRequests/${reqCode}/approve`,
            { Remarks: approveRemarks || "Approved" }
          );
          toast.success(`Approval request #${reqCode} approved successfully!`);
        }
      }
      setApproveDialogOpen(false);
      setApproveRemarks("");
      setSelectedApproval(null);
      await refreshPendingApprovals(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.Message || "Failed to update request");
      await refreshPendingApprovals(true);
    } finally {
      setIsApproving(false);
    }
  };

  const openApproveDialog = (approval: PendingApproval) => {
    setSelectedApproval(approval);
    setApproveDecision("approve");
    setApproveRemarks("");
    setApproveDialogOpen(true);
  };

  const loadAllMessages = async () => {
    let skip = nextSkip;
    let more = hasMore;
    const collected: SAPMessage[] = [];
    let guard = 0;

    while (more && guard < 100) {
      const page = await getMyAlerts(skip);
      collected.push(...page.messages);
      more = page.hasMore;
      skip = page.nextSkip;
      guard++;
    }

    if (collected.length > 0) setMessages((prev) => [...prev, ...collected]);
    setHasMore(more);
    setNextSkip(skip);
  };

  const openInboxFilter = () => {
    setInboxFromDate(inboxRange.from);
    setInboxToDate(inboxRange.to);
    setInboxFilterOpen(true);
  };

  const applyInboxFilter = async () => {
    setIsInboxFiltering(true);
    try {
      await loadAllMessages();
      setInboxRange({ from: inboxFromDate, to: inboxToDate });
      setInboxFilterOpen(false);
    } catch {
      toast.error("Failed to apply filter. Please try again.");
    } finally {
      setIsInboxFiltering(false);
    }
  };

  const clearInboxFilter = () => {
    setInboxFromDate("");
    setInboxToDate("");
    setInboxRange({ from: "", to: "" });
    setInboxFilterOpen(false);
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const page = await getMyAlerts(nextSkip);
      setMessages(prev => [...prev, ...page.messages]);
      setHasMore(page.hasMore);
      setNextSkip(page.nextSkip);
    } catch {
      toast.error("Failed to load more messages");
    } finally {
      setLoadingMore(false);
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "pr_High":
        return (
          <Badge variant="destructive" className="flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <AlertOctagon className="h-3 w-3" /> High
          </Badge>
        );
      case "pr_Low":
        return (
          <Badge className="bg-slate-100 text-slate-600 hover:bg-slate-100 flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <Info className="h-3 w-3" /> Low
          </Badge>
        );
      case "pr_Normal":
      default:
        return (
          <Badge className="bg-blue-50 text-blue-700 hover:bg-blue-50 border border-blue-200/50 flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <CheckCircle className="h-3 w-3" /> Normal
          </Badge>
        );
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case "pr_High":
        return <AlertOctagon className="h-4 w-4 text-red-500 shrink-0" />;
      case "pr_Low":
        return <Info className="h-4 w-4 text-slate-400 shrink-0" />;
      case "pr_Normal":
      default:
        return <Info className="h-4 w-4 text-blue-500 shrink-0" />;
    }
  };

function resolveDisplayedApprovalStatus(status?: string | null, subject?: string | null): string {
  const current = (status || "").trim().toLowerCase();
  const pending = current === "" || current.includes("pending");
  const subjectText = (subject || "").toLowerCase();
  if (pending) {
    if (subjectText.includes("not approved") || subjectText.includes("reject")) return "rejected";
    if (subjectText.includes("generated")) return "generated";
    if (subjectText.includes("approved")) return "approved";
  }
  return current || "pending";
}

  const getApprovalStatusBadge = (status?: string | null, subject?: string | null) => {
    const resolved = resolveDisplayedApprovalStatus(status, subject);
    switch (resolved) {
      case "arsapproved":
      case "ardapproved":
      case "approved":
        return (
          <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border border-emerald-200/50 flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <CheckCircle className="h-3 w-3" /> Approved
          </Badge>
        );
      case "arsrejected":
      case "ardrejected":
      case "arsnotapproved":
      case "ardnotapproved":
      case "rejected":
      case "notapproved":
        return (
          <Badge variant="destructive" className="flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <XCircle className="h-3 w-3" /> Rejected
          </Badge>
        );
      case "arspending":
      case "ardpending":
      case "pending":
        return (
          <Badge className="bg-amber-50 text-amber-700 hover:bg-amber-50 border border-amber-200/50 flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <Clock className="h-3 w-3" /> Pending
          </Badge>
        );
      case "arscancelled":
      case "arscanceled":
      case "ardcancelled":
      case "ardcanceled":
      case "cancelled":
      case "canceled":
        return (
          <Badge variant="secondary" className="flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <XCircle className="h-3 w-3" /> Cancelled
          </Badge>
        );
      case "arsgenerated":
      case "arsgeneratedbyauthorizer":
      case "generated":
        return (
          <Badge className="bg-blue-50 text-blue-700 hover:bg-blue-50 border border-blue-200/50 flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
            <CheckCircle className="h-3 w-3" /> Generated
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5 text-slate-500">
            <Clock className="h-3 w-3" /> Unknown
          </Badge>
        );
    }
  };

  const getObjectName = (type: string, hint?: { cardType?: string | null; isProductionLinked?: boolean | null }) => {
      const menuInfo = getMenuInfoByObjectCode(type, hint);
      return menuInfo?.title || `Draft (${type})`;
    };

  const documentLink = useMemo(() => {
    if (!selectedMessage) return null;
    return messageToDocumentLink(alertFieldsFromSapMessage(selectedMessage));
  }, [selectedMessage]);

  const selectedAlert = useMemo(
    () => (selectedMessage ? formatApprovalAlert(alertFieldsFromSapMessage(selectedMessage)) : null),
    [selectedMessage]
  );

  const approvalDocumentLink = useMemo(() => {
    if (!selectedApproval) return null;

    const objectType =
      selectedApproval.ObjectType != null && `${selectedApproval.ObjectType}` !== ""
        ? String(normalizeObjectCode(selectedApproval.ObjectType))
        : selectedApproval.ObjectType;

    return resolveMessageDocumentLink({
      objectType,
      draftEntry: selectedApproval.DraftEntry != null ? String(selectedApproval.DraftEntry) : undefined,
      objectEntry: selectedApproval.ObjectEntry != null ? String(selectedApproval.ObjectEntry) : undefined,
      approvalStatus: selectedApproval.ApprovalStatus || selectedApproval.Status,
      postedDocEntry: (selectedApproval as { PostedDocEntry?: number | null }).PostedDocEntry,
      approvalRequestCode: selectedApproval.ApprovalRequestCode,
      cardType: selectedApproval.CardType,
      isProductionLinked: selectedApproval.IsProductionLinked,
    });
  }, [selectedApproval]);

  const handleDocumentLinkClick = async (link: {
    objectType: string;
    objectEntry?: string;
    draftEntry?: string;
    isDraft: boolean;
    sourceDraftNumber?: number | null;
    approvalRequestCode?: number;
    cardType?: string | null;
    isProductionLinked?: boolean | null;
    approvalStatus?: string;
  }, statusOverride?: string, replaceHistory = false) => {
    const cleanKey = (v?: string | number | null) =>
      v === undefined || v === null ? undefined : v.toString().trim().split(/\s+/)[0] || undefined;

    const draftKey = cleanKey(link.draftEntry);
    let objectKey = cleanKey(link.objectEntry);
    let openAsDraft = link.isDraft;
    let rawStatus = statusOverride ?? link.approvalStatus ?? selectedMessage?.ApprovalStatus;

    if (openAsDraft && draftKey) {
      try {
        const posted = await getPostedDocumentForDraft(Number(draftKey));
        if (posted?.docEntry) {
          openAsDraft = false;
          objectKey = String(posted.docEntry);
          rawStatus = "arsGenerated";
        }
      } catch {
        // Stay on the draft route when the posted document cannot be resolved.
      }
    }

    const key = openAsDraft ? draftKey : objectKey;

    if (!key || Number.isNaN(Number(key)) || Number(key) <= 0) {
      toast.error("Invalid SAP document key");
      return;
    }

    const menuInfo = getMenuInfoByObjectCode(link.objectType, { cardType: link.cardType, isProductionLinked: link.isProductionLinked });
    if (!menuInfo) {
      toast.warning(`${getObjectName(link.objectType)} route not configured`);
      return;
    }

    const url = buildDocumentUrl(menuInfo.url, {
      objectType: link.objectType,
      objectEntry: openAsDraft ? undefined : objectKey,
      draftEntry: draftKey,
      isDraft: openAsDraft,
      approvalRequestCode: link.approvalRequestCode,
      approvalStatus: rawStatus,
      disambiguationHint: { cardType: link.cardType, isProductionLinked: link.isProductionLinked }
    });

    const status = (rawStatus || "").toLowerCase();
    const isApprovedStatus = status.includes("approved") && !status.includes("generated");
    const isPendingStatus = status.includes("pending");
    const approvalRole = isPendingStatus ? "approver" : "originator";
    const approvalReadOnly = isApprovedStatus && !canUpdateApprovedDocument ? "1" : undefined;

    const cleanPath = url.split("?")[0];
    const navParams = {
      draftEntry: openAsDraft ? draftKey : undefined,
      docEntry: openAsDraft ? undefined : objectKey,
      docType: String(link.objectType),
      draft: openAsDraft ? "1" : undefined,
      approvalRequestCode: link.approvalRequestCode ? String(link.approvalRequestCode) : undefined,
      approvalStatus: rawStatus,
      approvalRole,
      approvalReadOnly,
    };

    stageDocNavParams(cleanPath, navParams);
    if (replaceHistory) router.replace(cleanPath);
    else router.push(cleanPath);
  };

  const openDocumentRef = useRef(handleDocumentLinkClick);
  openDocumentRef.current = handleDocumentLinkClick;

  useEffect(() => {
    if (!autoOpenCode || openedMessageRef.current === autoOpenCode) return;

    const target = sortedMessages.find((m) => String(m.MessageCode) === autoOpenCode);
    const link = target ? messageToDocumentLink(alertFieldsFromSapMessage(target)) : null;

    if (target) {
      if (String(selectedMessage?.MessageCode) !== String(target.MessageCode)) {
        setActiveTab("inbox");
        setSelectedMessage(target);
      }
      openedMessageRef.current = autoOpenCode;
      setAutoOpenCode(null);
      if (link) void openDocumentRef.current(link, undefined, true);
      return;
    }

    if (isLoading && sortedMessages.length === 0) return;

    if (lookupSettledFor !== autoOpenCode) {
      if (refreshAttemptRef.current === autoOpenCode) return;
      refreshAttemptRef.current = autoOpenCode;
      void refreshNotifications().finally(() => setLookupSettledFor(autoOpenCode));
      return;
    }

    const fallback = pendingLinkRef.current ?? documentLinkFromQuery(searchParams);
    openedMessageRef.current = autoOpenCode;
    setAutoOpenCode(null);
    if (fallback) void openDocumentRef.current(fallback, undefined, true);
  }, [autoOpenCode, sortedMessages, isLoading, selectedMessage, lookupSettledFor, searchParams, refreshNotifications]);

  const formatDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), "dd.MM.yyyy");
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/50 p-6 gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Messages & Alerts</h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Real-time messages and notifications from SAP Business One Workflow & Approvals.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isLoading || isLoadingApprovals}
          className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 gap-2 h-9 rounded-lg"
        >
          <RefreshCw className={`h-4 w-4 ${(isLoading || isLoadingApprovals) ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
        <Card className="lg:col-span-7 flex flex-col min-h-0 max-h-[calc(100svh-13rem)] bg-white border-slate-200 shadow-sm rounded-xl overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
            <div className="px-4 pt-4 border-b border-slate-100 flex items-center justify-between">
              <TabsList className={ui.tabList}>
                <TabsTrigger
                  value="inbox"
                  className={ui.tab}
                >
                  Inbox
                  {visibleMessages.length > 0 && (
                    <span className="ml-1.5 text-[9px] bg-white/15 text-white rounded-full px-1.5 py-0.5 font-bold">
                      {visibleMessages.length}
                    </span>
                  )}
                </TabsTrigger>
                {canSeeApprovals && (
                  <TabsTrigger
                    value="approvals"
                    className={ui.tab}
                  >
                    Pending Approvals
                    {pendingApprovalsTotalCount > 0 && (
                      <span className="ml-1.5 text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full px-1.5 py-0.5 font-bold">
                        {pendingApprovalsTotalCount}
                      </span>
                    )}
                  </TabsTrigger>
                )}
              </TabsList>
              {activeTab === "inbox" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openInboxFilter}
                  disabled={messages.length === 0 && !hasActiveInboxFilter}
                  className="h-8 gap-1.5 text-xs font-medium border-slate-200 text-slate-700 hover:bg-slate-50 relative"
                >
                  <Filter className="h-3.5 w-3.5" />
                  Filter
                  {hasActiveInboxFilter && (
                    <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-amber-500" />
                  )}
                </Button>
              )}
              {canSeeApprovals && activeTab === "approvals" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openFilterPopup}
                  disabled={pendingApprovals.length === 0 && !hasActiveApprovalFilter}
                  className="h-8 gap-1.5 text-xs font-medium border-slate-200 text-slate-700 hover:bg-slate-50 relative"
                >
                  <Filter className="h-3.5 w-3.5" />
                  Filter
                  {hasActiveApprovalFilter && (
                    <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-amber-500" />
                  )}
                </Button>
              )}
            </div>

            <TabsContent value="inbox" className="flex-1 flex flex-col min-h-0 m-0 border-0 outline-none">
              {isLoading && messages.length === 0 ? (
                <div className="p-4 space-y-3">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5 border-b border-slate-100">
                      <Skeleton className="h-4 w-4 rounded-full" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/3" />
                      </div>
                      <Skeleton className="h-5 w-16 rounded-full" />
                      <Skeleton className="h-4 w-14" />
                    </div>
                  ))}
                </div>
              ) : visibleMessages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
                    <Mail className="h-6 w-6 text-slate-300" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">
                      {hasActiveInboxFilter ? "No matching record found" : "No notifications found"}
                    </h3>
                    <p className="text-xs text-slate-500 max-w-xs mt-1">
                      {hasActiveInboxFilter
                        ? "No messages fall in the selected date range. Change or clear the filter."
                        : "Your inbox is clear. New messages and system approval alerts will appear here in real-time."}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <ScrollArea className="flex-1 w-full">
                    <div className="overflow-x-auto">
                    <Table className="w-full table-fixed">
                      <TableHeader className="app-thead">
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-[36px] text-center font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">!</TableHead>
                          <TableHead className="w-[45%] font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">Subject</TableHead>
                          <TableHead className="w-[22%] font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">Document</TableHead>
                          <TableHead className="w-[18%] font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">Status</TableHead>
                          <TableHead className="w-[15%] text-right font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3 pr-4">Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visibleMessages.map((msg) => {
                          const isSelected = selectedMessage?.MessageCode === msg.MessageCode;
                          const hasLinkedDoc = !!(msg.ObjectEntry?.toString().trim() || msg.DraftEntry?.toString().trim());
                          const statusResolved = resolveDisplayedApprovalStatus(msg.ApprovalStatus, msg.Subject);
                          const isGeneratedStatus =
                            statusResolved === "generated" ||
                            statusResolved === "arsgenerated" ||
                            statusResolved === "ardgenerated";
                          const isDraft =
                            !isGeneratedStatus &&
                            !!(msg.DraftEntry?.toString().trim() || !msg.ObjectEntry?.toString().trim());
                          let code = msg.ObjectType;
                          if (!code || String(code) === "112") {
                            code = msg.DraftType;
                          }
                          if (!code || String(code) === "112") {
                            code = msg.ObjectType;
                          }
                          const menuInfo = code ? getMenuInfoByObjectCode(code, { cardType: msg.CardType, isProductionLinked: msg.IsProductionLinked }) : undefined;
                          const docName = menuInfo?.title || (String(code) === "112" ? "Document" : `Document (${code || '112'})`);
                          const alertText = formatApprovalAlert(alertFieldsFromSapMessage(msg));
                          const subjectText = alertText.decision ? alertText.title : msg.Subject;
                          const documentLabel = alertText.documentNumber ? `${docName} #${alertText.documentNumber}` : docName;
                          return (
                            <TableRow
                              key={msg.MessageCode}
                              onClick={() => setSelectedMessage(msg)}
                              className={`cursor-pointer transition-colors border-b border-slate-100 hover:bg-slate-50/50 ${isSelected ? "bg-slate-50 font-medium" : ""}`}
                            >
                              <TableCell className="text-center py-3.5 pl-2 align-top">
                                <div className="flex justify-center">
                                  {getPriorityIcon(msg.Priority)}
                                </div>
                              </TableCell>
                              <TableCell className="py-3.5 align-top">
                                <span className={`text-sm text-slate-900 leading-snug break-words whitespace-normal ${isSelected ? "font-semibold" : "font-normal"}`}>
                                  {subjectText}
                                </span>
                              </TableCell>
                              <TableCell className="py-3.5 align-top">
                                {hasLinkedDoc ? (
                                  <div className="flex flex-col">
                                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                                      <Paperclip className="h-3 w-3 shrink-0 text-orange-600" />
                                      {documentLabel}
                                    </span>
                                    {isDraft && (
                                      <span className="text-[10px] text-slate-400 font-medium pl-4">
                                        Draft
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </TableCell>
                              <TableCell className="py-3.5 align-top whitespace-nowrap">
                                {getApprovalStatusBadge(msg.ApprovalStatus, msg.Subject)}
                              </TableCell>
                              <TableCell className="py-3.5 text-right text-[11px] text-slate-400 font-bold whitespace-nowrap pr-4 align-top">
                                {formatDate(msg.ApprovalCreationDate)}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    </div>
                  </ScrollArea>
                  {hasMore && !hasActiveInboxFilter && (
                    <div className="flex justify-center py-3 border-t border-slate-100">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 gap-2 text-xs font-medium"
                      >
                        {loadingMore ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5" />
                        )}
                        {loadingMore ? "Loading..." : "Load More"}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </TabsContent>

            {canSeeApprovals && (
            <TabsContent value="approvals" className="flex-1 flex flex-col min-h-0 m-0 border-0 outline-none">
              {isLoadingApprovals && pendingApprovals.length === 0 ? (
                <div className="p-4 space-y-3">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5 border-b border-slate-100">
                      <Skeleton className="h-4 w-12 font-mono" />
                      <Skeleton className="h-4 w-1/3" />
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                      <Skeleton className="h-4 w-16 ml-auto" />
                    </div>
                  ))}
                </div>
              ) : pendingApprovals.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
                    <CheckCircle className="h-6 w-6 text-slate-300" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">
                      {hasActiveApprovalFilter ? "No matching record found" : "No pending approvals"}
                    </h3>
                    <p className="text-xs text-slate-500 max-w-xs mt-1">
                      {hasActiveApprovalFilter
                        ? "No pending approvals fall within the selected date range. Clear the filter to see all of them."
                        : "All approval requests have been processed. New pending approvals will appear here."}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                <ScrollArea className="flex-1 w-full overflow-x-auto">
                  <Table className="min-w-[580px]">
                    <TableHeader className="app-thead">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[80px] font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">Request #</TableHead>
                        <TableHead className="min-w-[120px] font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">Remarks</TableHead>
                        <TableHead className="w-[160px] font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">Document</TableHead>
                        <TableHead className="w-[100px] font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3">Status</TableHead>
                        <TableHead className="w-[85px] text-right font-bold text-slate-500 uppercase text-[10px] tracking-wider py-3 pr-4">Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedPendingApprovals.map((ap) => {
                        const isSelected = selectedApproval?.ApprovalRequestCode === ap.ApprovalRequestCode;
                        const objCode = ap.ObjectType || (ap as any).DraftType;
                        const docTitle = getMenuInfoByObjectCode(objCode, { cardType: ap.CardType, isProductionLinked: ap.IsProductionLinked })?.title || (objCode && String(objCode) !== "112" ? `Document (${objCode})` : (ap.DraftEntry ? `Draft #${ap.DraftEntry}` : "Document"));
                        return (
                          <TableRow
                            key={ap.ApprovalRequestCode}
                            onClick={() => setSelectedApproval(ap)}
                            className={`cursor-pointer transition-colors border-b border-slate-100 hover:bg-amber-50/40 ${isSelected ? "bg-amber-50" : ""}`}
                          >
                            <TableCell className="py-3 font-mono text-sm font-bold text-slate-700">#{ap.ApprovalRequestCode}</TableCell>
                            <TableCell className="py-3 text-xs text-slate-500 truncate max-w-[120px]">{ap.Remarks || "—"}</TableCell>
                            <TableCell className="py-3">
                              <div className="flex flex-col">
                                <span className="text-xs font-semibold text-slate-700">
                                  {docTitle}
                                </span>
                                <span className="text-[10px] text-slate-400 font-medium">
                                  Draft
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-3 whitespace-nowrap">
                              {getApprovalStatusBadge(ap.ApprovalStatus || ap.Status)}
                            </TableCell>
                            <TableCell className="py-3 text-right text-[11px] text-slate-400 font-bold whitespace-nowrap pr-4">
                              {ap.ApprovalCreationDate ? formatDate(ap.ApprovalCreationDate) : "—"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  </ScrollArea>
                  {pendingApprovalsHasMore && (
                    <div className="flex justify-center py-3 border-t border-slate-100">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={loadMorePendingApprovals}
                        disabled={isLoadingMoreApprovals}
                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 gap-2 text-xs font-medium"
                      >
                        {isLoadingMoreApprovals ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5" />
                        )}
                        {isLoadingMoreApprovals ? "Loading..." : "Load More"}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </TabsContent>
            )}
          </Tabs>
        </Card>

        <Card className="lg:col-span-5 flex flex-col min-h-0 max-h-[calc(100svh-13rem)] bg-white border-slate-200 shadow-sm rounded-xl overflow-hidden lg:sticky lg:top-6 lg:self-start">
          {activeTab === "approvals" ? (
            selectedApproval ? (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="p-5 border-b border-slate-100 bg-amber-50/30 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-black text-slate-900 leading-tight">
                      Approval Request
                      <span className="ml-2 font-mono text-amber-600">#{selectedApproval.ApprovalRequestCode}</span>
                    </h2>
                    <Badge className="bg-amber-50 text-amber-700 border border-amber-200/50 flex items-center gap-1 font-semibold uppercase text-[9px] tracking-wider px-2 py-0.5">
                      <Clock className="h-3 w-3" /> Pending
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-y-2.5 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-slate-400">Object Type:</span>
                      <span className="text-slate-800 font-bold">
                        {(() => {
                          const objCode = selectedApproval.ObjectType || (selectedApproval as any).DraftType;
                          return getMenuInfoByObjectCode(objCode, { cardType: selectedApproval.CardType, isProductionLinked: selectedApproval.IsProductionLinked })?.title || (objCode && String(objCode) !== "112" ? `Type ${objCode}` : (selectedApproval.DraftEntry ? `Draft #${selectedApproval.DraftEntry}` : "Document"));
                        })()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500 text-right justify-end">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-slate-400">Date:</span>
                      <span className="text-slate-800 font-bold">
                        {selectedApproval.ApprovalCreationDate ? formatDate(selectedApproval.ApprovalCreationDate) : "—"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <User2 className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-slate-400">Originator:</span>
                      <span className="text-slate-800 font-bold">
                        {selectedApproval.OriginatorID != null
                          ? originatorNames[selectedApproval.OriginatorID] || `User #${selectedApproval.OriginatorID}`
                          : "—"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500 text-right justify-end">
                      <span className="text-slate-400">Stage:</span>
                      <span className="text-slate-800 font-bold">{selectedApproval.CurrentStage ? `#${selectedApproval.CurrentStage}` : "—"}</span>
                    </div>
                  </div>
                </div>

                <ScrollArea className="max-h-[45vh] p-5">
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Request Remarks</h4>
                      <p className="text-sm text-slate-700 font-medium leading-relaxed">
                        {selectedApproval.Remarks || "No remarks provided."}
                      </p>
                    </div>

                    {(() => {
                      const meaningfulRemarksHistory = (selectedApproval.RemarksHistory || []).filter(
                        (entry) => entry.Stage || entry.ApproverUserID || entry.Remarks
                      );
                      if (meaningfulRemarksHistory.length === 0) return null;
                      return (
                      <div>
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Prior Approver Remarks</h4>
                        <div className="space-y-2.5">
                          {meaningfulRemarksHistory.map((entry, idx) => (
                            <div key={idx} className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                                <span>{entry.Stage ? `Stage #${entry.Stage}` : "Stage"} · User #{entry.ApproverUserID ?? "—"}</span>
                                <span>{entry.DecisionDate ? formatDate(entry.DecisionDate) : ""}</span>
                              </div>
                              <p className="text-xs text-slate-700 font-medium mt-1">
                                {entry.Remarks || "No remarks provided."}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                      );
                    })()}

                    {approvalDocumentLink && (
                      <div className="space-y-3 pt-4 border-t border-slate-100">
                        <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                          <Paperclip className="h-3.5 w-3.5 text-slate-400" /> Linked Document
                        </h4>
                        <div className="border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
                          <Table>
                            <TableBody>
                              <TableRow className="hover:bg-slate-50/50">
                                <TableCell className="py-3">
                                  <div className="flex flex-col">
                                    <span className="text-xs font-bold text-slate-800">
                                      {getObjectName(approvalDocumentLink.objectType)}
                                      {approvalDocumentLink.isDraft && (
                                        <span className="ml-1.5 text-[9px] font-semibold text-amber-600 uppercase tracking-wide">
                                          (Draft)
                                        </span>
                                      )}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-semibold font-mono mt-0.5">
                                      Key: {approvalDocumentLink.isDraft ? approvalDocumentLink.draftEntry : approvalDocumentLink.objectEntry}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center py-3 w-[80px]">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDocumentLinkClick(approvalDocumentLink, selectedApproval.ApprovalStatus || selectedApproval.Status)}
                                    className="h-7 w-7 text-orange-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors"
                                    title="Open Document in SAP"
                                  >
                                    <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>

                <div className="p-4 border-t border-slate-100 bg-slate-50/30">
                  <Button
                    className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 rounded-lg transition-colors shadow-sm"
                    onClick={() => { if (selectedApproval) openApproveDialog(selectedApproval); }}
                  >
                    <ThumbsUp className="h-4 w-4" />
                    Approve Request
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-4">
                <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center border border-amber-100">
                  <ThumbsUp className="h-6 w-6 text-amber-300" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Select a pending approval</h3>
                  <p className="text-xs text-slate-500 max-w-xs mt-1">
                    Click on any pending approval request to review details and take action.
                  </p>
                </div>
              </div>
            )
          ) : selectedMessage ? (
            <div className="flex-1 flex flex-col min-h-0">

              <div className="p-5 border-b border-slate-100 bg-slate-50/30 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-lg font-bold text-slate-900 leading-tight">
                    {selectedAlert?.decision ? selectedAlert.title : selectedMessage.Subject}
                  </h2>
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    {getPriorityBadge(selectedMessage.Priority)}
                    {getApprovalStatusBadge(selectedMessage.ApprovalStatus, selectedMessage.Subject)}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-y-2 text-xs font-medium text-slate-500">
                  <div>
                    <span className="text-slate-400">Raised By:</span>{" "}
                    <span className="text-slate-900 font-bold">User #{selectedMessage.User}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400">Date:</span>{" "}
                    <span className="text-slate-900 font-bold">
                      {formatDate(selectedMessage.ApprovalCreationDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Code:</span>{" "}
                    <span className="text-slate-800 font-mono">#{selectedMessage.MessageCode}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400">Request:</span>{" "}
                    <span className="text-slate-800 font-mono">#{selectedMessage.ApprovalRequestCode}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Source Document #:</span>{" "}
                    <span className="text-slate-900 font-bold">
                      {selectedMessage.SourceDraftNumber ? `#${selectedMessage.SourceDraftNumber}` : "—"}
                    </span>
                  </div>
                </div>
              </div>

              <ScrollArea className="flex-1 p-5">
                <div className="space-y-6">
                  <div className="text-sm leading-relaxed text-slate-700 font-medium whitespace-pre-wrap">
                    {selectedAlert?.decision
                      ? selectedAlert.description
                      : (selectedMessage.Text || selectedMessage.ApprovalRemarks)}
                  </div>

                  {documentLink && (
                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                        <Paperclip className="h-3.5 w-3.5 text-slate-400" /> Linked Document
                      </h4>
                      <div className="border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
                        <Table>
                          <TableBody>
                            <TableRow className="hover:bg-slate-50/50">
                              <TableCell className="py-3">
                                <div className="flex flex-col">
                                  <span className="text-xs font-bold text-slate-800">
                                    {getObjectName(documentLink.objectType)}
                                    {documentLink.isDraft && (
                                      <span className="ml-1.5 text-[9px] font-semibold text-amber-600 uppercase tracking-wide">
                                        (Draft)
                                      </span>
                                    )}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-semibold font-mono mt-0.5">
                                    Key: {documentLink.isDraft ? documentLink.draftEntry : documentLink.objectEntry}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-center py-3 w-[80px]">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDocumentLinkClick(documentLink)}
                                  className="h-7 w-7 text-orange-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors"
                                  title="Open Document in SAP"
                                >
                                  <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-4">
              <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
                <FolderOpen className="h-6 w-6 text-slate-300" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Select a message</h3>
                <p className="text-xs text-slate-500 max-w-xs mt-1">
                  Click on any alert in the list to view its complete description and associated draft documents.
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {approveDecision === "reject" ? (
                <XCircle className="h-5 w-5 text-red-500" />
              ) : (
                <ThumbsUp className="h-5 w-5 text-emerald-600" />
              )}
              {approveDecision === "reject" ? "Reject" : "Approve"} Request #{selectedApproval?.ApprovalRequestCode}
            </DialogTitle>
            <DialogDescription>
              Add optional remarks before approving this request. This action will notify the originator.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Decision</label>
            <RadioGroup
              value={approveDecision}
              onValueChange={(val) => setApproveDecision(val as "approve" | "reject")}
              className="flex items-center gap-4"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="approve" id="decision-approve" />
                <label htmlFor="decision-approve" className="text-sm font-medium text-emerald-700">
                  Approve
                </label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="reject" id="decision-reject" />
                <label htmlFor="decision-reject" className="text-sm font-medium text-red-600">
                  Reject
                </label>
              </div>
            </RadioGroup>
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Approval Remarks</label>
            <Textarea
              placeholder="e.g. Approved by Manager — all conditions met."
              value={approveRemarks}
              onChange={(e) => setApproveRemarks(e.target.value)}
              className="resize-none min-h-[90px] text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setApproveDialogOpen(false)}
              disabled={isApproving}
              className="h-9"
            >
              Cancel
            </Button>
            <Button
              onClick={handleApprove}
              disabled={isApproving}
              className={
                approveDecision === "reject"
                  ? "h-9 bg-red-600 hover:bg-red-700 text-white font-bold gap-2"
                  : "h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
              }
            >
              {isApproving
                ? <RefreshCw className="h-4 w-4 animate-spin" />
                : approveDecision === "reject"
                  ? <XCircle className="h-4 w-4" />
                  : <ThumbsUp className="h-4 w-4" />}
              {isApproving
                ? "Submitting..."
                : approveDecision === "reject"
                  ? "Confirm Reject"
                  : "Confirm Approve"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={inboxFilterOpen} onOpenChange={(val) => !val && !isInboxFiltering && setInboxFilterOpen(false)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-600" />
              Filter Inbox
            </DialogTitle>
            <DialogDescription>
              Filter messages by date. Remaining pages are loaded first, so the filter covers the whole inbox.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">From Date</label>
              <input
                type="date"
                value={inboxFromDate}
                max={inboxToDate || undefined}
                onChange={(e) => setInboxFromDate(e.target.value)}
                className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">To Date</label>
              <input
                type="date"
                value={inboxToDate}
                min={inboxFromDate || undefined}
                onChange={(e) => setInboxToDate(e.target.value)}
                className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              variant="ghost"
              onClick={clearInboxFilter}
              disabled={isInboxFiltering || (!inboxFromDate && !inboxToDate && !hasActiveInboxFilter)}
              className="h-9 gap-1.5 text-slate-500"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setInboxFilterOpen(false)}
                disabled={isInboxFiltering}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                onClick={applyInboxFilter}
                disabled={isInboxFiltering || (!inboxFromDate && !inboxToDate)}
                className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold gap-2"
              >
                {isInboxFiltering ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />}
                Apply
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={filterPopupOpen} onOpenChange={(val) => !val && !isFiltering && setFilterPopupOpen(false)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-600" />
              Filter Pending Approvals
            </DialogTitle>
            <DialogDescription>
              Filter by the date the approval request was raised. Applies across all pending approvals, not just the ones currently loaded.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">From Date</label>
              <input
                type="date"
                value={filterFromDate}
                max={filterToDate || undefined}
                onChange={(e) => setFilterFromDate(e.target.value)}
                className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">To Date</label>
              <input
                type="date"
                value={filterToDate}
                min={filterFromDate || undefined}
                onChange={(e) => setFilterToDate(e.target.value)}
                className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              variant="ghost"
              onClick={clearApprovalFilter}
              disabled={isFiltering || (!filterFromDate && !filterToDate && !hasActiveApprovalFilter)}
              className="h-9 gap-1.5 text-slate-500"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setFilterPopupOpen(false)}
                disabled={isFiltering}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                onClick={applyApprovalFilter}
                disabled={isFiltering}
                className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold gap-2"
              >
                {isFiltering ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />}
                Apply
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}