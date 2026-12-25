import { describe, expect, it } from "vitest";
import type { StoredDataset } from "@/lib/data/datasets.functions";
import { withFilteredRows } from "@/routes/_authenticated/datasets";

const dataset: StoredDataset = {
  id: "duplicates-test", owner_id: "owner-test", name: "duplicates.csv",
  kind: "csv", rows: 4, columns: ["ticket", "status"], sizeBytes: 100,
  createdAt: 0, truncated: true, source: "upload",
  preview: [
    { ticket: "T-1", status: "open" },
    { ticket: "T-1", status: "open" },
    { ticket: "T-2", status: "OPEN" },
    { ticket: "T-3", status: "closed" },
  ],
};

describe("duplicate and unique preview filters", () => {
  it("retains every duplicate occurrence across all columns, without mutating source data", () => {
    const result = withFilteredRows(dataset, "ignored", false, "all", "duplicates");
    expect(result.preview).toEqual(dataset.preview.slice(0, 2));
    expect(result.truncated).toBe(true);
    expect(dataset.preview).toHaveLength(4);
  });

  it("compares a selected column and respects case sensitivity", () => {
    expect(withFilteredRows(dataset, "", false, "status", "duplicates").preview).toEqual(dataset.preview.slice(0, 3));
    expect(withFilteredRows(dataset, "", true, "status", "duplicates").preview).toEqual(dataset.preview.slice(0, 2));
  });

  it("keeps only values occurring once, as the complement of duplicate mode", () => {
    expect(withFilteredRows(dataset, "", false, "all", "unique").preview).toEqual(dataset.preview.slice(2));
    expect(withFilteredRows(dataset, "", false, "status", "unique").preview).toEqual(dataset.preview.slice(3));
    expect(withFilteredRows(dataset, "", true, "status", "unique").preview).toEqual(dataset.preview.slice(2));
  });

  it("avoids composite-key collisions and handles missing cells and empty previews", () => {
    const sparse: StoredDataset = { ...dataset, preview: [
      { ticket: "a|b", status: "c" }, { ticket: "a", status: "b|c" },
      { ticket: "missing" }, { ticket: "missing", status: "" },
    ] };
    expect(withFilteredRows(sparse, "", false, "all", "duplicates").preview).toEqual(sparse.preview.slice(2));
    expect(withFilteredRows(sparse, "", false, "all", "unique").preview).toEqual(sparse.preview.slice(0, 2));
    expect(withFilteredRows({ ...dataset, preview: [] }, "", false, "all", "duplicates").preview).toEqual([]);
  });
});