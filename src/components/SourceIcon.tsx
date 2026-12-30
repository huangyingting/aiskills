"use client";

import { useState } from "react";
import { getInitials } from "@/lib/icons";
import type { SourceInfo } from "@/lib/types";

interface SourceIconProps {
  info: SourceInfo;
}

export function SourceIcon({ info }: SourceIconProps) {
  const [failed, setFailed] = useState(false);

  if (info.svgIcon) {
    return (
      <span
        className="ico-svg"
        style={{ background: info.svgIcon.bg, color: info.svgIcon.fg }}
        title={info.label}
        dangerouslySetInnerHTML={{ __html: info.svgIcon.svg }}
      />
    );
  }

  if (failed || !info.favicon) {
    return (
      <span
        className="ico-fallback"
        style={{ background: info.color || "#475569" }}
        title={info.label}
      >
        {getInitials(info.label)}
      </span>
    );
  }

  return (
    <img
      src={info.favicon}
      alt={info.label}
      title={info.label}
      loading="lazy"
      decoding="async"
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth <= 16) {
          setFailed(true);
        }
      }}
      onError={() => setFailed(true)}
    />
  );
}
