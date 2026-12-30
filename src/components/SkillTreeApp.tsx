"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSkillTreeStore } from "@/lib/store";
import type { TooltipData } from "@/lib/types";
import { FindModal } from "./FindModal";
import { Hud } from "./Hud";
import { Sidebar } from "./Sidebar";
import { SponsorModal } from "./SponsorModal";
import { StageCanvas } from "./StageCanvas";
import { ToolsCatBar } from "./ToolsCatBar";
import { Tooltip } from "./Tooltip";

const EMPTY_TOOLTIP: TooltipData = {
  visible: false,
  x: 0,
  y: 0,
  kicker: "",
  title: "",
  subtitle: "",
};

export function SkillTreeApp() {
  const store = useMemo(() => getSkillTreeStore(), []);
  const [, setTick] = useState(0);
  const [activeModal, setActiveModal] = useState<"find" | "sponsor" | null>(null);
  const [tooltip, setTooltip] = useState<TooltipData>(EMPTY_TOOLTIP);

  useEffect(() => {
    const unsub = store.subscribe(() => setTick((t) => t + 1));
    store.hydrateFromStorage();
    return unsub;
  }, [store]);

  const openFind = useCallback(() => setActiveModal("find"), []);
  const openSponsor = useCallback(() => setActiveModal("sponsor"), []);
  const closeModals = useCallback(() => setActiveModal(null), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        if (e.key === "Escape") {
          setActiveModal(null);
        }
        return;
      }
      if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        setActiveModal("find");
      } else if (e.key === "Escape") {
        setActiveModal((cur) => {
          if (cur) return null;
          store.goBack();
          return null;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);

  return (
    <>
      <StageCanvas
        store={store}
        onTooltipChange={setTooltip}
        onOpenSponsor={openSponsor}
      />
      <Hud store={store} onOpenFind={openFind} onOpenSponsor={openSponsor} />
      <Sidebar store={store} onOpenSponsor={openSponsor} />
      <ToolsCatBar store={store} onOpenSponsor={openSponsor} />
      <Tooltip tooltip={tooltip} />
      <FindModal
        open={activeModal === "find"}
        store={store}
        onClose={closeModals}
        onOpenSponsor={openSponsor}
      />
      <SponsorModal open={activeModal === "sponsor"} onClose={closeModals} />
    </>
  );
}
