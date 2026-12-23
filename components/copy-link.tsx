"use client";
import { Check, LinkSimple } from "@phosphor-icons/react";
import { useState } from "react";

export function CopyLink() {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      setState("done");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }
  const Icon = state === "done" ? Check : LinkSimple;
  return (
    <button type="button" onClick={copy} className="btn btn-quiet min-w-36">
      <Icon aria-hidden weight="bold" className="size-4" />
      <span aria-live="polite">{state === "done" ? "Link copied" : state === "failed" ? "Copy failed" : "Copy link"}</span>
    </button>
  );
}
