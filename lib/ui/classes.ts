export const ui = {
  header:
    "flex h-13 shrink-0 items-center gap-2 border-b-[3px] border-b-brand-accent bg-brand-dark-soft sticky top-0 z-50",
  headerSearch:
    "pl-9 h-9 w-full bg-white/10 border-white/15 text-white focus:bg-white/15 focus:ring-blue-400/30 focus:border-blue-400/50 rounded-md transition-all placeholder:text-slate-400",
  headerIcon:
    "h-8 w-8 border-blue-400/35 bg-blue-500/20 text-slate-100 hover:bg-blue-500/40 hover:text-white hover:border-blue-400/60 transition-all disabled:opacity-40",
  headerIconActive:
    "h-8 w-8 border-blue-300 bg-blue-600 text-white shadow-sm transition-all",

  sidebarBrand:
    "flex size-8 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10 text-sm font-bold text-white",
  sidebarTitle: "font-bold text-white text-[15px] truncate",
  sidebarSubtitle: "text-[11px] text-slate-400 truncate",

  page: "flex flex-col min-h-screen bg-canvas",
  pageTitlebar:
    "flex justify-between items-center px-6 pt-2 pb-3 border-b border-slate-300 shrink-0",
  pageTitle: "text-2xl font-bold text-gray-900 flex items-center gap-2",
  pageBody: "flex flex-col min-h-0 overflow-hidden px-6 py-3 flex-1",
  actionBar:
    "border-t px-6 py-4 flex items-center justify-end bg-canvas gap-4 shrink-0",

  card: "min-w-0 rounded-lg border border-gray-300 bg-canvas p-4 shadow-sm",
  panel: "bg-canvas border border-slate-300 px-3 py-1.5 text-sm",

  tabList:
    "inline-flex h-auto w-fit items-end justify-start gap-1 rounded-none bg-transparent p-0 pl-3",
  tab:
    "relative -mb-px flex-none flex h-9 items-center gap-2 rounded-t-lg rounded-b-none border border-b-0 px-5 text-[13px] font-medium whitespace-nowrap transition-colors shadow-none " +
    "data-[state=active]:z-10 data-[state=active]:border-brand-dark-soft data-[state=active]:bg-brand-dark-soft data-[state=active]:text-white " +
    "data-[state=inactive]:border-transparent data-[state=inactive]:bg-brand-dark data-[state=inactive]:text-slate-300 data-[state=inactive]:hover:bg-brand-line",

  tableShell: "relative border rounded-t-lg min-w-0 overflow-hidden",
  tableHead:
    "sticky top-0 z-10 h-8 bg-brand-dark-soft px-3 py-1 text-left text-xs font-semibold text-white",

  addButton:
    "h-8 w-8 rounded-full bg-brand-accent hover:opacity-90 text-white transition-all hover:scale-105 active:scale-95 flex items-center justify-center border-[3px] border-white shadow-md",
  btnAccent: "border-b-[3px] border-b-brand-accent",
  selectPrimary:
    "w-[180px] h-9 bg-primary text-primary-foreground hover:bg-primary/90 border-primary focus:ring-0 disabled:bg-primary disabled:text-primary-foreground disabled:opacity-50",
} as const;
