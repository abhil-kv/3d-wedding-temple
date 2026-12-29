"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { WeddingInvitationConfig } from "./config/types";
import { getTemplate } from "./config/templates";
import { createMasterTimeline } from "./animations/masterTimeline";
import { createSceneState } from "./animations/sceneState";
import { detectQuality } from "./hooks/useDeviceQuality";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { hasWebGL } from "./hooks/useWebGL";
import { WeddingOverlay } from "./WeddingOverlay";
import { FallbackInvitation } from "./overlays/FallbackInvitation";
import { Loader } from "./overlays/Loader";
import styles from "./wedding.module.css";

const WeddingCanvas = dynamic(() => import("./WeddingCanvas"), { ssr: false });

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const noop = () => () => {};
/** False on the server and during hydration, true afterwards. */
const useIsClient = () => useSyncExternalStore(noop, () => true, () => false);

function Cinematic({ config, onFail }: { config: WeddingInvitationConfig; onFail: (reason: string) => void }) {
  const template = getTemplate(config.experience.template).config;
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const [state] = useState(createSceneState);
  const [quality] = useState(() => detectQuality(config.experience.quality));
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const [playing, setPlaying] = useState(false);
  const world = useMemo(() => ({ state, quality, config, template }), [state, quality, config, template]);

  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
    const tl = createMasterTimeline(root.current!, state, template);
    timeline.current = tl;
    return () => {
      tl.scrollTrigger?.kill(true);
      tl.revert();
    };
  }, [state, template]);

  // Stop rendering while the tab is hidden.
  useEffect(() => {
    const onVisibility = () => setActive(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const onLost = useCallback(() => onFail("The 3D view stopped on this device, so here is your invitation."), [onFail]);
  const onError = useCallback(() => onFail("The 3D view could not load, so here is your invitation."), [onFail]);

  function skip() {
    const trigger = timeline.current?.scrollTrigger;
    if (!trigger) return;
    window.scrollTo(0, trigger.end);
    trigger.update();
    trigger.getTween()?.progress(1);
  }

  function toggleMusic() {
    const el = audio.current!;
    if (el.paused) el.play().then(() => setPlaying(true), () => setPlaying(false));
    else {
      el.pause();
      setPlaying(false);
    }
  }

  return (
    <>
      <div ref={root} className={styles.stage}>
        <div className={styles.canvas}>
          <SceneBoundary onError={onError}>
            <WeddingCanvas world={world} active={active} onReady={onReady} onLost={onLost} />
          </SceneBoundary>
        </div>
        <div className={styles.vignette} />
        <WeddingOverlay config={config} template={template} />
        <div className={styles.controls} data-anim="controls">
          <button type="button" onClick={skip}>Skip to invitation</button>
          {config.experience.enableMusic && config.experience.musicUrl && (
            <button type="button" onClick={toggleMusic} aria-pressed={playing}>{playing ? "Pause music" : "Play music"}</button>
          )}
        </div>
        {config.experience.musicUrl && <audio ref={audio} src={config.experience.musicUrl} loop preload="none" />}
      </div>
      <Loader done={ready} onSkip={() => onFail("")} />
    </>
  );
}

export function WeddingExperience({ config }: { config: WeddingInvitationConfig }) {
  const isClient = useIsClient();
  const reducedMotion = useReducedMotion();
  const [wantsMotion, setWantsMotion] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const theme = {
    "--primary": config.theme.primaryColor,
    "--ivory": config.theme.secondaryColor,
    "--gold": config.theme.accentColor,
  } as CSSProperties;

  let content: ReactNode;
  if (!isClient) {
    content = <Loader done={false} onSkip={() => setFailure("")} />;
  } else if (failure !== null) {
    content = <FallbackInvitation config={config} reason={failure} />;
  } else if (new URLSearchParams(window.location.search).get("view") === "simple") {
    content = <FallbackInvitation config={config} reason="" />;
  } else if (!hasWebGL()) {
    content = <FallbackInvitation config={config} reason="Your browser cannot show the 3D palace, so here is your invitation." />;
  } else if (reducedMotion && !wantsMotion) {
    content = <FallbackInvitation config={config} reason="Motion is reduced, following your device settings." onPlay={() => setWantsMotion(true)} />;
  } else {
    content = <Cinematic config={config} onFail={setFailure} />;
  }

  return <div className={styles.root} style={theme}>{content}</div>;
}
