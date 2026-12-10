"use client";

import {
  BusinessPartnerCategory,
  BusinessPartnerGroup,
  Currency,
  BusinessPartnerProject,
  Industry,
  BusinessPartnerType,
  ShippingType,
  FactoringIndicator,
  CustomerSeries,
  getBusinessPartnerCategories,
  getBusinessPartnerGroups,
  getCurrencies,
  getBusinessPartnerProjects,
  getIndustries,
  getBusinessPartnerTypes,
  getShippingTypes,
  getFactoringIndicators,
  getCustomerSeries,
  saveBusinessPartner,
  updateBusinessPartner,
} from "@/api+/sap/BusinessPartner/BPService";

import { getDocumentsList } from "@/api+/sap/common/documentService";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/authContext";
import { useDocumentFieldAccess } from "@/hooks/useDocumentFieldAccess";

import { Search, List, Loader2, X } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { GenericModal } from "@/modals/GenericModal";
import { DocumentType } from "@/types/master/DocumentType";
import { BusinessPartner } from "@/types/sales/businessPartner.type";
import { HeaderActionPortal } from "@/components/header-portal";
import HeaderActions from "@/components/Custom/HeaderAction";
import { useDocumentRights } from "@/hooks/useDocumentRights";
import { getSapErrorMessage } from "@/lib/errorHelper";
import { FieldNameInspector } from "@/components/Custom/FieldNameInspector";
import { UDFLayout } from "@/components/shared/UDFSheet";
import { useUDFStore } from "@/stores/useUDFStore";

const EMPTY_FORM = {
  Series: "",
  CardCode: "",
  CardName: "",
  CardType: "",

  Phone1: "",
  Phone2: "",
  Cellular: "",
  Fax: "",

  EmailAddress: "",
  Website: "",

  Currency: "",
  Group: "",

  ForeignName: "",
  Remarks: "",
  FreeText: "",

  Industry: "",
  IndustryCode: "",

  Indicator: "",

  Project: "",

  ShippingType: "",
  ShippingTypeCode: "",

  Company: "",
  CompanyCode: "",

  Status: "active",
};

export default function BPMasterDataPage() {
  const { allowedActions } = useDocumentRights(DocumentType.BusinessPartner);
  const [documentsList, setDocumentsList] = useState<BusinessPartner[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [listSearch, setListSearch] = useState("");
  const PAGE_SIZE = 20;

  const searchRequestIdRef = useRef(0);

  const [cardTypes, setCardTypes] = useState<BusinessPartnerCategory[]>([]);
  const [customerSeries, setCustomerSeries] = useState<CustomerSeries[]>([]);
  const [groups, setGroups] = useState<BusinessPartnerGroup[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [projects, setProjects] = useState<BusinessPartnerProject[]>([]);
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [companies, setCompanies] = useState<BusinessPartnerType[]>([]);
  const [shippingTypes, setShippingTypes] = useState<ShippingType[]>([]);
  const [factoringIndicators, setFactoringIndicators] = useState<FactoringIndicator[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const [openShipping, setOpenShipping] = useState(false);
  const [openIndicator, setOpenIndicator] = useState(false);
  const [openProject, setOpenProject] = useState(false);
  const [openIndustry, setOpenIndustry] = useState(false);
  const [openCompany, setOpenCompany] = useState(false);

  // Tracks whether the form currently holds a Business Partner that already
  // exists in SAP (loaded via search/list), which puts the form in update mode.
  const [isExistingBP, setIsExistingBP] = useState(false);

  const [formData, setFormData] = useState({ ...EMPTY_FORM });

  const methods = useForm<Record<string, any>>({ defaultValues: {} });
  const [bpUdfValues, setBpUdfValues] = useState<Record<string, any>>({});
  const fetchUdfDefinitions = useUDFStore((state) => state.fetchDefinitions);

  useEffect(() => {
    fetchUdfDefinitions(DocumentType.BusinessPartner);
  }, [fetchUdfDefinitions]);

  const { user } = useAuth();
  const pathname = usePathname();
  const [fieldAccess, setFieldAccess] = useState<string[]>([]);
  const hasFieldAccess = (field: string) => fieldAccess.includes(field);
  useDocumentFieldAccess(user?.empId, pathname, DocumentType.BusinessPartner, setFieldAccess);

  const getResourceName = (type: number) => {
    switch (type) {
      case DocumentType.Quotation:
        return "Quotations";
      case DocumentType.Order:
        return "Orders";
      case DocumentType.Delivery:
        return "DeliveryNotes";
      case DocumentType.ARInvoice:
        return "Invoices";
      case DocumentType.SalesReturn:
        return "Returns";
      case DocumentType.BusinessPartner:
        return "BusinessPartners";
      default:
        return "";
    }
  };

  const fetchDocumentsList = useCallback(
    async (isLoadMore = false, searchText?: string) => {
      const resourceName = getResourceName(DocumentType.BusinessPartner);

      if (!resourceName) {
        console.error("Resource name not found");
        return;
      }

      const requestId = ++searchRequestIdRef.current;
      const currentSkip = isLoadMore ? skip + PAGE_SIZE : 0;

      setIsLoadingList(true);

      try {
        const data = await getDocumentsList(resourceName, currentSkip, PAGE_SIZE, searchText);

        if (requestId !== searchRequestIdRef.current) return;

        if (isLoadMore) {
          setDocumentsList((prev) => [...prev, ...data]);
          setSkip(currentSkip);
        } else {
          setDocumentsList(data);
          setSkip(0);
        }

        setHasMore(data.length === PAGE_SIZE);
      } catch (error) {
        if (requestId === searchRequestIdRef.current) {
          console.error("Get Business Partners Error:", error);
          toast.error("Failed to fetch Business Partners.");
        }
      } finally {
        if (requestId === searchRequestIdRef.current) {
          setIsLoadingList(false);
        }
      }
    },
    [skip]
  );

  const debouncedFetchDocumentsList = useDebouncedCallback((val: string) => {
    fetchDocumentsList(false, val);
  }, 400);

  const openBPModal = useCallback(() => {
    setOpen(true);
  }, []);

  useEffect(() => {
    if (open) {
      // Keep whatever search text is already active (e.g. set by handleSearch)
      // instead of always reloading the unfiltered list.
      fetchDocumentsList(false, listSearch || undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, fetchDocumentsList]);

  useEffect(() => {
    (async () => {
      try {
        setCardTypes(await getBusinessPartnerCategories());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Card Types");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setCustomerSeries(await getCustomerSeries());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Customer Series");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setGroups(await getBusinessPartnerGroups());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Groups");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setCurrencies(await getCurrencies());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Currencies");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setProjects(await getBusinessPartnerProjects());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Projects");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setIndustries(await getIndustries());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Industries");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setCompanies(await getBusinessPartnerTypes());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Companies");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setShippingTypes(await getShippingTypes());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Shipping Types");
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setFactoringIndicators(await getFactoringIndicators());
      } catch (error) {
        console.error(error);
        toast.error("Failed to load Factoring Indicators");
      }
    })();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        e.stopPropagation();
        openBPModal();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [openBPModal]);

  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleClearLock = () => {
    setFormData({ ...EMPTY_FORM });
    setIsExistingBP(false);
    setSearchValue("");
    setListSearch("");
    setBpUdfValues({});
    methods.reset({});
  };

  // Builds a Card Code from a series' prefix + next-number + digit padding.
  const generateCardCode = (series: CustomerSeries) => {
    const prefix = series.Prefix ?? "";
    const nextNumber = Number(series.NextNumber ?? 0);
    const digitNumber = Number(series.DigitNumber ?? 0);

    const formattedNumber = String(nextNumber).padStart(digitNumber, "0");

    return `${prefix}${formattedNumber}`;
  };

  const handleSubmit = async () => {
    if (!formData.CardCode.trim()) {
      toast.error("Please enter Card Code");
      return;
    }
    if (!formData.CardName.trim()) {
      toast.error("Please enter Card Name");
      return;
    }
    if (!formData.CardType.trim()) {
      toast.error("Please select Card Type");
      return;
    }
    if (!formData.Group) {
      toast.error("Please select Group");
      return;
    }
    if (!formData.Currency) {
      toast.error("Please select Currency");
      return;
    }
    if (!formData.ShippingTypeCode) {
      toast.error("Please select Shipping Type");
      return;
    }

    const udfValues = methods.getValues();
    const udfPayload = Object.entries(udfValues).reduce<Record<string, any>>((acc, [key, value]) => {
      if (key.startsWith("U_") && value !== undefined && value !== null && value !== "") {
        acc[key] = value;
      }
      return acc;
    }, {});

    const payload = {
      CardCode: formData.CardCode.trim(),
      CardName: formData.CardName.trim(),
      CardType: formData.CardType,

      Valid: formData.Status === "active" ? "tYES" : "tNO",
      Frozen: formData.Status === "active" ? "tNO" : "tYES",

      GroupCode: formData.Group ? Number(formData.Group) : null,

      Phone1: formData.Phone1 || "",
      Phone2: formData.Phone2 || "",
      Cellular: formData.Cellular || "",
      Fax: formData.Fax || "",

      EmailAddress: formData.EmailAddress || "",
      Website: formData.Website || "",

      Currency: formData.Currency || "",

      ShippingType: formData.ShippingTypeCode ? Number(formData.ShippingTypeCode) : null,

      Indicator: formData.Indicator ? String(formData.Indicator).split(" - ")[0] : "",

      // CompanyPrivate: formData.Company ? String(formData.Company).split(" - ")[0] : "C",
      // ^ was sending the picker's display Name (e.g. "Company") straight to SAP -
      // "Invalid item name 'Company' in Enum 'BoCardCompanyTypes'" confirmed live.
      // formData.Company has no " - " separator, so split() was a no-op; use the
      // actual code captured alongside it instead.
      CompanyPrivate: formData.CompanyCode || "C",

      Industry:
        formData.IndustryCode &&
        industries.some((i) => String(i.IndustryCode) === String(formData.IndustryCode))
          ? Number(formData.IndustryCode)
          : null,

      ProjectCode: formData.Project ? String(formData.Project).split(" - ")[0] : "",

      U_NTNRegistered: "Registered",

      ...udfPayload,

      Notes: formData.Remarks || "",
      FreeText: formData.FreeText || "",
    };

    const updatePayload = {
      CardName: formData.CardName.trim(),

      Valid: formData.Status === "active" ? "tYES" : "tNO",
      Frozen: formData.Status === "active" ? "tNO" : "tYES",

      GroupCode: formData.Group ? Number(formData.Group) : null,

      Phone1: formData.Phone1 || "",
      Phone2: formData.Phone2 || "",
      Cellular: formData.Cellular || "",
      Fax: formData.Fax || "",

      EmailAddress: formData.EmailAddress || "",
      Website: formData.Website || "",

      Currency: formData.Currency || "",

      ShippingType: formData.ShippingTypeCode ? Number(formData.ShippingTypeCode) : null,

      Indicator: formData.Indicator ? String(formData.Indicator).split(" - ")[0] : "",

      // CompanyPrivate: formData.Company ? String(formData.Company).split(" - ")[0] : "C",
      // ^ was sending the picker's display Name (e.g. "Company") straight to SAP -
      // "Invalid item name 'Company' in Enum 'BoCardCompanyTypes'" confirmed live.
      // formData.Company has no " - " separator, so split() was a no-op; use the
      // actual code captured alongside it instead.
      CompanyPrivate: formData.CompanyCode || "C",

      Industry:
        formData.IndustryCode &&
        industries.some((i) => String(i.IndustryCode) === String(formData.IndustryCode))
          ? Number(formData.IndustryCode)
          : null,

      ProjectCode: formData.Project ? String(formData.Project).split(" - ")[0] : "",

      U_NTNRegistered: "Registered",

      ...udfPayload,

      Notes: formData.Remarks || "",
      FreeText: formData.FreeText || "",
    };

    setIsSaving(true);

    try {
      const response = isUpdateMode
        ? await updateBusinessPartner(formData.CardCode, updatePayload)
        : await saveBusinessPartner(payload);

      console.log(isUpdateMode ? "Update Response:" : "Save Response:", response);

      toast.success(
        isUpdateMode ? "Business Partner Updated Successfully" : "Business Partner Saved Successfully"
      );

      if (!isUpdateMode) {
        handleClearLock();
      }
    } catch (error: any) {
      console.error(isUpdateMode ? "Update Business Partner Error:" : "Save Business Partner Error:", error);
      console.error("Status:", error?.response?.status);
      console.error("Response:", error?.response?.data);

      const message = getSapErrorMessage(error);
      toast.error(
        message || (isUpdateMode ? "Failed to Update Business Partner." : "Failed to Save Business Partner.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRowDoubleClick = (item: any) => {
    const foundShipping = shippingTypes.find((s) => String(s.Code) === String(item.ShippingType));
    const shippingName = item.ShippingTypeName || (foundShipping ? foundShipping.Name : (item.ShippingType != null ? String(item.ShippingType) : ""));

    const foundIndustry = industries.find((i) => String(i.IndustryCode) === String(item.IndustryCode ?? item.Industry));
    const industryName = item.IndustryName || (foundIndustry ? foundIndustry.IndustryName : (item.Industry != null ? String(item.Industry) : ""));
    const industryCode = item.IndustryCode != null ? String(item.IndustryCode) : (item.Industry != null ? String(item.Industry) : "");

    setFormData({
      Series: item.Series != null ? String(item.Series) : "",

      CardCode: item.CardCode ?? "",
      CardName: item.CardName ?? "",
      CardType: item.CardType ?? "",

      Group: item.GroupCode != null ? String(item.GroupCode) : "",

      Phone1: item.Phone1 ?? "",
      Phone2: item.Phone2 ?? "",
      Cellular: item.Cellular ?? "",
      Fax: item.Fax ?? "",

      EmailAddress: item.EmailAddress ?? "",
      Website: item.Website ?? "",

      Currency: item.Currency ?? "",

      ForeignName: item.ForeignName ?? "",
      Remarks: item.Notes ?? item.Remarks ?? "",
      FreeText: item.FreeText ?? "",

      Industry: industryName,
      IndustryCode: industryCode,

      ShippingType: shippingName,
      ShippingTypeCode: item.ShippingType != null ? String(item.ShippingType) : "",

      Indicator: item.Indicator ?? "",

      Project: item.ProjectCode ?? item.Project ?? "",

      // Company: item.CompanyPrivate ?? "",  // was leaving CompanyCode unset, so
      // saving an existing BP without reopening the picker fell back to "C" and
      // silently overwrote its real CompanyPrivate value - set both.
      Company:
        companies.find((c) => c.Code === item.CompanyPrivate)?.Name ??
        item.CompanyPrivate ??
        "",
      CompanyCode: item.CompanyPrivate ?? "",

      Status: item.Valid === "tNO" || item.Frozen === "tYES" ? "inactive" : "active",
    });

    const hasValidIndustry =
      !item.IndustryCode ||
      industries.length === 0 ||
      industries.some((i) => String(i.IndustryCode) === String(item.IndustryCode));

    if (!hasValidIndustry) {
      toast.warning(
        `This Business Partner has an invalid Industry code on file ("${item.IndustryCode}"). Please reselect the Industry.`
      );
    }

    const udfValues = Object.entries(item).reduce<Record<string, any>>((acc, [key, value]) => {
      if (key.startsWith("U_") && value !== undefined && value !== null) {
        acc[key] = value;
      }
      return acc;
    }, {});
    methods.reset(udfValues);
    setBpUdfValues(udfValues);

    setIsExistingBP(true);
    setOpen(false);
    setListSearch("");
  };

  const handleSearch = () => {
    const val = searchValue.trim();

    if (!val) {
      setDocumentsList([]);
      setSkip(0);
      setListSearch("");
      setOpen(true);
      fetchDocumentsList(false);
      return;
    }

    setListSearch(val);
    setDocumentsList([]);
    setSkip(0);
    setOpen(true);
    fetchDocumentsList(false, val);
  };

  const matchedExistingBP = documentsList.find(
    (item) => item.CardCode?.trim().toLowerCase() === formData.CardCode.trim().toLowerCase()
  );

  const isUpdateMode = isExistingBP || Boolean(formData.CardCode.trim() && matchedExistingBP);

  const isFormValid =
    formData.CardCode.trim() !== "" && formData.CardName.trim() !== "" && formData.CardType.trim() !== "";

  const selectedSeries = customerSeries.find(
    (item) => String(item.Series) === String(formData.Series)
  );
  const isCardCodeLocked = isExistingBP || selectedSeries?.IsManual === "tNO";

  return (
   <FormProvider {...methods}>
    <div className="min-h-screen bg-[#fafafa]">
      <FieldNameInspector allowedActions={allowedActions} />
      <UDFLayout docType={DocumentType.BusinessPartner} values={bpUdfValues} allowedFields={fieldAccess} />
      <HeaderActionPortal>
        <HeaderActions
          DocEntry={0}
          objectCode={DocumentType.BusinessPartner}
          reset={() => handleClearLock()}
          defaultValues={EMPTY_FORM}
          resetStore={() => {}}
          allowedActions={allowedActions}
          currentDocumentKey={isExistingBP ? formData.CardCode : ""}
          onNavigateToDocument={handleRowDoubleClick}
        />
      </HeaderActionPortal>

      <div className="mx-auto max-w-[1500px] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b bg-muted px-6 py-3">
          <h1 className="text-xl font-semibold">Business Partner Master Data</h1>
        </div>

        <GenericModal
          title="Select Business Partner"
          open={open}
          onClose={() => {
            setOpen(false);
            setListSearch("");
          }}
          data={documentsList}
          isLoading={isLoadingList}
          getSelectValue={(item) => item.CardCode}
          onSelect={(value) => {
            const selected = documentsList.find((item) => item.CardCode === value);
            if (selected) {
              handleRowDoubleClick(selected);
            }
            setOpen(false);
          }}
          columns={[
            { key: "CardCode", label: "Card Code" },
            { key: "CardName", label: "Card Name" },
            { key: "CardType", label: "Card Type" },
          ]}
          onLoadMore={() => fetchDocumentsList(true, listSearch)}
          hasMore={hasMore}
          onSearch={(value) => {
            setListSearch(value);
            setDocumentsList([]);
            setSkip(0);
            setIsLoadingList(true);
            debouncedFetchDocumentsList(value);
          }}
          searchValue={listSearch}
        />

        <GenericModal
          title="Select Shipping Type"
          open={openShipping}
          onClose={() => setOpenShipping(false)}
          data={shippingTypes}
          getSelectValue={(item) => item.Code.toString()}
          onSelect={(value) => {
            const selected = shippingTypes.find((item) => item.Code.toString() === value);
            if (selected) {
              handleChange("ShippingType", selected.Name);
              handleChange("ShippingTypeCode", String(selected.Code));
            }
            setOpenShipping(false);
          }}
          columns={[
            { key: "Code", label: "Code" },
            { key: "Name", label: "Name" },
            { key: "Website", label: "Website" },
          ]}
        />


        <GenericModal
          title="Select Indicator"
          open={openIndicator}
          onClose={() => setOpenIndicator(false)}
          data={factoringIndicators}
          getSelectValue={(item: any) => item.IndicatorCode}
          onSelect={(value) => {
            const selected = factoringIndicators.find((item) => item.IndicatorCode === value);
            if (selected) {
              handleChange("Indicator", selected.IndicatorCode);
            }
            setOpenIndicator(false);
          }}
          columns={[
            { key: "IndicatorCode", label: "Code" },
            { key: "IndicatorName", label: "Name" },
          ]}
        />

        <GenericModal
          title="Select Project"
          open={openProject}
          onClose={() => setOpenProject(false)}
          data={projects}
          getSelectValue={(item: any) => item.Code}
          onSelect={(value) => {
            const selected = projects.find((item) => item.Code === value);
            if (selected) {
              handleChange("Project", selected.Name);
            }
            setOpenProject(false);
          }}
          columns={[
            { key: "Code", label: "Code" },
            { key: "Name", label: "Name" },
            { key: "ValidFrom", label: "Valid From" },
            { key: "ValidTo", label: "Valid To" },
            { key: "Active", label: "Active" },
          ]}
        />

        <GenericModal
          title="Select Industry"
          open={openIndustry}
          onClose={() => setOpenIndustry(false)}
          data={industries}
          getSelectValue={(item) => item.IndustryCode.toString()}
          onSelect={(value) => {
            const selected = industries.find((item) => item.IndustryCode.toString() === value);
            if (selected) {
              handleChange("Industry", selected.IndustryName);
              handleChange("IndustryCode", String(selected.IndustryCode));
            }
            setOpenIndustry(false);
          }}
          columns={[
            { key: "IndustryCode", label: "Code" },
            { key: "IndustryName", label: "Name" },
            { key: "IndustryDescription", label: "Description" },
          ]}
        />

        <GenericModal
          title="Select Business Type "
          open={openCompany}
          onClose={() => setOpenCompany(false)}
          data={companies}
          getSelectValue={(item: BusinessPartnerType) => item.Code}
          onSelect={(value) => {
            const selected = companies.find((item) => item.Code === value);
            if (selected) {
              // handleChange("Company", selected.Name);  // was storing the display Name only,
              // which then went straight to SAP as CompanyPrivate below ("Invalid item name
              // 'Company' in Enum 'BoCardCompanyTypes'" confirmed live). Keep Name for display,
              // add CompanyCode for the real value to send - same split used for ShippingType.
              handleChange("Company", selected.Name);
              handleChange("CompanyCode", selected.Code);
            }
            setOpenCompany(false);
          }}
          columns={[
            { key: "Code", label: "Code" },
            { key: "Name", label: "Name" },
          ]}
        />

        <div className="bg-white px-6 py-5">
          <div className="space-y-3">
            <div className="flex items-center gap-8">
              <div className="flex items-center gap-2">
                <label className="w-20 shrink-0 text-sm">Code</label>

                <Select
                  value={formData.Series}
                  onValueChange={(value) => {
                    handleChange("Series", value);

                    const series = customerSeries.find(
                      (item) => String(item.Series) === String(value)
                    );

                    if (!series) return;

                    const isManual = series.Name?.toLowerCase() === "manual";

                    if (isManual) {
                      handleChange("CardCode", "");
                      return;
                    }

                    handleChange("CardCode", generateCardCode(series));
                  }}
                  disabled={isExistingBP}
                >
                  <SelectTrigger className="h-7 w-28">
                    <SelectValue placeholder="Series" />
                  </SelectTrigger>

                  <SelectContent>
                    {customerSeries.map((item) => (
                      <SelectItem key={String(item.Series)} value={String(item.Series)}>
                        {item.Name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {hasFieldAccess("CardCode") && (
                <div className="relative w-45">
                  <Input
                    value={formData.CardCode}
                    onChange={(e) => handleChange("CardCode", e.target.value)}
                    placeholder="Enter Code"
                    disabled={isCardCodeLocked}
                    className={isCardCodeLocked ? "h-7 w-45 pr-7" : "h-7 w-45"}
                  />

                  {isExistingBP && (
                    <button
                      type="button"
                      onClick={handleClearLock}
                      title="Clear and enter a new Business Partner"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                )}
              </div>

              {hasFieldAccess("CardType") && (
              <div className="flex items-center gap-2">
                <Select
                  value={formData.CardType}
                  onValueChange={(value) => handleChange("CardType", value)}
                  disabled={isExistingBP}
                >
                  <SelectTrigger className="h-7 w-45">
                    <SelectValue placeholder="Select Card Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {cardTypes.map((item) => (
                      <SelectItem key={item.Code} value={item.Code}>
                        {item.Name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              )}

              <div className="ml-auto flex items-center gap-2">
                <Input
                  type="text"
                  placeholder="Search By Code"
                  className="h-8 w-38"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearch();
                    }
                  }}
                />

                <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={handleSearch}>
                  <Search className="h-5 w-5" />
                </Button>

                <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={openBPModal}>
                  <List className="h-5 w-5" />
                </Button>
              </div>
            </div>

            {hasFieldAccess("CardName") && (
            <div className="flex items-center gap-2">
              <label className="w-20 shrink-0 text-sm">Name</label>
              <Input
                value={formData.CardName}
                onChange={(e) => handleChange("CardName", e.target.value)}
                placeholder="Enter Name"
                className="h-7 w-45"
              />
            </div>
            )}

            {hasFieldAccess("GroupCode") && (
            <div className="flex items-center gap-2">
              <label className="w-20 shrink-0 text-sm">Group</label>
              <Select value={formData.Group} onValueChange={(value) => handleChange("Group", value)}>
                <SelectTrigger className="h-7 w-45">
                  <SelectValue placeholder="Select Group" />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((item) => (
                    <SelectItem key={item.Code} value={String(item.Code)}>
                      {item.Name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            )}

            {hasFieldAccess("Currency") && (
            <div className="flex items-center gap-2">
              <label className="w-20 shrink-0 text-sm">Currency</label>
              <Select value={formData.Currency} onValueChange={(value) => handleChange("Currency", value)}>
                <SelectTrigger className="h-7 w-45">
                  <SelectValue placeholder="Select Currency" />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((currency) => (
                    <SelectItem key={currency.Code} value={currency.Code}>
                      {currency.Code} - {currency.Name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            )}
          </div>
        </div>

        <Tabs defaultValue="general" className="mt-6 bg-white px-6 pb-6">
          <TabsList className="h-11 w-[300px] rounded-xl bg-[#1f1f1f] p-1">
            <TabsTrigger
              value="general"
              className="flex-1 rounded-lg font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white"
            >
              General
            </TabsTrigger>
            <TabsTrigger
              value="remarks"
              className="flex-1 rounded-lg font-semibold text-gray-300 data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-white"
            >
              Remarks
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <div className="rounded-md border bg-white p-5">
              <div className="grid grid-cols-3 gap-x-5 gap-y-3">
                {hasFieldAccess("Phone1") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Tel 1</label>
                  <Input
                    value={formData.Phone1}
                    onChange={(e) => handleChange("Phone1", e.target.value)}
                    className="h-7 flex-1 min-w-0"
                  />
                </div>
                )}

                {hasFieldAccess("Phone2") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Tel 2</label>
                  <Input
                    value={formData.Phone2}
                    onChange={(e) => handleChange("Phone2", e.target.value)}
                    className="h-7 flex-1 min-w-0"
                  />
                </div>
                )}

                {hasFieldAccess("Cellular") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Mobile Phone</label>
                  <Input
                    value={formData.Cellular}
                    onChange={(e) => handleChange("Cellular", e.target.value)}
                    className="h-7 flex-1 min-w-0"
                  />
                </div>
                )}

                {hasFieldAccess("Fax") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Fax</label>
                  <Input
                    value={formData.Fax}
                    onChange={(e) => handleChange("Fax", e.target.value)}
                    className="h-7 flex-1 min-w-0"
                  />
                </div>
                )}

                {hasFieldAccess("EmailAddress") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">E-Mail</label>
                  <Input
                    value={formData.EmailAddress}
                    onChange={(e) => handleChange("EmailAddress", e.target.value)}
                    className="h-7 flex-1 min-w-0"
                  />
                </div>
                )}

                {hasFieldAccess("Website") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Web Site</label>
                  <Input
                    value={formData.Website}
                    onChange={(e) => handleChange("Website", e.target.value)}
                    className="h-7 flex-1 min-w-0"
                  />
                </div>
                )}

                {hasFieldAccess("ShippingType") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Shipping Type</label>
                  <div className="flex flex-1 min-w-0 items-center gap-1">
                    <Input value={formData.ShippingType} readOnly className="h-7 flex-1 min-w-0" />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setOpenShipping(true)}
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                )}

                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Password</label>
                  <Input type="password" className="h-7 flex-1 min-w-0" />
                </div>

                {hasFieldAccess("Indicator") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Factoring</label>
                  <div className="flex flex-1 min-w-0 items-center gap-1">
                    <Input value={formData.Indicator} readOnly className="h-7 flex-1 min-w-0" />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setOpenIndicator(true)}
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                )}

                {hasFieldAccess("ProjectCode") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Project</label>
                  <div className="flex flex-1 min-w-0 items-center gap-1">
                    <Input value={formData.Project} readOnly className="h-7 flex-1 min-w-0" />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setOpenProject(true)}
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                )}

                {hasFieldAccess("Industry") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Industry</label>
                  <div className="flex flex-1 min-w-0 items-center gap-1">
                    <Input value={formData.Industry} readOnly className="h-7 flex-1 min-w-0" />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setOpenIndustry(true)}
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                )}

                {hasFieldAccess("CompanyPrivate") && (
                <div className="flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Business Type</label>
                  <div className="flex flex-1 min-w-0 items-center gap-1">
                    <Input value={formData.Company} readOnly className="h-7 flex-1 min-w-0" />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setOpenCompany(true)}
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                )}

                {hasFieldAccess("Notes") && (
                <div className="col-span-3 mt-1 flex items-start gap-2">
                  <label className="w-28 shrink-0 pt-2 text-sm font-medium">Remarks</label>
                  <Textarea
                    value={formData.Remarks}
                    onChange={(e) => handleChange("Remarks", e.target.value)}
                    className="h-20 max-w-[500px] resize-none"
                  />
                </div>
                )}

                {hasFieldAccess("Valid") && (
                <div className="col-span-3 mt-1 flex items-center gap-2">
                  <label className="w-28 shrink-0 text-sm font-medium">Status</label>
                  <RadioGroup
                    value={formData.Status}
                    onValueChange={(value) => handleChange("Status", value)}
                    className="flex items-center gap-5"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="active" id="active" />
                      <label htmlFor="active" className="text-sm">
                        Active
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="inactive" id="inactive" />
                      <label htmlFor="inactive" className="text-sm">
                        Inactive
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="advanced" id="advanced" />
                      <label htmlFor="advanced" className="text-sm">
                        Advanced
                      </label>
                    </div>
                  </RadioGroup>
                </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="remarks">
            {hasFieldAccess("FreeText") && (
            <div className="mt-6 rounded-md border p-5">
              <label className="mb-2 block text-sm font-medium">Remarks</label>
              <Textarea
                value={formData.FreeText}
                onChange={(e) => handleChange("FreeText", e.target.value)}
                placeholder="Enter Remarks..."
                rows={6}
              />
            </div>
            )}
          </TabsContent>
        </Tabs>

        <div className="mt-4 flex items-center justify-end border-t bg-white px-4 py-3">
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!isFormValid || isSaving}
            className="h-9 min-w-[92px] rounded-md px-6 font-medium"
          >
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isUpdateMode ? "Updating..." : "Saving..."}
              </>
            ) : isUpdateMode ? (
              "Update"
            ) : (
              "Submit"
            )}
          </Button>
        </div>
      </div>
    </div>
   </FormProvider>
  );
}