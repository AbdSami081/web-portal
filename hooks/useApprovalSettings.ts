"use client";

import { useEffect, useState } from "react";
import { getAdminSettings } from "@/api+/sap/administration/administrationService";

export interface ApprovalSettings {
  canUpdateApprovedDocument: boolean;
  canOriginatorUpdateDraft: boolean;
  canAuthorizerUpdateDraft: boolean;
  enableApprovalProcessInDI: boolean;
  multiBranchEnabled: boolean;
  // Withholding Tax gating flags, kept as the exact Service Layer field names/values
  // (spec requires no aliasing) - visibility rules compare the raw strings directly,
  // e.g. SHandleWT !== 'tNO' for Sales, WithholdingTaxPHandle === 'Y' for Purchase.
  SHandleWT: string | null;
  SDefaultWTCode: string | null;
  WithholdingTaxPHandle: string | null;
  PDefaultWTCode: string | null;
  loaded: boolean;
}

const PERMISSIVE: ApprovalSettings = {
  canUpdateApprovedDocument: true,
  canOriginatorUpdateDraft: true,
  canAuthorizerUpdateDraft: true,
  enableApprovalProcessInDI: true,
  multiBranchEnabled: true,
  SHandleWT: null,
  SDefaultWTCode: null,
  WithholdingTaxPHandle: null,
  PDefaultWTCode: null,
  loaded: false,
};

export function useApprovalSettings(): ApprovalSettings {
  const [settings, setSettings] = useState<ApprovalSettings>(PERMISSIVE);

  useEffect(() => {
    let active = true;
    getAdminSettings().then((data) => {
      if (!active || !data) return;
      setSettings({
        canUpdateApprovedDocument: data.CanUpdateApprovedDocument !== false,
        canOriginatorUpdateDraft: data.CanOriginatorUpdateDraft !== false,
        canAuthorizerUpdateDraft: data.CanAuthorizerUpdateDraft !== false,
        enableApprovalProcessInDI: data.EnableApprovalProcessInDI !== false,
        multiBranchEnabled: data.MultiBranchEnabled !== false,
        SHandleWT: data.SHandleWT ?? null,
        SDefaultWTCode: data.SDefaultWTCode ?? null,
        WithholdingTaxPHandle: data.WithholdingTaxPHandle ?? null,
        PDefaultWTCode: data.PDefaultWTCode ?? null,
        loaded: true,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  return settings;
}
