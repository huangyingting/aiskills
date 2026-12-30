"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/basePath";
import { TWITTER_POST_URL } from "./Hud";

interface SponsorFeature {
  title: string;
  detail: string;
  img: string;
  tag: string;
  spot: {
    left: string;
    top: string;
    width: string;
    height: string;
    below?: boolean;
    right?: boolean;
  };
}

interface SponsorPlan {
  id: string;
  name: string;
  shortName: string;
  desc: string;
  price: string;
  tierClass: string;
  accent: string;
  popular: boolean;
  cta: string;
  subject: string;
  features: SponsorFeature[];
}

const CONTACT_EMAIL = "unicodefawn@gmail.com";

const PLANS: SponsorPlan[] = [
  {
    id: "featured",
    name: "Featured Listing",
    shortName: "Featured $199",
    desc: "For indie AI tools & launches",
    price: "$199",
    tierClass: "tier-teal",
    accent: "#0f766e",
    popular: false,
    cta: "DM to Book · $199",
    subject: "Sponsor Inquiry — Featured Listing ($199/mo)",
    features: [
      {
        title: "Pinned #1 in your Tools category",
        detail:
          "Your tool sits #1 at the top of its category sidebar in Tools with a direct link.",
        img: "/assets/previews/tools-cat.png",
        tag: "#1 Category Slot",
        spot: { left: "72%", top: "25.5%", width: "26.4%", height: "16.5%" },
      },
      {
        title: "Custom promo badge (credits / trial)",
        detail: "Highlight free credits, trial, or launch offer directly on your card.",
        img: "/assets/previews/tools-cat.png",
        tag: "Offer Badge",
        spot: { left: "73%", top: "37.6%", width: "7.2%", height: "3.6%" },
      },
      {
        title: "Sidebar card in 2 matching disciplines",
        detail:
          "Native tool card inside 2 relevant discipline sidebars right below free lessons.",
        img: "/assets/previews/sidebar.png",
        tag: "Discipline Sidebar",
        spot: { left: "72%", top: "9.5%", width: "26.4%", height: "15.5%" },
      },
      {
        title: "Direct do-follow link, cancel anytime",
        detail: "Clean direct link straight to your landing page with zero lock-in.",
        img: "/assets/previews/tools.png",
        tag: "Direct Link",
        spot: { left: "47.6%", top: "27%", width: "4.8%", height: "7.4%" },
      },
    ],
  },
  {
    id: "orbit",
    name: "Orbit + Featured",
    shortName: "Orbit $490",
    desc: "Maximum visibility on the main map",
    price: "$490",
    tierClass: "popular",
    accent: "#2563eb",
    popular: true,
    cta: "DM to Book · $490",
    subject: "Sponsor Inquiry — Orbit + Featured ($490/mo)",
    features: [
      {
        title: "Live orbiting logo on the main wheel",
        detail:
          "Your logo orbits the main wheel on the landing screen — seen by 100% of visitors.",
        img: "/assets/previews/orbit.png",
        tag: "Live Orbit Slot",
        spot: { left: "77.8%", top: "71.5%", width: "9.8%", height: "6.8%" },
      },
      {
        title: "Inner Tier-1 ring in Tools radial atlas",
        detail:
          "Largest logo size on the innermost Tier-1 ring of the Tools atlas with permanent label.",
        img: "/assets/previews/tools.png",
        tag: "Tier-1 Inner Ring",
        spot: { left: "40.5%", top: "28.5%", width: "7.5%", height: "9.8%" },
      },
      {
        title: "Contextual highlight in up to 5 disciplines",
        detail:
          "When visitors hover your target disciplines, other tools dim and yours lights up.",
        img: "/assets/previews/orbit.png",
        tag: "Auto-Highlight",
        spot: { left: "11.8%", top: "24.5%", width: "9.2%", height: "6.5%" },
      },
      {
        title: "Priority sidebar placement across skills",
        detail:
          "Pinned #1 inside the Tools section of every matching discipline sidebar.",
        img: "/assets/previews/sidebar.png",
        tag: "Priority #1 Card",
        spot: { left: "72%", top: "9.5%", width: "26.4%", height: "15.5%" },
      },
    ],
  },
  {
    id: "exclusive",
    name: "Category Exclusive",
    shortName: "Exclusive $1,290",
    desc: "Own an entire discipline & stack",
    price: "$1,290",
    tierClass: "tier-violet",
    accent: "#7c3aed",
    popular: false,
    cta: "DM to Book · $1,290",
    subject: "Sponsor Inquiry — Category Exclusive ($1,290/mo)",
    features: [
      {
        title: "Everything in Orbit + Featured",
        detail:
          "Full live orbit slot on the main wheel plus Tier-1 inner ring in Tools.",
        img: "/assets/previews/orbit.png",
        tag: "Full Orbit Slot",
        spot: { left: "77.8%", top: "71.5%", width: "9.8%", height: "6.8%" },
      },
      {
        title: "Exclusive #1 + Supported by header",
        detail:
          'Zero competing sponsors in your discipline, with a native "Supported by [Brand]" header across every skill page.',
        img: "/assets/previews/tools-cat.png",
        tag: "Exclusive Header + #1",
        spot: { left: "72%", top: "12.5%", width: "26.4%", height: "29.5%" },
      },
      {
        title: "Official Starter Guide pinned #1",
        detail:
          "Pin your official tutorial or docs at #1 at the top of the materials list inside your discipline.",
        img: "/assets/previews/sidebar.png",
        tag: "Pinned Starter Guide",
        spot: { left: "72%", top: "9.5%", width: "26.4%", height: "15.5%" },
      },
      {
        title: "Pinned #1 in Find [F] instant search",
        detail:
          "Rank #1 for niche queries in Find [F] search, including a dedicated quick-search chip.",
        img: "/assets/previews/orbit.png",
        tag: "Find [F] Top Result",
        spot: {
          left: "84.8%",
          top: "2.1%",
          width: "5.5%",
          height: "4.1%",
          below: true,
          right: true,
        },
      },
      {
        title: "Promo / free credits strip in sidebar",
        detail:
          "Highlighted free credits or promo code bar pinned inside your discipline sidebar right above the footer CTA.",
        img: "/assets/previews/sidebar.png",
        tag: "Credits / Promo Strip",
        spot: { left: "72%", top: "83.5%", width: "26.4%", height: "8.2%" },
      },
    ],
  },
];

function CheckCircleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z"
        clipRule="evenodd"
      />
    </svg>
  );
}

interface SponsorModalProps {
  open: boolean;
  onClose: () => void;
}

export function SponsorModal({ open, onClose }: SponsorModalProps) {
  const [mode, setMode] = useState<"grid" | "detail">("grid");
  const [planId, setPlanId] = useState("orbit");
  const [featIdx, setFeatIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setMode("grid");
      setFeatIdx(0);
    }
  }, [open]);

  const plan = PLANS.find((p) => p.id === planId) || PLANS[1];
  const safeIdx = ((featIdx % plan.features.length) + plan.features.length) % plan.features.length;
  const feat = plan.features[safeIdx];

  return (
    <div
      className={`modal-backdrop${open ? " open" : ""}`}
      id="modalSponsor"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal pricing-modal${mode === "detail" ? " expanded" : ""}`}
        id="sponsorModalBox"
      >
        <div className="modal-body" id="sponsorModalBody">
          {mode === "grid" ? (
            <>
              <div className="price-grid">
                {PLANS.map((p) => (
                  <div key={p.id} className={`price-card ${p.tierClass}`}>
                    {p.popular ? <div className="price-pop-badge">POPULAR</div> : null}
                    <div className="price-head">
                      <h3>{p.name}</h3>
                      <p>{p.desc}</p>
                    </div>
                    <div className="price-amount">
                      <span className="price-num">{p.price}</span>
                      <span className="price-cycle">/month</span>
                    </div>
                    <a
                      className="price-cta"
                      href={TWITTER_POST_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {p.cta}
                    </a>
                    <ul className="price-features">
                      {p.features.map((f) => (
                        <li key={f.title}>
                          <CheckCircleIcon />
                          <span>{f.title}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="price-more-btn"
                      onClick={() => {
                        setPlanId(p.id);
                        setFeatIdx(0);
                        setMode("detail");
                      }}
                    >
                      Learn more · See placements →
                    </button>
                  </div>
                ))}
              </div>
              <div className="price-contact-line">
                <a href={TWITTER_POST_URL} target="_blank" rel="noopener noreferrer">
                  DM on X · @unicodef1wn
                </a>
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                    "Sponsor Inquiry — AI Skill Tree 2027"
                  )}`}
                >
                  {CONTACT_EMAIL}
                </a>
              </div>
            </>
          ) : (
            <div
              className="sp-inspector"
              style={{ ["--sp-accent" as string]: plan.accent }}
            >
              <div className="sp-left">
                <div className="sp-left-top">
                  <button
                    type="button"
                    className="sp-back-btn"
                    onClick={() => setMode("grid")}
                  >
                    ← All plans
                  </button>
                  <button type="button" className="sp-back-btn" onClick={onClose}>
                    Esc
                  </button>
                </div>
                <div className="sp-left-head">
                  <h3>{plan.name}</h3>
                  <div className="sp-left-price">
                    {plan.price}
                    <span>/mo</span>
                  </div>
                </div>
                <div className="sp-acc">
                  {plan.features.map((item, idx) => (
                    <button
                      key={item.title}
                      type="button"
                      className={`sp-acc-item${idx === safeIdx ? " active" : ""}`}
                      onClick={() => setFeatIdx(idx)}
                    >
                      <div className="sp-acc-title">
                        <span className="sp-acc-num">0{idx + 1}</span>
                        <span>{item.title}</span>
                      </div>
                      <div className="sp-acc-desc">{item.detail}</div>
                    </button>
                  ))}
                </div>
                <div className="sp-left-actions">
                  <a
                    className="sp-left-cta"
                    href={TWITTER_POST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    DM @unicodef1wn to Book →
                  </a>
                  <a
                    className="sp-left-mail"
                    href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                      plan.subject
                    )}`}
                  >
                    or email {CONTACT_EMAIL}
                  </a>
                </div>
              </div>

              <div className="sp-right">
                <div className="sp-right-bar">
                  <div className="sp-plan-pills">
                    {PLANS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`sp-plan-pill${p.id === plan.id ? " active" : ""}`}
                        onClick={() => {
                          setPlanId(p.id);
                          setFeatIdx(0);
                        }}
                      >
                        {p.shortName}
                      </button>
                    ))}
                  </div>
                  <div className="sp-nav-arrows">
                    <button
                      type="button"
                      className="sp-arrow"
                      title="Previous"
                      onClick={() => setFeatIdx(safeIdx - 1)}
                    >
                      ‹
                    </button>
                    <span className="sp-step-count">
                      {safeIdx + 1} / {plan.features.length}
                    </span>
                    <button
                      type="button"
                      className="sp-arrow"
                      title="Next"
                      onClick={() => setFeatIdx(safeIdx + 1)}
                    >
                      ›
                    </button>
                  </div>
                </div>
                <div
                  className="sp-shot-frame"
                  title="Click for next placement"
                  onClick={() => setFeatIdx(safeIdx + 1)}
                >
                  <img src={withBasePath(feat.img)} alt={feat.title} />
                  <div
                    className={`sp-hotspot${feat.spot.below ? " tag-below" : ""}${
                      feat.spot.right ? " tag-right" : ""
                    }`}
                    style={{
                      left: feat.spot.left,
                      top: feat.spot.top,
                      width: feat.spot.width,
                      height: feat.spot.height,
                    }}
                  >
                    <span className="sp-hotspot-tag">{feat.tag}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
