"use client";

import Form from "next/form";
import { lifeEventDetails, lifeEventKeys } from "@/lib/lifeEvents";
import { statusDetails, statuses } from "@/lib/status";

interface OutreachFiltersProps {
  status: string;
  lifeEvent: string;
  author: string;
}

const fieldClass =
  "h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

// Filters live in the URL (/outreach?status=approved&author=maya), so a filtered view
// can be shared or reloaded. The dropdowns apply at once; the author box on Enter.
export default function OutreachFilters({ status, lifeEvent, author }: OutreachFiltersProps) {
  return (
    <Form action="/outreach" className="flex flex-wrap items-end gap-3" aria-label="Filters">
      <div className="flex flex-[1_1_180px] flex-col gap-2">
        <label htmlFor="status" className="text-[13px] font-medium text-ink-soft">
          Status
        </label>
        <select
          id="status"
          name="status"
          defaultValue={status}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className={fieldClass}
        >
          <option value="">All statuses</option>
          {statuses.map((value) => (
            <option key={value} value={value}>
              {statusDetails[value].label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-[1_1_180px] flex-col gap-2">
        <label htmlFor="lifeEvent" className="text-[13px] font-medium text-ink-soft">
          Life event
        </label>
        <select
          id="lifeEvent"
          name="lifeEvent"
          defaultValue={lifeEvent}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
          className={fieldClass}
        >
          <option value="">All life events</option>
          {lifeEventKeys.map((key) => (
            <option key={key} value={key}>
              {lifeEventDetails[key].label}
            </option>
          ))}
          <option value="none">Not relevant</option>
        </select>
      </div>

      <div className="flex flex-[999_1_260px] flex-col gap-2">
        <label htmlFor="author" className="text-[13px] font-medium text-ink-soft">
          Author
        </label>
        <div className="flex gap-2">
          <input
            id="author"
            name="author"
            defaultValue={author}
            placeholder="Search by handle"
            className={fieldClass}
          />
          <button
            type="submit"
            className="h-10 shrink-0 rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-subtle"
          >
            Apply
          </button>
        </div>
      </div>
    </Form>
  );
}
