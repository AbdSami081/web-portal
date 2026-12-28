"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { 
  Loader2, 
  Search, 
  FileText,
  Printer,
  Settings2,
  X
} from "lucide-react";
import { useAuth } from "@/context/authContext";
import { getAuthorizedReports, getReports, renderReport, getReportParameters, isEmbeddedQueryParam, isSapInternalReportParameter, ReportData, ReportParameter } from "@/api+/sap/reporting/reportingService";
import ReportViewer from "@/components/reporting/ReportViewer";
import { cn } from "@/lib/utils";
import ReportParameterModal from "@/modals/ReportParameterModal";
import { formatReportWorkbook } from "@/lib/reporting/excelFormatting";

type SortOrder = "asc" | "desc";

export default function ReportGeneratePage() {
  const { user } = useAuth();
  
  const [reports, setReports] = useState<ReportData[]>([]);
  const [loading, setLoading] = useState(true);
  const [printingId, setPrintingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [selectedReportName, setSelectedReportName] = useState("");

  const [showParamModal, setShowParamModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ReportData | null>(null);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);

  const [paramCache, setParamCache] = useState<Record<string, Record<string, string>>>({});
  const [activeReport, setActiveReport] = useState<ReportData | null>(null);
  const [activeParams, setActiveParams] = useState<Record<string, string>>({});
  const [downloadingExcel, setDownloadingExcel] = useState(false);

  const cacheKeyFor = (report: ReportData | null) =>
    String(report?.Code ?? report?.U_ReportCode ?? "");

  useEffect(() => {
    if (user?.empId) {
      const fetchReports = async () => {
        setLoading(true);
        try {
          const [allReports, rights] = await Promise.all([
            getReports(undefined, user.companyDB),
            getAuthorizedReports(user.empId)
          ]);

          const authorizedCodes = new Set(
            rights.map((r: any) => String(r.U_ReportCode || r.Code || "").trim().toLowerCase())
          );

          const filtered = allReports.filter(report => {
            const reportCode = String(report.U_ReportCode || report.Code || "").trim().toLowerCase();
            return authorizedCodes.has(reportCode);
          });
          
          setReports(filtered);
        } catch (error) {
          toast.error("Could not load authorized reports");
        } finally {
          setLoading(false);
        }
      };
      fetchReports();
    }
  }, [user]);

  const sortedAndFilteredReports = useMemo(() => {
    let result = reports.filter(r => 
      r.Name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      r.U_FileName?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    result.sort((a, b) => {
      const nameA = (a.Name || a.U_FileName || "").toLowerCase();
      const nameB = (b.Name || b.U_FileName || "").toLowerCase();
      return sortOrder === "asc" ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
    });

    return result;
  }, [reports, searchQuery, sortOrder]);

  const visibleReportParameters = (params: ReportParameter[] | undefined) =>
    (params || []).filter((p) => !isSapInternalReportParameter(p.U_ParamName));

  const handleGenerate = async (report: ReportData) => {
    if (!report.Code) return;

    const promptParams = visibleReportParameters(report.Parameters);

    if (promptParams.length > 0) {
      let resolvedParams = promptParams;

      const hasDropdown = promptParams.some(
        p => p.U_ComponentType === "Dropdown" || isEmbeddedQueryParam(p.U_ParamName)
      );
      if (hasDropdown) {
        setPrintingId(report.U_ReportCode!);
        try {
          const fullPath = `${report.U_FilePath}\\${report.U_ActualFileName}`;
          const live = await getReportParameters(fullPath, user?.companyDB);
          const liveByName = new Map(
            live.map(p => [p.name.toLowerCase(), p])
          );
          resolvedParams = promptParams.map(p => {
            if (p.U_ComponentType !== "Dropdown" && !isEmbeddedQueryParam(p.U_ParamName)) return p;
            const fresh = liveByName.get(p.U_ParamName.toLowerCase());
            if (!fresh?.values?.length) return p;
            return {
              ...p,
              U_ComponentType: "Dropdown",
              U_ParamValues: fresh.values.map(v => ({ Value: v.value, Description: v.description })),
              Searchable: fresh.searchable,
              U_PromptText: fresh.promptText || p.U_PromptText,
              U_IsMultiColumn: fresh.isMultiColumn,
              U_IsOptional: fresh.isOptional ? "Y" : p.U_IsOptional,
            };
          });
        } catch (error) {
          toast.error("Could not load current dropdown values");
        } finally {
          setPrintingId(null);
        }
      }

      setSelectedReport({ ...report, Parameters: resolvedParams });

      const remembered = paramCache[cacheKeyFor(report)] || {};
      const initialValues: Record<string, string> = {};
      resolvedParams.forEach(p => {
        initialValues[p.U_ParamName] = remembered[p.U_ParamName] ?? "";
      });
      setParamValues(initialValues);
      setShowParamModal(true);
      return;
    }

    await generateReport(report, {});
  };

  const generateReport = async (
      report: ReportData,
      parameters: Record<string, string> = {}
    ) => {
      setPrintingId(report.U_ReportCode!);
      setSelectedReportName(report.U_FileName || "Report");

      try {
        const fullPath = `${report.U_FilePath}\\${report.U_ActualFileName}`;

        const payload = {
          FilePath: fullPath,
          database: user?.companyDB,
          format: "pdf",
          parameters,
        };

        const rendered = await renderReport(payload);

        setViewerUrl(prev => {
          if (prev) URL.revokeObjectURL(prev);
          return rendered.url;
        });
        setActiveReport(report);
        setActiveParams(parameters);
      } catch (error) {
        toast.error("Generation Failed", {
          description: "Check reporting service logs",
        });
      } finally {
        setPrintingId(null);
      }
    };

  const handleParamSubmit = async () => {
    if (!selectedReport) return;

    const parametersObject: Record<string, string> = {};
    const missingMandatory: string[] = [];

    (selectedReport.Parameters || []).forEach((p) => {
      const value = paramValues[p.U_ParamName] || "";
      if (!value.trim()) {
        if (p.U_IsOptional !== "Y") {
          missingMandatory.push(p.U_PromptText || p.U_ParamName);
        }
        return;
      }
      parametersObject[p.U_ParamName] = value;
    });

    if (missingMandatory.length > 0) {
      toast.error(`Please fill required parameter${missingMandatory.length > 1 ? "s" : ""}: ${missingMandatory.join(", ")}`);
      return;
    }

    setGenerating(true);
    setPrintingId(selectedReport.U_ReportCode!);
    setShowParamModal(false);
    setParamCache(prev => ({ ...prev, [cacheKeyFor(selectedReport)]: paramValues }));

    try {
      setSelectedReportName(selectedReport.U_FileName || "Report");

      const fullPath = `${selectedReport.U_FilePath}\\${selectedReport.U_ActualFileName}`;

      const payload = {
        FilePath: fullPath,
        database: user?.companyDB,
        format: "pdf",
        parameters: parametersObject,
      };

      const rendered = await renderReport(payload);

      setViewerUrl(prev => {
        if (prev) URL.revokeObjectURL(prev);
        return rendered.url;
      });
      setActiveReport(selectedReport);
      setActiveParams(parametersObject);
    } catch (error) {
      toast.error("Generation Failed", {
        description: "Check reporting service logs",
      });
    } finally {
      setGenerating(false);
      setPrintingId(null);
    }
  };

    const closeParamModal = () => {
      if (selectedReport) {
        setParamCache(prev => ({ ...prev, [cacheKeyFor(selectedReport)]: paramValues }));
      }
      setShowParamModal(false);
    };

    const handleRegenerate = () => {
      if (!activeReport) return;
      const remembered = paramCache[cacheKeyFor(activeReport)] || activeParams;
      setSelectedReport(activeReport);
      setParamValues({ ...remembered });
      setShowParamModal(true);
    };

    const handleDownloadExcel = async () => {
      if (!activeReport) return;
      setDownloadingExcel(true);
      try {
        const fullPath = `${activeReport.U_FilePath}\\${activeReport.U_ActualFileName}`;
        const rendered = await renderReport({
          FilePath: fullPath,
          database: user?.companyDB,
          format: "xlsx",
          parameters: activeParams,
        });

        URL.revokeObjectURL(rendered.url);

        let outputBlob = rendered.blob;
        try {
          outputBlob = await formatReportWorkbook(rendered.blob);
        } catch (formatError) {
          console.error("Excel formatting failed, saving unformatted file", formatError);
        }

        const downloadUrl = URL.createObjectURL(outputBlob);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = `${activeReport.U_FileName || "Report"}${rendered.extension}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 10000);
      } catch (error) {
        toast.error("Excel export failed", {
          description: "Check reporting service logs",
        });
      } finally {
        setDownloadingExcel(false);
      }
    };

  const toggleSort = () => setSortOrder(prev => prev === "asc" ? "desc" : "asc");

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50/50">
        <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-6 animate-pulse">
          Synchronizing Authorized Records
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-w-0 bg-white font-sans">
      
      {/* HEADER */}
      <header className="flex shrink-0 h-14 items-center justify-between border-b px-6 bg-slate-50/50 sticky top-0 z-20 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <FileText className="h-5 w-5 text-slate-400" />
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Report Generation</h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input 
              placeholder="Search reports..." 
              className="pl-9 w-64 h-9 text-[11px] border-slate-200 bg-white"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 flex flex-col min-h-0 min-w-0 w-full max-w-[1600px] mx-auto overflow-hidden">
        {viewerUrl ? (
          <div className="flex-1 m-6 bg-white border rounded-xl overflow-hidden shadow-sm flex flex-col">
            <ReportViewer
              url={viewerUrl}
              title={selectedReportName}
              onRegenerate={activeReport ? handleRegenerate : undefined}
              onDownloadExcel={activeReport ? handleDownloadExcel : undefined}
              downloadingExcel={downloadingExcel}
              onClose={() => {
                setViewerUrl(null);
                URL.revokeObjectURL(viewerUrl);
                setActiveReport(null);
                setActiveParams({});
              }}
            />
          </div>
        ) : (
          <div className="p-6 overflow-y-auto">
            {sortedAndFilteredReports.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-32 text-center">
            <div className="h-16 w-16 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200 flex items-center justify-center mb-6">
              <FileText className="h-8 w-8 text-slate-200" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">No Reports Found</h2>
            <p className="text-xs text-slate-500 max-w-sm mt-2 leading-relaxed">
              No reports matching your criteria or authorization.
            </p>
          </div>
        ) : (
          <div className={cn(
            "gap-4",
            viewMode === "grid" ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "flex flex-col"
          )}>
            {sortedAndFilteredReports.map(report => (
              <div 
                key={report.Code} 
                className={cn(
                  "group relative bg-white border border-slate-200 rounded-xl transition-all hover:border-blue-200 hover:shadow-sm flex flex-col",
                  viewMode === "grid" ? "p-5" : "p-3 flex-row items-center justify-between"
                )}
              >
                <div className={cn("flex items-start gap-4", viewMode === "grid" ? "flex-col mb-6" : "flex-row items-center")}>
                  <div className="h-10 w-10 bg-slate-50 rounded-lg flex items-center justify-center border group-hover:bg-blue-50 transition-colors">
                    <FileText className="h-5 w-5 text-slate-400 group-hover:text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-slate-800 text-sm truncate w-55 group-hover:text-blue-700 transition-colors">
                      {report.U_FileName}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                       <span className="h-5 px-2 rounded bg-slate-100 text-[9px] font-bold text-slate-500 flex items-center uppercase tracking-wider">
                        {report.U_ExtType || ".rpt"}
                      </span>
                      {visibleReportParameters(report.Parameters).length > 0 && (
                        <span className="h-5 px-2 rounded bg-blue-50 text-[9px] font-bold text-blue-600 flex items-center gap-1 uppercase tracking-wider">
                          <Settings2 className="h-3 w-3" />
                          {visibleReportParameters(report.Parameters).length} Params
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className={cn("flex gap-2", viewMode === "grid" ? "mt-auto" : "ml-4")}>
                  <Button 
                    onClick={() => handleGenerate(report)}
                    disabled={!!printingId}
                    className="flex-1 h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-[10px] rounded-md px-4"
                  >
                    {printingId === report.U_ReportCode ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <>
                        <Printer className="h-3.5 w-3.5 mr-2" />
                        GENERATE
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        </div>
        )}
      </main>
    
      <ReportParameterModal
        open={showParamModal}
        onClose={closeParamModal}
        selectedReport={selectedReport}
        database={user?.companyDB}
        paramValues={paramValues}
        setParamValues={setParamValues}
        generating={generating}
        onSubmit={handleParamSubmit}
      />
    </div>
  );
}
