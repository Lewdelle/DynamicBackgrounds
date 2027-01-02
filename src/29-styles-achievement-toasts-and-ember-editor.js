.DynamicBackgrounds-trophyToasts {
  position: fixed;
  top: 44px;
  right: 16px;
  z-index: 10001;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  pointer-events: none;
}
.DynamicBackgrounds-trophyToast {
  --tc: #ffd166;
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  min-width: 230px;
  max-width: 320px;
  padding: 10px 18px 10px 12px;
  overflow: hidden;
  border: 2px solid var(--tc);
  border-radius: 12px;
  background: #232428;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.5), 0 0 14px color-mix(in srgb, var(--tc) 35%, transparent);
  color: #f4f5fa;
  cursor: pointer;
  pointer-events: auto;
}
.DynamicBackgrounds-trophyToast[data-tier="bronze"] { --tc: #cd7f32; }
.DynamicBackgrounds-trophyToast[data-tier="silver"] { --tc: #c9d1d9; }
.DynamicBackgrounds-trophyToast[data-tier="rainbow"] {
  border-color: transparent;
  background:
    linear-gradient(#232428, #232428) padding-box,
    linear-gradient(90deg, #ff5e7e, #ffd166, #5eead4, #7c8cff, #ff5e7e) border-box;
  background-size: 100% 100%, 200% 100%;
  background-repeat: no-repeat, repeat-x;
  background-origin: padding-box, border-box;
}
.DynamicBackgrounds-trophyToast[data-motion] { animation: DynamicBackgrounds-toastIn 320ms ease-out backwards; }
.DynamicBackgrounds-trophyToast[data-tier="rainbow"][data-motion] {
  animation: DynamicBackgrounds-toastIn 320ms ease-out backwards, DynamicBackgrounds-toastFlow 4s linear infinite;
}
.DynamicBackgrounds-trophyToast[data-leaving] {
  opacity: 0;
  transform: translateX(14px);
  transition: opacity 220ms ease, transform 220ms ease;
}
.DynamicBackgrounds-trophyToastIcon {
  flex: none;
  display: inline-flex;
  color: var(--tc);
}
.DynamicBackgrounds-trophyToast[data-tier="rainbow"] .DynamicBackgrounds-trophyToastIcon { color: #ffd166; }
.DynamicBackgrounds-trophyToastText {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.DynamicBackgrounds-trophyToastName {
  font-size: 14px;
  font-weight: 800;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-trophyToastTier {
  color: var(--tc);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.DynamicBackgrounds-trophyToast[data-tier="rainbow"] .DynamicBackgrounds-trophyToastTier { color: #c9d1d9; }
.DynamicBackgrounds-trophyToastReward {
  margin-top: 2px;
  color: #dbdee1;
  font-size: 12px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-trophyToastShine {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(105deg, rgba(255, 255, 255, 0) 35%, rgba(255, 255, 255, 0.32) 50%, rgba(255, 255, 255, 0) 65%);
  transform: translateX(-120%);
  animation: DynamicBackgrounds-toastShine 900ms ease-out 350ms 1 forwards;
}
@keyframes DynamicBackgrounds-toastIn {
  from { opacity: 0; transform: translateX(24px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes DynamicBackgrounds-toastShine {
  from { transform: translateX(-120%); }
  to { transform: translateX(120%); }
}
@keyframes DynamicBackgrounds-toastFlow {
  from { background-position: 0 0, 0 0; }
  to { background-position: 0 0, 200% 0; }
}

.DynamicBackgrounds-trophyToast[data-style="holo"]::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(115deg, rgba(255, 255, 255, 0) 15%, rgba(255, 90, 170, 0.22) 34%, rgba(255, 226, 90, 0.2) 44%, rgba(90, 235, 200, 0.22) 54%, rgba(120, 140, 255, 0.22) 64%, rgba(255, 255, 255, 0) 84%);
  background-size: 260% 100%;
  background-position: 20% 0;
}
.DynamicBackgrounds-trophyToast[data-style="holo"][data-motion]::after { animation: DynamicBackgrounds-toastHolo 3.2s ease-in-out infinite alternate; }
@keyframes DynamicBackgrounds-toastHolo {
  from { background-position: 0% 0; }
  to { background-position: 100% 0; }
}
.DynamicBackgrounds-trophyToast[data-style="neon"][data-tier] {
  border-color: #5ff3ff;
  background: #080a12;
  box-shadow: 0 0 0 1px rgba(95, 243, 255, 0.35), 0 0 16px rgba(95, 243, 255, 0.65), 0 0 34px rgba(255, 64, 216, 0.35), inset 0 0 14px rgba(95, 243, 255, 0.22);
}
.DynamicBackgrounds-trophyToast[data-style="neon"][data-tier][data-motion] { animation: DynamicBackgrounds-toastIn 320ms ease-out backwards; }
.DynamicBackgrounds-trophyToast[data-style="neon"] .DynamicBackgrounds-trophyToastName { text-shadow: 0 0 8px rgba(95, 243, 255, 0.6); }
.DynamicBackgrounds-trophyToast[data-style="retro"][data-tier] {
  border: 4px solid var(--tc);
  border-radius: 0;
  background: #1b1f33;
  box-shadow: none;
  clip-path: polygon(0 4px, 4px 4px, 4px 0, calc(100% - 4px) 0, calc(100% - 4px) 4px, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 4px calc(100% - 4px), 0 calc(100% - 4px));
  font-family: "Lucida Console", "Courier New", monospace;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.DynamicBackgrounds-trophyToast[data-style="retro"][data-tier][data-motion] { animation: DynamicBackgrounds-toastIn 400ms steps(5) backwards; }
.DynamicBackgrounds-trophyToast[data-style="minimal"][data-tier] {
  border: 1px solid color-mix(in srgb, var(--tc) 60%, transparent);
  border-radius: 8px;
  background: #232428;
  box-shadow: none;
}

.DynamicBackgrounds-emberCanvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}
.DynamicBackgrounds-emberEditor {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding-top: 2.5vh;
  gap: 12px;
  background: rgba(6, 7, 14, 0.94);
  color: #f4f5fa;
  font-size: 14px;
}
.DynamicBackgrounds-emberStage {
  position: relative;
  overflow: hidden;
  border-radius: 3px 32px;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(244, 245, 250, 0.12);
}
.DynamicBackgrounds-emberStage.waiting { cursor: crosshair; }
.DynamicBackgrounds-emberZoom {
  position: absolute;
  inset: 0;
  transform-origin: 0 0;
}
.DynamicBackgrounds-emberZoomInfo {
  position: absolute;
  left: 10px;
  bottom: 8px;
  padding: 2px 8px;
  border-radius: 1px 9px;
  background: rgba(6, 7, 14, 0.7);
  color: #f4f5fa;
  font-size: 12px;
  pointer-events: none;
}
.DynamicBackgrounds-emberStage.panning { cursor: grabbing; }
.DynamicBackgrounds-emberImage {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;
}
.DynamicBackgrounds-emberMarks {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.DynamicBackgrounds-emberMark {
  position: absolute;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  box-sizing: border-box;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55);
  font: 700 9px/12px sans-serif;
  text-align: center;
  color: #fff;
  transform: scale(var(--ember-unzoom, 1));
}
.DynamicBackgrounds-emberMark::after { content: ""; position: absolute; inset: -8px; border-radius: 50%; }
.DynamicBackgrounds-emberStage:not(.waiting) .DynamicBackgrounds-emberMark { pointer-events: auto; cursor: grab; touch-action: none; }
.DynamicBackgrounds-emberMark.rise { border-color: #ffd166; border-style: dashed; }
.DynamicBackgrounds-emberLines { position: absolute; inset: 0; width: 100%; height: 100%; }
.DynamicBackgrounds-emberLines line { stroke: rgba(255, 255, 255, 0.55); stroke-width: 1.5; stroke-dasharray: 4 5; vector-effect: non-scaling-stroke; }
.DynamicBackgrounds-emberStage:not(.waiting) .DynamicBackgrounds-emberLines { opacity: 0.35; }
.DynamicBackgrounds-emberStage:hover:not(.waiting) .DynamicBackgrounds-emberMark { opacity: 0.8; }
.DynamicBackgrounds-emberStage .DynamicBackgrounds-emberMark.chosen { opacity: 1 !important; box-shadow: 0 0 0 2px var(--db-accent-1, #ff4f9a); }
.DynamicBackgrounds-emberMark.ember { border-color: #ff9a4a; }
.DynamicBackgrounds-emberMark.lips { border-color: #ff6fae; }
.DynamicBackgrounds-emberMark.aim { border-style: dashed; }
.DynamicBackgrounds-emberStage:not(.waiting) .DynamicBackgrounds-emberMark { opacity: 0.35; }
.DynamicBackgrounds-emberBar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px 18px;
  max-width: 94vw;
  padding: 10px 18px;
  border-radius: 3px 32px;
  background: #181422;
  border: 1px solid rgba(244, 245, 250, 0.12);
}
.DynamicBackgrounds-emberText { font-weight: 700; }
.DynamicBackgrounds-emberOptions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  max-width: min(94vw, 1500px);
  max-height: 31vh;
  overflow-y: auto;
  font-size: 13px;
}
.DynamicBackgrounds-emberChoice { flex: 1 0 100%; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.DynamicBackgrounds-emberCard {
  flex: 1 1 360px;
  max-width: 700px;
  padding: 10px 14px;
  border-radius: 2px 16px;
  background: #181422;
  border: 1px solid rgba(244, 245, 250, 0.1);
}
.DynamicBackgrounds-emberHead { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 8px; }
.DynamicBackgrounds-emberTitle { font-size: 15px; font-weight: 800; margin-right: auto; }
.DynamicBackgrounds-emberRows { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 5px 18px; }
.DynamicBackgrounds-emberGroup {
  display: flex;
  align-items: center;
  gap: 7px;
}
.DynamicBackgrounds-emberGroup.wide { grid-column: 1 / -1; flex-wrap: wrap; }
.DynamicBackgrounds-emberGroup:not(.wide) .DynamicBackgrounds-emberLabel { flex: 0 0 118px; }
.DynamicBackgrounds-emberLabel { font-weight: 700; opacity: 0.8; }
.DynamicBackgrounds-emberLabel:empty { display: none; }
.DynamicBackgrounds-emberValue { min-width: 48px; font-variant-numeric: tabular-nums; }
.DynamicBackgrounds-emberRange { flex: 1; min-width: 70px; accent-color: var(--db-accent-1, #ff4f9a); cursor: pointer; }
.DynamicBackgrounds-emberOptions .DynamicBackgrounds-emberButton { padding: 5px 11px; }
.DynamicBackgrounds-emberOptions .DynamicBackgrounds-emberButton[aria-pressed="true"] {
  background: var(--db-accent-1, #ff4f9a);
  color: var(--db-accent-1-contrast, #020204);
}
.DynamicBackgrounds-emberSwatch {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}
.DynamicBackgrounds-emberSwatch[aria-pressed="true"] { border-color: #fff; }
.DynamicBackgrounds-emberSwatch:focus-visible, .DynamicBackgrounds-emberRange:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.DynamicBackgrounds-emberButtons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.DynamicBackgrounds-emberButton {
  border: 0;
  border-radius: 2px 14px;
  padding: 7px 16px;
  background: #262033;
  color: inherit;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-emberButton[hidden] { display: none; }
.DynamicBackgrounds-emberButton:hover { background: #342c46; box-shadow: -5px -4px 16px -5px rgba(95, 230, 242, 0.8), 5px 4px 16px -5px rgba(255, 95, 174, 0.85); }
.DynamicBackgrounds-emberButton.primary {
  background: var(--db-accent-1, #ff4f9a);
  color: var(--db-accent-1-contrast, #020204);
}
.DynamicBackgrounds-emberButton.danger:hover { background: #d6403f; }
.DynamicBackgrounds-emberButton:disabled {
  opacity: 0.45;
  cursor: default;
}
.DynamicBackgrounds-emberButton:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.DynamicBackgrounds-emberButton.locked svg { width: 11px; height: 11px; margin-right: 5px; vertical-align: -1px; }
.DynamicBackgrounds-colorField {
  width: 38px;
  height: 30px;
  padding: 2px;
  border: 1px solid rgba(244, 245, 250, 0.2);
  border-radius: 2px 14px;
  background: transparent;
  cursor: pointer;
}

.DynamicBackgrounds-smokeCanvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}
.DynamicBackgrounds-bgContainer[data-rauch="laeuft"] > .DynamicBackgrounds-smokeCanvas {
  filter: var(--dynbg-filter);
}
.DynamicBackgrounds-bgContainer:not([data-rauch="laeuft"]) > .DynamicBackgrounds-smokeCanvas {
  visibility: hidden;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-rauch][data-fading] .DynamicBackgrounds-bg:not(.active) {
  mask-image: none;
  transform: none;
  transition: none;
  opacity: 1;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-rauch="laeuft"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  opacity: 0;
}

