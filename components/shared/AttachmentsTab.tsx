import { useState } from "react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Trash2, ExternalLink, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { downloadAttachment } from "@/api+/sap/attachments/attachmentService";

interface Attachment {
    LineNum: number;
    SourcePath: string;
    FileName: string;
    AttachmentDate: string;
    FreeText: string;
    CopyToTarget: boolean;
    File?: File;
}

interface AttachmentsTabProps {
    attachments: Attachment[];
    addAttachment: (file: File) => void;
    removeAttachment: (lineNum: number) => void;
    updateAttachment: (lineNum: number, updated: Partial<Attachment>) => void;
    isTableDisabled: boolean;
}

export function AttachmentsTab({
    attachments,
    addAttachment,
    removeAttachment,
    updateAttachment,
    isTableDisabled,
}: AttachmentsTabProps) {
    const [selectedLineNum, setSelectedLineNum] = useState<number | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            addAttachment(file);
            e.target.value = ""; // Reset value to allow re-uploading same file
        }
    };

    const handleDisplay = async () => {
        if (selectedLineNum === null) {
            toast.info("Please select an attachment row first.");
            return;
        }
        const att = attachments.find((a) => a.LineNum === selectedLineNum);
        if (!att) return;

        if (att.File) {
            const url = window.URL.createObjectURL(att.File);
            const a = document.createElement("a");
            a.style.display = "none";
            a.href = url;
            a.target = "_blank";
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            }, 1000);
            return;
        }

        try {
            toast.loading("Fetching attachment...", { id: "attachment-fetch" });
            let targetPath = att.SourcePath || "";
            if (att.FileName) {
                if (targetPath && !targetPath.toLowerCase().endsWith(att.FileName.toLowerCase())) {
                    const separator = targetPath.includes("/") ? "/" : "\\";
                    targetPath = targetPath.endsWith("/") || targetPath.endsWith("\\")
                        ? `${targetPath}${att.FileName}`
                        : `${targetPath}${separator}${att.FileName}`;
                } else if (!targetPath) {
                    targetPath = att.FileName;
                }
            }

            const blob = await downloadAttachment(targetPath);
            toast.dismiss("attachment-fetch");

            if (blob) {
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.style.display = "none";
                a.href = url;
                a.target = "_blank";
                
                document.body.appendChild(a);
                a.click();
                
                setTimeout(() => {
                    document.body.removeChild(a);
                    window.URL.revokeObjectURL(url);
                }, 1000);
            } else {
                toast.error("Failed to fetch attachment.");
            }
        } catch (err) {
            toast.dismiss("attachment-fetch");
            toast.error("Error loading attachment.");
        }
    };

    return (
        <div className={`w-full space-y-3 ${isTableDisabled ? "opacity-80" : ""}`}>
        <div className="w-full overflow-hidden rounded-md bg-white">
            <Table className="min-w-[920px] text-xs">
                <TableHeader className="bg-[#ECF3FF]">
                    <TableRow className="hover:bg-[#ECF3FF]">
                        <TableHead className="h-9 w-12 border border-slate-200 bg-[#ECF3FF] px-3 py-2 text-center text-[11px] font-semibold text-[#465fff]">#</TableHead>
                        <TableHead className="h-9 border border-slate-200 bg-[#ECF3FF] px-3 py-2 text-left text-[11px] font-semibold text-[#465fff]">Target Path</TableHead>
                        <TableHead className="h-9 border border-slate-200 bg-[#ECF3FF] px-3 py-2 text-left text-[11px] font-semibold text-[#465fff]">File Name</TableHead>
                        <TableHead className="h-9 border border-slate-200 bg-[#ECF3FF] px-3 py-2 text-left text-[11px] font-semibold text-[#465fff]">Attachment Date</TableHead>
                        <TableHead className="h-9 border border-slate-200 bg-[#ECF3FF] px-3 py-2 text-left text-[11px] font-semibold text-[#465fff]">Free Text</TableHead>
                        <TableHead className="h-9 w-32 border border-slate-200 bg-[#ECF3FF] px-3 py-2 text-center text-[11px] font-semibold text-[#465fff]">Copy to Target</TableHead>
                        <TableHead className="h-9 w-10 border border-slate-200 bg-[#ECF3FF] px-3 py-2" />
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {attachments.length === 0 ? (
                        <TableRow className="hover:bg-white">
                            <TableCell colSpan={7} className="h-40 border-b border-slate-200 text-center">
                                <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                                    <FolderOpen className="h-7 w-7 opacity-30" />
                                    <p className="text-xs">No attachments found</p>
                                </div>
                            </TableCell>
                        </TableRow>
                    ) : (
                        attachments.map((att, idx) => {
                            const isSelected = selectedLineNum === att.LineNum;
                            return (
                                <TableRow
                                    key={att.LineNum}
                                    onClick={() => setSelectedLineNum(isSelected ? null : att.LineNum)}
                                    className={`group cursor-pointer transition-colors hover:bg-[#EDF5FC] ${isSelected ? "bg-blue-50 hover:bg-blue-50" : ""}`}
                                >
                                    <TableCell className="border-b border-slate-200 px-3 py-2 text-center font-mono text-slate-400">{idx + 1}</TableCell>
                                    <TableCell className="max-w-xs truncate border-b border-slate-200 px-3 py-2 text-slate-500">
                                        {att.SourcePath || process.env.NEXT_PUBLIC_ATTACHMENT_SOURCE_PATH || "N/A"}
                                    </TableCell>
                                    <TableCell className={`max-w-xs truncate border-b border-slate-200 px-3 py-2 font-medium ${isSelected ? "text-blue-700" : "text-slate-800"}`}>
                                        {att.FileName}
                                    </TableCell>
                                    <TableCell className="border-b border-slate-200 px-3 py-2 text-slate-600">{att.AttachmentDate}</TableCell>
                                    <TableCell className="border-b border-slate-200 p-1" onClick={(e) => e.stopPropagation()}>
                                        <Input
                                            className="h-8 rounded-md border-slate-200 bg-white text-xs"
                                            value={att.FreeText}
                                            onChange={(e) => updateAttachment(att.LineNum, { FreeText: e.target.value })}
                                            placeholder="Add comments..."
                                            disabled={isTableDisabled}
                                        />
                                    </TableCell>
                                    <TableCell className="border-b border-slate-200 px-3 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                        <Checkbox
                                            checked={att.CopyToTarget}
                                            onCheckedChange={(checked) => updateAttachment(att.LineNum, { CopyToTarget: !!checked })}
                                            className="mx-auto"
                                            disabled={isTableDisabled}
                                        />
                                    </TableCell>
                                    <TableCell className="border-b border-slate-200 p-1 text-right" onClick={(e) => e.stopPropagation()}>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7 rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                                            onClick={() => removeAttachment(att.LineNum)}
                                            disabled={isTableDisabled}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            );
                        })
                    )}
                </TableBody>
            </Table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative">
                <input
                    type="file"
                    className="hidden"
                    id="attachment-browse"
                    onChange={handleFileChange}
                    disabled={isTableDisabled}
                />
                <Button
                    variant="outline"
                    className="h-9 gap-2 rounded-md border-slate-200 bg-white px-3 text-xs font-medium shadow-none hover:bg-slate-50"
                    disabled={isTableDisabled}
                    asChild
                >
                    <label htmlFor="attachment-browse" className="cursor-pointer">
                        <FolderOpen className="h-4 w-4 text-[#0070B1]" />
                        Browse
                    </label>
                </Button>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    variant="outline"
                    className={`h-9 gap-2 rounded-md px-3 text-xs font-medium shadow-none ${selectedLineNum !== null
                        ? "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                    disabled={attachments.length === 0}
                    onClick={handleDisplay}
                >
                    <ExternalLink className="h-4 w-4 text-[#0070B1]" />
                    Display
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    className="h-9 gap-2 rounded-md border-slate-200 bg-white px-3 text-xs font-medium shadow-none hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    disabled={attachments.length === 0 || isTableDisabled}
                    onClick={() => {
                        if (selectedLineNum !== null) {
                            removeAttachment(selectedLineNum);
                            setSelectedLineNum(null);
                        } else {
                            toast.info("Please select an attachment row first.");
                        }
                    }}
                >
                    <Trash2 className="h-4 w-4 text-red-500" />
                    Delete
                </Button>
            </div>
        </div>
        </div>
    );
}
