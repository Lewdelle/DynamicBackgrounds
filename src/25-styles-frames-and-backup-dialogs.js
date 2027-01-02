@supports (mask-composite: exclude) {
  .DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-imageWrapper::before {
    padding: 2px;
    box-sizing: border-box;
    box-shadow: none;
    mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    mask-composite: exclude;
  }
  .DynamicBackgrounds-popoutWrap[data-frame="golden"] .DynamicBackgrounds-imageWrapper::before {
    background: linear-gradient(135deg, #fff1b3 0%, #ffd166 22%, #a8741a 48%, #ffd166 74%, #fff1b3 100%);
  }
  .DynamicBackgrounds-popoutWrap[data-frame="rainbow"] .DynamicBackgrounds-imageWrapper::before {
    background: linear-gradient(90deg, #ff5e7e, #ffd166, #5eead4, #7c8cff, #ff5e7e) 0 0 / 200% 100% repeat-x;
  }
  .DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-imageWrapper::before {
    background: linear-gradient(135deg, #3cf4ff, #b46bff 50%, #ff3fd2);
  }
}
@media (prefers-reduced-motion: no-preference) {
  @supports (mask-composite: exclude) {
    .DynamicBackgrounds-popoutWrap[data-frame="rainbow"] .DynamicBackgrounds-imageWrapper:is(:hover, :focus-visible, .selected)::before {
      animation: DynamicBackgrounds-frameFlow 3s linear infinite;
    }
  }
}
@keyframes DynamicBackgrounds-frameFlow {
  from { background-position: 0 0; }
  to { background-position: 200% 0; }
}
.DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-imageWrapper {
  box-shadow: -3px -3px 12px 0 rgba(60, 244, 255, 0.55), 3px 3px 12px 0 rgba(255, 63, 210, 0.55), 0 4px 12px rgba(0, 0, 0, 0.3);
}
.DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-imageWrapper:hover {
  box-shadow: -4px -4px 20px 1px rgba(60, 244, 255, 0.75), 4px 4px 20px 1px rgba(255, 63, 210, 0.75), 0 14px 28px rgba(0, 0, 0, 0.55);
}

.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-stackRing {
  display: block;
  box-shadow: var(--ring-umriss), 0 10px 26px rgba(0, 0, 0, 0.45), var(--ring-glow, 0 0 0 0 transparent);
}
.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-stackCard,
.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard {
  box-shadow: none;
}
.DynamicBackgrounds-popoutWrap[data-frame] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackRing {
  --ring-glow: 0 0 16px 0 color-mix(in srgb, var(--dbm-accent) 30%, transparent);
}
.DynamicBackgrounds-popoutWrap[data-frame="golden"] .DynamicBackgrounds-stackRing {
  --ring-umriss: -2px -2px 0 #fff1b3, 2px 2px 0 #a8741a, 0 0 8px rgba(255, 209, 102, 0.55);
}
.DynamicBackgrounds-popoutWrap[data-frame="rainbow"] .DynamicBackgrounds-stackRing {
  --ring-umriss: -2px -2px 0 #5eead4, 2px -2px 0 #ffd166, 2px 2px 0 #ff5e7e, -2px 2px 0 #7c8cff;
}
.DynamicBackgrounds-popoutWrap[data-frame="neon"] .DynamicBackgrounds-stackRing {
  --ring-umriss: -2px -2px 0 #3cf4ff, 2px 2px 0 #ff3fd2, -4px -4px 14px rgba(60, 244, 255, 0.85), 4px 4px 14px rgba(255, 63, 210, 0.85);
}

.DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-imageWrapper:hover::after,
.DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
  background:
    radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0) 50%),
    radial-gradient(circle, rgba(255, 255, 255, 0.95) 0 0.5px, transparent 0.9px),
    radial-gradient(circle, rgba(255, 231, 160, 0.9) 0 0.5px, transparent 0.9px),
    radial-gradient(circle, rgba(191, 227, 255, 0.9) 0 0.6px, transparent 1px);
  background-size: 100% 100%, 9px 11px, 13px 15px, 17px 19px;
  background-position: 0 0, 0 0, 7px 11px, 13px 5px;
  mask-image: radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), #000 0, rgba(0, 0, 0, 0.2) 60%, transparent 100%);
}
@media (prefers-reduced-motion: no-preference) {
  .DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-imageWrapper:hover::after,
  .DynamicBackgrounds-popoutWrap[data-shine="glitter"] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
    animation: DynamicBackgrounds-holoIn 220ms ease-out, DynamicBackgrounds-glitter 1.2s step-end infinite;
  }
}
@keyframes DynamicBackgrounds-glitter {
  0% { background-position: 0 0, 0 0, 5px 7px, 9px 3px; }
  33% { background-position: 0 0, 4px 2px, 8px 1px, 2px 11px; }
  66% { background-position: 0 0, 2px 7px, 11px 9px, 13px 6px; }
}
.DynamicBackgrounds-popoutWrap[data-shine="aurora"] .DynamicBackgrounds-imageWrapper:hover::after,
.DynamicBackgrounds-popoutWrap[data-shine="aurora"] .DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
  background:
    radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0) 55%),
    linear-gradient(115deg, rgba(0, 0, 0, 0) 6%, rgba(70, 255, 170, 0.26) 26%, rgba(120, 90, 255, 0.3) 46%, rgba(70, 230, 200, 0.22) 62%, rgba(176, 92, 255, 0.26) 78%, rgba(0, 0, 0, 0) 94%);
  background-size: 100% 100%, 280% 280%;
  background-position: 0 0, var(--holo-x, 50%) var(--holo-y, 50%);
}

.DynamicBackgrounds-popoutWrap[data-scheme="midnight"] {
  --dbm-surface: hsl(224 52% 6%);
  --dbm-surface-raised: hsl(224 42% 10%);
  --dbm-surface-hover: hsl(224 38% 15%);
  --dbm-line: rgba(140, 170, 255, 0.12);
  --dbm-text: #e9eeff;
  --dbm-text-muted: rgba(233, 238, 255, 0.62);
  --db-accent-1: #7a97ff;
  --db-accent-2: #3d5bd9;
  --db-accent-1-contrast: #050a1f;
}
.DynamicBackgrounds-popoutWrap[data-scheme="sakura"] {
  --dbm-surface: hsl(335 26% 9%);
  --dbm-surface-raised: hsl(335 22% 14%);
  --dbm-surface-hover: hsl(335 20% 19%);
  --dbm-line: rgba(255, 200, 225, 0.14);
  --dbm-text: #fff5f9;
  --dbm-text-muted: rgba(255, 245, 249, 0.66);
  --db-accent-1: #ff9ec4;
  --db-accent-2: #ffd1e3;
  --db-accent-1-contrast: #3b0d24;
}
.DynamicBackgrounds-popoutWrap[data-scheme="neon"] {
  --dbm-surface: hsl(265 50% 5%);
  --dbm-surface-raised: hsl(265 40% 9%);
  --dbm-surface-hover: hsl(265 36% 14%);
  --dbm-line: rgba(0, 240, 255, 0.16);
  --dbm-text: #f1fdff;
  --dbm-text-muted: rgba(241, 253, 255, 0.62);
  --db-accent-1: #21f0ff;
  --db-accent-2: #ff2bd6;
  --db-accent-1-contrast: #031014;
}


.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-addTile {
  display: block;
  position: relative;
  width: 100%;
  border: 0;
  background: none;
  color: var(--dbm-text-muted);
  font: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: var(--dbm-radius-md);
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-addTile:not(.stack) {
  aspect-ratio: 16 / 9;
  align-self: start;
}
.DynamicBackgrounds-addTile:hover { transform: translateY(-3px); color: var(--dbm-accent); }
.DynamicBackgrounds-addFace {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  border: 2px dashed var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  transition: border-color var(--dbm-dur-fast) ease, background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-addFace,
.DynamicBackgrounds-categoryStack.is-empty:hover .DynamicBackgrounds-addFace {
  border-color: var(--dbm-accent);
  background: color-mix(in srgb, var(--dbm-accent) 8%, transparent);
}
.DynamicBackgrounds-addTile .DynamicBackgrounds-addFace.stack,
.DynamicBackgrounds-categoryStack.is-empty .DynamicBackgrounds-addFace.stack {
  position: absolute;
  border-radius: var(--dbm-radius-card);
  left: 50%;
  bottom: 0;
  width: 190px;
  height: 120px;
  transform: translateX(-50%);
  overflow: visible;
}
.DynamicBackgrounds-addFace.stack::before,
.DynamicBackgrounds-addFace.stack::after {
  content: '';
  position: absolute;
  inset: -2px;
  border: 2px dashed var(--dbm-line);
  border-radius: var(--dbm-radius-card);
  transition: border-color var(--dbm-dur-fast) ease;
  pointer-events: none;
}
.DynamicBackgrounds-addFace.stack::before { transform: translate(-11px, -26px) rotate(-2.6deg); }
.DynamicBackgrounds-addFace.stack::after { transform: translate(-22px, -52px) rotate(-5.2deg); opacity: 0.6; }
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-addFace.stack::before,
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-addFace.stack::after,
.DynamicBackgrounds-categoryStack.is-empty:hover .DynamicBackgrounds-addFace.stack::before,
.DynamicBackgrounds-categoryStack.is-empty:hover .DynamicBackgrounds-addFace.stack::after {
  border-color: color-mix(in srgb, var(--dbm-accent) 55%, transparent);
}
.DynamicBackgrounds-addTile .DynamicBackgrounds-categoryName { color: inherit; }
.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-empty {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 18px 0 6px;
  text-align: center;
  min-height: 0;
}
.DynamicBackgrounds-emptyCards {
  position: relative;
  width: 190px;
  height: 132px;
  margin-bottom: 16px;
}
.DynamicBackgrounds-emptyCards > span {
  position: absolute;
  inset: 6px 0 0;
  border: 2px dashed var(--dbm-edge);
  border-radius: var(--dbm-radius-card);
  background: color-mix(in srgb, var(--dbm-accent) 4%, transparent);
  transition: transform 520ms var(--dbm-ease-spring), border-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-emptyCards > span:nth-child(1) { transform: translate(-22px, -8px) rotate(-8deg); opacity: 0.55; }
.DynamicBackgrounds-emptyCards > span:nth-child(2) { transform: translate(-11px, -4px) rotate(-4deg); opacity: 0.8; }
.DynamicBackgrounds-empty:hover .DynamicBackgrounds-emptyCards > span:nth-child(1) { transform: translate(-38px, -10px) rotate(-12deg); }
.DynamicBackgrounds-empty:hover .DynamicBackgrounds-emptyCards > span:nth-child(2) { transform: translate(-19px, -5px) rotate(-6deg); }
.DynamicBackgrounds-empty:hover .DynamicBackgrounds-emptyCards > span:nth-child(3) { border-color: color-mix(in srgb, var(--dbm-accent) 60%, transparent); }
.DynamicBackgrounds-emptyTitle {
  color: var(--dbm-text);
  font-size: 17px;
  font-weight: 800;
}
.DynamicBackgrounds-emptyHint {
  max-width: 420px;
  color: var(--dbm-text-muted);
  font-size: 13px;
  line-height: 1.4;
}
.DynamicBackgrounds-emptyButton {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 8px 18px 8px 14px;
  border: 1px solid var(--dbm-accent);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring);
}
.DynamicBackgrounds-emptyButton:hover { transform: translateY(-2px) scale(1.04); border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-emptyButton:active { transform: scale(0.97); }
.DynamicBackgrounds-emptyButton:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}

.DynamicBackgrounds-popoutInner .DynamicBackgrounds-content { position: relative; }
.DynamicBackgrounds-dropOverlay {
  position: absolute;
  inset: 0 -10px -18px -10px;
  z-index: 40;
  display: grid;
  place-items: center;
  border-radius: 0 0 3px 32px;
  background: rgba(6, 7, 12, 0.88);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 260ms var(--dbm-ease-out), visibility 0s 260ms;
}
.DynamicBackgrounds-dropOverlay.on {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transition: opacity 200ms var(--dbm-ease-out), visibility 0s;
}
.DynamicBackgrounds-dropFrame {
  position: absolute;
  inset: 16px 22px 24px 22px;
  width: calc(100% - 44px);
  height: calc(100% - 40px);
  overflow: visible;
}
.DynamicBackgrounds-dropFrame rect {
  width: calc(100% - 3px);
  height: calc(100% - 3px);
  fill: color-mix(in srgb, var(--dbm-accent) 7%, transparent);
  stroke: var(--dbm-accent);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 12 12;
}
.DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropFrame rect {
  animation: DynamicBackgrounds-dropDash 1.2s linear infinite;
}
@keyframes DynamicBackgrounds-dropDash {
  to { stroke-dashoffset: -24; }
}
.DynamicBackgrounds-dropMsg {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: var(--dbm-text);
}
.DynamicBackgrounds-dropPlus { color: var(--dbm-accent); }
.DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropPlus {
  animation: DynamicBackgrounds-dropPop 520ms var(--dbm-ease-spring) both;
}
@keyframes DynamicBackgrounds-dropPop {
  from { transform: scale(0.4); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
.DynamicBackgrounds-dropText {
  font-size: 18px;
  font-weight: 800;
  max-width: 420px;
  text-align: center;
  overflow-wrap: anywhere;
}

.DynamicBackgrounds-popoutWrap:focus { outline: none; }

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-stackFan { transform: none !important; transition: none !important; }
  .DynamicBackgrounds-stackFan::before { transform: none; transition: opacity 120ms linear; }
  .DynamicBackgrounds-seg .DynamicBackgrounds-segThumb,
  .DynamicBackgrounds-barBtn,
  .DynamicBackgrounds-chip,
  .DynamicBackgrounds-addTile,
  .DynamicBackgrounds-emptyCards > span,
  .DynamicBackgrounds-emptyButton,
  .DynamicBackgrounds-imageData { transition: none; }
  .DynamicBackgrounds-imageSkeleton::after,
  .DynamicBackgrounds-stackNow { animation: none; }
  .DynamicBackgrounds-quickMenu,
  .DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropFrame rect,
  .DynamicBackgrounds-dropOverlay.on .DynamicBackgrounds-dropPlus { animation: none; }
}

.DynamicBackgrounds-backup {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  width: min(760px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface);
  color: var(--dbm-text);
  box-shadow: 0 24px 60px rgba(0, 0, 0, .8);
  font: inherit;
}
.DynamicBackgrounds-backup::backdrop { background: rgba(8, 6, 13, .66); }
.DynamicBackgrounds-fullHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px 12px;
}
.DynamicBackgrounds-fullHead h2,
.DynamicBackgrounds-fullCard h3 { margin: 0; color: inherit; font-weight: 800; }
.DynamicBackgrounds-fullHead h2 { font-size: 22px; }
.DynamicBackgrounds-fullCard h3 { font-size: 17px; }
.DynamicBackgrounds-fullColumns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; padding: 6px 22px 22px; }
.DynamicBackgrounds-fullCard,
.DynamicBackgrounds-fullState { display: flex; flex-direction: column; gap: 14px; }
.DynamicBackgrounds-fullState { padding: 6px 22px 22px; }
.DynamicBackgrounds-fullCard {
  padding: 18px;
  border-radius: var(--dbm-radius-card);
  background: var(--dbm-surface-raised);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-fullCard > button { margin-top: auto; align-self: flex-start; }
.DynamicBackgrounds-fullBtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 36px;
  padding: 6px 16px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-fullHead .DynamicBackgrounds-fullBtn { min-height: 30px; }
.DynamicBackgrounds-fullBtn.primary { border-color: var(--dbm-rose); background: var(--dbm-rose); color: #170712; }
.DynamicBackgrounds-fullBtn:hover:enabled { border-color: var(--dbm-text); border-radius: var(--dbm-radius-swap); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-fullBtn:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }
.DynamicBackgrounds-fullBtn:disabled { border-style: dashed; color: var(--dbm-text-muted); background: var(--dbm-surface); cursor: default; }
.DynamicBackgrounds-emptyActions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 12px; }
.DynamicBackgrounds-emptyActions .DynamicBackgrounds-emptyButton { margin-top: 0; }
.DynamicBackgrounds-fullPack { display: flex; align-items: center; gap: 18px; color: var(--dbm-text-muted); font-size: 13px; }
.DynamicBackgrounds-fullPack b { color: var(--dbm-text); font-size: 22px; font-weight: 800; line-height: 1.15; }
.DynamicBackgrounds-fullFan { position: relative; flex: none; width: 104px; height: 74px; }
.DynamicBackgrounds-fullFan span {
  position: absolute;
  inset: 10px 0 0 12px;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow-rest);
}
.DynamicBackgrounds-fullFan img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
.DynamicBackgrounds-fullFan span:nth-child(1) { transform: translate(-12px, 2px) rotate(-7deg); }
.DynamicBackgrounds-fullFan span:nth-child(2) { transform: translate(-6px, -4px) rotate(-3deg); }
.DynamicBackgrounds-fullFan span:nth-child(3) { transform: translateY(-10px); }
.DynamicBackgrounds-fullFan.empty span { border: 2px dashed var(--dbm-edge); background: var(--dbm-surface-raised); box-shadow: none; }
.DynamicBackgrounds-fullLine,
.DynamicBackgrounds-fullStatus { margin: 0; color: var(--dbm-text-muted); font-size: 13px; line-height: 1.45; }
.DynamicBackgrounds-fullStatus { display: flex; gap: 10px; }
.DynamicBackgrounds-fullStatus strong { color: var(--dbm-text); }
.DynamicBackgrounds-fullStatus > span { min-width: 16px; text-align: center; font-size: 16px; font-weight: 800; }
.DynamicBackgrounds-fullStatus.warn > span { color: #f0bc5e; }
.DynamicBackgrounds-fullStatus.bad > span { color: var(--dbm-danger-text); }
.DynamicBackgrounds-fullStatus.good > span { color: #7fe0a8; }
.DynamicBackgrounds-fullStatus.info > span { color: var(--dbm-cyan); }
.DynamicBackgrounds-fullActions { display: flex; flex-wrap: wrap; gap: 10px; }
.DynamicBackgrounds-fullProgress > div:last-child {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
  color: var(--dbm-text-muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.DynamicBackgrounds-fullTrack { position: relative; height: 8px; margin: 5px 0; border-radius: 1px 5px; background: var(--dbm-field); box-shadow: 0 0 0 1px var(--dbm-line); }
.DynamicBackgrounds-fullTrack i { display: block; width: var(--full-progress); height: 100%; border-radius: inherit; background: var(--dbm-rim); box-shadow: var(--dbm-glow-rest); }
.DynamicBackgrounds-fullTrack b { position: absolute; top: -6px; left: var(--full-progress); width: 20px; height: 20px; transform: translateX(-50%); background: var(--dbm-text); mask: var(--dbm-heart) center / contain no-repeat; }
.DynamicBackgrounds-fullTrack:not([aria-valuenow]) b { display: none; }
@media (max-width: 580px) {
  .DynamicBackgrounds-fullColumns { grid-template-columns: 1fr; }
}
@media (forced-colors: active) {
  .DynamicBackgrounds-fullTrack i { background: Highlight; forced-color-adjust: none; }
}

.DynamicBackgrounds-exportOverlay {
  position: absolute;
  inset: 0;
  z-index: 100;
  display: grid;
  grid-template-rows: auto 1fr;
  overflow: hidden;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface);
  color: var(--dbm-text);
}
.DynamicBackgrounds-exportHead {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  background: var(--dbm-surface-raised);
  border-bottom: 1px solid var(--dbm-line);
}
.DynamicBackgrounds-exportTitle {
  margin: 0;
  color: var(--dbm-text);
  font-size: 17px;
  font-weight: 800;
}
.DynamicBackgrounds-exportActions {
  display: flex;
  gap: 8px;
}
.DynamicBackgrounds-exportButton {
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  padding: 7px 16px;
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), background-color var(--dbm-dur-fast) ease, opacity var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-exportButton:hover { transform: translateY(-1px) scale(1.03); border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-exportButton:active { transform: scale(0.97); }
.DynamicBackgrounds-exportButton:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}
.DynamicBackgrounds-exportButton:disabled { opacity: 0.6; cursor: default; transform: none; }
.DynamicBackgrounds-exportButton.primary {
  border-color: var(--dbm-accent);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
}
.DynamicBackgrounds-exportButton.primary:hover { border-color: var(--dbm-text); background: var(--dbm-accent); }
.DynamicBackgrounds-exportButton:disabled:hover { box-shadow: none; }
.DynamicBackgrounds-exportNote {
  margin: 8px 0 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
}
.DynamicBackgrounds-exportProgress {
  position: absolute;
  inset: auto 0 -1px;
  height: 3px;
  overflow: hidden;
  background: var(--dbm-line);
}
.DynamicBackgrounds-importProgress {
  height: 3px;
  overflow: hidden;
  margin: -8px 12px 12px 2px;
  background: var(--dbm-line);
}
.DynamicBackgrounds-exportProgressFill {
  height: 100%;
  background: var(--dbm-rim);
  transform-origin: left center;
  transition: transform 320ms var(--dbm-ease-out);
}
.DynamicBackgrounds-exportGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
  padding: 20px;
  overflow-y: auto;
  align-content: start;
}
.DynamicBackgrounds-exportCard {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: var(--dbm-surface-raised);
  border-radius: var(--dbm-radius-md);
  padding: 10px;
  border: 1px solid var(--dbm-line);
}
.DynamicBackgrounds-exportThumb {
  width: 100%;
  height: 100px;
  object-fit: cover;
  border-radius: var(--dbm-radius-sm);
  margin-bottom: 8px;
}
.DynamicBackgrounds-exportName {
  font-size: 12px;
  text-align: center;
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
  color: var(--dbm-text-muted);
}
.DynamicBackgrounds-exportCard .DynamicBackgrounds-exportButton {
  padding: 5px 12px;
  font-size: 12px;
  width: 100%;
}

