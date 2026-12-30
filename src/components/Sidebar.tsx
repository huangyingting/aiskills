"use client";

import { useEffect, useState } from "react";
import { getSourceInfo } from "@/lib/icons";
import type { SkillTreeStore } from "@/lib/store";
import type { Discipline, Skill, SourceInfo } from "@/lib/types";
import { SourceIcon } from "./SourceIcon";

const LEVEL_NAMES: Record<number, string> = {
  1: "Beginner",
  2: "Intermediate",
  3: "Advanced",
  4: "Expert",
};

function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

function CheckMark() {
  return (
    <svg viewBox="0 0 12 12">
      <polyline
        points="2.2,6.2 4.9,8.9 9.8,3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SidebarProps {
  store: SkillTreeStore;
  onOpenSponsor: () => void;
}

export function Sidebar({ store, onOpenSponsor }: SidebarProps) {
  const { state, discById, skillById, data } = store;
  const [loadError, setLoadError] = useState<string | null>(null);

  const isToolsSidebar = state.lens === "tools" && state.toolCategory !== "All";
  const isSkillsSidebar = state.lens === "skills" && state.level > 1;
  const isOpen = isToolsSidebar || isSkillsSidebar;

  const activeDisc: Discipline | null = state.selectedDiscId
    ? discById[state.selectedDiscId] || null
    : null;
  const activeSkill: Skill | null = state.selectedSkillId
    ? skillById[state.selectedSkillId] || null
    : null;

  useEffect(() => {
    setLoadError(null);
    if (state.lens === "skills" && activeDisc && !store.isDisciplineLoaded(activeDisc.id)) {
      store.loadMaterials(activeDisc).catch(() => {
        setLoadError(activeDisc.id);
      });
    }
  }, [state.lens, activeDisc, store]);

  const retryLoad = () => {
    if (!activeDisc) return;
    setLoadError(null);
    store.loadMaterials(activeDisc).catch(() => {
      setLoadError(activeDisc.id);
    });
  };

  // --- Tools Category Sidebar ---
  if (isToolsSidebar) {
    const category = state.toolCategory;
    const allVetted = data.orbitalTools.filter((t) => !t.sponsor);
    const ordered = allVetted
      .filter((t) =>
        category === "My Stack" ? state.savedTools.has(t.id) : t.category === category
      )
      .sort(
        (a, b) =>
          (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (a.tier || 3) - (b.tier || 3)
      );
    const query = (state.toolQuery || "").trim().toLowerCase();
    const filtered = query
      ? ordered.filter((t) =>
          `${t.name} ${t.cat || ""} ${t.desc || ""}`.toLowerCase().includes(query)
        )
      : ordered;

    return (
      <aside className={`sidebar${isOpen ? " open" : ""}`} id="sidebar">
        <div className="sb-scroll" id="sbScroll">
          <button
            type="button"
            className="sb-back"
            onClick={() => store.setToolCategory("All")}
          >
            Show all {allVetted.length} tools
          </button>
          <div className="sb-title">
            <span>{category}</span>
          </div>
          <div className="sb-meta">
            <strong>{ordered.length}</strong>{" "}
            {ordered.length === 1 ? "vetted tool" : "vetted tools"} · ordered by priority
          </div>
          <input
            className="sb-search"
            id="sbToolSearch"
            type="search"
            value={state.toolQuery}
            onChange={(e) => store.setToolQuery(e.target.value)}
            placeholder={`Filter ${category.toLowerCase()}...`}
            autoComplete="off"
          />
          <div id="sbToolList">
            {filtered.length > 0 ? (
              <>
                {filtered.map((tool) => {
                  const info = getSourceInfo(tool.domain || tool.url);
                  const saved = state.savedTools.has(tool.id);
                  return (
                    <div
                      key={tool.id}
                      className={`tool-card${tool.featured ? " featured" : ""}`}
                    >
                      <div className="tool-card-top">
                        <div className="res-ico">
                          <SourceIcon info={info} />
                        </div>
                        <div className="tool-card-meta">
                          <div className="tool-card-name-row">
                            <div className="tool-card-name">{tool.name}</div>
                            {tool.featured ? (
                              <span className="tool-feat-badge">
                                {tool.featuredLabel || "Featured"}
                              </span>
                            ) : null}
                          </div>
                          <div className="tool-card-cat">{tool.cat || tool.category}</div>
                        </div>
                      </div>
                      <div className="tool-card-desc">{tool.desc || tool.cat}</div>
                      <div className="tool-card-foot">
                        <span className="res-badge">{tool.badge || "Free"}</span>
                        <div className="tool-card-actions">
                          <button
                            type="button"
                            className={`tool-save-btn${saved ? " saved" : ""}`}
                            onClick={() => store.toggleSavedTool(tool.id)}
                          >
                            {saved ? "In Stack" : "+ Stack"}
                          </button>
                          {tool.url ? (
                            <a
                              className="tool-open-btn"
                              href={tool.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {category !== "My Stack" ? (
                  <button
                    type="button"
                    className="tool-card sponsor-cta"
                    onClick={onOpenSponsor}
                  >
                    <div className="tool-card-name" style={{ marginBottom: 4 }}>
                      + Feature your AI tool here
                    </div>
                    <div className="tool-card-desc">
                      Pin your product at #1 in {category}, on the inner ring, and inside
                      matching skill sidebars.
                    </div>
                  </button>
                ) : null}
              </>
            ) : (
              <div className="sb-desc" style={{ padding: "12px 2px" }}>
                {category === "My Stack"
                  ? 'No tools saved yet. Click "+ Stack" on any tool.'
                  : "No tools match this filter."}
              </div>
            )}
          </div>
        </div>
        <div className="sb-footer" id="sbFooter">
          <button type="button" className="btn primary" onClick={onOpenSponsor}>
            Feature your AI tool
          </button>
        </div>
      </aside>
    );
  }

  // --- Closed Sidebar ---
  if (!isSkillsSidebar || !activeDisc) {
    return (
      <aside className="sidebar" id="sidebar">
        <div className="sb-scroll" id="sbScroll" />
        <div className="sb-footer" id="sbFooter" />
      </aside>
    );
  }

  // --- Level 2: Discipline Sidebar ---
  if (state.level === 2) {
    const skillCount = activeDisc.skills.length;
    const learnedCount = activeDisc.skills.filter((s) => state.learned.has(s.id)).length;
    const remaining = skillCount - learnedCount;
    const totalRes = activeDisc.skills.reduce(
      (sum, s) => sum + (s.resourceCount ?? s.resources?.length ?? 0),
      0
    );
    const discTools = data.orbitalTools
      .filter((t) => !t.sponsor && t.disciplines.includes(activeDisc.id))
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

    return (
      <aside className="sidebar open" id="sidebar">
        <div className="sb-scroll" id="sbScroll">
          <button type="button" className="sb-back" onClick={() => store.goHome()}>
            Back to full map
          </button>
          <div className="sb-title">
            <span
              className="sb-disc-dot"
              style={{ background: activeDisc.accent, width: 11, height: 11 }}
            />
            <span>{activeDisc.name}</span>
          </div>
          <div className="sb-meta">
            <strong>
              {learnedCount} of {skillCount}
            </strong>{" "}
            learned · <strong>{totalRes.toLocaleString("en-US")}</strong> free materials
          </div>
          <div className="sb-desc">{activeDisc.summary}</div>

          {activeDisc.deepLink ? (
            <a
              className="sb-deep-link"
              href={activeDisc.deepLink.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {activeDisc.deepLink.label}
            </a>
          ) : null}

          <div className="sb-sec">Skills</div>
          {activeDisc.skills.map((skill, idx) => {
            const done = state.learned.has(skill.id);
            const sources: SourceInfo[] = [];
            const seenDomains = new Set<string>();
            const list = skill.resources || [];
            for (let i = 0; i < list.length && sources.length < 3; i++) {
              const info = getSourceInfo(list[i].url);
              if (!seenDomains.has(info.domain)) {
                seenDomains.add(info.domain);
                sources.push(info);
              }
            }
            const resCount = skill.resourceCount ?? list.length;
            const unit = resCount === 1 ? "material" : "materials";
            const sourceNames = sources
              .slice(0, 2)
              .map((s) => s.label)
              .join(", ");
            const progress = store.getSkillMaterialProgress(skill.id);
            const doneText = progress.done > 0 ? ` · ${progress.done} done` : "";

            return (
              <div
                key={skill.id}
                className="sb-row-wrap"
                onMouseEnter={() => store.focusSkillInLevel2(idx)}
              >
                <div className="sb-row-top">
                  <button
                    type="button"
                    className={`sb-row-check${done ? " done" : ""}`}
                    style={
                      done
                        ? { background: activeDisc.accent, borderColor: activeDisc.accent }
                        : undefined
                    }
                    title="Mark whole skill as learned"
                    onClick={() => store.toggleLearned(skill.id)}
                  >
                    {done ? <CheckMark /> : null}
                  </button>
                  <button
                    type="button"
                    className="sb-row-open"
                    onClick={() => store.openSkill(skill.id)}
                  >
                    <span>{skill.title}</span>
                  </button>
                </div>
                <div className="sb-row-sub">
                  {sources.length > 0 ? (
                    <span className="sb-row-sub-icons">
                      {sources.map((src) => (
                        <SourceIcon key={src.domain} info={src} />
                      ))}
                    </span>
                  ) : null}
                  <span>
                    {resCount.toLocaleString("en-US")} {unit}
                    {doneText}
                    {sourceNames ? ` · ${sourceNames}` : ""}
                  </span>
                </div>
              </div>
            );
          })}

          {activeDisc.connections && activeDisc.connections.length > 0 ? (
            <>
              <div className="sb-sec">Connected disciplines</div>
              <div className="disc-pills">
                {activeDisc.connections.map((connId) => {
                  const target = discById[connId];
                  if (!target) return null;
                  return (
                    <button
                      key={target.id}
                      type="button"
                      className="disc-pill"
                      onClick={() => store.openDiscipline(target.id)}
                    >
                      <span
                        className="sb-disc-dot"
                        style={{ background: target.accent }}
                      />
                      <span>{target.name}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          {discTools.length > 0 ? (
            <>
              <div className="sb-sec">Tools for {activeDisc.name}</div>
              {discTools.map((tool) => {
                const info = getSourceInfo(tool.domain || tool.url);
                return (
                  <a
                    key={tool.id}
                    className="res-card"
                    href={tool.url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <div className="res-ico">
                      <SourceIcon info={info} />
                    </div>
                    <div className="res-body">
                      <div className="res-head">
                        <div className="res-title">{tool.name}</div>
                        {tool.featured ? (
                          <span className="tool-feat-badge">
                            {tool.featuredLabel || "Featured"}
                          </span>
                        ) : tool.badge ? (
                          <span className="res-badge">{tool.badge}</span>
                        ) : null}
                      </div>
                      <div className="res-desc">{tool.desc || tool.cat}</div>
                    </div>
                  </a>
                );
              })}
            </>
          ) : null}
        </div>

        <div className="sb-footer" id="sbFooter">
          {remaining === 0 ? (
            <button
              type="button"
              className="btn"
              onClick={() =>
                store.setLearnedMany(
                  activeDisc.skills.map((s) => s.id),
                  false
                )
              }
            >
              Clear all {skillCount}
            </button>
          ) : learnedCount === 0 ? (
            <button
              type="button"
              className="btn primary"
              onClick={() =>
                store.setLearnedMany(
                  activeDisc.skills.map((s) => s.id),
                  true
                )
              }
            >
              Mark all {skillCount} learned
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn primary"
                onClick={() =>
                  store.setLearnedMany(
                    activeDisc.skills.map((s) => s.id),
                    true
                  )
                }
              >
                Mark remaining {remaining} learned
              </button>
              <button
                type="button"
                className="btn fit"
                onClick={() =>
                  store.setLearnedMany(
                    activeDisc.skills.map((s) => s.id),
                    false
                  )
                }
              >
                Reset
              </button>
            </>
          )}
        </div>
      </aside>
    );
  }

  // --- Level 3: Skill Materials Sidebar ---
  if (!activeSkill) {
    return (
      <aside className="sidebar open" id="sidebar">
        <div className="sb-scroll" id="sbScroll" />
        <div className="sb-footer" id="sbFooter" />
      </aside>
    );
  }

  if (!activeSkill.resources) {
    return (
      <aside className="sidebar open" id="sidebar">
        <div className="sb-scroll" id="sbScroll">
          {loadError === activeDisc.id ? (
            <button type="button" className="btn" onClick={retryLoad}>
              Could not load materials. Retry
            </button>
          ) : (
            "Loading materials…"
          )}
        </div>
        <div className="sb-footer" id="sbFooter" />
      </aside>
    );
  }

  const resources = activeSkill.resources;
  const isLearned = state.learned.has(activeSkill.id);
  const typeCounts: Record<string, number> = {};
  let topCount = 0;
  resources.forEach((item) => {
    const t = item.type || "Docs";
    typeCounts[t] = (typeCounts[t] || 0) + 1;
    if (item.top) topCount++;
  });
  const sortedTypes = Object.keys(typeCounts).sort((a, b) => typeCounts[b] - typeCounts[a]);
  const filterPills = [
    "All",
    ...(topCount > 0 && topCount < resources.length ? ["Top"] : []),
    ...sortedTypes,
  ];
  const currentFilter = filterPills.includes(state.resourceFilter)
    ? state.resourceFilter
    : "All";
  const query = (state.resourceQuery || "").trim().toLowerCase();
  const filteredRes = resources.filter((item) => {
    if (currentFilter === "Top" && !item.top) return false;
    if (
      currentFilter !== "All" &&
      currentFilter !== "Top" &&
      (item.type || "Docs") !== currentFilter
    ) {
      return false;
    }
    if (
      query &&
      !`${item.title} ${item.author || ""} ${item.type || ""}`
        .toLowerCase()
        .includes(query)
    ) {
      return false;
    }
    return true;
  });

  const visibleRes = filteredRes.slice(0, state.resourceLimit);
  const moreCount = filteredRes.length - visibleRes.length;
  const progress = store.getSkillMaterialProgress(activeSkill.id);
  const unit = resources.length === 1 ? "free material" : "free materials";
  const paidInfo = activeSkill.paidUrl ? getSourceInfo(activeSkill.paidUrl) : null;

  return (
    <aside className="sidebar open" id="sidebar">
      <div className="sb-scroll" id="sbScroll">
        <button
          type="button"
          className="sb-back"
          onClick={() => store.openDiscipline(activeDisc.id)}
        >
          Back to {activeSkill.disciplineName}
        </button>
        <div className="sb-title">{activeSkill.title}</div>
        <div className="sb-meta">
          <strong>
            {resources.length.toLocaleString("en-US")} {unit}
          </strong>
          {progress.done > 0 ? (
            <>
              {" "}
              · <strong>{progress.done}</strong> completed
            </>
          ) : null}
        </div>
        <div className="sb-desc">{activeSkill.desc}</div>

        {resources.length > 10 ? (
          <input
            className="sb-search"
            id="sbResSearch"
            type="search"
            value={state.resourceQuery}
            onChange={(e) => store.setResourceQuery(e.target.value)}
            placeholder={`Filter ${resources.length.toLocaleString("en-US")} materials...`}
            autoComplete="off"
          />
        ) : null}

        {filterPills.length > 2 ? (
          <div className="pills">
            {filterPills.map((pill) => (
              <button
                key={pill}
                type="button"
                className={`pill${currentFilter === pill ? " active" : ""}`}
                onClick={() => store.setResourceFilter(pill)}
              >
                {pill}
              </button>
            ))}
          </div>
        ) : null}

        <div id="sbResList">
          {visibleRes.length === 0 ? (
            <div className="sb-desc" style={{ padding: "12px 2px" }}>
              No materials match this filter.
            </div>
          ) : (
            <>
              {visibleRes.map((item, idx) => {
                const info = getSourceInfo(item.url);
                const done = state.learnedMaterials.has(item.url);
                const metaParts = [info.label];
                if (
                  item.author &&
                  item.author.toLowerCase() !== info.label.toLowerCase()
                ) {
                  metaParts.push(item.author);
                }
                if (item.level && LEVEL_NAMES[item.level]) {
                  metaParts.push(LEVEL_NAMES[item.level]);
                }
                if (item.note) metaParts.push(item.note);

                return (
                  <div
                    key={`${item.url}-${idx}`}
                    className={`res-row${done ? " done" : ""}`}
                  >
                    <button
                      type="button"
                      className={`res-check${done ? " done" : ""}`}
                      style={
                        done
                          ? { background: activeDisc.accent, borderColor: activeDisc.accent }
                          : undefined
                      }
                      title={done ? "Mark as unread" : "Mark material as learned"}
                      onClick={(e) => {
                        e.preventDefault();
                        store.toggleMaterial(item.url);
                      }}
                    >
                      {done ? <CheckMark /> : null}
                    </button>
                    <a
                      className="res-card"
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <div className="res-ico">
                        <SourceIcon info={info} />
                      </div>
                      <div className="res-body">
                        <div className="res-head">
                          <div className="res-title wrap">{item.title}</div>
                          <span className="res-badge">{item.type || "Docs"}</span>
                        </div>
                        <div className="res-desc">{metaParts.join(" · ")}</div>
                      </div>
                    </a>
                  </div>
                );
              })}

              {moreCount > 0 ? (
                <button
                  type="button"
                  className="sb-load-more"
                  onClick={() => store.loadMoreResources()}
                >
                  Show more ({moreCount.toLocaleString("en-US")} remaining)
                </button>
              ) : null}
            </>
          )}
        </div>

        {activeSkill.paidCourse && activeSkill.paidPrice && activeSkill.paidUrl && paidInfo ? (
          <div className="paid-box">
            Replaces paid course:{" "}
            <strong>
              {activeSkill.paidCourse} ({formatMoney(activeSkill.paidPrice)})
            </strong>
            <a href={activeSkill.paidUrl} target="_blank" rel="noopener noreferrer">
              {paidInfo.label}
            </a>
          </div>
        ) : null}
      </div>

      <div className="sb-footer" id="sbFooter">
        <button
          type="button"
          className={`btn${isLearned ? "" : " primary"}`}
          style={
            isLearned
              ? undefined
              : { background: activeDisc.accent, borderColor: activeDisc.accent }
          }
          onClick={() => store.toggleLearned(activeSkill.id)}
        >
          {isLearned ? "Learned (click to undo)" : "Mark as learned"}
        </button>
      </div>
    </aside>
  );
}
