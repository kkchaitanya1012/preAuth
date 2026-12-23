"use client";
import { useState } from "react";

export function AppLogo({ name, domain, size = 40 }: { name: string; domain: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-control bg-raised font-bold text-muted"
    >
      {failed ? (
        name.slice(0, 1).toUpperCase()
      ) : (
        <img
          src={`/api/logo?domain=${encodeURIComponent(domain)}`}
          alt=""
          width={size - 12}
          height={size - 12}
          ref={(el) => {
            if (el?.complete && el.naturalWidth === 0) setFailed(true);
          }}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
