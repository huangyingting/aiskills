"use client";

import type { SkillTreeStore } from "@/lib/store";

export const TWITTER_POST_URL =
  "https://x.com/unicodef1wn/status/2138038925604405640?LW=OHojF-isS4ugHMK4YIs&s=20";

interface HudProps {
  store: SkillTreeStore;
  onOpenFind: () => void;
  onOpenSponsor: () => void;
}

function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function Hud({ store, onOpenFind, onOpenSponsor }: HudProps) {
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
          Back <kbd>[Esc]</kbd>
        </button>
        <button type="button" className="btn" id="btnFind" onClick={onOpenFind}>
          Find <kbd>[F]</kbd>
        </button>
      </div>

      <div className={`hud-bl${faded ? " faded" : ""}`} id="hudBl">
        <h1>Every AI skill for 2027, mapped to free resources.</h1>
        <p>
          Click any discipline on the wheel, mark what you know, and explore verified free lessons
          and projects.
        </p>
        <div className="socials">
          <span className="s-label">My social:</span>
          <a href="https://github.com/unicodef1wn" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.07 11.07 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.4-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
            </svg>
            GitHub
          </a>
          <a href={TWITTER_POST_URL} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            X
          </a>
          <a href="https://t.me/unicodeunicode" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" fill="#229ED9">
              <path d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.56 8.16-1.88 8.86c-.14.63-.51.78-1.03.49l-2.85-2.1-1.38 1.32c-.15.15-.28.28-.57.28l.2-2.9 5.29-4.78c.23-.2-.05-.32-.36-.12l-6.54 4.12-2.82-.88c-.61-.19-.62-.61.13-.9l11.02-4.25c.51-.19.96.12.79.86z" />
            </svg>
            Telegram (RU)
          </a>
          <button
            type="button"
            id="btnSponsorFoot"
            className="s-sponsor"
            onClick={onOpenSponsor}
          >
            Sponsor
          </button>
        </div>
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
            <div className="stat-v" id="stLearned">
              {stats.learnedCount.toLocaleString("en-US")}
            </div>
          </div>
          <div className="stat-item">
            <div className="stat-l">tuition saved</div>
            <div className="stat-v" id="stSaved">
              {formatMoney(stats.totalTuitionPool)}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
