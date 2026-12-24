import { describe, expect, it } from "vitest";
import type { StoredDataset } from "@/lib/data/datasets.functions";
import { filterPatternError, splitRegexMatches, updateFilterHistory, withFilteredRows } from "./datasets";

const dataset: StoredDataset = {
  id: "dataset-1",
  owner_id: "owner-1",
  name: "tickets.csv",
  kind: "csv",
  rows: 3,
  columns: ["ticket", "status", "requester"],
  sizeBytes: 128,
  createdAt: 0,
  truncated: false,
  source: "upload",
  preview: [
    { ticket: "T-1", status: "open", requester: "error@example.com" },
    { ticket: "T-2", status: "error", requester: "ada@example.com" },
    { ticket: "T-3", status: "closed", requester: "grace@example.com" },
  ],
};

describe("dataset preview filtering", () => {
  it("finds blank, whitespace-only, and missing values in is-empty mode", () => {
    const sparse: StoredDataset = {
      ...dataset,
      preview: [
        { ticket: "T-1", status: "", requester: "ada@example.com" },
        { ticket: "T-2", status: "   " },
        { ticket: "T-3", status: "closed", requester: "grace@example.com" },
      ],
    };

    expect(withFilteredRows(sparse, "", false, "status", "empty").preview.map((row) => row.ticket)).toEqual(["T-1", "T-2"]);
    expect(withFilteredRows(sparse, "", false, "requester", "empty").preview.map((row) => row.ticket)).toEqual(["T-2"]);
    expect(withFilteredRows(sparse, "", false, "all", "empty").preview.map((row) => row.ticket)).toEqual(["T-1", "T-2"]);
  });

  it("keeps only rows with a value in is-not-empty mode", () => {
    const sparse: StoredDataset = {
      ...dataset,
      preview: [
        { ticket: "T-1", status: "", requester: "ada@example.com" },
        { ticket: "T-2", status: "   " },
        { ticket: "T-3", status: "closed", requester: "grace@example.com" },
      ],
    };

    expect(withFilteredRows(sparse, "", false, "status", "notempty").preview.map((row) => row.ticket)).toEqual(["T-3"]);
    expect(withFilteredRows(sparse, "", false, "requester", "notempty").preview.map((row) => row.ticket)).toEqual(["T-1", "T-3"]);
    expect(withFilteredRows(sparse, "", false, "all", "notempty").preview.map((row) => row.ticket)).toEqual(["T-3"]);
  });

  it("rejects invalid patterns in both positive and negative filters and exports", () => {
    expect(withFilteredRows(dataset, "[", false, "all", "regex").preview).toEqual([]);
    expect(withFilteredRows(dataset, "[", false, "all", "notregex").preview).toEqual([]);
  });

  it("validates only nonempty pattern filters and accepts corrected patterns", () => {
    expect(filterPatternError("[", "regex")).not.toBeNull();
    expect(filterPatternError("[", "notregex")).not.toBeNull();
    expect(filterPatternError("[", "contains")).toBeNull();
    expect(filterPatternError("   ", "regex")).toBeNull();
    expect(filterPatternError("^T-[13]$", "regex")).toBeNull();
    expect(withFilteredRows(dataset, "^T-[13]$", false, "ticket", "regex").preview.map((r) => r.ticket)).toEqual(["T-1", "T-3"]);
  });

  it("limits visible and exported rows to matches in the selected column", () => {
    const result = withFilteredRows(dataset, "error", false, "status");

    expect(result.preview).toEqual([
      { ticket: "T-2", status: "error", requester: "ada@example.com" },
    ]);
  });

  it("still searches every column when the scope is all columns", () => {
    const result = withFilteredRows(dataset, "error", false, "all");

    expect(result.preview.map((row) => row.ticket)).toEqual(["T-1", "T-2"]);
  });

  it("applies case sensitivity within the selected column", () => {
    expect(withFilteredRows(dataset, "ERROR", true, "status").preview).toEqual([]);
    expect(withFilteredRows(dataset, "error", true, "status").preview.map((row) => row.ticket)).toEqual(["T-2"]);
  });

  it("hides rows whose values end with the filter text in doesn't-end-with mode", () => {
    expect(withFilteredRows(dataset, "error", false, "all", "notends").preview.map((row) => row.ticket)).toEqual(["T-1", "T-3"]);
    expect(withFilteredRows(dataset, "T-", false, "all", "notends").preview.map((row) => row.ticket)).toEqual(["T-1", "T-2", "T-3"]);
    expect(withFilteredRows(dataset, "1", false, "ticket", "notends").preview.map((row) => row.ticket)).toEqual(["T-2", "T-3"]);
  });

  it("keeps matching anywhere in the value by default", () => {
    expect(withFilteredRows(dataset, "open", false, "all", "contains").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "pen", false, "all", "contains").preview.map((row) => row.ticket)).toEqual(["T-1"]);
  });

  it("keeps only values beginning with the filter text in starts-with mode", () => {
    expect(withFilteredRows(dataset, "open", false, "all", "starts").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "pen", false, "all", "starts").preview).toEqual([]);
  });

  it("keeps only identical values in exact-match mode", () => {
    expect(withFilteredRows(dataset, "open", false, "all", "exact").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "open", false, "status", "exact").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "error@example.com", false, "all", "exact").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "error", false, "status", "exact").preview.map((row) => row.ticket)).toEqual(["T-2"]);
    expect(withFilteredRows(dataset, "erro", false, "status", "exact").preview).toEqual([]);
  });

  it("combines the match mode with case sensitivity", () => {
    expect(withFilteredRows(dataset, "OPEN", false, "status", "starts").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "OPEN", true, "status", "starts").preview).toEqual([]);
    expect(withFilteredRows(dataset, "OPEN", true, "status", "exact").preview).toEqual([]);
  });

  it("matches only suffixes in ends-with mode", () => {
    expect(withFilteredRows(dataset, "pen", false, "status", "ends").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "ope", false, "status", "ends").preview).toEqual([]);
  });

  it("respects the column scope for suffix matches in visible and exported rows", () => {
    expect(withFilteredRows(dataset, "com", false, "requester", "ends").preview.map((row) => row.ticket)).toEqual(["T-1", "T-2", "T-3"]);
    expect(withFilteredRows(dataset, "com", false, "status", "ends").preview).toEqual([]);
  });

  it("respects case sensitivity for suffix matches", () => {
    expect(withFilteredRows(dataset, "PEN", false, "status", "ends").preview.map((row) => row.ticket)).toEqual(["T-1"]);
    expect(withFilteredRows(dataset, "PEN", true, "status", "ends").preview).toEqual([]);
  });

  it("hides every row containing the text in doesn't-contain mode", () => {
    expect(withFilteredRows(dataset, "error", false, "all", "excludes").preview.map((row) => row.ticket)).toEqual(["T-3"]);
    expect(withFilteredRows(dataset, "error", false, "status", "excludes").preview.map((row) => row.ticket)).toEqual(["T-1", "T-3"]);
    expect(withFilteredRows(dataset, "ERROR", true, "all", "excludes").preview).toHaveLength(3);
  });

  it("drops rows with a value identical to the filter text in doesn't-equal mode", () => {
    const kept = withFilteredRows(dataset, "open", false, "status", "notequal").preview;
    expect(kept.map((r) => r.ticket)).toEqual(["T-2", "T-3"]);
    expect(withFilteredRows(dataset, "Open", true, "status", "notequal").preview).toHaveLength(3);
  });

  it("hides rows whose value begins with the filter text in doesn't-start-with mode", () => {
    expect(withFilteredRows(dataset, "T-2", false, "ticket", "notstarts").preview.map((r) => r.ticket)).toEqual(["T-1", "T-3"]);
    expect(withFilteredRows(dataset, "t-", true, "ticket", "notstarts").preview).toHaveLength(3);
    expect(withFilteredRows(dataset, "T-", false, "ticket", "notstarts").preview).toEqual([]);
  });

  it("matches rows against a regular expression in matches-pattern mode", () => {
    expect(withFilteredRows(dataset, "^T-[13]$", false, "ticket", "regex").preview.map((r) => r.ticket)).toEqual(["T-1", "T-3"]);
    expect(withFilteredRows(dataset, "@EXAMPLE\\.com$", true, "requester", "regex").preview).toEqual([]);
    expect(withFilteredRows(dataset, "@example\\.com$", false, "requester", "regex").preview).toHaveLength(3);
    // Invalid patterns match nothing instead of throwing.
    expect(withFilteredRows(dataset, "[", false, "all", "regex").preview).toEqual([]);
  });

  it("hides rows matching a regular expression in doesn't-match-pattern mode", () => {
    expect(withFilteredRows(dataset, "^T-[13]$", false, "ticket", "notregex").preview.map((r) => r.ticket)).toEqual(["T-2"]);
    expect(withFilteredRows(dataset, "^ERROR", true, "status", "notregex").preview).toHaveLength(3);
    expect(withFilteredRows(dataset, "^error", false, "status", "notregex").preview.map((r) => r.ticket)).toEqual(["T-1", "T-3"]);
  });
});

describe("filter history", () => {
  it("adds a new filter to the front of the history", () => {
    expect(updateFilterHistory(["open"], "error")).toEqual(["error", "open"]);
  });

  it("moves a repeated filter back to the front without duplicating it", () => {
    expect(updateFilterHistory(["open", "error", "closed"], "error")).toEqual(["error", "open", "closed"]);
  });

  it("ignores empty filters", () => {
    expect(updateFilterHistory(["open"], "   ")).toEqual(["open"]);
  });

  it("keeps only the five most recent filters", () => {
    expect(updateFilterHistory(["a", "b", "c", "d", "e"], "f")).toEqual(["f", "a", "b", "c", "d"]);
  });
});

describe("pattern highlighting", () => {
  it("does not duplicate text when the pattern has groups", () => {
    const segs = splitRegexMatches("acme", "(acme|globex)");
    expect(segs.map((s) => s.text).join("")).toBe("acme");
    expect(segs).toEqual([{ text: "acme", match: true }]);
  });

  it("keeps surrounding text once with nested groups", () => {
    expect(splitRegexMatches("id T-12 x", "T-(\\d+)").map((s) => s.text).join("")).toBe("id T-12 x");
  });
});
