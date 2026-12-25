import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileSpreadsheet, FileText, FileJson, Trash2, Eye, EyeOff, X, Search, Database, Download, Pencil, Copy, ArrowUpDown, ArrowUp, ArrowDown, WrapText, History } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { MetricCard } from "@/components/ui/metric-card";
import { parseFile, formatBytes, type DatasetKind } from "@/lib/data/datasets-store";
import { listDatasets, saveDataset, deleteDataset, renameDataset, type StoredDataset } from "@/lib/data/datasets.functions";

type ColumnProfile = { column: string; filled: number; unique: number; sample: string };

function profileColumns(d: StoredDataset): ColumnProfile[] {
  return d.columns.map((c) => {
    const values = d.preview.map((r) => (r[c] ?? "").trim());
    const nonEmpty = values.filter((v) => v !== "");
    return {
      column: c,
      filled: values.length === 0 ? 0 : Math.round((nonEmpty.length / values.length) * 100),
      unique: new Set(nonEmpty).size,
      sample: nonEmpty[0] ?? "—",
    };
  });
}

const kindIcon = (k: string) =>
  k === "jsonl" || k === "json" ? FileJson : k === "markdown" ? FileText : FileSpreadsheet;

const kindColor: Record<string, string> = {
  csv: "var(--accent)", jsonl: "var(--violet)", json: "var(--violet)",
  markdown: "var(--teal)", parquet: "var(--amber)",
};

function relTime(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(ts).toISOString().slice(0, 10);
}

export type FilterMode = "contains" | "starts" | "ends" | "exact" | "excludes" | "notequal" | "notstarts" | "notends" | "regex" | "notregex" | "empty" | "notempty" | "duplicates" | "unique";

// How the row-count line describes each mode: "Showing 3 of 50 rows <phrase> “acme”".
export const FILTER_MODE_PHRASE: Record<FilterMode, string> = {
  contains: "matching",
  starts: "starting with",
  ends: "ending with",
  exact: "equal to",
  excludes: "not containing",
  notequal: "not equal to",
  notstarts: "not starting with",
  notends: "not ending with",
  regex: "matching the pattern",
  notregex: "not matching the pattern",
  empty: "with an empty value",
  notempty: "with every value filled",
  duplicates: "with duplicate values",
  unique: "with unique values",
};

// How the empty state describes each mode: "No preview rows <verb> “acme”".
export const FILTER_MODE_VERB: Record<FilterMode, string> = {
  contains: "match",
  starts: "start with",
  ends: "end with",
  exact: "equal",
  excludes: "are free of",
  notequal: "differ from",
  notstarts: "start with something other than",
  notends: "end with something other than",
  regex: "match the pattern",
  notregex: "avoid the pattern",
  empty: "have an empty value",
  notempty: "have every value filled",
  duplicates: "have duplicate values",
  unique: "have unique values",
};

function isTextlessFilter(mode: FilterMode): boolean {
  return mode === "empty" || mode === "notempty" || mode === "duplicates" || mode === "unique";
}

export function filterPatternError(query: string, mode: FilterMode): string | null {
  if ((mode !== "regex" && mode !== "notregex") || query.trim() === "") return null;
  try {
    new RegExp(query.trim());
    return null;
  } catch {
    return "Invalid pattern. Check brackets, parentheses, and escape characters.";
  }
}

function valueMatches(haystack: string, q: string, matchCase: boolean, mode: FilterMode) {
  if (mode === "regex") {
    try {
      return new RegExp(q, matchCase ? "" : "i").test(haystack);
    } catch {
      // Invalid pattern — treat as no match rather than crashing the filter.
      return false;
    }
  }
  const hay = matchCase ? haystack : haystack.toLowerCase();
  const needle = matchCase ? q : q.toLowerCase();
  if (mode === "starts") return hay.startsWith(needle);
  if (mode === "ends") return hay.endsWith(needle);
  if (mode === "exact") return hay === needle;
  return hay.includes(needle);
}

// Recent filter history: newest first, duplicates moved to the front, capped at 5.
export function updateFilterHistory(items: string[], value: string, limit = 5): string[] {
  const v = value.trim();
  if (v === "") return items;
  return [v, ...items.filter((i) => i !== v)].slice(0, limit);
}

export function withFilteredRows(
  d: StoredDataset,
  query: string,
  matchCase = false,
  filterCol: string | "all" = "all",
  mode: FilterMode = "contains",
): StoredDataset {
  const q = query.trim();
  const scopeCols = filterCol !== "all" && d.columns.includes(filterCol) ? [filterCol] : d.columns;
  if (mode === "empty") {
    return {
      ...d,
      preview: d.preview.filter((row) => scopeCols.some((c) => (row[c] ?? "").trim() === "")),
    };
  }
  if (mode === "notempty") {
    return {
      ...d,
      preview: d.preview.filter((row) => scopeCols.every((c) => (row[c] ?? "").trim() !== "")),
    };
  }
  if (mode === "duplicates" || mode === "unique") {
    // Structured keys prevent delimiter collisions between cells. Count before
    // filtering so every occurrence of a duplicate remains visible/exportable.
    const rowKey = (row: Record<string, string>) => JSON.stringify(
      scopeCols.map((c) => matchCase ? (row[c] ?? "") : (row[c] ?? "").toLowerCase()),
    );
    const counts = new Map<string, number>();
    for (const row of d.preview) {
      const key = rowKey(row);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return {
      ...d,
      preview: d.preview.filter((row) => mode === "duplicates"
        ? (counts.get(rowKey(row)) ?? 0) > 1
        : counts.get(rowKey(row)) === 1),
    };
  }
  if (q === "") return d;
  if (filterPatternError(q, mode)) return { ...d, preview: [] };
  return {
    ...d,
    // "Doesn't contain" keeps a row only when no scoped column contains the text.
    preview: d.preview.filter((row) =>
      mode === "excludes"
        ? scopeCols.every((c) => !valueMatches(row[c] ?? "", q, matchCase, "contains"))
        : mode === "notequal"
          ? scopeCols.every((c) => !valueMatches(row[c] ?? "", q, matchCase, "exact"))
          : mode === "notstarts"
            ? scopeCols.every((c) => !valueMatches(row[c] ?? "", q, matchCase, "starts"))
            : mode === "notends"
              ? scopeCols.every((c) => !valueMatches(row[c] ?? "", q, matchCase, "ends"))
              : mode === "notregex"
                ? scopeCols.every((c) => !valueMatches(row[c] ?? "", q, matchCase, "regex"))
                : scopeCols.some((c) => valueMatches(row[c] ?? "", q, matchCase, mode)),
    ),
  };
}

export function splitRegexMatches(text: string, pattern: string, matchCase = false): { text: string; match: boolean }[] {
  let re: RegExp;
  try {
    re = new RegExp(pattern, matchCase ? "g" : "gi");
  } catch {
    return [{ text, match: false }];
  }
  const out: { text: string; match: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    if (m[0] === "") continue;
    if (start > last) out.push({ text: text.slice(last, start), match: false });
    out.push({ text: m[0], match: true });
    last = start + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), match: false });
  return out.length ? out : [{ text, match: false }];
}

function highlightMatch(text: string, query: string, matchCase = false, mode: FilterMode = "contains") {
  const q = query.trim();
  if (isTextlessFilter(mode) || q === "" || text === "") return text || "—";
  const mark = (part: string, key = 0) => (
    <mark key={key} className="rounded-sm bg-[color-mix(in_srgb,var(--amber)_18%,transparent)] px-0.5 text-[var(--amber)]">{part}</mark>
  );
  if (mode === "excludes" || mode === "notequal" || mode === "notstarts" || mode === "notends" || mode === "notregex") return text;
  if (mode === "regex") {
    try {
      return splitRegexMatches(text, q, matchCase).map((seg, i) => (seg.match ? mark(seg.text, i) : seg.text));
    } catch {
      return text;
    }
  }
  if (mode === "exact") return valueMatches(text, q, matchCase, mode) ? mark(text) : text;
  if (mode === "starts") {
    if (!valueMatches(text, q, matchCase, mode)) return text;
    return <>{mark(text.slice(0, q.length))}{text.slice(q.length)}</>;
  }
  if (mode === "ends") {
    if (!valueMatches(text, q, matchCase, mode)) return text;
    return <>{text.slice(0, text.length - q.length)}{mark(text.slice(-q.length))}</>;
  }
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, matchCase ? "g" : "gi"));
  const isMatch = (part: string) => (matchCase ? part === q : part.toLowerCase() === q.toLowerCase());
  return parts.map((part, i) => (isMatch(part) ? mark(part, i) : part));
}

function sortRows(rows: Record<string, string>[], col: string, dir: "asc" | "desc") {
  return [...rows].sort((a, b) => {
    const av = a[col] ?? "";
    const bv = b[col] ?? "";
    const an = Number(av);
    const bn = Number(bv);
    const cmp = av !== "" && bv !== "" && !Number.isNaN(an) && !Number.isNaN(bn)
      ? an - bn
      : av.localeCompare(bv);
    return dir === "asc" ? cmp : -cmp;
  });
}

function exportPreviewCsv(d: StoredDataset) {
  if (d.preview.length === 0) {
    toast.error("No rows match the current filter");
    return;
  }
  const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const header = d.columns.map(escape).join(",");
  const body = d.preview.map((row) => d.columns.map((c) => escape(row[c] ?? "")).join(","));
  const blob = new Blob([[header, ...body].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${d.name.replace(/\.[^.]+$/, "")}-preview.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${d.preview.length} preview rows`);
}

function exportPreviewJson(d: StoredDataset) {
  if (d.preview.length === 0) {
    toast.error("No rows match the current filter");
    return;
  }
  const payload = {
    name: d.name,
    kind: d.kind,
    rows: d.rows,
    columns: d.columns,
    truncated: d.truncated,
    data: d.preview,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${d.name.replace(/\.[^.]+$/, "")}-preview.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${d.preview.length} preview rows as JSON`);
}

function copyPreviewMarkdown(d: StoredDataset) {
  if (d.preview.length === 0) {
    toast.error("No rows match the current filter");
    return;
  }
  const cell = (v: string) => v.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const header = `| ${d.columns.map(cell).join(" | ")} |`;
  const sep = `| ${d.columns.map(() => "---").join(" | ")} |`;
  const body = d.preview.map((row) => `| ${d.columns.map((c) => cell(row[c] ?? "")).join(" | ")} |`);
  navigator.clipboard.writeText([header, sep, ...body].join("\n")).then(
    () => toast.success(`Copied ${d.preview.length} preview rows as a Markdown table`),
    () => toast.error("Could not copy to clipboard"),
  );
}

function copyPreviewCsv(d: StoredDataset) {
  if (d.preview.length === 0) {
    toast.error("No rows match the current filter");
    return;
  }
  const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const header = d.columns.map(escape).join(",");
  const body = d.preview.map((row) => d.columns.map((c) => escape(row[c] ?? "")).join(","));
  navigator.clipboard.writeText([header, ...body].join("\n")).then(
    () => toast.success(`Copied ${d.preview.length} preview rows as CSV`),
    () => toast.error("Could not copy to clipboard"),
  );
}

function DatasetsView() {
  const queryClient = useQueryClient();
  const fetchDatasets = useServerFn(listDatasets);
  const persistDataset = useServerFn(saveDataset);
  const removeDataset = useServerFn(deleteDataset);
  const renameDatasetFn = useServerFn(renameDataset);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<StoredDataset | null>(null);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<DatasetKind | "all">("all");
  const [sortBy, setSortBy] = useState<"newest" | "name" | "rows" | "size">("newest");
  const [rowQuery, setRowQuery] = useState("");
  const [filterCol, setFilterCol] = useState<string | "all">("all");
  const [matchCase, setMatchCase] = useState(false);
  const [filterMode, setFilterMode] = useState<FilterMode>("contains");
  const patternError = filterPatternError(rowQuery, filterMode);
  const [recentFilters, setRecentFilters] = useState<string[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [wrapText, setWrapText] = useState(false);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  const [colOrder, setColOrder] = useState<string[]>([]);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState<Set<Record<string, string>>>(new Set());
  const lastAnchorRef = useRef<number | null>(null);
  const shiftClickRef = useRef(false);
  const rowFilterRef = useRef<HTMLInputElement>(null);

  const viewRows = (d: StoredDataset): StoredDataset => {
    const f = withFilteredRows(d, rowQuery, matchCase, filterCol, filterMode);
    if (sortCol === null) return f;
    return { ...f, preview: sortRows(f.preview, sortCol, sortDir) };
  };

  const persistHiddenCols = (datasetId: string, next: Set<string>) => {
    try {
      localStorage.setItem(`harness:preview:hidden-cols:${datasetId}`, JSON.stringify([...next]));
    } catch {
      // Storage unavailable (private mode, quota) — visibility simply won't persist.
    }
  };

  const persistColOrder = (datasetId: string, next: string[]) => {
    try {
      localStorage.setItem(`harness:preview:col-order:${datasetId}`, JSON.stringify(next));
    } catch {
      // Storage unavailable — ordering simply won't persist.
    }
  };

  const persistViewFilter = (datasetId: string, q: string) => {
    try {
      localStorage.setItem(`harness:preview:filter:${datasetId}`, JSON.stringify(q));
    } catch {
      // Storage unavailable — the filter simply won't persist.
    }
  };

  const persistViewFilterCol = (datasetId: string, col: string) => {
    try {
      localStorage.setItem(`harness:preview:filter-col:${datasetId}`, JSON.stringify(col));
    } catch {
      // Storage unavailable — the filter scope simply won't persist.
    }
  };

  const persistFilterMode = (datasetId: string, mode: FilterMode) => {
    try {
      localStorage.setItem(`harness:preview:filter-mode:${datasetId}`, JSON.stringify(mode));
    } catch {
      // Storage unavailable — the match mode simply won't persist.
    }
  };

  const persistFilterHistory = (datasetId: string, items: string[]) => {
    try {
      localStorage.setItem(`harness:preview:filter-history:${datasetId}`, JSON.stringify(items));
    } catch {
      // Storage unavailable — the filter history simply won't persist.
    }
  };

  // Record a filter text in this dataset's recent history (newest first, capped).
  const recordFilter = (value: string) => {
    if (!preview) return;
    const next = updateFilterHistory(recentFilters, value);
    if (next === recentFilters) return;
    setRecentFilters(next);
    persistFilterHistory(preview.id, next);
  };

  const persistViewSort = (datasetId: string, col: string | null, dir: "asc" | "desc") => {
    try {
      localStorage.setItem(`harness:preview:sort:${datasetId}`, JSON.stringify({ col, dir }));
    } catch {
      // Storage unavailable — sorting simply won't persist.
    }
  };

  const persistWrapText = (datasetId: string, on: boolean) => {
    try {
      localStorage.setItem(`harness:preview:wrap:${datasetId}`, JSON.stringify(on));
    } catch {
      // Storage unavailable — wrapping simply won't persist.
    }
  };

  const persistMatchCase = (datasetId: string, on: boolean) => {
    try {
      localStorage.setItem(`harness:preview:match-case:${datasetId}`, JSON.stringify(on));
    } catch {
      // Storage unavailable — the case-sensitivity preference simply won't persist.
    }
  };

  // Full column list in the chosen display order: remembered order first, then any
  // columns not yet ordered appended in their natural dataset order.
  const orderedCols = useMemo(() => {
    if (!preview) return [];
    const known = new Set(preview.columns);
    const ordered = colOrder.filter((c) => known.has(c));
    const rest = preview.columns.filter((c) => !colOrder.includes(c));
    return [...ordered, ...rest];
  }, [preview, colOrder]);

  const moveColumn = (col: string, dir: -1 | 1) => {
    if (!preview) return;
    const from = orderedCols.indexOf(col);
    const to = from + dir;
    if (from < 0 || to < 0 || to >= orderedCols.length) return;
    const next = [...orderedCols];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setColOrder(next);
    persistColOrder(preview.id, next);
  };

  // Restore the dataset's natural column order and show every column, clearing
  // both remembered preferences for this dataset.
  const resetColumnLayout = () => {
    if (!preview) return;
    setHiddenCols(new Set());
    setColOrder([]);
    try {
      localStorage.removeItem(`harness:preview:hidden-cols:${preview.id}`);
      localStorage.removeItem(`harness:preview:col-order:${preview.id}`);
    } catch {
      // Storage unavailable — nothing to clear.
    }
    toast.success("Column layout reset");
  };

  useEffect(() => {
    // Restore this dataset's remembered filter, sort order and hidden columns;
    // unknown or stale names are dropped.
    let restoredQuery = "";
    let restoredFilterCol = "all";
    let restoredSortCol: string | null = null;
    let restoredSortDir: "asc" | "desc" = "asc";
    let restored = new Set<string>();
    let restoredOrder: string[] = [];
    let restoredWrap = false;
    let restoredMatchCase = false;
    let restoredFilterMode: FilterMode = "contains";
    let restoredHistory: string[] = [];
    if (preview) {
      try {
        const rawWrap = localStorage.getItem(`harness:preview:wrap:${preview.id}`);
        if (rawWrap) {
          const parsedWrap: unknown = JSON.parse(rawWrap);
          if (typeof parsedWrap === "boolean") restoredWrap = parsedWrap;
        }
      } catch {
        // Corrupt value — fall back to truncating long cell values.
      }
      try {
        const rawMatchCase = localStorage.getItem(`harness:preview:match-case:${preview.id}`);
        if (rawMatchCase) {
          const parsedMatchCase: unknown = JSON.parse(rawMatchCase);
          if (typeof parsedMatchCase === "boolean") restoredMatchCase = parsedMatchCase;
        }
      } catch {
        // Corrupt value — fall back to case-insensitive matching.
      }
      try {
        const rawFilterMode = localStorage.getItem(`harness:preview:filter-mode:${preview.id}`);
        if (rawFilterMode) {
          const parsedFilterMode: unknown = JSON.parse(rawFilterMode);
          if (parsedFilterMode === "contains" || parsedFilterMode === "starts" || parsedFilterMode === "ends" || parsedFilterMode === "exact" || parsedFilterMode === "excludes" || parsedFilterMode === "notequal" || parsedFilterMode === "notstarts" || parsedFilterMode === "notends" || parsedFilterMode === "regex" || parsedFilterMode === "notregex" || parsedFilterMode === "empty" || parsedFilterMode === "notempty" || parsedFilterMode === "duplicates" || parsedFilterMode === "unique") {
            restoredFilterMode = parsedFilterMode;
          }
        }
      } catch {
        // Corrupt value — fall back to matching anywhere in the value.
      }
      try {
        const rawHistory = localStorage.getItem(`harness:preview:filter-history:${preview.id}`);
        if (rawHistory) {
          const parsedHistory: unknown = JSON.parse(rawHistory);
          if (Array.isArray(parsedHistory)) {
            restoredHistory = parsedHistory.filter((h): h is string => typeof h === "string" && h.trim() !== "").slice(0, 5);
          }
        }
      } catch {
        // Corrupt value — fall back to an empty history.
      }
      try {
        const rawFilter = localStorage.getItem(`harness:preview:filter:${preview.id}`);
        if (rawFilter) {
          const parsedFilter: unknown = JSON.parse(rawFilter);
          if (typeof parsedFilter === "string") restoredQuery = parsedFilter;
        }
      } catch {
        // Corrupt value — fall back to no filter.
      }
      try {
        const rawFilterCol = localStorage.getItem(`harness:preview:filter-col:${preview.id}`);
        if (rawFilterCol) {
          const parsedFilterCol: unknown = JSON.parse(rawFilterCol);
          if (parsedFilterCol === "all") restoredFilterCol = "all";
          else if (typeof parsedFilterCol === "string" && preview.columns.includes(parsedFilterCol)) restoredFilterCol = parsedFilterCol;
        }
      } catch {
        // Corrupt value — fall back to filtering every column.
      }
      try {
        const rawSort = localStorage.getItem(`harness:preview:sort:${preview.id}`);
        if (rawSort) {
          const parsedSort: unknown = JSON.parse(rawSort);
          if (typeof parsedSort === "object" && parsedSort !== null) {
            const s = parsedSort as { col?: unknown; dir?: unknown };
            if (typeof s.col === "string" && preview.columns.includes(s.col)) restoredSortCol = s.col;
            if (s.dir === "asc" || s.dir === "desc") restoredSortDir = s.dir;
          }
        }
      } catch {
        // Corrupt value — fall back to the dataset's natural order.
      }
      try {
        const raw = localStorage.getItem(`harness:preview:hidden-cols:${preview.id}`);
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            restored = new Set(parsed.filter((c): c is string => typeof c === "string" && preview.columns.includes(c)));
          }
        }
      } catch {
        // Corrupt value — fall back to all columns visible.
      }
      try {
        const rawOrder = localStorage.getItem(`harness:preview:col-order:${preview.id}`);
        if (rawOrder) {
          const parsedOrder: unknown = JSON.parse(rawOrder);
          if (Array.isArray(parsedOrder)) {
            const seen = new Set<string>();
            restoredOrder = parsedOrder.filter((c): c is string => {
              if (typeof c !== "string" || !preview.columns.includes(c) || seen.has(c)) return false;
              seen.add(c);
              return true;
            });
          }
        }
      } catch {
        // Corrupt value — fall back to the dataset's natural column order.
      }
    }
    setRowQuery(restoredQuery);
    setFilterCol(restoredFilterCol);
    setSortCol(restoredSortCol);
    setSortDir(restoredSortDir);
    setWrapText(restoredWrap);
    setMatchCase(restoredMatchCase);
    setFilterMode(restoredFilterMode);
    setRecentFilters(restoredHistory);
    setHiddenCols(restored);
    setColOrder(restoredOrder);
    setColumnsOpen(false);
    setHistoryOpen(false);
    setSelectedRows(new Set());
    lastAnchorRef.current = null;
  }, [preview?.id, preview]);

  // Hoisted so the keyboard-shortcut effect and the preview table share one definition.
  const visiblePreviewRows = useMemo(() => {
    if (!preview) return [];
    const filteredRows = withFilteredRows(preview, rowQuery, matchCase, filterCol, filterMode).preview;
    return sortCol === null ? filteredRows : sortRows(filteredRows, sortCol, sortDir);
  }, [preview, rowQuery, filterCol, matchCase, filterMode, sortCol, sortDir]);

  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreview(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target?.isContentEditable ?? false);
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !inEditable) {
        e.preventDefault();
        rowFilterRef.current?.focus();
        rowFilterRef.current?.select();
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if (inEditable) return;
      if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedRows(e.shiftKey ? new Set() : new Set(visiblePreviewRows));
        lastAnchorRef.current = null;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview, visiblePreviewRows]);

  const { data: rows } = useQuery({
    queryKey: ["datasets"],
    queryFn: () => fetchDatasets(),
  });
  const datasets = useMemo(() => rows ?? [], [rows]);

  const uploadMutation = useMutation({
    mutationFn: (input: { name: string; kind: string; rows: number; columns: string[]; sizeBytes: number; preview: Record<string, string>[]; truncated: boolean }) =>
      persistDataset({ data: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["datasets"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => removeDataset({ data: { id } }),
    onSuccess: (_result, id) => {
      queryClient.invalidateQueries({ queryKey: ["datasets"] });
      if (preview?.id === id) setPreview(null);
      const name = datasets.find((d) => d.id === id)?.name;
      toast.success(name ? `Deleted ${name}` : "Dataset deleted");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const renameMutation = useMutation({
    mutationFn: (input: { id: string; name: string }) => renameDatasetFn({ data: input }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["datasets"] });
      setPreview((p) => (p && p.id === updated.id ? updated : p));
      toast.success(`Renamed to ${updated.name}`);
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const busy = uploadMutation.isPending;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = datasets.filter((d) =>
      (kindFilter === "all" || d.kind === kindFilter) &&
      (q === "" ||
        d.name.toLowerCase().includes(q) ||
        d.columns.some((c) => c.toLowerCase().includes(q)))
    );
    const sorted = [...list];
    if (sortBy === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === "rows") sorted.sort((a, b) => b.rows - a.rows);
    else if (sortBy === "size") sorted.sort((a, b) => b.sizeBytes - a.sizeBytes);
    else sorted.sort((a, b) => b.createdAt - a.createdAt);
    return sorted;
  }, [datasets, kindFilter, query, sortBy]);

  const totals = useMemo(() => ({
    files: datasets.length,
    rows: datasets.reduce((s, d) => s + d.rows, 0),
    bytes: datasets.reduce((s, d) => s + d.sizeBytes, 0),
    uploads: datasets.filter((d) => d.source === "upload").length,
  }), [datasets]);

  const handleFiles = async (files: FileList | File[]) => {
    let ok = 0;
    for (const file of Array.from(files)) {
      try {
        const parsed = await parseFile(file);
        await uploadMutation.mutateAsync(parsed);
        ok++;
        toast.success(`Uploaded ${parsed.name}`, { description: `${parsed.rows.toLocaleString()} rows · ${formatBytes(parsed.sizeBytes)}` });
      } catch (err) {
        toast.error(`Failed to parse ${file.name}`, { description: err instanceof Error ? err.message : "unknown error" });
      }
    }
    if (ok === 0 && files.length > 0) toast.error("No files could be added");
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
  };

  const onDelete = (d: StoredDataset) => {
    if (!confirm(`Delete "${d.name}"?`)) return;
    deleteMutation.mutate(d.id);
  };

  const onRename = (d: StoredDataset) => {
    const next = prompt("Rename dataset", d.name);
    if (next === null) return;
    const trimmed = next.trim();
    if (trimmed === "" || trimmed === d.name) return;
    renameMutation.mutate({ id: d.id, name: trimmed });
  };

  const kinds: (DatasetKind | "all")[] = ["all", "csv", "jsonl", "json", "markdown", "parquet"];

  return (
    <>
      <PageHeader
        title="Datasets"
        subtitle="Upload, preview, and manage training, eval, and red-team corpora"
        actions={
          <>
            <input
              ref={inputRef} type="file" multiple hidden
              accept=".csv,.json,.jsonl,.ndjson,.md,.markdown,.parquet"
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
            />
            <button
              onClick={() => inputRef.current?.click()} disabled={busy}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[var(--accent)] text-[var(--bg-base)] text-[13px] font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" /> {busy ? "Uploading…" : "Upload"}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard index={0} label="Datasets" value={totals.files} trend={0} series={[totals.files]} />
        <MetricCard index={1} label="Total rows" value={totals.rows} display={(v) => Math.round(v).toLocaleString()} trend={0} series={[totals.rows]} />
        <MetricCard index={2} label="Total size" value={totals.bytes} display={(v) => formatBytes(v)} trend={0} series={[totals.bytes]} />
        <MetricCard index={3} label="Your uploads" value={totals.uploads} trend={totals.uploads > 0 ? totals.uploads : 0} series={[totals.uploads]} />
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`mt-8 rounded-[10px] border border-dashed p-8 text-center transition-colors ${
          dragOver ? "border-[var(--accent)] bg-[var(--accent-muted)]" : "border-[var(--border-default)] bg-[var(--bg-surface)]"
        }`}
      >
        <div className="grid h-10 w-10 place-items-center mx-auto rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
          <Upload className="h-4 w-4" />
        </div>
        <div className="mt-3 text-[13px] text-[var(--text-primary)]">Drop CSV, JSON, JSONL, or Markdown files here</div>
        <div className="mt-1 text-[11px] text-[var(--text-muted)]">Parsed locally — first {50} rows kept as preview. Max 2 MB parsed inline.</div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-[380px]">
          <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search datasets…"
            className="w-full h-9 pl-8 pr-3 rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] text-[13px] outline-none focus:border-[var(--accent-border)]"
          />
        </div>
        <div className="flex items-center gap-1">
          {kinds.map((k) => (
            <button key={k} onClick={() => setKindFilter(k)}
              className={`h-7 px-2.5 rounded-md text-[11px] font-mono-tabular capitalize transition-colors ${
                kindFilter === k
                  ? "bg-[var(--accent)] text-[var(--bg-base)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}>{k}</button>
          ))}
        </div>
        <select
          aria-label="Sort datasets"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="h-8 px-2 rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] text-[12px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent-border)]"
        >
          <option value="newest">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="rows">Most rows</option>
          <option value="size">Largest size</option>
        </select>
      </div>

      <div className="mt-4 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="grid grid-cols-[1fr_100px_120px_110px_130px_88px] gap-4 px-5 py-2.5 text-[11px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--bg-elevated)]/60 border-b border-[var(--border-subtle)]">
          <span>Name</span><span>Type</span><span className="text-right">Rows</span><span className="text-right">Size</span><span className="text-right">Added</span><span className="text-right">Actions</span>
        </div>
        {filtered.length === 0 ? (
          <div className="px-5 py-12 text-center text-[13px] text-[var(--text-muted)]">
            <Database className="h-5 w-5 mx-auto mb-2 opacity-60" />
            No datasets match your filters.
          </div>
        ) : filtered.map((d, i) => {
          const Icon = kindIcon(d.kind);
          const color = kindColor[d.kind];
          return (
            <motion.div
              key={d.id}
              initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
              className="grid grid-cols-[1fr_100px_120px_110px_130px_88px] gap-4 px-5 py-3 border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-elevated)]/50 group"
            >
              <button className="flex items-center gap-2.5 text-left min-w-0" onClick={() => setPreview(d)}>
                <div className="grid h-7 w-7 place-items-center rounded-md shrink-0"
                  style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[13px] truncate">{d.name}</div>
                  {d.source === "upload" && (
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {d.columns.length > 0 ? `${d.columns.length} cols` : "metadata only"}
                    </div>
                  )}
                </div>
              </button>
              <span className="text-[11px] px-1.5 py-0.5 rounded-sm bg-[var(--accent-muted)] text-[var(--text-accent)] self-center w-fit uppercase font-mono-tabular">{d.kind}</span>
              <span className="font-mono-tabular text-[12px] text-right self-center">{d.rows.toLocaleString()}</span>
              <span className="font-mono-tabular text-[12px] text-right self-center text-[var(--text-secondary)]">{formatBytes(d.sizeBytes)}</span>
              <span className="font-mono-tabular text-[12px] text-right self-center text-[var(--text-muted)]">{relTime(d.createdAt)}</span>
              <div className="flex items-center justify-end gap-1 self-center opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => setPreview(d)} aria-label="Preview"
                  className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]">
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => onRename(d)} aria-label="Rename"
                  className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => onDelete(d)} aria-label="Delete"
                  className="p-1.5 rounded text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {preview && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPreview(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.32, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[85vh] rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[14px] truncate">{preview.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular mt-0.5">
                    {preview.rows.toLocaleString()} rows · {formatBytes(preview.sizeBytes)} · {preview.kind}
                    {preview.truncated && preview.preview.length > 0 && ` · preview of first ${preview.preview.length}`}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {preview.preview.length > 0 && (
                    <>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(orderedCols.join(", ")).then(
                            () => toast.success(`Copied ${orderedCols.length} column names`),
                            () => toast.error("Could not copy to clipboard"),
                          );
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy columns
                      </button>
                      <button
                        onClick={() => {
                          const filtered = viewRows(preview);
                          if (filtered.preview.length === 0) {
                            toast.error("No rows match the current filter");
                            return;
                          }
                          navigator.clipboard.writeText(JSON.stringify(filtered.preview, null, 2)).then(
                            () => toast.success(`Copied ${filtered.preview.length} preview rows as JSON`),
                            () => toast.error("Could not copy to clipboard"),
                          );
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy rows
                      </button>
                      <button
                        onClick={() => copyPreviewMarkdown(viewRows(preview))}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy as Markdown
                      </button>
                      <button
                        onClick={() => copyPreviewCsv(viewRows(preview))}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy as CSV
                      </button>
                      <button
                        onClick={() => exportPreviewCsv(viewRows(preview))}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <Download className="h-3.5 w-3.5" /> Export CSV
                      </button>
                      <button
                        onClick={() => exportPreviewJson(viewRows(preview))}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <FileJson className="h-3.5 w-3.5" /> Export JSON
                      </button>
                    </>
                  )}
                  <button onClick={() => setPreview(null)} className="p-1.5 rounded hover:bg-[var(--bg-elevated)]">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-4">
                {preview.preview.length === 0 ? (
                  <div className="text-center py-16 text-[13px] text-[var(--text-muted)]">
                    {preview.kind === "parquet" ? "Parquet is stored as metadata only." : "No preview rows available."}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <SectionHeader title={hiddenCols.size > 0 ? `Preview · ${preview.columns.length - hiddenCols.size}/${preview.columns.length} columns` : `Preview · ${preview.columns.length} columns`} />
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                      <input
                        ref={rowFilterRef}
                        value={rowQuery}
                        onChange={(e) => { setRowQuery(e.target.value); persistViewFilter(preview.id, e.target.value); }}
                        onBlur={() => recordFilter(rowQuery)}
                        onKeyDown={(e) => { if (e.key === "Enter") recordFilter(rowQuery); }}
                        aria-label="Filter preview rows"
                        aria-invalid={patternError !== null}
                        aria-describedby={patternError ? "filter-pattern-error" : undefined}
                        disabled={isTextlessFilter(filterMode)}
                        placeholder={isTextlessFilter(filterMode) ? "No text needed for this filter" : "Filter rows… (press /)"}
                        className="h-8 w-[200px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-8 pr-2.5 text-[12px] outline-none focus:border-[var(--accent)] disabled:opacity-60"
                      />
                      {patternError && (
                        <p id="filter-pattern-error" role="alert" className="mt-1 max-w-[200px] text-xs text-destructive">
                          {patternError}
                        </p>
                      )}
                    </div>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setHistoryOpen((o) => !o)}
                        aria-expanded={historyOpen}
                        aria-haspopup="true"
                        title="Re-apply a recent filter"
                        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-[12px] ${
                          historyOpen
                            ? "border-[var(--accent)] text-[var(--text-accent)]"
                            : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <History className="h-3.5 w-3.5" /> Recent
                      </button>
                      {historyOpen && (
                        <>
                          <div className="fixed inset-0 z-20" aria-hidden="true" onPointerDown={(e) => { e.stopPropagation(); setHistoryOpen(false); }} onClick={(e) => e.stopPropagation()} />
                          <div className="absolute left-0 top-10 z-30 w-64 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 shadow-lg">
                            <div className="flex items-center justify-between px-1 pb-1.5">
                              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Recent filters</span>
                              {recentFilters.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRecentFilters([]);
                                    try {
                                      localStorage.removeItem(`harness:preview:filter-history:${preview.id}`);
                                    } catch {
                                      // Storage unavailable — nothing to clear.
                                    }
                                  }}
                                  className="text-[11px] text-[var(--text-accent)] hover:underline"
                                >
                                  Clear history
                                </button>
                              )}
                            </div>
                            {recentFilters.length === 0 ? (
                              <div className="px-1.5 py-2 text-[12px] text-[var(--text-muted)]">
                                No recent filters yet. Type a filter and press Enter to save it here.
                              </div>
                            ) : (
                              <div className="max-h-56 overflow-auto">
                                {recentFilters.map((h) => (
                                  <button
                                    key={h}
                                    type="button"
                                    onClick={() => { setRowQuery(h); persistViewFilter(preview.id, h); recordFilter(h); setHistoryOpen(false); }}
                                    title={`Filter rows by “${h}”`}
                                    className="block w-full truncate rounded px-1.5 py-1 text-left text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]"
                                  >
                                    {h}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    <select
                      value={filterCol}
                      onChange={(e) => { const next = e.target.value; setFilterCol(next); persistViewFilterCol(preview.id, next); }}
                      aria-label="Filter scope"
                      title={filterCol === "all" ? "Search every column" : `Search only the “${filterCol}” column`}
                      className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[12px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent)]"
                    >
                      <option value="all">All columns</option>
                      {preview.columns.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <select
                      value={filterMode}
                      onChange={(e) => { const next = e.target.value as FilterMode; setFilterMode(next); persistFilterMode(preview.id, next); }}
                      aria-label="Filter match mode"
                      title={
                        filterMode === "empty"
                          ? "Keep rows with a blank, whitespace-only, or missing value; no filter text is needed"
                          : filterMode === "notempty"
                            ? "Keep rows where every cell has a value; no filter text is needed"
                          : filterMode === "duplicates"
                            ? "Keep every occurrence of repeated values in the preview; column scope and case sensitivity apply"
                          : filterMode === "unique"
                            ? "Keep values occurring exactly once in the preview; column scope and case sensitivity apply"
                          : filterMode === "contains"
                          ? "Match the filter text anywhere inside a cell value"
                          : filterMode === "starts"
                            ? "Match only cell values that begin with the filter text"
                            : filterMode === "ends"
                              ? "Match only cell values that end with the filter text"
                            : filterMode === "notequal"
                              ? "Keep only rows where no cell equals the filter text"
                            : filterMode === "notstarts"
                              ? "Keep only rows where no cell begins with the filter text"
                            : filterMode === "notends"
                              ? "Keep only rows where no cell ends with the filter text"
                            : filterMode === "regex"
                              ? "Match cell values against a regular expression pattern"
                            : filterMode === "notregex"
                              ? "Keep only rows where no cell matches the regular expression pattern"
                            : filterMode === "excludes"
                              ? "Keep only rows where no cell contains the filter text"
                            : "Match only cell values identical to the filter text"
                      }
                      className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-[12px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent)]"
                    >
                      <option value="contains">Contains</option>
                      <option value="starts">Starts with</option>
                      <option value="ends">Ends with</option>
                      <option value="exact">Exact match</option>
                      <option value="excludes">Doesn&apos;t contain</option>
                      <option value="notequal">Doesn&apos;t equal</option>
                      <option value="notstarts">Doesn&apos;t start with</option>
                      <option value="notends">Doesn&apos;t end with</option>
                      <option value="regex">Matches pattern</option>
                      <option value="notregex">Doesn&apos;t match pattern</option>
                      <option value="empty">Is empty</option>
                      <option value="notempty">Is not empty</option>
                      <option value="duplicates">Duplicate rows</option>
                      <option value="unique">Unique rows</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => { const next = !matchCase; setMatchCase(next); persistMatchCase(preview.id, next); }}
                      aria-pressed={matchCase}
                      title={matchCase ? "Match uppercase and lowercase exactly (currently case-sensitive)" : "Ignore uppercase and lowercase when matching (currently case-insensitive)"}
                      className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-[12px] font-mono ${
                        matchCase
                          ? "border-[var(--accent)] text-[var(--text-accent)]"
                          : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      Aa
                    </button>
                    <button
                      type="button"
                      onClick={() => { const next = !wrapText; setWrapText(next); persistWrapText(preview.id, next); }}
                      aria-pressed={wrapText}
                      title={wrapText ? "Truncate long cell values" : "Wrap long cell values"}
                      className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-[12px] ${
                        wrapText
                          ? "border-[var(--accent)] text-[var(--text-accent)]"
                          : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <WrapText className="h-3.5 w-3.5" /> Wrap text
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setColumnsOpen((o) => !o)}
                        aria-expanded={columnsOpen}
                        aria-haspopup="true"
                        title="Show or hide columns in the preview table"
                        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-[12px] ${
                          columnsOpen || hiddenCols.size > 0
                            ? "border-[var(--accent)] text-[var(--text-accent)]"
                            : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <EyeOff className="h-3.5 w-3.5" /> Columns{hiddenCols.size > 0 ? ` (${hiddenCols.size} hidden)` : ""}
                      </button>
                      {columnsOpen && (
                        <>
                          <div className="fixed inset-0 z-20" aria-hidden="true" onPointerDown={(e) => { e.stopPropagation(); setColumnsOpen(false); }} onClick={(e) => e.stopPropagation()} />
                          <div className="absolute right-0 top-10 z-30 w-64 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 shadow-lg">
                          <div className="flex items-center justify-between px-1 pb-1.5">
                            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Visible columns</span>
                            <button
                              type="button"
                              onClick={() => { setHiddenCols(new Set()); persistHiddenCols(preview.id, new Set()); }}
                              className="text-[11px] text-[var(--text-accent)] hover:underline"
                            >
                              Show all
                            </button>
                          </div>
                          <div className="max-h-56 overflow-auto">
                            {orderedCols.map((c, i) => (
                              <div key={c} className="flex items-center gap-1 rounded px-1.5 py-1 text-[12px] hover:bg-[var(--bg-elevated)]/60">
                                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={!hiddenCols.has(c)}
                                    aria-label={`Show column ${c}`}
                                    title={hiddenCols.has(c) && hiddenCols.size >= preview.columns.length ? "At least one column stays visible" : undefined}
                                    onChange={() => {
                                      if (hiddenCols.has(c)) {
                                        const next = new Set(hiddenCols);
                                        next.delete(c);
                                        setHiddenCols(next);
                                        persistHiddenCols(preview.id, next);
                                      } else {
                                        if (preview.columns.length - hiddenCols.size <= 1) {
                                          toast.error("At least one column must stay visible");
                                          return;
                                        }
                                        const next = new Set(hiddenCols);
                                        next.add(c);
                                        setHiddenCols(next);
                                        persistHiddenCols(preview.id, next);
                                      }
                                    }}
                                    className="h-3.5 w-3.5 cursor-pointer accent-[var(--accent)]"
                                  />
                                  <span className="truncate font-mono-tabular">{c}</span>
                                </label>
                                <div className="flex items-center">
                                  <button
                                    type="button"
                                    aria-label={`Move column ${c} earlier`}
                                    disabled={i === 0}
                                    title={i === 0 ? "Already first" : "Move earlier"}
                                    onClick={() => moveColumn(c, -1)}
                                    className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:hover:bg-transparent"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Move column ${c} later`}
                                    disabled={i === orderedCols.length - 1}
                                    title={i === orderedCols.length - 1 ? "Already last" : "Move later"}
                                    onClick={() => moveColumn(c, 1)}
                                    className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:hover:bg-transparent"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="flex items-center justify-between gap-2 px-1 pt-1.5">
                            <span className="text-[10px] text-[var(--text-muted)]">
                              Hidden columns are left out of the table and of every copy and export; arrows reorder them. Both are remembered for this dataset.
                            </span>
                            <button
                              type="button"
                              onClick={resetColumnLayout}
                              disabled={hiddenCols.size === 0 && colOrder.length === 0}
                              title="Restore the natural column order and show every column"
                              className="shrink-0 text-[11px] text-[var(--text-accent)] hover:underline disabled:opacity-40 disabled:hover:no-underline"
                            >
                              Reset layout
                            </button>
                          </div>
                        </div>
                        </>
                      )}
                    </div>
                    {(rowQuery !== "" || isTextlessFilter(filterMode) || sortCol !== null) && (
                      <button
onClick={() => { setRowQuery(""); setFilterCol("all"); setFilterMode("contains"); setSortCol(null); setSortDir("asc"); setWrapText(false); setMatchCase(false); persistViewFilter(preview.id, ""); persistViewFilterCol(preview.id, "all"); persistFilterMode(preview.id, "contains"); persistViewSort(preview.id, null, "asc"); persistWrapText(preview.id, false); persistMatchCase(preview.id, false); const next = new Set<string>(); setHiddenCols(next); persistHiddenCols(preview.id, next); setColOrder([]); persistColOrder(preview.id, []); }}
                        className="h-8 px-2.5 rounded-md border border-[var(--border-subtle)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        Reset view
                      </button>
                    )}
                  </div>
                )}
                {preview.preview.length > 0 && (() => {
                  const rq = rowQuery.trim();
                  const visibleRows = visiblePreviewRows;
                  const activeColumns = orderedCols.filter((c) => !hiddenCols.has(c));
                  const toggleSort = (col: string) => {
                    let nextCol: string | null = col;
                    let nextDir: "asc" | "desc" = "asc";
                    if (sortCol === col) {
                      if (sortDir === "asc") nextDir = "desc";
                      else nextCol = null;
                    }
                    setSortCol(nextCol);
                    setSortDir(nextDir);
                    persistViewSort(preview.id, nextCol, nextDir);
                  };
                  const copyColumn = (col: string) => {
                    const vals = visibleRows.map((row) => row[col] ?? "");
                    if (vals.length === 0) {
                      toast.error("No rows match the current filter");
                      return;
                    }
                    navigator.clipboard.writeText(JSON.stringify(vals, null, 2)).then(
                      () => toast.success(`Copied ${vals.length} values from “${col}”`),
                      () => toast.error("Could not copy to clipboard"),
                    );
                  };
                  const copyCell = (col: string, value: string) => {
                    navigator.clipboard.writeText(value).then(
                      () => toast.success(value ? `Copied value from “${col}”` : `Cleared clipboard (empty cell in “${col}”)`),
                      () => toast.error("Could not copy to clipboard"),
                    );
                  };
                  const visibleSelected = visibleRows.filter((row) => selectedRows.has(row));
                  const allVisibleSelected = visibleRows.length > 0 && visibleSelected.length === visibleRows.length;
                  const toggleRow = (row: Record<string, string>, index: number, shiftKey: boolean) => {
                    const anchor = lastAnchorRef.current;
                    if (shiftKey && anchor !== null && anchor !== index) {
                      const targetChecked = !selectedRows.has(row);
                      const [start, end] = anchor < index ? [anchor, index] : [index, anchor];
                      setSelectedRows((prev) => {
                        const next = new Set(prev);
                        for (let k = start; k <= end; k++) {
                          const r = visibleRows[k];
                          if (r === undefined) continue;
                          if (targetChecked) next.add(r);
                          else next.delete(r);
                        }
                        return next;
                      });
                    } else {
                      setSelectedRows((prev) => {
                        const next = new Set(prev);
                        if (next.has(row)) next.delete(row);
                        else next.add(row);
                        return next;
                      });
                    }
                    lastAnchorRef.current = index;
                  };
                  const toggleAllVisible = () => {
                    setSelectedRows((prev) => {
                      const next = new Set(prev);
                      if (visibleRows.every((r) => next.has(r))) visibleRows.forEach((r) => next.delete(r));
                      else visibleRows.forEach((r) => next.add(r));
                      return next;
                    });
                  };
                  const guardColumns = () => {
                    if (visibleSelected.length === 0) {
                      toast.error("No selected rows in the current view");
                      return false;
                    }
                    if (activeColumns.length === 0) {
                      toast.error("No columns are visible — show at least one column first");
                      return false;
                    }
                    return true;
                  };
                  const projectRows = visibleSelected.map((row) =>
                    Object.fromEntries(activeColumns.map((c) => [c, row[c] ?? ""])));
                  const copySelected = () => {
                    if (!guardColumns()) return;
                    navigator.clipboard.writeText(JSON.stringify(projectRows, null, 2)).then(
                      () => toast.success(`Copied ${visibleSelected.length} selected rows as JSON`),
                      () => toast.error("Could not copy to clipboard"),
                    );
                  };
                  const copySelectedCsv = () => {
                    if (!guardColumns()) return;
                    const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
                    const header = activeColumns.map(escape).join(",");
                    const body = visibleSelected.map((row) => activeColumns.map((c) => escape(row[c] ?? "")).join(","));
                    navigator.clipboard.writeText([header, ...body].join("\n")).then(
                      () => toast.success(`Copied ${visibleSelected.length} selected rows as CSV`),
                      () => toast.error("Could not copy to clipboard"),
                    );
                  };
                  const copySelectedMarkdown = () => {
                    if (!guardColumns()) return;
                    const cell = (v: string) => v.replace(/\|/g, "\\|").replace(/\n/g, " ");
                    const header = `| ${activeColumns.map(cell).join(" | ")} |`;
                    const sep = `| ${activeColumns.map(() => "---").join(" | ")} |`;
                    const body = visibleSelected.map((row) => `| ${activeColumns.map((c) => cell(row[c] ?? "")).join(" | ")} |`);
                    navigator.clipboard.writeText([header, sep, ...body].join("\n")).then(
                      () => toast.success(`Copied ${visibleSelected.length} selected rows as a Markdown table`),
                      () => toast.error("Could not copy to clipboard"),
                    );
                  };
                  const exportSelectedCsv = () => {
                    if (!guardColumns()) return;
                    const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
                    const header = activeColumns.map(escape).join(",");
                    const body = visibleSelected.map((row) => activeColumns.map((c) => escape(row[c] ?? "")).join(","));
                    const blob = new Blob([header + "\n" + body.join("\n")], { type: "text/csv;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${preview.name}-selected-${visibleSelected.length}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success(`Exported ${visibleSelected.length} selected rows as CSV`, { description: a.download });
                  };
                  const exportSelectedJson = () => {
                    if (!guardColumns()) return;
                    const blob = new Blob([JSON.stringify(projectRows, null, 2)], { type: "application/json;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${preview.name}-selected-${visibleSelected.length}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success(`Exported ${visibleSelected.length} selected rows as JSON`, { description: a.download });
                  };
                  const exportSelectedMarkdown = () => {
                    if (!guardColumns()) return;
                    const cell = (v: string) => v.replace(/\|/g, "\\|").replace(/\n/g, " ");
                    const header = `| ${activeColumns.map(cell).join(" | ")} |`;
                    const sep = `| ${activeColumns.map(() => "---").join(" | ")} |`;
                    const body = visibleSelected.map((row) => `| ${activeColumns.map((c) => cell(row[c] ?? "")).join(" | ")} |`);
                    const blob = new Blob([header + "\n" + sep + "\n" + body.join("\n") + "\n"], { type: "text/markdown;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${preview.name}-selected-${visibleSelected.length}.md`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success(`Exported ${visibleSelected.length} selected rows as Markdown`, { description: a.download });
                  };
                  return (
                    <>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono-tabular mb-2 flex items-center gap-3 flex-wrap">
                        <span>
                          Showing {visibleRows.length} of {preview.preview.length} preview rows
                          {(rq !== "" || isTextlessFilter(filterMode)) && (isTextlessFilter(filterMode)
                            ? ` ${FILTER_MODE_PHRASE[filterMode]}${filterCol !== "all" ? ` in ${filterCol}` : ""}`
                            : ` ${FILTER_MODE_PHRASE[filterMode]} “${rowQuery.trim()}”${filterCol !== "all" ? ` in ${filterCol}` : ""}${matchCase ? " (case-sensitive)" : ""}`)}
                        </span>
                        <span className="opacity-70" title="Keyboard: Ctrl/⌘+A selects all visible rows · Ctrl/⌘+Shift+A clears the selection">
                          Ctrl/⌘+A select all · +Shift clear
                        </span>
                        {selectedRows.size > 0 && (
                          <span className="text-[var(--text-accent)]">
                            {selectedRows.size} selected{visibleSelected.length < selectedRows.size ? ` · ${visibleSelected.length} in view` : ""}
                          </span>
                        )}
                        {selectedRows.size > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={copySelected}
                              className="inline-flex items-center gap-1.5 h-6 px-2 rounded border border-[var(--accent)] text-[var(--text-accent)] hover:bg-[var(--accent-muted)]"
                            >
                              <Copy className="h-3 w-3" /> Copy selected ({visibleSelected.length})
                            </button>
                            <button
                              type="button"
                              onClick={copySelectedCsv}
                              className="inline-flex items-center gap-1.5 h-6 px-2 rounded border border-[var(--accent)] text-[var(--text-accent)] hover:bg-[var(--accent-muted)]"
                            >
                              <Copy className="h-3 w-3" /> Copy selected as CSV
                            </button>
                            <button
                              type="button"
                              onClick={copySelectedMarkdown}
                              className="inline-flex items-center gap-1.5 h-6 px-2 rounded border border-[var(--accent)] text-[var(--text-accent)] hover:bg-[var(--accent-muted)]"
                            >
                              <Copy className="h-3 w-3" /> Copy selected as Markdown
                            </button>
                            <button
                              type="button"
                              onClick={exportSelectedCsv}
                              className="inline-flex items-center gap-1.5 h-6 px-2 rounded border border-[var(--accent)] text-[var(--text-accent)] hover:bg-[var(--accent-muted)]"
                            >
                              <Download className="h-3 w-3" /> Export selected as CSV
                            </button>
                            <button
                              type="button"
                              onClick={exportSelectedJson}
                              className="inline-flex items-center gap-1.5 h-6 px-2 rounded border border-[var(--accent)] text-[var(--text-accent)] hover:bg-[var(--accent-muted)]"
                            >
                              <Download className="h-3 w-3" /> Export selected as JSON
                            </button>
                            <button
                              type="button"
                              onClick={exportSelectedMarkdown}
                              className="inline-flex items-center gap-1.5 h-6 px-2 rounded border border-[var(--accent)] text-[var(--text-accent)] hover:bg-[var(--accent-muted)]"
                            >
                              <Download className="h-3 w-3" /> Export selected as Markdown
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedRows((prev) => {
                                  const next = new Set(prev);
                                  visibleRows.forEach((r) => (next.has(r) ? next.delete(r) : next.add(r)));
                                  return next;
                                })
                              }
                              className="h-6 px-2 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              Invert selection
                            </button>
                            <button
                              type="button"
                              onClick={() => { setSelectedRows(new Set()); lastAnchorRef.current = null; }}
                              className="h-6 px-2 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              Clear selection
                            </button>
                          </>
                        )}
                      </div>
                      <div className="max-h-[440px] overflow-auto rounded-md border border-[var(--border-subtle)]">
                        <table className="w-full text-[12px] font-mono-tabular">
                          <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] text-[var(--text-muted)] uppercase text-[10px] tracking-wider">

                            <tr>
                              <th className="px-2 py-2 w-8">
                                <input
                                  type="checkbox"
                                  aria-label="Select all visible rows"
                                  title="Select all visible rows"
                                  checked={allVisibleSelected}
                                  onChange={toggleAllVisible}
                                  className="h-3.5 w-3.5 cursor-pointer accent-[var(--accent)]"
                                />
                              </th>
                              <th className="px-3 py-2 text-left font-normal w-10">#</th>
                              <th className="px-2 py-2 w-8" aria-label="Row actions" />
                              {activeColumns.map((c) => (
                                <th key={c} className="group/th px-3 py-2 text-left font-normal whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => toggleSort(c)}
                                      aria-label={`Sort by ${c}`}
                                      className="inline-flex items-center gap-1 hover:text-[var(--text-secondary)]"
                                    >
                                      {c}
                                      {sortCol === c
                                        ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)
                                        : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Copy all values of column ${c} as JSON`}
                                      title="Copy column values as JSON"
                                      onClick={() => copyColumn(c)}
                                      className="opacity-0 group-hover/th:opacity-100 focus:opacity-100 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                    >
                                      <Copy className="h-3 w-3" />
                                    </button>
                                  </span>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {visibleRows.map((row, i) => (
                              <tr key={i} className={`group border-t border-[var(--border-subtle)] ${selectedRows.has(row) ? "bg-[var(--accent)]/10" : "hover:bg-[var(--bg-elevated)]/40"}`}>
                                <td className="px-2 py-2 align-top">
                                  <input
                                    type="checkbox"
                                    aria-label={`Select row ${i + 1}`}
                                    title="Select row — hold Shift when clicking another row to select the whole range"
                                    checked={selectedRows.has(row)}
                                    onClick={(e) => (shiftClickRef.current = e.shiftKey)}
                                    onChange={() => toggleRow(row, i, shiftClickRef.current === true)}
                                    className="h-3.5 w-3.5 cursor-pointer accent-[var(--accent)]"
                                  />
                                </td>
                                <td className="px-3 py-2 align-top text-[var(--text-muted)]">{i + 1}</td>
                                <td className="px-2 py-2 align-top">
                                  <button
                                    type="button"
                                    aria-label={`Copy row ${i + 1} as JSON`}
                                    title="Copy row as JSON"
                                    onClick={() => {
                                      navigator.clipboard.writeText(JSON.stringify(row, null, 2));
                                      toast.success(`Row ${i + 1} copied`);
                                    }}
                                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-0 group-hover:opacity-100 focus:opacity-100"
                                  >
                                    <Copy className="h-3 w-3" />
                                  </button>
                                </td>
                                {activeColumns.map((c) => (
                                  <td
                                    key={c}
                                    onClick={() => copyCell(c, row[c] ?? "")}
                                    className={`cursor-pointer hover:text-[var(--text-primary)] px-3 py-2 align-top text-[var(--text-secondary)] max-w-[280px] ${wrapText ? "whitespace-pre-wrap break-words" : "truncate"}`}
                                    title={row[c] ? `${row[c]} — click to copy` : "Empty cell — click to copy"}
                                  >{highlightMatch(row[c] ?? "", rq, matchCase, filterMode)}</td>
                                ))}
                              </tr>
                            ))}
                            {visibleRows.length === 0 && (
                              <tr>
                                <td
                                  colSpan={preview.columns.length + 3}
                                  className="px-3 py-10 text-center text-[12px] text-[var(--text-muted)]"
                                >
                                  {patternError
                                    ? "No rows displayed until the pattern is valid."
                                    : isTextlessFilter(filterMode)
                                      ? `No preview rows ${FILTER_MODE_VERB[filterMode]}${filterCol !== "all" ? ` in ${filterCol}` : ""}.`
                                      : `No preview rows ${FILTER_MODE_VERB[filterMode]} “${rowQuery.trim()}”${filterCol !== "all" ? ` in ${filterCol}` : ""}.`}{" "}
                                  <button
                                    type="button"
                                    onClick={() => { setRowQuery(""); setFilterCol("all"); setFilterMode("contains"); persistViewFilter(preview.id, ""); persistViewFilterCol(preview.id, "all"); persistFilterMode(preview.id, "contains"); }}
                                    className="text-[var(--text-accent)] hover:underline"
                                  >
                                    Clear filter
                                  </button>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      {(rq !== "" || isTextlessFilter(filterMode)) && (
                        <div className="mt-2 text-[10px] text-[var(--text-muted)]">
                          {visibleRows.length} of {preview.preview.length} preview rows {FILTER_MODE_PHRASE[filterMode]}
                          {!isTextlessFilter(filterMode) && ` “${rowQuery.trim()}”`}
                          {filterCol !== "all" ? ` in ${filterCol}` : ""}{matchCase && !isTextlessFilter(filterMode) ? " (case-sensitive)" : ""}.
                        </div>
                      )}
                    </>
                  );
                })()}
                {preview.preview.length > 0 && (
                  <div className="mt-6">
                    <SectionHeader title="Column profile" />
                    <div className="rounded-md border border-[var(--border-subtle)] overflow-hidden">
                      <div className="grid grid-cols-[1fr_90px_90px_1.2fr] gap-3 px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--text-muted)] bg-[var(--bg-elevated)]/60">
                        <span>Column</span><span className="text-right">Filled</span><span className="text-right">Unique</span><span>Sample</span>
                      </div>
                      {profileColumns(preview).map((p) => (
                        <div key={p.column} className="grid grid-cols-[1fr_90px_90px_1.2fr] gap-3 px-3 py-2 border-t border-[var(--border-subtle)] text-[12px] font-mono-tabular">
                          <span className="truncate" title={p.column}>{p.column}</span>
                          <span className="text-right text-[var(--text-secondary)]">{p.filled}%</span>
                          <span className="text-right text-[var(--text-secondary)]">{p.unique}</span>
                          <span className="truncate text-[var(--text-muted)]" title={p.sample}>{p.sample}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 text-[10px] text-[var(--text-muted)]">
                      Calculated from the {preview.preview.length} stored preview rows.
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export const Route = createFileRoute("/_authenticated/datasets")({
  head: () => ({ meta: [
    { title: "Datasets — Harness" },
    { name: "description", content: "Manage workspace datasets, inspect preview rows, and export filtered data in Harness." },
    { property: "og:title", content: "Datasets — Harness" },
    { property: "og:description", content: "Manage workspace datasets, inspect preview rows, and export filtered data in Harness." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: DatasetsView,
});
