export function pickJournalUdfs(source: object | null | undefined): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(source || {}).filter(([key]) => key.startsWith("U_"))
  );
}

export function pickJournalLineExtras(line: object | null | undefined): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(line || {}).filter(
      ([key, value]) =>
        (key.startsWith("U_") || key.startsWith("CostingCode")) &&
        value !== "" &&
        value !== null &&
        value !== undefined
    )
  );
}
