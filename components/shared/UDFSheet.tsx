

import { FieldValues, useFormContext, Controller } from "react-hook-form";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetClose
} from "@/components/ui/sheet";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Loader2, Settings2, Plus, Check, Search } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { DocumentType } from "@/types/master/DocumentType";
import { useUDFStore } from "@/stores/useUDFStore";
import { useFmsContext } from "@/hooks/useFMS";
import { FmsFieldButton, fmsKeyDown } from "@/components/Custom/FmsFieldButton";
import { useUicEditContext } from "@/components/ui-customization/UicEditOverlay";
import { useUicConfig } from "@/hooks/useDocumentTemplate";

interface DocumentUDFList<T extends FieldValues> {
  docType: DocumentType;
  values?: Record<string, any>;
  allowedFields?: string[] | null;
}

interface UDF {
  Name: string;
  Description: string;
  DefaultValue: string | null;
  FieldID: number;
  Type: string;
  SubType: string;
  ValidValuesMD: {
    Value: string;
    Description: string;
  }[];
}

const udfLayoutOwner = { current: null as symbol | null };

/** Field access lists standard fields. UDFs stay visible unless that list explicitly contains U_ fields. */
export function isUdfFieldAllowed(
  fieldKey: string,
  allowedFields?: string[] | null
) {
  if (!allowedFields || allowedFields.length === 0) return true;

  const accessIncludesUdfs = allowedFields.some((name) =>
    name.startsWith("U_")
  );

  if (!accessIncludesUdfs) return true;

  return allowedFields.includes(fieldKey);
}

export function toDateInputValue(value: unknown): string {
  if (!value) return "";
  return String(value).split("T")[0];
}

export function toTimeInputValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";

  const str = String(value);

  if (str.includes("T")) return str.split("T")[1]?.slice(0, 5) ?? "";

  if (/^\d{1,4}$/.test(str)) {
    const padded = str.padStart(4, "0");
    return `${padded.slice(0, 2)}:${padded.slice(2)}`;
  }

  return str.slice(0, 5);
}

export function UDFLayout<T extends FieldValues>({
  docType,
  values,
  allowedFields,
}: DocumentUDFList<T>) {
  const [open, setOpen] = useState(false);
  const [fieldSearch, setFieldSearch] = useState("");

  const { control, setValue, register } = useFormContext<T>();
  const { triggerFMS } = useFmsContext();

  const {
    enabled: isUicEditMode,
    fields: uicFields,
    addField: addUicField
  } = useUicEditContext();

  const { hasFieldPosition } = useUicConfig();

  const instanceId = useRef<symbol | null>(null);

  if (!instanceId.current) {
    instanceId.current = Symbol("udf-layout");
  }

  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    if (udfLayoutOwner.current === null) {
      udfLayoutOwner.current = instanceId.current!;
      setIsOwner(true);
    }

    return () => {
      if (udfLayoutOwner.current === instanceId.current) {
        udfLayoutOwner.current = null;
      }
    };
  }, []);

  // Zustand UDF data
  const definitionsRaw = useUDFStore(
    (state) => state.definitions[docType]
  );

  const definitions = definitionsRaw?.filter((definition) =>
    isUdfFieldAllowed(`U_${definition.Name}`, allowedFields)
  );

  const visibleDefinitions = useMemo(() => {
    const query = fieldSearch.trim().toLowerCase();
    if (!query || !definitions) return definitions;
    return definitions.filter(
      (definition) =>
        definition.Description?.toLowerCase().includes(query) ||
        definition.Name?.toLowerCase().includes(query)
    );
  }, [definitions, fieldSearch]);

  const isLoading = useUDFStore(
    (state) => state.isLoading[docType] ?? false
  );

  useEffect(() => {
    if (values && Object.keys(values).length > 0) {
      Object.entries(values).forEach(([key, value]) => {
        setValue(key as any, value);
      });
    }
  }, [values, setValue]);

  useEffect(() => {
    if (!isOwner) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "u") {
        e.preventDefault();
        e.stopPropagation();
        setOpen((prev) => !prev);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOwner]);

  if (!isOwner) return null;

  const FieldLabel = ({
    htmlFor,
    text
  }: {
    htmlFor: string;
    text: string;
  }) => (
    <div className="flex items-center gap-1">
      <Label htmlFor={htmlFor}>{text}</Label>
      <FmsFieldButton field={htmlFor} />
    </div>
  );

  const renderField = (udf: UDF) => {
    const fieldName = `U_${udf.Name}`;

    if (udf.SubType === "st_Checkbox") {
      return (
        <div className="flex items-center space-x-2 py-2">
          <Controller
            control={control}
            name={fieldName as any}
            render={({ field }) => (
              <Checkbox
                id={fieldName}
                checked={
                  field.value === "Y" ||
                  field.value === "tYES" ||
                  field.value === true
                }
                onCheckedChange={(checked) => {
                  field.onChange(checked ? "Y" : "N");
                }}
              />
            )}
          />

          <Label
            htmlFor={fieldName}
            className="text-sm font-medium leading-none cursor-pointer"
          >
            {udf.Description}
          </Label>

          <FmsFieldButton field={fieldName} />
        </div>
      );
    }

    if (udf.ValidValuesMD && udf.ValidValuesMD.length > 0) {
      return (
        <div className="grid gap-2">
          <FieldLabel htmlFor={fieldName} text={udf.Description} />

          <Controller
            control={control}
            name={fieldName as any}
            render={({ field }) => (
              <Select
                onValueChange={field.onChange}
                value={(field.value as string) || ""}
              >
                {/* <SelectTrigger id={fieldName}> */}
                <SelectTrigger id={fieldName} className="w-full">
                  <SelectValue placeholder={`Select ${udf.Description}`} />
                </SelectTrigger>

                <SelectContent>
                  {udf.ValidValuesMD.map((vv) => (
                    <SelectItem key={vv.Value} value={vv.Value}>
                      {vv.Description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      );
    }

    if (udf.Type === "db_Date" && udf.SubType === "st_Time") {
      return (
        <div className="grid gap-2">
          <FieldLabel htmlFor={fieldName} text={udf.Description} />

          <Controller
            control={control}
            name={fieldName as any}
            render={({ field }) => (
              <Input
                id={fieldName}
                type="time"
                value={toTimeInputValue(field.value)}
                onChange={(e) => field.onChange(e.target.value)}
              />
            )}
          />
        </div>
      );
    }

    if (udf.Type === "db_Date") {
      return (
        <div className="grid gap-2">
          <FieldLabel htmlFor={fieldName} text={udf.Description} />

          <Controller
            control={control}
            name={fieldName as any}
            render={({ field }) => (
              <Input
                id={fieldName}
                type="date"
                value={toDateInputValue(field.value)}
                onChange={(e) => field.onChange(e.target.value)}
              />
            )}
          />
        </div>
      );
    }

    if (udf.Type === "db_Memo") {
      return (
        <div className="grid gap-2">
          <FieldLabel htmlFor={fieldName} text={udf.Description} />

          <Textarea
            id={fieldName}
            {...register(fieldName as any)}
            onKeyDown={fmsKeyDown(fieldName, triggerFMS)}
            placeholder={`Enter ${udf.Description}`}
            className="min-h-[100px]"
          />
        </div>
      );
    }

    const isNumeric =
      udf.Type === "db_Numeric" || udf.Type === "db_Float";

    return (
      <div className="grid gap-2">
        <FieldLabel htmlFor={fieldName} text={udf.Description} />

        <Input
          id={fieldName}
          type={isNumeric ? "number" : "text"}
          {...register(fieldName as any)}
          onKeyDown={fmsKeyDown(fieldName, triggerFMS)}
          placeholder={`Enter ${udf.Description}`}
        />
      </div>
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setFieldSearch("");
      }}
    >
      <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto p-0 flex flex-col">

        <SheetHeader className="p-6 border-b">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Settings2 className="w-5 h-5 text-primary" />
            </div>

            <div>
              <SheetTitle className="text-xl">UDF Fields</SheetTitle>

              <SheetDescription>
                Manage document user-defined fields.
              </SheetDescription>
            </div>
          </div>

          {definitions && definitions.length > 0 && (
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={fieldSearch}
                onChange={(e) => setFieldSearch(e.target.value)}
                placeholder="Search field by name..."
                className="h-9 pl-8"
              />
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isLoading && (!definitions || definitions.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />

              <p className="text-sm text-muted-foreground animate-pulse">
                Fetching field definitions...
              </p>
            </div>
          ) : (
            <div className="grid gap-6">

              {definitions && definitions.length > 0 && visibleDefinitions?.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 gap-2 text-center">
                  <Search className="w-8 h-8 text-muted-foreground" />
                  <p className="font-medium">No fields match &quot;{fieldSearch}&quot;</p>
                </div>
              ) : definitions && definitions.length > 0 ? (
                visibleDefinitions!.map((udf) => {
                  const fieldKey = `U_${udf.Name}`;

                  const alreadyPlaced = isUicEditMode
                    ? !!uicFields[fieldKey]
                    : hasFieldPosition(fieldKey);

                  if (alreadyPlaced) return null;

                  return (
                    <div
                      key={udf.FieldID}
                      className="py-2 space-y-2"
                    >
                      {renderField(udf)}

                      {isUicEditMode && (
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs flex-1"
                            onClick={() =>
                              addUicField(fieldKey, udf.Description, "Header")
                            }
                          >
                            <Plus className="h-3 w-3 mr-1" />
                            Add to Header
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs flex-1"
                            onClick={() =>
                              addUicField(fieldKey, udf.Description, "Footer")
                            }
                          >
                            <Plus className="h-3 w-3 mr-1" />
                            Add to Footer
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed rounded-2xl gap-4">
                  <div className="p-4 bg-muted rounded-full">
                    <Settings2 className="w-8 h-8 text-muted-foreground" />
                  </div>

                  <div className="text-center">
                    <p className="font-medium">
                      No UDFs defined for this document
                    </p>

                    <p className="text-sm text-muted-foreground">
                      User defined fields will appear here once loaded.
                    </p>
                  </div>
                </div>
              )}

              {isLoading && definitions && definitions.length > 0 && (
                <div className="flex justify-center py-2">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              )}

            </div>
          )}
        </div>

        <SheetFooter className="p-6 border-t bg-muted/50">
          <SheetClose asChild>
            <Button type="button" className="w-full">
              Done
            </Button>
          </SheetClose>
        </SheetFooter>

      </SheetContent>
    </Sheet>
  );
}
