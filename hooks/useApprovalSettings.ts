"use client";

import { useEffect, useState } from "react";
import { getAdminSettings } from "@/api+/sap/administration/administrationService";
import { clientSettings } from "@/lib/config/Client/clientSettings";

export interface ApprovalSettings {
  canUpdateApprovedDocument: boolean;
  canOriginatorUpdateDraft: boolean;
  canAuthorizerUpdateDraft: boolean;
  enableApprovalProcessInDI: boolean;
  multiBranchEnabled: boolean;
  SHandleWT: string | null;
  SDefaultWTCode: string | null;
  WithholdingTaxPHandle: string | null;
  PDefaultWTCode: string | null;
  systemCurrency: string | null;
  defaultSalesItemTaxCode: string | null;
  defaultSalesServiceTaxCode: string | null;
  defaultPurchaseItemTaxCode: string | null;
  defaultPurchaseServiceTaxCode: string | null;
  loaded: boolean;
}

const PERMISSIVE: ApprovalSettings = {
  canUpdateApprovedDocument: true,
  canOriginatorUpdateDraft: true,
  canAuthorizerUpdateDraft: true,
  enableApprovalProcessInDI: true,
  multiBranchEnabled: clientSettings.branchEnabled,
  SHandleWT: null,
  SDefaultWTCode: null,
  WithholdingTaxPHandle: null,
  PDefaultWTCode: null,
  systemCurrency: null,
  defaultSalesItemTaxCode: null,
  defaultSalesServiceTaxCode: null,
  defaultPurchaseItemTaxCode: null,
  defaultPurchaseServiceTaxCode: null,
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
        multiBranchEnabled: clientSettings.branchEnabled && data.MultiBranchEnabled !== false,
        SHandleWT: data.SHandleWT ?? null,
        SDefaultWTCode: data.SDefaultWTCode ?? null,
        WithholdingTaxPHandle: data.WithholdingTaxPHandle ?? null,
        PDefaultWTCode: data.PDefaultWTCode ?? null,
        systemCurrency: data.SystemCurrency ?? null,
        defaultSalesItemTaxCode: data.TaxDefinitionforVatitem ?? null,
        defaultSalesServiceTaxCode: data.TaxDefinitionforVatservice ?? null,
        defaultPurchaseItemTaxCode: data.TaxGroupforPurchaseItem ?? null,
        defaultPurchaseServiceTaxCode: data.TaxGroupforServicePurchase ?? null,
        loaded: true,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  return settings;
}
