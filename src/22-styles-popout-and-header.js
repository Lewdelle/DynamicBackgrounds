  function addStyles() {
    DOM.removeStyle(meta.slug + '-style');
    const herz = herzBeschnitt();
    const herzVorschau = herzEndgroesse(400, 96);
    const tinteReihe = (f, trenn = ', ') => Array.from({ length: TINTE_FLECKEN }, (_, i) => f(i + 1)).join(trenn);
    const tinteDauer = 'var(--dynbg-transition-duration, 0ms)', tinteZeit = 'cubic-bezier(0.3, 0.15, 0.55, 0.9)';
    const tinteMaske = `mask-image: ${TINTE_TEXTUREN.map(n => 'var(--bm-tex-' + n + ')').join(', ')};
  mask-repeat: no-repeat;
  mask-size: ${tinteReihe(i => `var(--bm-ink${i}) var(--bm-ink${i})`)};
  mask-position: ${tinteReihe(i => `calc(var(--bm-ix${i}, 50vw) - var(--bm-ink${i}) / 2) calc(var(--bm-iy${i}, 50vh) - var(--bm-ink${i}) / 2)`)};`;
    DOM.addStyle(meta.slug + '-style', `

@property --dbm-accent { syntax: '<color>'; inherits: true; initial-value: #ff4f9a; }
@property --dbm-accent-2 { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --dbm-on-accent { syntax: '<color>'; inherits: true; initial-value: #020204; }

:where(#DynamicBackgrounds) {
  background: none;
  border: none;
  padding: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.bd-changelog-modal:has(.DynamicBackgrounds-noteVersion) {
  --text-default: #f8f4fb;
  --text-strong: #f8f4fb;
  --text-muted: #cbc2da;
  --interactive-text-default: #cbc2da;
  --interactive-text-hover: #f8f4fb;
  --scrollbar-thin-thumb: #383047;
  --scrollbar-thin-track: transparent;
  color-scheme: dark;
  overflow: hidden;
  color: #f8f4fb;
  border: 1px solid transparent;
  border-radius: 3px 28px;
  background: linear-gradient(#181422, #181422) padding-box, linear-gradient(135deg, #5fe6f2, #b9a0ff 50%, #ff5fae) border-box;
  box-shadow: -5px -4px 16px -5px rgba(95, 230, 242, 0.8), 5px 4px 16px -5px rgba(255, 95, 174, 0.85);
}
.bd-changelog-modal h1.bd-changelog-title:has(> .DynamicBackgrounds-noteVersion) {
  margin-top: 30px;
  padding-bottom: 6px;
  border-bottom: 2px solid transparent;
  border-image: linear-gradient(90deg, var(--glow-blue, #5fe6f2), var(--glow-pink, #ff5fae)) 1;
}
.bd-changelog-modal h1.bd-changelog-title.bd-changelog-first:has(> .DynamicBackgrounds-noteVersion) { margin-top: 4px; }
.bd-changelog-modal h1.bd-changelog-title:has(> .DynamicBackgrounds-noteGroup) { margin-top: 14px; }
.bd-changelog-modal h1.bd-changelog-title:has(> span[class^="DynamicBackgrounds-note"])::after { display: none; }
.bd-changelog-modal h1:has(> .DynamicBackgrounds-noteVersion) + ul { display: none; }
.bd-changelog-modal h1:has(> .DynamicBackgrounds-noteGroup) + ul { margin: 8px 0 0 24px; }
.bd-changelog-modal .bd-modal-content h1:has(> .DynamicBackgrounds-noteGroup) + ul li { color: #cbc2da; }
.bd-changelog-modal .bd-modal-content h1:has(> .DynamicBackgrounds-noteGroup) + ul li::before { background-color: #cbc2da; }
.DynamicBackgrounds-noteVersion { color: #f8f4fb; font-size: 17px; text-transform: none; }
.DynamicBackgrounds-noteGroup { display: flex; align-items: center; gap: 8px; font-size: 14px; text-transform: none; }
.DynamicBackgrounds-noteGroup.is-info { color: #5fe6f2; }
.DynamicBackgrounds-noteGroup.is-new { color: #ff5fae; }
.DynamicBackgrounds-noteGroup.is-changed { color: #b9a0ff; }
.DynamicBackgrounds-noteGroup.is-fixed { color: #7fe0a8; }
@media (forced-colors: active) {
  .bd-changelog-modal:has(.DynamicBackgrounds-noteVersion) { border-color: CanvasText; }
  .bd-changelog-modal h1.bd-changelog-title:has(> .DynamicBackgrounds-noteVersion) { border-image: none; border-bottom-color: CanvasText; }
}

/* Feste Farben: Discords Hintergrundvariablen sind hier transparent. */
.DynamicBackgrounds-popoutWrap,
.DynamicBackgrounds-settings,
.DynamicBackgrounds-picker.standalone {
  --dbm-surface: #131119;
  --dbm-surface-raised: #262033;
  --dbm-surface-hover: #342c46;
  --dbm-field: #08060d;
  --dbm-line: #383047;
  --dbm-edge: #8e82a8;
  --dbm-text: #f8f4fb;
  --dbm-text-muted: #cbc2da;
  --dbm-cyan: #5fe6f2;
  --dbm-rose: #ff5fae;
  --dbm-rim: linear-gradient(135deg, var(--dbm-cyan), #b9a0ff 50%, var(--dbm-rose));
  --dbm-glow: -5px -4px 16px -5px rgba(95, 230, 242, 0.8), 5px 4px 16px -5px rgba(255, 95, 174, 0.85);
  --dbm-glow-rest: -2px -2px 7px rgba(95, 230, 242, 0.35), 2px 2px 7px rgba(255, 95, 174, 0.35);
  --dbm-heart: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-52 -48 104 92'%3E%3Cpath fill='%23fff' d='M0 42C-24 24-50 6-50-18C-50-36-37-46-24-46C-12-46-4-39 0-28C4-39 12-46 24-46C37-46 50-36 50-18C50 6 24 24 0 42Z'/%3E%3C/svg%3E");

  --dbm-radius-lg: 3px 32px;
  --dbm-radius-md: 2px 16px;
  --dbm-radius-sm: 1px 9px;
  --dbm-radius-ctl: 2px 14px;
  --dbm-radius-swap: 14px 2px;
  --dbm-radius-card: 3px 28px;

  --dbm-danger: #e0626b;
  --dbm-danger-text: #ff9098;
  --dbm-accent: var(--db-accent-1, #ff4f9a);
  --dbm-accent-2: var(--db-accent-2, #8b5cf6);
  --dbm-on-accent: var(--db-accent-1-contrast, #020204);

  --dbm-ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --dbm-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dbm-dur-fast: 180ms;
  --dbm-dur: 300ms;

  transition: --dbm-accent 1.2s ease, --dbm-accent-2 1.2s ease, --dbm-on-accent 1.2s ease;
}

.DynamicBackgrounds-popoutWrap {
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: 12px 12px 8px 12px;
  pointer-events: none;
  background: none;
  box-shadow: none;
}
.DynamicBackgrounds-popoutWrap[class*="messagesPopoutWrap"] {
  background: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  width: max-content;
  max-width: calc(100vw - 16px);
}

.DynamicBackgrounds-popoutInner {
  position: relative;
  width: min(760px, 92vw);
  max-height: min(calc(100vh - 96px), 80vh);
  background:
    radial-gradient(ellipse 110% 90% at 0% 0%, color-mix(in srgb, var(--dbm-accent) 18%, transparent), transparent 56%),
    radial-gradient(ellipse 100% 80% at 100% 100%, color-mix(in srgb, var(--dbm-accent-2) 10%, transparent), transparent 56%),
    var(--dbm-surface);
  color: var(--dbm-text);
  border-radius: var(--dbm-radius-lg);
  padding: 0 10px 18px 10px;
  box-shadow: 0 0 0 1px var(--dbm-line), 0 24px 60px rgba(0, 0, 0, 0.8);
  overflow: visible;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
}

.DynamicBackgrounds-popoutInner::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: inherit;
  pointer-events: none;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}

/* Selektor doppelt, weil Discords Klassen sonst gleichauf liegen. */
.DynamicBackgrounds-popoutInner .DynamicBackgrounds-content {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: visible;
  border: 0;
  background: none;
}

.DynamicBackgrounds-popoutInner .DynamicBackgrounds-head {
  position: relative;
  flex: 0 0 auto;
  height: 152px;
  margin: 0 -10px 10px -10px;
  padding: 0 24px 0 26px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  overflow: hidden;
  border-radius: 3px 32px 0 0;
  background: var(--dbm-surface);
  color: var(--dbm-text);
  box-sizing: border-box;
  padding-bottom: 20px;
}

.DynamicBackgrounds-headBg {
  position: absolute;
  inset: -40px;
  z-index: 0;
  background-position: center;
  background-size: cover;
  filter: blur(22px) saturate(1.5) brightness(1.25);
  opacity: 0;
}
.DynamicBackgrounds-headBg.on {
  z-index: 1;
  opacity: 1;
}
.DynamicBackgrounds-headBg.deal,
.DynamicBackgrounds-headCard.deal { animation: DynamicBackgrounds-dealIn 640ms var(--dbm-ease-spring); }
.DynamicBackgrounds-headBg.out,
.DynamicBackgrounds-headCard.out { animation: DynamicBackgrounds-dealOut 420ms var(--dbm-ease-out); }
@keyframes DynamicBackgrounds-dealIn {
  from { opacity: 0; transform: translateX(110px) rotate(5deg) scale(1.04); }
}
@keyframes DynamicBackgrounds-dealOut {
  from { opacity: 1; transform: none; }
  to { opacity: 0; transform: translateX(-70px) rotate(-4deg) scale(0.97); }
}

.DynamicBackgrounds-popoutInner .DynamicBackgrounds-head.hasCard { padding-left: 154px; }
.DynamicBackgrounds-headCards {
  position: absolute;
  left: 26px;
  bottom: 20px;
  z-index: 3;
  width: 104px;
  height: 66px;
  pointer-events: none;
}
.DynamicBackgrounds-headCard {
  position: absolute;
  inset: 0;
  border-radius: 2px 18px;
  background-position: center;
  background-size: cover;
  box-shadow: var(--dbm-glow), 0 10px 22px -6px rgba(0, 0, 0, 0.7);
  rotate: -5deg;
  opacity: 0;
}
.DynamicBackgrounds-headCard.on { opacity: 1; }
.DynamicBackgrounds-headCard::after {
  content: '';
  position: absolute;
  inset: 0;
  padding: 2px;
  box-sizing: border-box;
  border-radius: inherit;
  background: var(--dbm-rim);
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}
.DynamicBackgrounds-headCard.deal { animation-name: DynamicBackgrounds-cardIn; }
@keyframes DynamicBackgrounds-cardIn {
  from { opacity: 0; transform: translateX(150px) rotate(16deg) scale(0.8); }
}

.DynamicBackgrounds-popoutInner {
  isolation: isolate;
  transform-origin: 100% 0;
  animation: DynamicBackgrounds-unfold 420ms var(--dbm-ease-spring) backwards;
}
@keyframes DynamicBackgrounds-unfold {
  from { opacity: 0; transform: scale(0.72); }
}
.DynamicBackgrounds-popoutWrap.closing .DynamicBackgrounds-popoutInner {
  pointer-events: none;
  animation: DynamicBackgrounds-fold 200ms cubic-bezier(0.5, 0, 0.75, 0) forwards;
}
@keyframes DynamicBackgrounds-fold {
  to { opacity: 0; transform: scale(0.72); }
}
.DynamicBackgrounds-popoutInner .DynamicBackgrounds-head { animation: DynamicBackgrounds-rise 380ms var(--dbm-ease-out) 110ms backwards; }
.DynamicBackgrounds-popoutInner .DynamicBackgrounds-toolbar { animation: DynamicBackgrounds-rise 380ms var(--dbm-ease-out) 190ms backwards; }
.DynamicBackgrounds-categoryStack { animation: DynamicBackgrounds-rise 380ms var(--dbm-ease-out) calc(250ms + var(--rise-i, 0) * 45ms) backwards; }
.DynamicBackgrounds-categoryStack:nth-child(2) { --rise-i: 1; }
.DynamicBackgrounds-categoryStack:nth-child(3) { --rise-i: 2; }
.DynamicBackgrounds-categoryStack:nth-child(4) { --rise-i: 3; }
.DynamicBackgrounds-categoryStack:nth-child(5) { --rise-i: 4; }
.DynamicBackgrounds-categoryStack:nth-child(6) { --rise-i: 5; }
.DynamicBackgrounds-categoryStack:nth-child(n+7) { --rise-i: 6; }
@keyframes DynamicBackgrounds-rise {
  from { opacity: 0; translate: 0 14px; }
}

.DynamicBackgrounds-wave {
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}
.DynamicBackgrounds-waveRing {
  position: absolute;
  left: var(--wave-x);
  top: var(--wave-y);
  width: calc(var(--wave-r) * 2);
  height: calc(var(--wave-r) * 2);
  margin: calc(var(--wave-r) * -1) 0 0 calc(var(--wave-r) * -1);
  border-radius: 50%;
  background: radial-gradient(circle closest-side,
    color-mix(in srgb, var(--db-accent-1, #ff4f9a) 10%, transparent) 40%,
    color-mix(in srgb, var(--db-accent-1, #ff4f9a) 60%, transparent) 82%,
    transparent 100%);
  animation: DynamicBackgrounds-wave 900ms cubic-bezier(0.22, 0.7, 0.3, 1) forwards;
}
@keyframes DynamicBackgrounds-wave {
  from { transform: scale(0.03); opacity: 1; }
  to { transform: scale(1); opacity: 0; }
}

.DynamicBackgrounds-glowClip {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}
.DynamicBackgrounds-glow {
  position: absolute;
  left: 0;
  top: 0;
  width: 440px;
  height: 440px;
  background: radial-gradient(circle closest-side, color-mix(in srgb, var(--dbm-accent) 22%, transparent), transparent);
  transform: translate3d(var(--glow-x, -600px), var(--glow-y, -600px), 0);
  animation: DynamicBackgrounds-glowIn 200ms ease-out;
}
@keyframes DynamicBackgrounds-glowIn {
  from { opacity: 0; }
}

.DynamicBackgrounds-playWrap { transition: translate 320ms var(--dbm-ease-spring); }
.DynamicBackgrounds-headControls > .DynamicBackgrounds-headBtn { transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease, translate 320ms var(--dbm-ease-spring); }

.DynamicBackgrounds-headLogo {
  position: absolute; top: 3px; left: 17px; z-index: 3;
  width: 111px; height: 54px; pointer-events: none;
  background: url("data:image/webp;base64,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") left center / contain no-repeat;
  filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.6));
}
.DynamicBackgrounds-headShade {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(8, 9, 14, 0.42) 0%, rgba(8, 9, 14, 0) 55%),
    linear-gradient(180deg, rgba(8, 9, 14, 0) 0%, rgba(8, 9, 14, 0.2) 45%, var(--dbm-surface) 100%);
}

.DynamicBackgrounds-headText,
.DynamicBackgrounds-headControls {
  position: relative;
  z-index: 3;
}

.DynamicBackgrounds-headText {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.DynamicBackgrounds-headEyebrow {
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--dbm-text);
  opacity: 0.8;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.5);
}
.DynamicBackgrounds-headTitle {
  margin: 0;
  font-size: 30px;
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.01em;
  color: var(--dbm-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.55);
}
.DynamicBackgrounds-headMeta {
  min-height: 18px;
  font-size: 13px;
  line-height: 18px;
  color: var(--dbm-text-muted);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.5);
}

.DynamicBackgrounds-headControls {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
}

.DynamicBackgrounds-headBtn {
  appearance: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-headBtn:hover { transform: scale(1.1); border-radius: var(--dbm-radius-swap); border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-headBtn:active { transform: scale(0.93); }
.DynamicBackgrounds-headBtn:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.DynamicBackgrounds-headBtn[aria-pressed="true"] { border: 2px solid transparent; background: linear-gradient(var(--dbm-accent), var(--dbm-accent)) padding-box, var(--dbm-rim) border-box; color: var(--dbm-on-accent); box-shadow: var(--dbm-glow); }

.DynamicBackgrounds-headBtn.play {
  width: 56px;
  height: 56px;
  border: 2px solid #0e0b14;
  border-radius: 3px 24px;
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  box-shadow: none;
}
.DynamicBackgrounds-headBtn.play:hover { transform: scale(1.08); border-radius: 3px 24px; border-color: var(--dbm-text); background: var(--dbm-accent); box-shadow: none; }
.DynamicBackgrounds-headBtn.play:focus-visible { outline-offset: 10px; }

.DynamicBackgrounds-playWrap {
  position: relative;
  width: 72px;
  height: 72px;
  display: grid;
  place-items: center;
  border-radius: 3px 30px;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: visible;
}
.DynamicBackgrounds-ring path {
  fill: none;
  stroke-width: 3;
}
.DynamicBackgrounds-ringTrack { stroke: rgba(255, 255, 255, 0.45); }
.DynamicBackgrounds-ringBar {
  stroke: url(#DynamicBackgrounds-rimStroke);
  stroke-linecap: butt;
  stroke-dasharray: 1 1;
  stroke-dashoffset: var(--ring-from, 1);
}
.DynamicBackgrounds-ringBar.running {
  animation: DynamicBackgrounds-ring var(--ring-ms, 10000ms) linear forwards;
}
@keyframes DynamicBackgrounds-ring {
  from { stroke-dashoffset: var(--ring-from, 1); }
  to { stroke-dashoffset: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-headBtn { transition: none; }
  .DynamicBackgrounds-headBtn:hover,
  .DynamicBackgrounds-headBtn:active { transform: none; }
  .DynamicBackgrounds-popoutInner { animation: DynamicBackgrounds-fadeIn 150ms linear backwards; }
  .DynamicBackgrounds-popoutInner .DynamicBackgrounds-head,
  .DynamicBackgrounds-popoutInner .DynamicBackgrounds-toolbar,
  .DynamicBackgrounds-categoryStack { animation: none; }
  .DynamicBackgrounds-headBg.deal,
  .DynamicBackgrounds-headCard.deal { animation: DynamicBackgrounds-fadeIn 400ms linear; }
  .DynamicBackgrounds-headBg.out,
  .DynamicBackgrounds-headCard.out { animation: DynamicBackgrounds-fadeOut 400ms linear; }
  .DynamicBackgrounds-headControls > .DynamicBackgrounds-headBtn,
  .DynamicBackgrounds-playWrap { transition: none; }
}
@keyframes DynamicBackgrounds-fadeIn { from { opacity: 0; } }
@keyframes DynamicBackgrounds-fadeOut { to { opacity: 0; } }

.DynamicBackgrounds-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 4px 0 4px;
  padding: 0 12px 16px 2px;
  border-bottom: 1px solid var(--dbm-line);
}

