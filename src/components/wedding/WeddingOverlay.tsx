import type { TemplateConfig, WeddingInvitationConfig } from "./config/types";
import { IntroSection } from "./overlays/IntroSection";
import { SceneCaption } from "./overlays/SceneCaption";
import { CoupleNames } from "./overlays/CoupleNames";
import { InvitationCard } from "./overlays/InvitationCard";
import styles from "./wedding.module.css";

export function WeddingOverlay({ config, template }: { config: WeddingInvitationConfig; template: TemplateConfig }) {
  return (
    <div className={styles.overlay}>
      <IntroSection config={config} />
      <SceneCaption id="approach" text={template.captions.approach} />
      <CoupleNames couple={config.couple} />
      <SceneCaption id="mandap" text={template.captions.mandap} />
      <InvitationCard config={config} />
    </div>
  );
}
