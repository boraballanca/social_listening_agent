import { connection } from "next/server";
import { Suspense } from "react";
import Badge from "@/components/Badge";
import OutreachFilters from "@/components/OutreachFilters";
import { listOutreach, outreachSummary, type OutreachFilters as Filters } from "@/lib/db/outreach";
import type { OutreachDoc } from "@/lib/db/mongo";
import { timeAgo } from "@/lib/format";
import { getLifeEvent } from "@/lib/lifeEvents";
import { statusDetails, statuses, type Status } from "@/lib/status";

// Server component: reads MongoDB directly, no API route needed.
export default function OutreachPage({ searchParams }: PageProps<"/outreach">) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold">Outreach</h1>
        <p className="text-sm text-muted">
          Every post an agent has worked on. Check here before contacting someone again.
        </p>
      </div>

      {/* The table depends on the URL filters and the database, so it loads per request. */}
      <Suspense fallback={<p className="text-sm text-muted">Loading outreach…</p>}>
        <OutreachContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function OutreachContent({ searchParams }: Pick<PageProps<"/outreach">, "searchParams">) {
  // Always render with fresh data at request time (the database is read on every visit).
  await connection();
  const filters = readFilters(await searchParams);
  // If the database can't be reached (e.g. Atlas network access), show a note instead of crashing.
  const result = await Promise.all([listOutreach(filters), outreachSummary()]).catch((error) => {
    console.error("Could not load outreach", error);
    return null;
  });

  if (result === null) {
    return (
      <p role="note" className="rounded-xl border border-[#F2DDB0] bg-[#FFF7E8] p-4 text-sm text-[#6E4A00]">
        Couldn&apos;t reach the database right now, so saved outreach can&apos;t be shown. Try again in a
        moment.
      </p>
    );
  }

  const [records, summary] = result;
  if (records === null) {
    return (
      <p role="note" className="rounded-xl border border-[#F2DDB0] bg-[#FFF7E8] p-4 text-sm text-[#6E4A00]">
        Saving is not set up on the server yet (MONGODB_URI is missing), so there is nothing to show.
      </p>
    );
  }

  const hasFilters = Boolean(filters.status || filters.lifeEvent || filters.author);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {statuses.map((status) => (
          <div key={status} className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-4">
            <span className="text-[13px] font-medium text-ink-soft">{statusDetails[status].label}</span>
            <span className="text-[26px] font-semibold">{summary.byStatus[status]}</span>
          </div>
        ))}
      </div>

      <OutreachFilters
        status={filters.status ?? ""}
        lifeEvent={filters.lifeEvent ?? ""}
        author={filters.author ?? ""}
      />

      {records.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-surface p-10 text-center">
          <h2 className="text-base font-semibold">
            {hasFilters ? "No entries match these filters" : "Nothing saved yet"}
          </h2>
          <p className="max-w-sm text-sm text-muted">
            {hasFilters ? (
              <a href="/outreach" className="font-medium text-accent hover:text-accent-dark">
                Clear filters
              </a>
            ) : (
              "Save, approve or dismiss a post on the Search page and it shows up here."
            )}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-[#FAFAF8] text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <th className="px-4 py-3">Author</th>
                  <th className="px-4 py-3">Life event</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Link</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <OutreachRow
                    key={record.postKey}
                    record={record}
                    authorEntries={summary.entriesPerAuthor[record.authorKey] ?? 0}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[13px] text-muted">
            Rows highlighted in amber share an author with another active entry, so someone may
            already have reached out.
          </p>
        </>
      )}
    </>
  );
}

function OutreachRow({ record, authorEntries }: { record: OutreachDoc; authorEntries: number }) {
  const isDuplicate = authorEntries > 1 && record.status !== "dismissed";
  const lifeEvent = record.lifeEvent ? getLifeEvent(record.lifeEvent) : undefined;
  const status = statusDetails[record.status];

  return (
    <tr className={`border-b border-[#EFEFEB] align-top text-sm last:border-0 ${isDuplicate ? "bg-[#FFFBF2]" : ""}`}>
      <td className="px-4 py-3.5">
        <div className="flex flex-col items-start gap-1.5">
          <span className="font-semibold">{record.post.authorHandle}</span>
          {isDuplicate && (
            <Badge className="bg-[#FFF1D6] text-[#6E4A00]">Contacted {authorEntries}×</Badge>
          )}
        </div>
      </td>
      <td className="px-4 py-3.5">
        {lifeEvent ? (
          <Badge className={lifeEvent.className}>{lifeEvent.label}</Badge>
        ) : record.lifeEvent === "none" ? (
          <Badge className="bg-[#EDEDEA] text-[#3D3D45]">Not relevant</Badge>
        ) : (
          <span className="text-muted">—</span>
        )}
      </td>
      <td className="max-w-[360px] px-4 py-3.5">
        {record.message ? (
          <p className="line-clamp-2 text-[#3D3D45]">{record.message}</p>
        ) : (
          <span className="italic text-muted">No message</span>
        )}
      </td>
      <td className="px-4 py-3.5 text-ink-soft">
        {record.message ? (record.messageType === "public" ? "Public" : "Private") : "—"}
      </td>
      <td className="px-4 py-3.5">
        <Badge className={status.className}>{status.label}</Badge>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-muted">
        {timeAgo(record.updatedAt.toISOString())}
      </td>
      <td className="px-4 py-3.5">
        <a
          href={record.post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="whitespace-nowrap font-medium text-accent hover:text-accent-dark"
        >
          Open post
        </a>
      </td>
    </tr>
  );
}

// Reads the filters from the URL and ignores values that aren't valid.
function readFilters(params: Record<string, string | string[] | undefined>): Filters {
  const read = (name: string) => (typeof params[name] === "string" ? params[name].trim() : "");
  const status = read("status");
  const lifeEvent = read("lifeEvent");
  const author = read("author").slice(0, 100);

  return {
    status: statuses.includes(status as Status) ? (status as Status) : undefined,
    lifeEvent: lifeEvent === "none" || getLifeEvent(lifeEvent) ? lifeEvent : undefined,
    author: author || undefined,
  };
}
