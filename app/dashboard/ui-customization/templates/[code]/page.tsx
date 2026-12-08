// "use client";

// import { useEffect, useMemo, useState } from "react";
// import Link from "next/link";
// import { useParams, useRouter } from "next/navigation";
// import { Loader2, ArrowLeft, Save } from "lucide-react";
// import { toast } from "sonner";

// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Switch } from "@/components/ui/switch";
// import { Checkbox } from "@/components/ui/checkbox";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
// import { ConfirmationModal } from "@/modals/ConfirmationModal";
// import { useAuth } from "@/context/authContext";
// import { getFieldAccessUsers, PortalUser } from "@/api+/sap/authorization/authorizationService";
// import { listCustomizableDocuments } from "@/lib/config/uiCustomization/documentCatalog";
// import {
//   getUicTemplate,
//   updateUicTemplate,
//   getUicTemplateUsers,
//   saveUicTemplateUsers,
//   checkUicAssignmentConflicts,
//   getUicTemplateDocTypes,
// } from "@/api+/sap/uiCustomization/uiCustomizationService";
// import { UicAssignmentConflict, UicTemplate } from "@/types/uiCustomization.type";

// // const DOCUMENTS = listCustomizableDocuments();
// const [documents, setDocuments] = useState<UicDocumentOption[]>([]);

// useEffect(() => {
//   setDocuments(
//     listCustomizableDocuments(user?.allowedmodules ?? [])
//   );
// }, [user?.allowedmodules]);

// function userCodeOf(user: PortalUser) {
//   return String(user.userCode ?? user.empId ?? "").trim();
// }

// function isEnabledUser(user: PortalUser) {
//   return user.enabled !== "N" && user.enabled !== "n";
// }

// export default function UiCustomizationTemplateEditorPage() {
//   const params = useParams();
//   const router = useRouter();
//   const { user } = useAuth();
//   const code = String(params?.code ?? "");

//   const [template, setTemplate] = useState<UicTemplate | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);

//   const [users, setUsers] = useState<PortalUser[]>([]);
//   const [selectedUserCodes, setSelectedUserCodes] = useState<string[]>([]);
//   const [disabledAssigned, setDisabledAssigned] = useState<string[]>([]);
//   const [userQuery, setUserQuery] = useState("");
//   const [configuredDocTypes, setConfiguredDocTypes] = useState<string[]>([]);

//   const [conflictModalOpen, setConflictModalOpen] = useState(false);
//   const [conflictMessage, setConflictMessage] = useState("");


//   useEffect(() => {
//     const load = async () => {
//       setLoading(true);
//       try {
//         const [tmpl, companyUsers, assignedUsers, docTypes] = await Promise.all([
//           getUicTemplate(code),
//           user?.companyDB ? getFieldAccessUsers(user.companyDB) : Promise.resolve([]),
//           getUicTemplateUsers(code),
//           getUicTemplateDocTypes(code),
//         ]);
//         const enabledUsers = companyUsers.filter(isEnabledUser);
//         const assignedCodes = assignedUsers.map((u) => u.UserCode);
//         const enabledCodes = new Set(enabledUsers.map(userCodeOf));
//         setTemplate(tmpl);
//         setUsers(enabledUsers);
//         setSelectedUserCodes(assignedCodes.filter((userCode) => enabledCodes.has(userCode)));
//         setDisabledAssigned(assignedCodes.filter((userCode) => !enabledCodes.has(userCode)));
//         setConfiguredDocTypes(docTypes);
//       } catch {
//         toast.error("Failed to load template.");
//       } finally {
//         setLoading(false);
//       }
//     };
//     if (code) void load();
//   }, [code, user?.companyDB]);

//   const documentsByModule = useMemo(() => {
//     const groups: { module: string; documents: typeof DOCUMENTS }[] = [];
//     for (const doc of DOCUMENTS) {
//       const group = groups.find((entry) => entry.module === doc.module);
//       if (group) group.documents.push(doc);
//       else groups.push({ module: doc.module, documents: [doc] });
//     }
//     return groups;
//   }, []);

//   const visibleUsers = useMemo(() => {
//     const value = userQuery.trim().toLowerCase();
//     if (!value) return users;
//     return users.filter((u) => {
//       const name = (u.fullName ?? "").toLowerCase();
//       return userCodeOf(u).toLowerCase().includes(value) || name.includes(value);
//     });
//   }, [users, userQuery]);

//   const allVisibleSelected =
//     visibleUsers.length > 0 && visibleUsers.every((u) => selectedUserCodes.includes(userCodeOf(u)));

//   const toggleAllVisible = (checked: boolean) => {
//     const visibleCodes = visibleUsers.map(userCodeOf);
//     setSelectedUserCodes((current) =>
//       checked
//         ? Array.from(new Set([...current, ...visibleCodes]))
//         : current.filter((c) => !visibleCodes.includes(c))
//     );
//   };

//   const handleSaveGeneral = async () => {
//     if (!template) return;
//     setSaving(true);
//     try {
//       await updateUicTemplate(code, { Descr: template.Descr, Default: template.Default, Active: template.Active });
//       toast.success("Template saved.");
//     } catch {
//       toast.error("Failed to save template.");
//     } finally {
//       setSaving(false);
//     }
//   };

//   const handleSaveUsers = async (force = false) => {
//     const assignableCodes = selectedUserCodes.filter((userCode) => users.some((u) => userCodeOf(u) === userCode));
//     if (!force) {
//       try {
//         const conflicts: UicAssignmentConflict[] = [];
//         for (const docType of configuredDocTypes) {
//           const rows = await checkUicAssignmentConflicts(code, docType, assignableCodes);
//           conflicts.push(...rows);
//         }
//         if (conflicts.length > 0) {
//           const names = Array.from(new Set(conflicts.map((c) => c.UserName || c.UserCode)));
//           setConflictMessage(
//             `${names.join(", ")} already ${
//               names.length === 1 ? "has" : "have"
//             } an active template for one of this template's documents. Reassign to this template?`
//           );
//           setConflictModalOpen(true);
//           return;
//         }
//       } catch {
//         // if the conflict check itself fails, fall through and let the save attempt proceed
//       }
//     }

//     setSaving(true);
//     try {
//       const rows = assignableCodes.map((code2) => {
//         const match = users.find((u) => userCodeOf(u) === code2);
//         return { UserCode: code2, UserName: match?.fullName ?? code2 };
//       });
//       await saveUicTemplateUsers(code, rows);
//       setDisabledAssigned([]);
//       toast.success("User assignments saved.");
//       setConflictModalOpen(false);
//     } catch (error) {
//       const message = (error as { response?: { data?: { Message?: string } } })?.response?.data?.Message;
//       toast.error(message || "Failed to save user assignments.");
//     } finally {
//       setSaving(false);
//     }
//   };

//   if (loading) {
//     return (
//       <div className="h-full flex items-center justify-center">
//         <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
//       </div>
//     );
//   }

//   if (!template) {
//     return <div className="p-6 text-sm text-slate-400">Template not found.</div>;
//   }

//   return (
//     <div className="flex flex-col h-full bg-white font-sans overflow-hidden">
//       <header className="flex h-14 items-center gap-3 border-b px-6 bg-slate-50/50">
//         <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => router.push("/dashboard/ui-customization/templates")}>
//           <ArrowLeft className="h-3.5 w-3.5 mr-2" />
//           Back
//         </Button>
//         <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">{template.Descr || "Template"}</h2>
//       </header>

//       <div className="flex-1 overflow-auto p-6">
//         <Tabs defaultValue="general">
//           <TabsList className="flex flex-wrap h-auto gap-1 bg-slate-100 p-1">
//             <TabsTrigger value="general">General</TabsTrigger>
//             <TabsTrigger value="users">Assign Users</TabsTrigger>
//             <TabsTrigger value="layout">Document Layout</TabsTrigger>
//           </TabsList>

//           <TabsContent value="general" className="mt-4 max-w-md space-y-4">
//             <div>
//               <label className="text-xs font-medium text-slate-500 block mb-1">Name</label>
//               <Input
//                 value={template.Descr}
//                 onChange={(e) => setTemplate({ ...template, Descr: e.target.value })}
//                 className="h-9"
//               />
//             </div>
//             <div className="flex items-center justify-between">
//               <label className="text-xs font-medium text-slate-500">Company Default</label>
//               <Switch
//                 checked={template.Default === "Y"}
//                 onCheckedChange={(checked) => setTemplate({ ...template, Default: checked ? "Y" : "N" })}
//               />
//             </div>
//             <div className="flex items-center justify-between">
//               <label className="text-xs font-medium text-slate-500">Active</label>
//               <Switch
//                 checked={template.Active === "Y"}
//                 onCheckedChange={(checked) => setTemplate({ ...template, Active: checked ? "Y" : "N" })}
//               />
//             </div>
//             <Button size="sm" className="h-8 text-xs" onClick={handleSaveGeneral} disabled={saving}>
//               {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Save className="h-3.5 w-3.5 mr-2" />}
//               Save
//             </Button>
//           </TabsContent>

//           <TabsContent value="users" className="mt-4 space-y-3 max-w-lg">
//             <Input
//               placeholder="Search users..."
//               value={userQuery}
//               onChange={(e) => setUserQuery(e.target.value)}
//               className="h-8 text-xs"
//             />
//             <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
//               <Checkbox
//                 checked={allVisibleSelected}
//                 onCheckedChange={(checked) => toggleAllVisible(!!checked)}
//                 disabled={visibleUsers.length === 0}
//                 aria-label="Select all visible users"
//               />
//               Select All ({visibleUsers.length})
//             </label>
//             {disabledAssigned.length > 0 && (
//               <p className="text-xs text-amber-700">
//                 Disabled users are not listed and will be removed from this template when you save: {disabledAssigned.join(", ")}.
//               </p>
//             )}
//             <div className="max-h-80 overflow-y-auto rounded-md border">
//               {visibleUsers.length === 0 ? (
//                 <p className="px-3 py-6 text-center text-xs text-slate-400">No enabled users found.</p>
//               ) : (
//                 visibleUsers.map((u) => {
//                   const userCode = userCodeOf(u);
//                   const checked = selectedUserCodes.includes(userCode);
//                   return (
//                     <label
//                       key={userCode}
//                       className="flex cursor-pointer items-center gap-3 border-b px-3 py-2.5 last:border-0 hover:bg-slate-50 text-xs"
//                     >
//                       <Checkbox
//                         checked={checked}
//                         onCheckedChange={(c) =>
//                           setSelectedUserCodes((current) =>
//                             c ? [...current, userCode] : current.filter((code2) => code2 !== userCode)
//                           )
//                         }
//                       />
//                       <span>{u.fullName}</span>
//                       <span className="text-slate-400">({userCode})</span>
//                     </label>
//                   );
//                 })
//               )}
//             </div>
//             <Button size="sm" className="h-8 text-xs" onClick={() => handleSaveUsers(false)} disabled={saving}>
//               {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <Save className="h-3.5 w-3.5 mr-2" />}
//               Save Assignments
//             </Button>
//           </TabsContent>

//           <TabsContent value="layout" className="mt-4 space-y-5">
//             {documentsByModule.map((group) => (
//               <section key={group.module}>
//                 <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.module}</h3>
//                 <div className="overflow-hidden rounded-md border">
//                   {group.documents.map((doc, index) => {
//                     const customized = configuredDocTypes.includes(doc.key);
//                     const serial = documentsByModule
//                       .slice(0, documentsByModule.indexOf(group))
//                       .reduce((count, entry) => count + entry.documents.length, 0) + index + 1;
//                     const editHref = `${doc.url}${doc.url.includes("?") ? "&" : "?"}uicEdit=1&uicTemplate=${encodeURIComponent(code)}`;
//                     return (
//                       <div key={doc.key} className="flex items-center gap-4 border-b px-3 py-2.5 last:border-0">
//                         <span className="w-8 shrink-0 text-xs tabular-nums text-slate-400">{serial}</span>
//                         <span className="text-sm font-medium text-slate-800">{doc.title}</span>
//                         <span className="text-xs text-slate-400">
//                           {customized ? "Custom layout saved" : "Original layout"}
//                         </span>
//                         <Link href={editHref} className="ml-auto shrink-0 text-sm font-medium text-blue-600 underline">
//                           Edit UI
//                         </Link>
//                       </div>
//                     );
//                   })}
//                 </div>
//               </section>
//             ))}
//           </TabsContent>
//         </Tabs>
//       </div>

//       <ConfirmationModal
//         open={conflictModalOpen}
//         onOpenChange={setConflictModalOpen}
//         title="Reassign Users?"
//         description={conflictMessage}
//         onConfirm={() => handleSaveUsers(true)}
//       />
//     </div>
//   );
// }

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Loader2, ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmationModal } from "@/modals/ConfirmationModal";
import { useAuth } from "@/context/authContext";
import {
  getFieldAccessUsers,
  PortalUser,
} from "@/api+/sap/authorization/authorizationService";

import {
  listCustomizableDocuments,
  type UicDocumentOption,
} from "@/lib/config/uiCustomization/documentCatalog";

import {
  getUicTemplate,
  updateUicTemplate,
  getUicTemplateUsers,
  saveUicTemplateUsers,
  checkUicAssignmentConflicts,
  getUicTemplateDocTypes,
} from "@/api+/sap/uiCustomization/uiCustomizationService";

import {
  UicAssignmentConflict,
  UicTemplate,
} from "@/types/uiCustomization.type";

function userCodeOf(user: PortalUser) {
  return String(user.userCode ?? user.empId ?? "").trim();
}

function isEnabledUser(user: PortalUser) {
  return user.enabled !== "N" && user.enabled !== "n";
}

export default function UiCustomizationTemplateEditorPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const code = String(params?.code ?? "");

  const [template, setTemplate] = useState<UicTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [users, setUsers] = useState<PortalUser[]>([]);
  const [selectedUserCodes, setSelectedUserCodes] = useState<string[]>([]);
  const [disabledAssigned, setDisabledAssigned] = useState<string[]>([]);
  const [userQuery, setUserQuery] = useState("");
  const [configuredDocTypes, setConfiguredDocTypes] = useState<string[]>([]);

  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictMessage, setConflictMessage] = useState("");

  // Only show documents allowed for the logged-in user
  const [documents, setDocuments] = useState<UicDocumentOption[]>([]);

useEffect(() => {
  console.log("Allowed Modules:", user?.allowedModules);

  setDocuments(
    listCustomizableDocuments(user?.allowedModules ?? [])
  );
}, [user?.allowedModules]);

  // Group only allowed documents by module
  const documentsByModule = useMemo(() => {
    const groups: { module: string; documents: UicDocumentOption[] }[] = [];

    for (const doc of documents) {
      const group = groups.find((entry) => entry.module === doc.module);

      if (group) {
        group.documents.push(doc);
      } else {
        groups.push({
          module: doc.module,
          documents: [doc],
        });
      }
    }

    return groups;
  }, [documents]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);

      try {
        const [tmpl, companyUsers, assignedUsers, docTypes] =
          await Promise.all([
            getUicTemplate(code),
            user?.companyDB
              ? getFieldAccessUsers(user.companyDB)
              : Promise.resolve([]),
            getUicTemplateUsers(code),
            getUicTemplateDocTypes(code),
          ]);

        const enabledUsers = companyUsers.filter(isEnabledUser);
        const assignedCodes = assignedUsers.map((u) => u.UserCode);
        const enabledCodes = new Set(enabledUsers.map(userCodeOf));

        setTemplate(tmpl);
        setUsers(enabledUsers);

        setSelectedUserCodes(
          assignedCodes.filter((userCode) => enabledCodes.has(userCode))
        );

        setDisabledAssigned(
          assignedCodes.filter((userCode) => !enabledCodes.has(userCode))
        );

        setConfiguredDocTypes(docTypes);
      } catch {
        toast.error("Failed to load template.");
      } finally {
        setLoading(false);
      }
    };

    if (code) void load();
  }, [code, user?.companyDB]);

  const visibleUsers = useMemo(() => {
    const value = userQuery.trim().toLowerCase();

    if (!value) return users;

    return users.filter((u) => {
      const name = (u.fullName ?? "").toLowerCase();

      return (
        userCodeOf(u).toLowerCase().includes(value) ||
        name.includes(value)
      );
    });
  }, [users, userQuery]);

  const allVisibleSelected =
    visibleUsers.length > 0 &&
    visibleUsers.every((u) =>
      selectedUserCodes.includes(userCodeOf(u))
    );

  const toggleAllVisible = (checked: boolean) => {
    const visibleCodes = visibleUsers.map(userCodeOf);

    setSelectedUserCodes((current) =>
      checked
        ? Array.from(new Set([...current, ...visibleCodes]))
        : current.filter((c) => !visibleCodes.includes(c))
    );
  };

  const handleSaveGeneral = async () => {
    if (!template) return;

    setSaving(true);

    try {
      await updateUicTemplate(code, {
        Descr: template.Descr,
        Default: template.Default,
        Active: template.Active,
      });

      toast.success("Template saved.");
    } catch {
      toast.error("Failed to save template.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUsers = async (force = false) => {
    const assignableCodes = selectedUserCodes.filter((userCode) =>
      users.some((u) => userCodeOf(u) === userCode)
    );

    if (!force) {
      try {
        const conflicts: UicAssignmentConflict[] = [];

        for (const docType of configuredDocTypes) {
          const rows = await checkUicAssignmentConflicts(
            code,
            docType,
            assignableCodes
          );

          conflicts.push(...rows);
        }

        if (conflicts.length > 0) {
          const names = Array.from(
            new Set(conflicts.map((c) => c.UserName || c.UserCode))
          );

          setConflictMessage(
            `${names.join(", ")} already ${
              names.length === 1 ? "has" : "have"
            } an active template for one of this template's documents. Reassign to this template?`
          );

          setConflictModalOpen(true);
          return;
        }
      } catch {
        // Allow save if conflict check fails
      }
    }

    setSaving(true);

    try {
      const rows = assignableCodes.map((code2) => {
        const match = users.find((u) => userCodeOf(u) === code2);

        return {
          UserCode: code2,
          UserName: match?.fullName ?? code2,
        };
      });

      await saveUicTemplateUsers(code, rows);

      setDisabledAssigned([]);
      toast.success("User assignments saved.");
      setConflictModalOpen(false);
    } catch (error) {
      const message = (
        error as {
          response?: { data?: { Message?: string } };
        }
      )?.response?.data?.Message;

      toast.error(message || "Failed to save user assignments.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="p-6 text-sm text-slate-400">
        Template not found.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white font-sans overflow-hidden">
      <header className="flex h-14 items-center gap-3 border-b px-6 bg-slate-50/50">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs"
          onClick={() =>
            router.push("/dashboard/ui-customization/templates")
          }
        >
          <ArrowLeft className="h-3.5 w-3.5 mr-2" />
          Back
        </Button>

        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          {template.Descr || "Template"}
        </h2>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <Tabs defaultValue="general">
          <TabsList className="flex flex-wrap h-auto gap-1 bg-slate-100 p-1">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="users">Assign Users</TabsTrigger>
            <TabsTrigger value="layout">Document Layout</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="mt-4 max-w-md space-y-4">
            <div>
              <label className="text-xs font-medium text-slate-500 block mb-1">
                Name
              </label>

              <Input
                value={template.Descr}
                onChange={(e) =>
                  setTemplate({ ...template, Descr: e.target.value })
                }
                className="h-9"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-500">
                Company Default
              </label>

              <Switch
                checked={template.Default === "Y"}
                onCheckedChange={(checked) =>
                  setTemplate({
                    ...template,
                    Default: checked ? "Y" : "N",
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-500">
                Active
              </label>

              <Switch
                checked={template.Active === "Y"}
                onCheckedChange={(checked) =>
                  setTemplate({
                    ...template,
                    Active: checked ? "Y" : "N",
                  })
                }
              />
            </div>

            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={handleSaveGeneral}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />
              ) : (
                <Save className="h-3.5 w-3.5 mr-2" />
              )}
              Save
            </Button>
          </TabsContent>

          <TabsContent value="users" className="mt-4 space-y-3 max-w-lg">
            <Input
              placeholder="Search users..."
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              className="h-8 text-xs"
            />

            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <Checkbox
                checked={allVisibleSelected}
                onCheckedChange={(checked) =>
                  toggleAllVisible(!!checked)
                }
                disabled={visibleUsers.length === 0}
                aria-label="Select all visible users"
              />
              Select All ({visibleUsers.length})
            </label>

            {disabledAssigned.length > 0 && (
              <p className="text-xs text-amber-700">
                Disabled users are not listed and will be removed from this
                template when you save: {disabledAssigned.join(", ")}.
              </p>
            )}

            <div className="max-h-80 overflow-y-auto rounded-md border">
              {visibleUsers.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-slate-400">
                  No enabled users found.
                </p>
              ) : (
                visibleUsers.map((u) => {
                  const userCode = userCodeOf(u);
                  const checked = selectedUserCodes.includes(userCode);

                  return (
                    <label
                      key={userCode}
                      className="flex cursor-pointer items-center gap-3 border-b px-3 py-2.5 last:border-0 hover:bg-slate-50 text-xs"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) =>
                          setSelectedUserCodes((current) =>
                            c
                              ? [...current, userCode]
                              : current.filter((code2) => code2 !== userCode)
                          )
                        }
                      />

                      <span>{u.fullName}</span>

                      <span className="text-slate-400">
                        ({userCode})
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={() => handleSaveUsers(false)}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />
              ) : (
                <Save className="h-3.5 w-3.5 mr-2" />
              )}
              Save Assignments
            </Button>
          </TabsContent>

          <TabsContent value="layout" className="mt-4 space-y-5">
            {documentsByModule.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">
                No allowed documents found.
              </p>
            ) : (
              documentsByModule.map((group, groupIndex) => (
                <section key={group.module}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {group.module}
                  </h3>

                  <div className="overflow-hidden rounded-md border">
                    {group.documents.map((doc, index) => {
                      const customized = configuredDocTypes.includes(doc.key);

                      const serial =
                        documentsByModule
                          .slice(0, groupIndex)
                          .reduce(
                            (count, entry) =>
                              count + entry.documents.length,
                            0
                          ) +
                        index +
                        1;

                      const editHref = `${doc.url}${
                        doc.url.includes("?") ? "&" : "?"
                      }uicEdit=1&uicTemplate=${encodeURIComponent(code)}`;

                      return (
                        <div
                          key={doc.id}
                          className="flex items-center gap-4 border-b px-3 py-2.5 last:border-0"
                        >
                          <span className="w-8 shrink-0 text-xs tabular-nums text-slate-400">
                            {serial}
                          </span>

                          <span className="text-sm font-medium text-slate-800">
                            {doc.title}
                          </span>

                          <span className="text-xs text-slate-400">
                            {customized
                              ? "Custom layout saved"
                              : "Original layout"}
                          </span>

                          <Link
                            href={editHref}
                            className="ml-auto shrink-0 text-sm font-medium text-blue-600 underline"
                          >
                            Edit UI
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>

      <ConfirmationModal
        open={conflictModalOpen}
        onOpenChange={setConflictModalOpen}
        title="Reassign Users?"
        description={conflictMessage}
        onConfirm={() => handleSaveUsers(true)}
      />
    </div>
  );
}
