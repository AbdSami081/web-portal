export type DraftSubmitChoice = "new" | "view";

const storageKey = (docTypeKey: string) => `wp-draft-choice:${docTypeKey}`;

export function getLastDraftChoice(docTypeKey: string): DraftSubmitChoice {
  if (typeof window === "undefined") return "new";
  try {
    const stored = window.localStorage.getItem(storageKey(docTypeKey));
    return stored === "view" ? "view" : "new";
  } catch {
    return "new";
  }
}

export function setLastDraftChoice(docTypeKey: string, choice: DraftSubmitChoice): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(docTypeKey), choice);
  } catch {
    return;
  }
}
