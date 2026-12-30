"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getSourceInfo } from "@/lib/icons";
import type { SkillTreeStore } from "@/lib/store";

const QUICK_CHIPS = ["vibecoding", "comfyui", "filmmaking", "ollama", "mcp"];

interface SearchHit {
  key: string;
  kind: string;
  title: string;
  sub: string;
  action: () => void;
}

interface FindModalProps {
  open: boolean;
  store: SkillTreeStore;
  onClose: () => void;
  onOpenSponsor: () => void;
}

export function FindModal({ open, store, onClose, onOpenSponsor }: FindModalProps) {
  const [query, setQuery] = useState("");
  const [materialsStatus, setMaterialsStatus] = useState<"idle" | "loading" | "partial" | "done">("idle");
  const [revision, setRevision] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setMaterialsStatus("idle");
      const id = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const trimmed = query.trim().toLowerCase();

  const baseHits = useMemo<SearchHit[]>(() => {
    if (!open) return [];
    const results: SearchHit[] = [];

    store.data.disciplines.forEach((d) => {
      if (!trimmed || d.name.toLowerCase().includes(trimmed)) {
        results.push({
          key: `disc-${d.id}`,
          kind: "Discipline",
          title: d.name,
          sub: `${d.skills.length} skills`,
          action: () => {
            onClose();
            store.openDiscipline(d.id);
          },
        });
      }
    });

    store.allSkills.forEach((sk) => {
      if (
        !trimmed ||
        sk.title.toLowerCase().includes(trimmed) ||
        sk.disciplineName.toLowerCase().includes(trimmed)
      ) {
        const count = sk.resourceCount ?? sk.resources?.length ?? 0;
        results.push({
          key: `skill-${sk.id}`,
          kind: sk.disciplineName,
          title: sk.title,
          sub: `${count.toLocaleString("en-US")} materials`,
          action: () => {
            onClose();
            store.openSkill(sk.id);
          },
        });
      }
    });

    store.data.orbitalTools.forEach((tool) => {
      if (
        !trimmed ||
        tool.name.toLowerCase().includes(trimmed) ||
        (tool.desc || "").toLowerCase().includes(trimmed)
      ) {
        results.push({
          key: `tool-${tool.id}`,
          kind: tool.sponsor ? "Sponsor" : "Tool",
          title: tool.name,
          sub: tool.badge || tool.cat,
          action: () => {
            onClose();
            if (tool.sponsor) {
              onOpenSponsor();
            } else if (tool.url) {
              window.open(tool.url, "_blank", "noopener,noreferrer");
            }
          },
        });
      }
    });

    return results;
  }, [open, trimmed, store, onClose, onOpenSponsor]);

  const needsMaterials =
    open &&
    trimmed.length >= 2 &&
    baseHits.length < 20 &&
    store.allSkills.some((s) => !s.resources);

  useEffect(() => {
    if (!needsMaterials) return;
    let cancelled = false;
    setMaterialsStatus("loading");
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      const settled = await store.loadAllMaterials();
      if (cancelled) return;
      const anyFailed = settled.some((r) => r.status === "rejected");
      setMaterialsStatus(anyFailed ? "partial" : "done");
      setRevision((r) => r + 1);
    }, 160);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [needsMaterials, trimmed, store]);

  const allHits = useMemo<SearchHit[]>(() => {
    if (!open) return [];
    const results = [...baseHits];
    if (trimmed.length >= 2 && !needsMaterials) {
      let added = 0;
      for (let i = 0; i < store.allSkills.length && added < 12; i++) {
        const sk = store.allSkills[i];
        const list = sk.resources || [];
        for (let j = 0; j < list.length && added < 12; j++) {
          const item = list[j];
          if (
            item.title.toLowerCase().includes(trimmed) ||
            (item.author && item.author.toLowerCase().includes(trimmed))
          ) {
            const info = getSourceInfo(item.url);
            results.push({
              key: `mat-${sk.id}-${j}`,
              kind: info.label,
              title: item.title,
              sub: `${sk.disciplineName} · ${item.type || "Docs"}`,
              action: () => {
                onClose();
                window.open(item.url, "_blank", "noopener,noreferrer");
              },
            });
            added++;
          }
        }
      }
    }
    return results.slice(0, 20);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, baseHits, trimmed, needsMaterials, store, onClose, revision]);

  return (
    <div
      className={`modal-backdrop${open ? " open" : ""}`}
      id="modalFind"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="modal-head">
          <input
            ref={inputRef}
            className="search-input"
            id="searchInput"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 19,000+ materials, skills, disciplines, or tools..."
          />
          <button type="button" className="btn" onClick={onClose}>
            Esc
          </button>
        </div>
        <div className="modal-body">
          <div className="search-chips">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                className="chip"
                onClick={() => setQuery(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
          <div className="search-results" id="searchResults">
            {needsMaterials || materialsStatus === "loading" ? (
              <div style={{ padding: "4px 8px", fontSize: 12.5, color: "var(--dim)" }}>
                Searching materials…
              </div>
            ) : materialsStatus === "partial" ? (
              <div style={{ padding: "4px 8px", fontSize: 12.5, color: "var(--dim)" }}>
                Some materials are unavailable.
              </div>
            ) : null}
            {allHits.map((hit) => (
              <button
                key={hit.key}
                type="button"
                className="sb-row"
                onClick={hit.action}
              >
                <span>{hit.title}</span>
                <span className="r-sub">
                  {hit.kind} · {hit.sub}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="modal-foot">
          <span>Jump directly to any discipline, skill, or tool</span>
          <span>
            Press <kbd>Esc</kbd> to close
          </span>
        </div>
      </div>
    </div>
  );
}
