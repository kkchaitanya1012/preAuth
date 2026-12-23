import { ChatCircle, CheckCircle, CircleDashed, HandPalm, HourglassMedium, Question, Square } from "@phosphor-icons/react/dist/ssr";
import type { IconProps } from "@phosphor-icons/react";
import type { ComponentType } from "react";
import { LABELS, VERDICTS, type Label, type Verdict } from "@/lib/schema";

const VERDICT_LOOK: Record<Verdict, { Icon: ComponentType<IconProps>; color: string }> = {
  easy: { Icon: CheckCircle, color: "text-easy" },
  review: { Icon: HourglassMedium, color: "text-review" },
  blocked: { Icon: HandPalm, color: "text-blocked" },
  unknown: { Icon: Question, color: "text-muted" },
};

export function VerdictMark({ verdict, large = false }: { verdict: Verdict; large?: boolean }) {
  const { Icon, color } = VERDICT_LOOK[verdict];
  return (
    <span className={`inline-flex items-center gap-2 font-bold ${color} ${large ? "text-verdict" : "text-label"}`}>
      <Icon aria-hidden weight="fill" className={large ? "size-8" : "size-[18px]"} />
      {VERDICTS[verdict]}
    </span>
  );
}

const LABEL_ICON: Record<Label, { Icon: ComponentType<IconProps>; weight: IconProps["weight"] }> = {
  tested: { Icon: CheckCircle, weight: "fill" },
  sourced: { Icon: Square, weight: "fill" },
  community: { Icon: ChatCircle, weight: "bold" },
  unverified: { Icon: CircleDashed, weight: "bold" },
};

export function EvidenceMark({ label }: { label: Label }) {
  const { Icon, weight } = LABEL_ICON[label];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon aria-hidden weight={weight} className="size-3.5" />
      {LABELS[label]}
    </span>
  );
}
