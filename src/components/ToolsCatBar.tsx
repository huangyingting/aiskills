"use client";

import type { SkillTreeStore } from "@/lib/store";

const TOOL_CATEGORIES = [
  "All",
  "Coding & Dev",
  "Models & APIs",
  "Video & Cinema",
  "Image & Design",
  "Audio & Voice",
  "Agents & Automation",
  "Infra & GPUs",
  "Local & Open",
  "Growth & Content",
];

const SHORT_LABELS: Record<string, string> = {
  "Coding & Dev": "Coding",
  "Models & APIs": "Models",
  "Video & Cinema": "Video",
  "Image & Design": "Image",
  "Audio & Voice": "Audio",
  "Agents & Automation": "Agents",
  "Infra & GPUs": "Infra",
  "Local & Open": "Local",
  "Growth & Content": "Growth",
};

interface ToolsCatBarProps {
  store: SkillTreeStore;
  onOpenSponsor: () => void;
}

export function ToolsCatBar({ store, onOpenSponsor }: ToolsCatBarProps) {
  const { state, data } = store;
  const isOpen = state.lens === "tools";
  const savedCount = state.savedTools.size;
  const categories =
    savedCount > 0 ? ["All", "My Stack", ...TOOL_CATEGORIES.slice(1)] : TOOL_CATEGORIES;
  const activeCat = categories.includes(state.toolCategory) ? state.toolCategory : "All";
  const totalTools = data.orbitalTools.filter((t) => !t.sponsor).length;
  const isShifted = isOpen && activeCat !== "All";

  return (
    <div
      className={`tools-cat-bar${isOpen ? " open" : ""}${isShifted ? " shifted" : ""}`}
      id="toolsCatBar"
      aria-label="Tool Categories"
    >
      {isOpen ? (
        <>
          {categories.map((cat) => {
            let label = SHORT_LABELS[cat] || cat;
            if (cat === "All") label = `All (${totalTools})`;
            else if (cat === "My Stack") label = `Stack (${savedCount})`;
            return (
              <button
                key={cat}
                type="button"
                className={`cat-tab${activeCat === cat ? " active" : ""}`}
                onClick={() => store.setToolCategory(cat)}
              >
                {label}
              </button>
            );
          })}
          <span className="cat-sep" />
          <button type="button" className="cat-tab sponsor" onClick={onOpenSponsor}>
            + Feature
          </button>
        </>
      ) : null}
    </div>
  );
}
