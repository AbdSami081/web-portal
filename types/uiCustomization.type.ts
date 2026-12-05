export interface UicTemplate {
  Code: string;
  Descr: string;
  Default: string;
  Active: string;
}

export interface UicTemplateUser {
  Code: string;
  TmplCode: string;
  UserCode: string;
  UserName: string | null;
}

export interface UicFieldPosition {
  Code: string;
  TmplCode: string;
  ObjType: string;
  FieldKey: string;
  Zone: "Header" | "Footer";
  SeqNo: number;
  ColSpan: number;
  Caption: string | null;
  Visible: string;
  Mandatory: string;
  Alignment: "Left" | "Center" | "Right";
}

export interface UicAssignmentConflict {
  UserCode: string;
  UserName: string;
  ConflictingTemplateCode: string;
  ConflictingTemplateName: string;
}

export interface UicResolvedConfig {
  Source: "assigned" | "default" | "none";
  TemplateCode: string | null;
  FieldPositions: UicFieldPosition[];
}
