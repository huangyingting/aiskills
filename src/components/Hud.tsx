"use client";

import type { SkillTreeStore } from "@/lib/store";

interface HudProps {
  store: SkillTreeStore;
  onOpenFind: () => void;
}

function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function Hud({ store, onOpenFind }: HudProps) {
  const { state, discById, skillById } = store;
  const stats = store.getStats();
  const isTools = state.lens === "tools";
  const showCrumb = !isTools && state.level > 1;
  const faded = isTools || state.level > 1;
  const activeDisc = state.selectedDiscId ? discById[state.selectedDiscId] : null;
  const activeSkill = state.selectedSkillId ? skillById[state.selectedSkillId] : null;

  return (
    <>
      <div className="cross c-tl">+</div>
      <div className="cross c-tr">+</div>
      <div className="cross c-bl">+</div>
      <div className="cross c-br">+</div>

      <div className="hud-top-left">
        <div
          className="tabs"
          id="lensTabs"
          style={{ display: showCrumb ? "none" : "inline-flex" }}
        >
          <button
            type="button"
            className={`tab${state.lens === "skills" ? " active" : ""}`}
            data-lens="skills"
            onClick={() => store.setLens("skills")}
          >
            Skills
          </button>
          <button
            type="button"
            className={`tab${state.lens === "tools" ? " active" : ""}`}
            data-lens="tools"
            onClick={() => store.setLens("tools")}
          >
            Tools
          </button>
        </div>

        <nav
          className={`crumb${showCrumb ? " visible" : ""}`}
          id="crumb"
          aria-label="Breadcrumb"
        >
          {showCrumb && activeDisc && state.level === 2 ? (
            <>
              <button type="button" onClick={() => store.goHome()}>
                Map
              </button>
              <span>/</span>
              <span className="cur">{activeDisc.name}</span>
            </>
          ) : null}
          {showCrumb && activeDisc && state.level === 3 ? (
            <>
              <button type="button" onClick={() => store.goHome()}>
                Map
              </button>
              <span>/</span>
              <button type="button" onClick={() => store.openDiscipline(activeDisc.id)}>
                {activeDisc.name}
              </button>
              <span>/</span>
              <span className="cur">{activeSkill ? activeSkill.title : ""}</span>
            </>
          ) : null}
        </nav>
      </div>

      <div className="hud-top-right">
        <button
          type="button"
          className={`btn${showCrumb ? "" : " hidden"}`}
          id="btnBack"
          onClick={() => store.goBack()}
        >
          Back <kbd>Esc</kbd>
        </button>
        <button type="button" className="btn btn-find" id="btnFind" onClick={onOpenFind}>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          Find <kbd>F</kbd>
        </button>
      </div>

      <div className={`hud-bl${faded ? " faded" : ""}`} id="hudBl">
        <div className="hero-badge">
          <span className="hero-badge-dot" />
          AI Skill Tree · 2027 Atlas
        </div>
        <h1>Every AI skill for 2027, mapped to free resources.</h1>
        <p>
          Explore 17 disciplines across the orbital wheel, track your mastery, and dive into
          verified free courses, papers, and hands-on projects.
        </p>
      </div>

      <div className={`hud-br${faded ? " faded" : ""}`} id="hudBr">
        <div className="stats">
          <div className="stat-item">
            <div className="stat-l">disciplines</div>
            <div className="stat-v" id="stDiscs">
              {stats.totalDisciplines.toLocaleString("en-US")}
            </div>
          </div>
          <div className="stat-item">
            <div className="stat-l">skills</div>
            <div className="stat-v" id="stSkills">
              {stats.totalSkills.toLocaleString("en-US")}
            </div>
          </div>
          <div className="stat-item">
            <div className="stat-l">resources</div>
            <div className="stat-v" id="stResources">
              {stats.totalResources.toLocaleString("en-US")}
            </div>
          </div>
          <div className="stat-item">
            <div className="stat-l">learned</div>
            <div className="stat-v stat-accent" id="stLearned">
              {stats.learnedCount.toLocaleString("en-US")}
            </div>
          </div>
          <div className="stat-item">
            <div className="stat-l">tuition saved</div>
            <div className="stat-v stat-emerald" id="stSaved">
              {formatMoney(stats.totalTuitionPool)}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
