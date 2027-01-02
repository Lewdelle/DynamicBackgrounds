.DynamicBackgrounds-categoryStack {
  position: relative;
  overflow: visible;
  min-height: 0;
  cursor: pointer;
  border-radius: var(--dbm-radius-card);
  transition: transform 180ms cubic-bezier(0.22,0.61,0.36,1), background-color 180ms ease;
}

.DynamicBackgrounds-stackFan {
  position: relative;
  display: block;
  height: 176px;
  box-sizing: border-box;
  pointer-events: none;
  transform: perspective(760px) rotateX(0deg) rotateY(0deg);
  transform-origin: 50% 85%;
  transition: transform 620ms var(--dbm-ease-spring);
}
.DynamicBackgrounds-stackCards {
  position: absolute;
  inset: 0;
}
.DynamicBackgrounds-stackRing {
  display: none;
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 190px;
  height: 120px;
  border-radius: var(--dbm-radius-card);
  pointer-events: none;
  will-change: transform;
  backface-visibility: hidden;
  transform-style: preserve-3d;
}
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackFan,
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-stackFan {
  transition: transform 140ms var(--dbm-ease-out);
}

.DynamicBackgrounds-stackFan::before {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -18px;
  width: 250px;
  height: 84px;
  margin-left: -125px;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--dbm-accent) 62%, transparent), transparent);
  opacity: 0;
  transform: scale(0.7);
  transition: opacity 320ms var(--dbm-ease-out), transform 420ms var(--dbm-ease-spring);
  pointer-events: none;
}
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackFan::before,
.DynamicBackgrounds-addTile:hover .DynamicBackgrounds-stackFan::before {
  opacity: 0.85;
  transform: scale(1);
}

.DynamicBackgrounds-stackBadge {
  position: absolute;
  top: -6px;
  left: calc(50% + 103px);
  transform: translateX(-100%);
  z-index: 500;
  min-width: 22px;
  box-sizing: border-box;
  padding: 2px 8px;
  border-radius: var(--dbm-radius-sm);
  background: #0e0b14;
  border: 1px solid var(--dbm-edge);
  color: var(--dbm-text);
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease, border-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackBadge {
  background: var(--dbm-accent);
  border-color: transparent;
  color: var(--dbm-on-accent);
}

.DynamicBackgrounds-stackCard {
  position: absolute;
  left: 50%;
  bottom: 0;
  display: block;
  width: 190px;
  height: 120px;
  border-radius: var(--dbm-radius-card);
  box-shadow: var(--dbm-glow-rest), 0 10px 26px rgba(0,0,0,0.45);
  pointer-events: auto;
  will-change: transform;
  backface-visibility: hidden;
  transform-style: preserve-3d;
}
.DynamicBackgrounds-stackImg {
  display: block;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  object-fit: cover;
  border-radius: inherit;
  border: 2px solid transparent;
  background: linear-gradient(var(--dbm-surface), var(--dbm-surface)) padding-box, var(--dbm-rim) border-box;
}
.DynamicBackgrounds-stackCard.is-queued {
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
}
:is(.DynamicBackgrounds-popoutWrap[data-frame="golden"], .DynamicBackgrounds-popoutWrap[data-frame="rainbow"]) .DynamicBackgrounds-stackImg {
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: none;
}

.DynamicBackgrounds-categoryLabel {
  display: flex;
  align-items: baseline;
  justify-content: center;
  color: var(--dbm-text);
  gap: 8px;
  margin-top: 10px;
  padding: 0 2px;
  font-size: 13px;
  line-height: 1.3;
}

.DynamicBackgrounds-categoryName {
  color: var(--dbm-text);
  font-weight: 700;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.DynamicBackgrounds-imageWrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: var(--dbm-radius-md);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  outline: 2px solid transparent;
  outline-offset: 0;
  cursor: grab;
  transform: perspective(700px) rotateX(0deg) rotateY(0deg);
  transition: outline-color 400ms, box-shadow 300ms, translate 360ms var(--dbm-ease-spring), transform 620ms var(--dbm-ease-spring);
}

.DynamicBackgrounds-imageWrapper:active {
  cursor: grabbing;
}

.DynamicBackgrounds-imageWrapper::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.14);
  pointer-events: none;
}
.DynamicBackgrounds-imageWrapper:is(:hover, .selected, :focus-visible)::before {
  padding: 2px;
  box-sizing: border-box;
  background: var(--dbm-rim);
  box-shadow: none;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
}

.DynamicBackgrounds-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.DynamicBackgrounds-image.late {
  animation: DynamicBackgrounds-imageFadeIn 250ms cubic-bezier(0.4, 0, 0.2, 1);
}

@keyframes DynamicBackgrounds-imageFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.DynamicBackgrounds-imageWrapper:hover {
  translate: 0 -3px;
  transform: perspective(700px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg));
  box-shadow: var(--dbm-glow), 0 14px 28px rgba(0, 0, 0, 0.55);
  transition: outline-color 400ms, box-shadow 300ms, translate 360ms var(--dbm-ease-spring), transform 140ms var(--dbm-ease-out);
}

.DynamicBackgrounds-imageWrapper.selected {
  box-shadow: var(--dbm-glow), 0 4px 12px rgba(0, 0, 0, 0.3);
}

.DynamicBackgrounds-imageWrapper.selected:hover {
  box-shadow: var(--dbm-glow), 0 14px 28px rgba(0, 0, 0, 0.55);
}

.DynamicBackgrounds-imageWrapper:focus-visible {
  outline-color: #fff;
  outline-offset: 2px;
}

.DynamicBackgrounds-imageWrapper.dragging {
  opacity: 0.5;
  scale: 0.95;
}

.DynamicBackgrounds-imageWrapper.drag-over {
  outline-color: var(--green-430, #43b581);
  scale: 1.02;
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton {
  position: absolute;
  top: 8px;
  z-index: 3;
  display: flex;
  padding: 4px;
  border: none;
  border-radius: var(--dbm-radius-ctl);
  color: #fff;
  cursor: pointer;
  opacity: 0;
  transition: background-color var(--dbm-dur-fast), color var(--dbm-dur-fast), opacity var(--dbm-dur) var(--dbm-ease-out), scale var(--dbm-dur) var(--dbm-ease-spring);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton {
  left: 8px;
  background-color: rgba(8, 9, 18, 0.62);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton {
  right: 8px;
  background-color: var(--dbm-danger);
}

.DynamicBackgrounds-imageWrapper:hover .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper:hover .DynamicBackgrounds-deleteButton,
.DynamicBackgrounds-imageWrapper:focus-within .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper:focus-within .DynamicBackgrounds-deleteButton,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:focus-visible,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:focus-visible {
  opacity: 1;
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton.active {
  opacity: 1;
  background-color: rgba(8, 9, 18, 0.78);
  color: var(--dbm-accent);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton.active svg {
  filter: drop-shadow(0 0 4px color-mix(in srgb, var(--dbm-accent) 70%, transparent));
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:hover,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:focus-visible {
  scale: 1.12;
  background-color: rgba(8, 9, 18, 0.88);
  color: var(--dbm-accent);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:hover,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:focus-visible {
  scale: 1.12;
  background-color: color-mix(in srgb, var(--dbm-danger) 82%, #000);
}

.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-favoriteButton:focus-visible,
.DynamicBackgrounds-imageWrapper .DynamicBackgrounds-deleteButton:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 1px;
}

.DynamicBackgrounds-imageWrapper.confirming .DynamicBackgrounds-favoriteButton,
.DynamicBackgrounds-imageWrapper.confirming .DynamicBackgrounds-deleteButton {
  visibility: hidden;
}

.DynamicBackgrounds-nowBadge {
  position: absolute;
  top: 8px;
  left: 50%;
  translate: -50% 0;
  z-index: 3;
  padding: 2px 9px;
  border-radius: var(--dbm-radius-sm);
  background-color: var(--dbm-text);
  color: #170712;
  font-size: 11px;
  font-weight: 800;
  line-height: 16px;
  pointer-events: none;
}

.DynamicBackgrounds-nowBadge::before { content: "\\25B6\\00A0" / ""; }
.DynamicBackgrounds-stackNow > .DynamicBackgrounds-nowBadge {
  top: auto;
  bottom: 8px;
  left: 8px;
  translate: none;
}

.DynamicBackgrounds-imageData {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  padding: 24px 8px 8px;
  background: linear-gradient(to bottom, rgba(6, 7, 14, 0), rgba(6, 7, 14, 0.72));
  opacity: 0;
  transform: translateY(5px);
  pointer-events: none;
  transition: opacity var(--dbm-dur-fast), transform var(--dbm-dur-fast) var(--dbm-ease-out);
}

.DynamicBackgrounds-imageWrapper:hover .DynamicBackgrounds-imageData,
.DynamicBackgrounds-imageWrapper:focus-within .DynamicBackgrounds-imageData {
  opacity: 1;
  transform: translateY(0);
}

.DynamicBackgrounds-imageData span {
  padding: 1px 8px;
  border-radius: var(--dbm-radius-ctl);
  background: color-mix(in srgb, var(--dbm-surface) 90%, transparent);
  color: var(--dbm-text-muted);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.DynamicBackgrounds-imageSkeleton {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--dbm-surface-raised);
}
.DynamicBackgrounds-imageSkeleton::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.07) 50%, transparent 70%);
  transform: translateX(-100%);
  animation: DynamicBackgrounds-sheen 1100ms var(--dbm-ease-out) 1 forwards;
}
@keyframes DynamicBackgrounds-sheen {
  to { transform: translateX(100%); }
}

.DynamicBackgrounds-imageError {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  font-size: 12px;
  font-weight: 600;
}
.DynamicBackgrounds-imageError svg { color: var(--dbm-danger-text); }

.DynamicBackgrounds-confirm {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border-radius: inherit;
  background: rgba(6, 7, 14, 0.84);
  cursor: default;
  animation: DynamicBackgrounds-confirmIn 200ms var(--dbm-ease-out);
}
.DynamicBackgrounds-confirmText {
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 700;
}
.DynamicBackgrounds-confirmButtons {
  display: flex;
  gap: 8px;
}
.DynamicBackgrounds-confirmDelete,
.DynamicBackgrounds-confirmCancel {
  border: 0;
  padding: 6px 14px;
  border-radius: var(--dbm-radius-ctl);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring), background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-confirmDelete {
  background: var(--dbm-danger-text);
  color: #170712;
}
.DynamicBackgrounds-confirmCancel {
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
}
.DynamicBackgrounds-confirmDelete:hover,
.DynamicBackgrounds-confirmCancel:hover {
  transform: scale(1.07);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-confirmDelete:focus-visible,
.DynamicBackgrounds-confirmCancel:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
@keyframes DynamicBackgrounds-confirmIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.DynamicBackgrounds-categoryStack:hover {
  transform: translateY(-3px);
}

.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-categoryName {
  color: var(--dbm-text);
}

.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard {
  box-shadow: var(--dbm-glow), 0 10px 26px rgba(0, 0, 0, 0.45);
}

.DynamicBackgrounds-stackNow {
  position: absolute;
  inset: 0;
  z-index: 2;
  box-sizing: border-box;
  border-radius: inherit;
  box-shadow: var(--dbm-glow);
  pointer-events: none;
  animation: DynamicBackgrounds-stackNowIn var(--dbm-dur) var(--dbm-ease-out) 320ms backwards;
}
@keyframes DynamicBackgrounds-stackNowIn {
  from { opacity: 0; transform: scale(1.05); }
}
.DynamicBackgrounds-stackNow::after {
  content: '';
  position: absolute;
  inset: 0;
  padding: 3px;
  box-sizing: border-box;
  border-radius: inherit;
  background: var(--dbm-rim);
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}

.DynamicBackgrounds-categoryStack[data-hover="jelly"]:is(:hover, .is-fresh) > .DynamicBackgrounds-stackFan {
  animation: DynamicBackgrounds-jelly 780ms var(--dbm-ease-out);
}
@keyframes DynamicBackgrounds-jelly {
  0%, 100% { scale: 1 1; }
  16%      { scale: 1.1 0.88; }
  34%      { scale: 0.94 1.08; }
  52%      { scale: 1.04 0.97; }
  72%      { scale: 0.99 1.01; }
}

@keyframes DynamicBackgrounds-cardBump {
  0%, 100% { scale: 1; rotate: 0deg; }
  35%      { scale: 1.05; rotate: -1.6deg; }
  70%      { scale: 0.98; rotate: 0.8deg; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-categoryStack[data-hover] :is(.DynamicBackgrounds-stackCard, .DynamicBackgrounds-stackNow, .DynamicBackgrounds-stackFan) {
    translate: none !important;
    rotate: none !important;
    scale: none !important;
    animation: none !important;
  }
}

.DynamicBackgrounds-categoryStack:focus {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}

.DynamicBackgrounds-imageWrapper:hover::after,
.DynamicBackgrounds-trophyCard[data-tier]:hover::after,
.DynamicBackgrounds-categoryStack:hover .DynamicBackgrounds-stackCard:is(.is-top, .is-travel)::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(circle at var(--holo-x, 50%) var(--holo-y, 50%), rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0) 55%),
    linear-gradient(115deg, rgba(255, 255, 255, 0) 18%, rgba(255, 90, 170, 0.16) 36%, rgba(255, 226, 90, 0.14) 45%, rgba(90, 235, 200, 0.16) 54%, rgba(120, 140, 255, 0.16) 63%, rgba(255, 255, 255, 0) 82%);
  background-size: 100% 100%, 260% 260%;
  background-position: 0 0, var(--holo-x, 50%) var(--holo-y, 50%);
  animation: DynamicBackgrounds-holoIn 220ms ease-out;
}
@keyframes DynamicBackgrounds-holoIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-imageWrapper:hover { translate: none; }
}

.DynamicBackgrounds-searchBox {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 38px;
  padding: 0 5px 0 14px;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: var(--dbm-radius-ctl);
  background: linear-gradient(var(--dbm-field), var(--dbm-field)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-searchBox > svg { flex: none; color: var(--dbm-text-muted); }
.DynamicBackgrounds-searchBox input {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: 0;
  background: none;
  color: var(--dbm-text);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
}
.DynamicBackgrounds-searchBox input::placeholder { color: var(--dbm-text-muted); }
.DynamicBackgrounds-searchClose {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  cursor: pointer;
}
.DynamicBackgrounds-searchBox:focus-within,
.DynamicBackgrounds-searchClose:focus-visible,
.DynamicBackgrounds-textInput:focus-visible,
.DynamicBackgrounds-editButton:focus-visible,
.DynamicBackgrounds-save:focus-visible,
.DynamicBackgrounds-focusStage:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }
.DynamicBackgrounds-searchInfo {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 10px 12px 0;
  color: var(--dbm-text-muted);
  font-size: 13px;
}
.DynamicBackgrounds-searchInfo b { color: var(--dbm-text); }
.DynamicBackgrounds-searchInfo.empty {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
}
.DynamicBackgrounds-emptyTitle { overflow-wrap: anywhere; }
.DynamicBackgrounds-gridWrapper > .DynamicBackgrounds-figure {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 0;
  margin-bottom: 4px;
}
.DynamicBackgrounds-figure > .DynamicBackgrounds-imageWrapper { flex: none; }
.DynamicBackgrounds-figureName {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
  line-height: 1.4;
  color: var(--dbm-text);
}
.DynamicBackgrounds-figureName b,
.DynamicBackgrounds-figureName span,
.DynamicBackgrounds-figureOriginal { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-figureName span { max-width: 43%; margin-left: auto; }
.DynamicBackgrounds-figureName span,
.DynamicBackgrounds-figureOriginal { color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-hit { background: none; color: inherit; text-decoration: underline 2px var(--dbm-rose); text-underline-offset: 2px; }
.DynamicBackgrounds-ownMark {
  position: absolute;
  right: 8px;
  bottom: 8px;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: var(--dbm-radius-sm);
  background: #0e0b14;
  color: var(--dbm-text);
  font-size: 11px;
  font-weight: 700;
}
.DynamicBackgrounds-ownMark svg { color: var(--dbm-rose); }
.DynamicBackgrounds-rename {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  box-sizing: border-box;
  border-radius: inherit;
  background: rgba(6, 7, 14, 0.94);
  cursor: default;
}
.DynamicBackgrounds-imageWrapper:has(.DynamicBackgrounds-rename) { min-height: 120px; transform: none; translate: none; }
.DynamicBackgrounds-textInput {
  width: 100%;
  min-height: 30px;
  padding: 0 8px;
  box-sizing: border-box;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
}
.DynamicBackgrounds-textInput.bad { border-color: var(--dbm-danger-text); }
.DynamicBackgrounds-fieldNote {
  margin: 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
.DynamicBackgrounds-fieldNote.bad { color: var(--dbm-danger-text); font-weight: 600; }
.DynamicBackgrounds-rename .DynamicBackgrounds-confirmButtons { justify-content: flex-start; }
.DynamicBackgrounds-renameCount { color: var(--dbm-text-muted); font-size: 11px; text-align: right; }
.DynamicBackgrounds-save,
.DynamicBackgrounds-editButton.primary {
  border: 1px solid var(--dbm-accent);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-save { padding: 5px 12px; }
.DynamicBackgrounds-editButton {
  min-height: 36px;
  padding: 0 16px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}
.DynamicBackgrounds-editButton.small { min-height: 30px; padding: 0 10px; font-size: 12px; }
.DynamicBackgrounds-editButton:hover:not(:disabled),
.DynamicBackgrounds-save:hover:not(:disabled),
.DynamicBackgrounds-searchClose:hover { border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-editButton:disabled,
.DynamicBackgrounds-save:disabled {
  border: 1px dashed var(--dbm-edge);
  background: none;
  color: var(--dbm-text-muted);
  cursor: default;
}
.DynamicBackgrounds-focusEditor {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: clamp(16px, 2.4vw, 32px);
  overflow: auto;
  border: 0;
  background: #080910;
  color: var(--dbm-text);
  font: inherit;
  font-size: 14px;
  color-scheme: dark;
}
.DynamicBackgrounds-focusHead {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
  margin-bottom: 18px;
}
.DynamicBackgrounds-focusHead h2 { margin: 0; font-size: 22px; font-weight: 800; }
.DynamicBackgrounds-focusHead span { color: var(--dbm-text-muted); overflow-wrap: anywhere; }
.DynamicBackgrounds-focusLayout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 26%);
  align-items: start;
  gap: 20px 26px;
}
.DynamicBackgrounds-focusStage {
  position: relative;
  justify-self: center;
  width: min(100%, calc(68vh * var(--ratio)));
  aspect-ratio: var(--ratio);
  padding: 0;
  border: 0;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface);
  box-shadow: var(--dbm-glow-rest), 0 0 0 1px var(--dbm-edge);
  cursor: crosshair;
}
.DynamicBackgrounds-focusStage img,
.DynamicBackgrounds-focusStage::after {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  pointer-events: none;
}
.DynamicBackgrounds-focusStage::after,
.DynamicBackgrounds-cut::before { content: ''; background: #000; opacity: var(--dim); }
.DynamicBackgrounds-focusPoint {
  position: absolute;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  box-sizing: border-box;
  translate: -50% -50%;
  border: 2px solid #fff;
  border-radius: var(--dbm-radius-md);
  box-shadow: 0 0 0 2px #0e0b14, var(--dbm-glow);
  color: var(--dbm-rose);
  pointer-events: none;
}
.DynamicBackgrounds-focusPoint svg { filter: drop-shadow(0 1px 2px #0e0b14); }
.DynamicBackgrounds-focusSide { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.DynamicBackgrounds-focusSide h3 { margin: 0; color: var(--dbm-text-muted); font-size: 13px; font-weight: 700; }
.DynamicBackgrounds-cuts { display: grid; grid-template-columns: 1.6fr 0.72fr; gap: 12px; }
.DynamicBackgrounds-cut {
  position: relative;
  overflow: hidden;
  aspect-ratio: var(--ratio);
  border-radius: var(--dbm-radius-md);
  background-size: cover;
  box-shadow: 0 0 0 1px var(--dbm-edge);
}
.DynamicBackgrounds-cut::before { position: absolute; inset: 0; }
.DynamicBackgrounds-cut i { position: absolute; background: rgba(248, 244, 251, 0.33); border-radius: 1px 5px; }
.DynamicBackgrounds-cut .rail { inset: 0 auto 0 0; width: 5%; }
.DynamicBackgrounds-cut .line { inset: 8% auto auto 7%; width: 16%; height: 4%; }
.DynamicBackgrounds-cut .composer { inset: auto 5% 7% 22%; height: 9%; }
.DynamicBackgrounds-cutName { margin-top: 5px; color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-valueCard {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-valueTop { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.DynamicBackgrounds-valueTop > span { color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-valueTop button { margin-left: auto; }
.DynamicBackgrounds-focusBar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 16px; }
.DynamicBackgrounds-focusBar > span { flex: 1 1 220px; }
.DynamicBackgrounds-focusPlaceholder {
  display: grid;
  place-items: center;
  min-height: 120px;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
}
.DynamicBackgrounds-focusPlaceholder.bad { border: 1px dashed var(--dbm-danger-text); color: var(--dbm-danger-text); }
@media (max-width: 1099px) {
  .DynamicBackgrounds-focusLayout { grid-template-columns: minmax(0, 1fr); }
  .DynamicBackgrounds-focusSide { width: min(100%, 430px); justify-self: center; }
}
@media (forced-colors: active) {
  .DynamicBackgrounds-searchBox,
  .DynamicBackgrounds-focusStage,
  .DynamicBackgrounds-focusPoint,
  .DynamicBackgrounds-cut { border: 1px solid CanvasText; }
}

