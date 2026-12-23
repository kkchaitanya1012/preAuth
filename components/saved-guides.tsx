import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { hrefOf } from "@/lib/guide-link";
import type { Verdict } from "@/lib/schema";
import { VerdictMark } from "./marks";

export type SavedGuide = { slug: string; label: string; verdict: Verdict };

export function SavedGuides({ guides }: { guides: SavedGuide[] }) {
  return (
    <ul className="mt-2 max-w-[760px]">
      {guides.map((g) => (
        <li key={g.slug}>
          <Link href={hrefOf(g.slug)} prefetch={false} className="-mx-3 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 rounded-control px-3 py-2 hover-row">
            <span className="link min-w-0 flex-1 basis-56">{g.label}</span>
            <span className="inline-flex items-center gap-2">
              <VerdictMark verdict={g.verdict} />
              <CaretRight aria-hidden weight="bold" className="size-3 text-muted" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
