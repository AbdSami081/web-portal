"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, Star } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ConfirmationModal } from "@/modals/ConfirmationModal";
import { UicTemplate } from "@/types/uiCustomization.type";
import { getUicTemplates, createUicTemplate, deleteUicTemplate } from "@/api+/sap/uiCustomization/uiCustomizationService";

export default function UiCustomizationTemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<UicTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UicTemplate | null>(null);
  const [forceDeleteTarget, setForceDeleteTarget] = useState<UicTemplate | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getUicTemplates();
      setTemplates(data);
    } catch {
      toast.error("Failed to load templates.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const code = await createUicTemplate({ Descr: "New Template", Default: "N", Active: "Y" });
      router.push(`/dashboard/ui-customization/templates/${encodeURIComponent(code)}`);
    } catch {
      toast.error("Failed to create template.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (template: UicTemplate, force: boolean) => {
    try {
      await deleteUicTemplate(template.Code, force);
      toast.success("Template deleted.");
      setDeleteTarget(null);
      setForceDeleteTarget(null);
      void load();
    } catch (error: any) {
      if (error?.response?.data?.RequiresConfirmation) {
        setDeleteTarget(null);
        setForceDeleteTarget(template);
      } else {
        toast.error("Failed to delete template.");
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-white font-sans overflow-hidden">
      <header className="flex h-14 items-center justify-between border-b px-6 bg-slate-50/50">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">UI Customization Templates</h2>
        <Button size="sm" className="h-8 text-xs" onClick={handleCreate} disabled={creating}>
          {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Plus className="h-3.5 w-3.5 mr-2" />}
          New Template
        </Button>
      </header>

      <div className="flex-1 overflow-auto px-6 py-4">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
          </div>
        ) : templates.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            No templates yet. Create one to get started.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Default</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates.map((template) => (
                <TableRow
                  key={template.Code}
                  className="cursor-pointer hover:bg-slate-50"
                  onClick={() => router.push(`/dashboard/ui-customization/templates/${encodeURIComponent(template.Code)}`)}
                >
                  <TableCell className="text-sm font-medium">{template.Descr}</TableCell>
                  <TableCell>
                    {template.Default === "Y" && (
                      <Badge variant="outline" className="gap-1 text-amber-600 border-amber-200 bg-amber-50">
                        <Star className="h-3 w-3" /> Default
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={template.Active === "Y" ? "text-emerald-600 border-emerald-200 bg-emerald-50" : "text-slate-500"}>
                      {template.Active === "Y" ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-rose-600 hover:text-rose-700"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(template);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Template"
        description={`Delete "${deleteTarget?.Descr}"? This cannot be undone.`}
        onConfirm={() => deleteTarget && handleDelete(deleteTarget, false)}
      />

      <ConfirmationModal
        open={!!forceDeleteTarget}
        onOpenChange={(open) => !open && setForceDeleteTarget(null)}
        title="Users Are Assigned"
        description={`"${forceDeleteTarget?.Descr}" is currently assigned to one or more users. Delete anyway?`}
        onConfirm={() => forceDeleteTarget && handleDelete(forceDeleteTarget, true)}
      />
    </div>
  );
}
