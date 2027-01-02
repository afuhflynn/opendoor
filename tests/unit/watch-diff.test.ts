import { describe, expect, it } from "vitest";
import {
  humanizeFieldName,
  normalizeChangedFields,
  summarizeChangedFields,
} from "../../lib/watch/change-summary";

describe("watch change summary", () => {
  it("humanizes known and unknown field names", () => {
    expect(humanizeFieldName("deadlineAt")).toBe("Deadline");
    expect(humanizeFieldName("source_content")).toBe("Source page content");
    expect(humanizeFieldName("applicationUrl")).toBe("Application link");
    expect(humanizeFieldName("custom_fieldName")).toBe("Custom field Name");
  });

  it("summarizes a single changed field", () => {
    expect(
      summarizeChangedFields([
        { field: "deadlineAt", summary: "Deadline moved to 2027-02-01." },
      ]),
    ).toBe("Deadline moved to 2027-02-01.");
  });

  it("summarizes multiple changed fields", () => {
    expect(
      summarizeChangedFields([
        { field: "deadlineAt", summary: "Deadline changed." },
        { field: "fundingDetails", summary: "Funding changed." },
      ]),
    ).toBe("Deadline and Funding details changed on the source page.");

    expect(
      summarizeChangedFields([
        { field: "deadlineAt", summary: "x" },
        { field: "fundingDetails", summary: "x" },
        { field: "title", summary: "x" },
      ]),
    ).toBe("Deadline, Funding details, and 1 more changed on the source page.");
  });

  it("falls back when no meaningful fields are present", () => {
    expect(summarizeChangedFields([])).toBe(
      "Source content changed on refresh.",
    );
    expect(summarizeChangedFields(undefined, "No diff.")).toBe("No diff.");
  });

  it("normalizes changed fields for storage/display", () => {
    expect(
      normalizeChangedFields([
        {
          field: " deadlineAt ",
          previous: " 2027-01-01 ",
          current: " 2027-02-01 ",
          summary: "  Deadline moved. ",
        },
        { field: " ", summary: "ignore" },
        { field: "title", summary: "" },
      ]),
    ).toEqual([
      {
        field: "deadlineAt",
        previous: "2027-01-01",
        current: "2027-02-01",
        summary: "Deadline moved.",
      },
      {
        field: "title",
        previous: undefined,
        current: undefined,
        summary: "Title changed on the source page.",
      },
    ]);
  });
});
