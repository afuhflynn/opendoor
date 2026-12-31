"use client";

import {
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Lock,
  Search,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CATEGORY_VALUES,
  categoryLabel,
  educationLabel,
  fundingLabel,
  locationScopeLabel,
  workModeLabel,
} from "@/lib/opportunities/category-ui";
import {
  type OpportunityFilterState,
  type SortKey,
  toggleListValue,
  type ViewMode,
} from "@/lib/opportunities/filters";
import { cn } from "@/lib/utils";

interface FilterBarProps {
  filters: OpportunityFilterState;
  onChange: (patch: Partial<OpportunityFilterState>) => void;
  onReset: () => void;
  activeCount: number;
  eligibilityAvailable: boolean;
}

export function FilterBar({
  filters,
  onChange,
  onReset,
  activeCount,
  eligibilityAvailable,
}: FilterBarProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <SearchField value={filters.q} onCommit={(q) => onChange({ q })} />
        <div className="flex items-center gap-2">
          <SortSelect
            value={filters.sort}
            onChange={(sort) => onChange({ sort })}
          />
          <ViewToggle
            value={filters.view}
            onChange={(view) => onChange({ view })}
          />
        </div>
      </div>

      <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        <FacetPopover
          label="Category"
          selected={filters.categories.length}
          onClear={() => onChange({ categories: [] })}
        >
          <CheckboxFacet
            options={CATEGORY_VALUES.map((value) => ({
              value,
              label: categoryLabel(value),
            }))}
            selected={filters.categories}
            onToggle={(value) =>
              onChange({
                categories: toggleListValue(filters.categories, value),
              })
            }
          />
        </FacetPopover>

        <FacetPopover
          label="Funding"
          selected={filters.funding.length}
          onClear={() => onChange({ funding: [] })}
        >
          <CheckboxFacet
            options={["fully_funded", "partially_funded", "paid", "unpaid"].map(
              (value) => ({ value, label: fundingLabel(value) }),
            )}
            selected={filters.funding}
            onToggle={(value) =>
              onChange({ funding: toggleListValue(filters.funding, value) })
            }
          />
        </FacetPopover>

        <FacetPopover
          label="Location"
          selected={filters.locations.length}
          onClear={() => onChange({ locations: [] })}
        >
          <CheckboxFacet
            options={["cameroon", "africa", "worldwide", "other"].map(
              (value) => ({ value, label: locationScopeLabel(value) }),
            )}
            selected={filters.locations}
            onToggle={(value) =>
              onChange({
                locations: toggleListValue(filters.locations, value),
              })
            }
          />
        </FacetPopover>

        <FacetPopover
          label="Work mode"
          selected={filters.modes.length}
          onClear={() => onChange({ modes: [] })}
        >
          <CheckboxFacet
            options={["remote", "hybrid", "onsite"].map((value) => ({
              value,
              label: workModeLabel(value),
            }))}
            selected={filters.modes}
            onToggle={(value) =>
              onChange({ modes: toggleListValue(filters.modes, value) })
            }
          />
        </FacetPopover>

        <FacetPopover
          label="Education"
          selected={filters.education.length}
          onClear={() => onChange({ education: [] })}
        >
          <CheckboxFacet
            options={[
              "secondary",
              "undergraduate",
              "postgraduate",
              "graduate",
              "other",
            ].map((value) => ({ value, label: educationLabel(value) }))}
            selected={filters.education}
            onToggle={(value) =>
              onChange({
                education: toggleListValue(filters.education, value),
              })
            }
          />
        </FacetPopover>

        <FacetPopover
          label="Deadline"
          selected={filters.deadline === "any" ? 0 : 1}
          onClear={() => onChange({ deadline: "any" })}
        >
          <RadioFacet
            name="deadline-window"
            options={[
              { value: "any", label: "Any time" },
              { value: "7", label: "Closing in 7 days" },
              { value: "14", label: "Closing in 14 days" },
              { value: "30", label: "Closing in 30 days" },
            ]}
            value={filters.deadline}
            onSelect={(deadline) =>
              onChange({
                deadline: deadline as OpportunityFilterState["deadline"],
              })
            }
          />
        </FacetPopover>

        <FacetPopover
          label="Eligibility"
          selected={filters.eligibility === "any" ? 0 : 1}
          onClear={() => onChange({ eligibility: "any" })}
          disabled={!eligibilityAvailable}
          disabledHint="Sign in to filter by your eligibility verdict."
        >
          {eligibilityAvailable ? (
            <RadioFacet
              name="eligibility-filter"
              options={[
                { value: "any", label: "All verdicts" },
                { value: "eligible", label: "Eligible" },
                {
                  value: "potentially_eligible",
                  label: "Potentially eligible",
                },
                { value: "not_eligible", label: "Not eligible" },
              ]}
              value={filters.eligibility}
              onSelect={(eligibility) =>
                onChange({
                  eligibility:
                    eligibility as OpportunityFilterState["eligibility"],
                })
              }
            />
          ) : (
            <div className="flex items-start gap-2.5 px-3 py-4 text-sm leading-6 text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" />
              Sign in and complete your profile to filter opportunities by your
              eligibility verdict.
            </div>
          )}
        </FacetPopover>

        {activeCount > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-9 shrink-0 rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary/10 hover:text-primary"
          >
            <X className="size-3.5" />
            Clear all ({activeCount})
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function SearchField({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (value: string) => void;
}) {
  const [local, setLocal] = useState(value);

  useEffect(() => setLocal(value), [value]);

  useEffect(() => {
    if (local === value) return;
    const handle = setTimeout(() => onCommit(local), 320);
    return () => clearTimeout(handle);
  }, [local, value, onCommit]);

  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={local}
        onChange={(event) => setLocal(event.target.value)}
        placeholder="Search title, organization, field, country…"
        aria-label="Search opportunities"
        className="h-11 rounded-2xl border-border bg-card pl-10 pr-10 text-[15px] shadow-soft focus-visible:ring-ring/30"
      />
      {local ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setLocal("");
            onCommit("");
          }}
          className="absolute top-1/2 right-3 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

function SortSelect({
  value,
  onChange,
}: {
  value: SortKey;
  onChange: (value: SortKey) => void;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as SortKey)}
        aria-label="Sort opportunities"
        className="h-11 appearance-none rounded-2xl border border-border bg-card pr-9 pl-3.5 text-sm font-semibold shadow-soft transition-colors focus:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        <option value="deadline">Deadline</option>
        <option value="newest">Newest</option>
        <option value="relevance">Best match</option>
        <option value="az">A–Z</option>
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
}) {
  return (
    <fieldset
      className="flex h-11 items-center gap-0.5 rounded-2xl border border-border bg-card p-1 shadow-soft"
      aria-label="View mode"
    >
      <legend className="sr-only">View mode</legend>
      <button
        type="button"
        aria-pressed={value === "list"}
        onClick={() => onChange("list")}
        className={cn(
          "grid size-9 place-items-center rounded-xl transition-all",
          value === "list"
            ? "bg-primary text-primary-foreground shadow-soft"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <List className="size-4" />
      </button>
      <button
        type="button"
        aria-pressed={value === "grid"}
        onClick={() => onChange("grid")}
        className={cn(
          "grid size-9 place-items-center rounded-xl transition-all",
          value === "grid"
            ? "bg-primary text-primary-foreground shadow-soft"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <LayoutGrid className="size-4" />
      </button>
    </fieldset>
  );
}

function FacetPopover({
  label,
  selected,
  onClear,
  disabled = false,
  disabledHint,
  children,
}: {
  label: string;
  selected: number;
  onClear: () => void;
  disabled?: boolean;
  disabledHint?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            title={disabled ? disabledHint : undefined}
            className={cn(
              "h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold",
              selected > 0 &&
                "border-primary/40 bg-primary/[0.07] text-primary hover:bg-primary/10 hover:text-primary",
            )}
          />
        }
      >
        {label}
        {selected > 0 ? (
          <span className="grid size-4 place-items-center rounded-full bg-primary text-[9.5px] font-bold text-primary-foreground">
            {selected}
          </span>
        ) : null}
        <ChevronDown className="size-3.5 opacity-60" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-64 gap-0 overflow-hidden rounded-2xl p-0 shadow-float"
      >
        <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
          <span className="text-sm font-bold">{label}</span>
          {selected > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="text-xs font-bold text-primary hover:underline"
            >
              Clear
            </button>
          ) : null}
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5">{children}</div>
      </PopoverContent>
    </Popover>
  );
}

function CheckboxFacet({
  options,
  selected,
  onToggle,
}: {
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {options.map((option) => {
        const checked = selected.includes(option.value);
        return (
          <li key={option.value}>
            <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50">
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                onChange={() => onToggle(option.value)}
              />
              <span
                aria-hidden
                className={cn(
                  "grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition-colors",
                  checked
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card",
                )}
              >
                {checked ? <Check className="size-3" strokeWidth={3} /> : null}
              </span>
              <span className="flex-1 leading-5">{option.label}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function RadioFacet({
  name,
  options,
  value,
  onSelect,
}: {
  name: string;
  options: { value: string; label: string }[];
  value: string;
  onSelect: (value: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {options.map((option) => {
        const active = value === option.value;
        return (
          <li key={option.value}>
            <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50">
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={active}
                onChange={() => onSelect(option.value)}
              />
              <span
                aria-hidden
                className={cn(
                  "grid size-[18px] shrink-0 place-items-center rounded-full border-2 transition-colors",
                  active ? "border-primary" : "border-input",
                )}
              >
                {active ? (
                  <span className="size-2 rounded-full bg-primary" />
                ) : null}
              </span>
              <span className="flex-1 leading-5">{option.label}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
