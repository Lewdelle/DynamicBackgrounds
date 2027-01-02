.DynamicBackgrounds-settingsView {
  display: flex;
  flex-direction: column;
  min-height: 0;
  animation: DynamicBackgrounds-rise 320ms var(--dbm-ease-out) backwards;
}
.DynamicBackgrounds-settingsTop {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 4px 12px 12px 2px;
}
.DynamicBackgrounds-settingsHeading {
  margin: 0;
  color: var(--dbm-text);
  font-size: 17px;
  font-weight: 800;
}
.DynamicBackgrounds-settingsBody {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  max-height: min(calc(100vh - 216px), 64vh);
  overflow-y: auto;
  padding: 2px 12px 12px 2px;
}
.DynamicBackgrounds-settingsSection {
  padding: 14px 16px 16px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-sectionHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.DynamicBackgrounds-sectionTitle {
  margin: 0;
  color: color-mix(in srgb, var(--dbm-accent) 40%, var(--dbm-text));
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.DynamicBackgrounds-sectionHint {
  margin: 6px 0 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
.DynamicBackgrounds-sectionBody {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 14px;
}
.DynamicBackgrounds-sectionReset {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-sectionReset:hover:not(:disabled) {
  background: var(--dbm-surface-hover);
  color: var(--dbm-text);
}
.DynamicBackgrounds-sectionReset:disabled { opacity: 0.4; cursor: default; }

.DynamicBackgrounds-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.DynamicBackgrounds-row.is-disabled { opacity: 0.45; }
.DynamicBackgrounds-row.stacked { flex-direction: column; align-items: stretch; gap: 8px; }
.DynamicBackgrounds-row.slider { display: grid; grid-template-columns: 104px minmax(0, 1fr) 118px 26px; gap: 14px; }
.DynamicBackgrounds-rowText { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.DynamicBackgrounds-rowLabel { color: var(--dbm-text); font-size: 14px; font-weight: 600; }
.DynamicBackgrounds-rowNote { color: var(--dbm-text-muted); font-size: 12px; line-height: 1.35; }
.DynamicBackgrounds-rowValue { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
.DynamicBackgrounds-rowUnit { flex: 0 0 22px; width: 22px; color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-valueReset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: var(--dbm-radius-sm);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text-muted);
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-valueReset:hover:not(:disabled) { background: var(--dbm-surface-hover); color: var(--dbm-accent); }
.DynamicBackgrounds-valueReset:disabled { opacity: 0.3; cursor: default; }
.DynamicBackgrounds-valueReset:focus-visible { outline: 2px solid var(--dbm-accent); outline-offset: 2px; }

.DynamicBackgrounds-keyControls { display: flex; align-items: center; gap: 8px; flex: none; }
.DynamicBackgrounds-keyBtn,
.DynamicBackgrounds-keyClear {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-keyBtn { min-width: 96px; }
.DynamicBackgrounds-keyBtn.empty { color: var(--dbm-text-muted); }
.DynamicBackgrounds-keyBtn.recording { background: var(--dbm-accent); color: var(--dbm-on-accent); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-keyBtn:hover:not(.recording),
.DynamicBackgrounds-keyClear:hover:not(:disabled) { background: var(--dbm-surface-hover); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-keyClear:disabled { opacity: 0.3; cursor: default; }
.DynamicBackgrounds-keyBtn:focus-visible,
.DynamicBackgrounds-keyClear:focus-visible { outline: 2px solid var(--dbm-accent); outline-offset: 2px; }

.DynamicBackgrounds-switch {
  position: relative;
  flex: none;
  width: 44px;
  height: 26px;
  padding: 0;
  box-sizing: border-box;
  border: 1px solid var(--dbm-edge);
  border-radius: 2px 11px;
  background: var(--dbm-field);
  cursor: pointer;
  transition: box-shadow var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-switch.on { border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-switch:hover:not(:disabled) { border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-switch:disabled { cursor: default; }
.DynamicBackgrounds-switchKnob {
  position: absolute;
  top: 4px;
  left: 4px;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 2px solid var(--dbm-text-muted);
  border-radius: 1px 7px;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring);
}
.DynamicBackgrounds-switch.on .DynamicBackgrounds-switchKnob { transform: translateX(18px); border-color: var(--dbm-rose); background: var(--dbm-rose); }

input.DynamicBackgrounds-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 22px;
  margin: 0;
  background: transparent;
  cursor: pointer;
}
input.DynamicBackgrounds-range::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 1px 5px;
  background: linear-gradient(to right, transparent var(--fill, 0%), var(--dbm-field) var(--fill, 0%)), var(--dbm-rim);
}
input.DynamicBackgrounds-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 22px;
  height: 20px;
  margin-top: -7px;
  border: 0;
  background: var(--dbm-heart) center / contain no-repeat;
  transition: transform var(--dbm-dur-fast) var(--dbm-ease-spring);
}
input.DynamicBackgrounds-range:hover::-webkit-slider-thumb { transform: scale(1.14); filter: drop-shadow(-3px -2px 4px #5fe6f2) drop-shadow(3px 2px 4px #ff5fae); }
input.DynamicBackgrounds-range:disabled { cursor: default; }
input.DynamicBackgrounds-numField {
  width: 66px;
  box-sizing: border-box;
  padding: 5px 8px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-sm);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.DynamicBackgrounds-switch:focus-visible,
.DynamicBackgrounds-sectionReset:focus-visible,
.DynamicBackgrounds-fxTile:focus-visible,
input.DynamicBackgrounds-range:focus-visible,
input.DynamicBackgrounds-numField:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}

.DynamicBackgrounds-fxGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 10px;
}
.DynamicBackgrounds-fxTile {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 4px 4px 6px;
  border: 2px solid transparent;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), box-shadow var(--dbm-dur-fast) ease, background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-fxTile:hover { transform: translateY(-2px); background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-fxTile.on {
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-fxStage {
  position: relative;
  display: block;
  height: 76px;
  overflow: hidden;
  isolation: isolate;
  border-radius: var(--dbm-radius-sm);
  background: #05060d;
}
.DynamicBackgrounds-fxTile[data-kind="hover"] .DynamicBackgrounds-fxStage { height: 96px; }
.DynamicBackgrounds-fxLabel { padding: 0 4px; font-size: 12.5px; font-weight: 700; }
.DynamicBackgrounds-fxTile.locked { opacity: 0.55; cursor: default; color: var(--dbm-text); }
.DynamicBackgrounds-fxTile.locked:hover { transform: none; background: var(--dbm-surface); box-shadow: inset 0 0 0 1px var(--dbm-line); }
.DynamicBackgrounds-fxLocked {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--dbm-text-muted);
}
.DynamicBackgrounds-fxHint {
  padding: 0 4px;
  color: var(--dbm-text-muted);
  font-size: 11px;
  line-height: 1.3;
}
.DynamicBackgrounds-fxCheck {
  position: absolute;
  top: 11px;
  right: 11px;
  box-sizing: content-box;
  padding: 3px;
  border-radius: 1px 8px;
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
}

.DynamicBackgrounds-pv { position: absolute; inset: 0; display: block; }
.DynamicBackgrounds-pv.a {
  background: radial-gradient(circle at 72% 30%, rgba(255, 255, 255, 0.9) 0 6%, transparent 7%), linear-gradient(135deg, #3b2a7a, #12123a 72%);
}
.DynamicBackgrounds-pv.b {
  background: radial-gradient(circle at 28% 62%, rgba(255, 255, 255, 0.9) 0 8%, transparent 9%), linear-gradient(135deg, var(--dbm-accent), #ffb347);
  opacity: 0;
}
.DynamicBackgrounds-fxTile[data-kind="transition"] .DynamicBackgrounds-pv.b {
  animation: var(--pv) 1400ms ease-in-out -560ms infinite alternate both paused;
}
.DynamicBackgrounds-fxTile[data-kind="ambient"] .DynamicBackgrounds-pv.a {
  animation: var(--pv, none) 1700ms ease-in-out -500ms infinite alternate both paused;
}
.DynamicBackgrounds-fxTile[data-kind="ambient"] .DynamicBackgrounds-pv.over {
  animation: var(--pvo, none) 1700ms linear -300ms infinite both paused;
}
.DynamicBackgrounds-fxTile:is(:hover, :focus-visible, .is-fresh) .DynamicBackgrounds-pv {
  animation-play-state: running !important;
}
.DynamicBackgrounds-fxTile[data-fx="grain"] .DynamicBackgrounds-pv.over {
  background-image: radial-gradient(rgba(255, 255, 255, 0.8) 0.7px, transparent 0.8px), radial-gradient(rgba(0, 0, 0, 0.7) 0.7px, transparent 0.8px);
  background-size: 4px 4px, 5px 5px;
  opacity: 0.55;
  animation-timing-function: steps(5);
}
.DynamicBackgrounds-fxTile[data-fx="scanlines"] .DynamicBackgrounds-pv.over {
  background-image: repeating-linear-gradient(to bottom, rgba(0, 0, 0, 0.5) 0 2px, transparent 2px 6px);
}
.DynamicBackgrounds-fxTile[data-fx="none"] .DynamicBackgrounds-pv.a { background: linear-gradient(135deg, #2a2d4a, #12123a 72%); }

@keyframes DynamicBackgrounds-pv-fade     { 0%, 8% { opacity: 0; } 70%, 100% { opacity: 1; } }
@keyframes DynamicBackgrounds-pv-slide    { 0%, 8% { opacity: 0; transform: translateX(-100%); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-slideup  { 0%, 8% { opacity: 0; transform: translateY(100%); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-zoom     { 0%, 8% { opacity: 0; transform: scale(1.25); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-zoomout  { 0%, 8% { opacity: 0; transform: scale(0.75); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-blur     { 0%, 8% { opacity: 0; filter: blur(8px); } 70%, 100% { opacity: 1; filter: blur(0); } }
@keyframes DynamicBackgrounds-pv-spin     { 0%, 8% { opacity: 0; transform: rotate(-14deg) scale(1.4); } 70%, 100% { opacity: 1; transform: none; } }
@keyframes DynamicBackgrounds-pv-curtain  { 0%, 8% { opacity: 0; clip-path: inset(0 50% 0 50%); } 70%, 100% { opacity: 1; clip-path: inset(0 0 0 0); } }
@keyframes DynamicBackgrounds-pv-wipe     { 0%, 8% { opacity: 0; clip-path: inset(0 100% 0 0); } 70%, 100% { opacity: 1; clip-path: inset(0 0 0 0); } }
@keyframes DynamicBackgrounds-pv-iris     { 0%, 8% { opacity: 0; clip-path: circle(0% at 50% 50%); } 70%, 100% { opacity: 1; clip-path: circle(80% at 50% 50%); } }
@keyframes DynamicBackgrounds-pv-heart    { 0%, 8% { opacity: 1; clip-path: ${herz.zu}; } 70%, 100% { opacity: 1; clip-path: ${herz.voll}; } }
@keyframes DynamicBackgrounds-pv-smoke    { 0%, 8% { mask-position: 0 0; } 70%, 100% { mask-position: 0 100%; } }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="heart"] .DynamicBackgrounds-fxStage { --bm-herz-r: ${herzVorschau}px; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="heart"] .DynamicBackgrounds-pv.b { animation-delay: -320ms; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="smoke"] .DynamicBackgrounds-pv.b { opacity: 1; animation: none; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="smoke"] .DynamicBackgrounds-pv.a {
  z-index: 1;
  mask-image: var(--bm-tex-rauchMaske);
  mask-size: 100% 400%;
  mask-repeat: no-repeat;
  animation: DynamicBackgrounds-pv-smoke 1400ms ease-in-out -560ms infinite alternate both paused;
}
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="pixel"] .DynamicBackgrounds-pv.b { opacity: 1; animation: none; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="pixel"] .DynamicBackgrounds-pv.a {
  z-index: 1;
  image-rendering: pixelated;
  mask-image: var(--bm-tex-pixelMaske);
  mask-size: ${PIXEL_B * 2}px ${PIXEL_H * PIXEL_BILDER * 2}px;
  mask-repeat: no-repeat;
  animation: DynamicBackgrounds-pv-pixel 1400ms steps(${PIXEL_BILDER - 1}, end) -560ms infinite alternate both paused;
}
@keyframes DynamicBackgrounds-pv-pixel { 0%, 8% { mask-position: 50% 0; } 70%, 100% { mask-position: 50% -${PIXEL_H * (PIXEL_BILDER - 1) * 2}px; } }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="ink"] .DynamicBackgrounds-pv.b {
  opacity: 1;
  z-index: 1;
  --bm-ink1: 0px; --bm-ink2: 0px; --bm-ink3: 0px;
  mask-image: var(--bm-tex-tinteA), var(--bm-tex-tinteB), var(--bm-tex-tinteC);
  mask-repeat: no-repeat;
  mask-size: var(--bm-ink1) var(--bm-ink1), var(--bm-ink2) var(--bm-ink2), var(--bm-ink3) var(--bm-ink3);
  mask-position: calc(26px - var(--bm-ink1) / 2) calc(20px - var(--bm-ink1) / 2), calc(78px - var(--bm-ink2) / 2) calc(54px - var(--bm-ink2) / 2), calc(52px - var(--bm-ink3) / 2) calc(40px - var(--bm-ink3) / 2);
}
@keyframes DynamicBackgrounds-pv-ink { 0%, 8% { --bm-ink1: 0px; --bm-ink2: 0px; --bm-ink3: 0px; } 70%, 100% { --bm-ink1: 440px; --bm-ink2: 440px; --bm-ink3: 440px; } }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="shatter"] .DynamicBackgrounds-pv.b { opacity: 1; animation: none; }
.DynamicBackgrounds-fxTile[data-kind="transition"][data-fx="shatter"] .DynamicBackgrounds-pv.a {
  z-index: 1;
  animation: DynamicBackgrounds-pv-shatter 1400ms ease-in -560ms infinite alternate both paused;
}
@keyframes DynamicBackgrounds-pv-shatter { 0%, 8% { opacity: 1; transform: none; } 70%, 100% { opacity: 0; transform: translate(var(--tx), var(--ty)) rotate(var(--tr)); } }

.DynamicBackgrounds-fxTile[data-kind="atmosphere"] .DynamicBackgrounds-pv.over { background-repeat: no-repeat; animation: var(--pvo, none) 2600ms ease-in-out -900ms infinite alternate both paused; }
.DynamicBackgrounds-fxTile[data-fx="smoke"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-smoke; background-image: var(--bm-tex-rauchBild); background-size: 100% 100%; }
.DynamicBackgrounds-fxTile[data-fx="glitter"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-glitter; background-image: var(--bm-tex-glitzerC), var(--bm-tex-glitzerB); background-size: 320% auto, 320% auto; background-position: 30% 40%, 70% 60%; animation-duration: 1500ms; }
.DynamicBackgrounds-fxTile[data-fx="snow"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-snow; background-image: var(--bm-tex-schneeNah), var(--bm-tex-schneeMitte); background-size: 420px auto, 300px auto; background-repeat: repeat; animation-timing-function: linear; }
.DynamicBackgrounds-fxTile[data-fx="blossoms"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-blossoms; background-image: var(--bm-tex-blatt0), var(--bm-tex-blatt1), var(--bm-tex-blatt2), var(--bm-tex-blatt0); background-size: 22px 22px, 30px 30px, 18px 18px, 26px 26px; background-position: 15% 20%, 45% 60%, 75% 30%, 88% 75%; }
.DynamicBackgrounds-fxTile[data-fx="fireflies"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-glitter; background-image: var(--bm-tex-leuchtA), var(--bm-tex-leuchtB), var(--bm-tex-leuchtA), var(--bm-tex-leuchtB); background-size: 26px 26px, 40px 40px, 20px 20px, 32px 32px; background-position: 18% 28%, 52% 62%, 78% 24%, 86% 74%; animation-duration: 1800ms; }
.DynamicBackgrounds-fxTile[data-fx="hearts"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-hearts; background-image: var(--bm-tex-herz0), var(--bm-tex-herz1), var(--bm-tex-herz2), var(--bm-tex-herz0); background-size: 18px 18px, 28px 28px, 16px 16px, 22px 22px; background-position: 14% 22%, 44% 58%, 72% 26%, 88% 70%; }
.DynamicBackgrounds-fxTile[data-fx="shootingstars"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-stern; background-image: var(--bm-tex-sternschnuppe); background-size: 80% auto; background-position: center; }
.DynamicBackgrounds-fxTile[data-fx="rain"][data-kind="atmosphere"] .DynamicBackgrounds-pv.over { --pvo: DynamicBackgrounds-pva-regen; background-image: linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0.4)), var(--bm-tex-regenTropfen), var(--bm-tex-regenTropfen), var(--bm-tex-regenTropfen), var(--bm-tex-regenTropfen); background-size: 2px 22px, 34px 34px, 22px 22px, 26px 26px, 18px 18px; background-position: 32% 34%, 32% 66%, 70% 30%, 14% 24%, 84% 72%; animation-timing-function: ease-in-out; }
@keyframes DynamicBackgrounds-pva-hearts { from { transform: translate3d(0, 10px, 0) rotate(-6deg); } to { transform: translate3d(0, -10px, 0) rotate(6deg); } }
@keyframes DynamicBackgrounds-pva-stern { from { transform: rotate(24deg) translateX(-34%); opacity: 0.2; } 30%, 70% { opacity: 1; } to { transform: rotate(24deg) translateX(34%); opacity: 0.2; } }
@keyframes DynamicBackgrounds-pva-regen { from { transform: translate3d(0, -3px, 0); } to { transform: translate3d(0, 9px, 0); } }
@keyframes DynamicBackgrounds-pva-smoke { from { transform: translate3d(-6%, 2%, 0) scale(1.05); } to { transform: translate3d(6%, -3%, 0) scale(1.18); } }
@keyframes DynamicBackgrounds-pva-glitter { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
@keyframes DynamicBackgrounds-pva-snow { from { background-position: 0 0, 40px 0; } to { background-position: 0 90px, 40px 140px; } }
@keyframes DynamicBackgrounds-pva-blossoms { from { transform: translate3d(0, -9px, 0) rotate(-20deg); } to { transform: translate3d(0, 12px, 0) rotate(26deg); } }

@keyframes DynamicBackgrounds-pva-kenburns { 0% { transform: scale(1.05); } 100% { transform: scale(1.35) translate(-6%, -5%); } }
@keyframes DynamicBackgrounds-pva-drift    { 0% { transform: scale(1.16) translateX(-8%); } 100% { transform: scale(1.16) translateX(8%); } }
@keyframes DynamicBackgrounds-pva-pulse    { 0% { transform: scale(1); } 100% { transform: scale(1.14); } }
@keyframes DynamicBackgrounds-pva-sway     { 0% { transform: rotate(-6deg) scale(1.3); } 100% { transform: rotate(6deg) scale(1.3); } }
@keyframes DynamicBackgrounds-pva-dream    { 0% { filter: hue-rotate(-70deg) saturate(1.2); } 100% { filter: hue-rotate(70deg) saturate(1.2); } }
@keyframes DynamicBackgrounds-pva-glitch {
  0%, 50% { transform: translate(0, 0); }
  56% { transform: translate(-7px, 0); }
  62% { transform: translate(6px, 2px); }
  68% { transform: translate(-3px, -2px); }
  74%, 100% { transform: translate(0, 0); }
}
@keyframes DynamicBackgrounds-pva-grain    { 0% { background-position: 0 0, 1px 2px; } 100% { background-position: 9px 6px, 4px 8px; } }
@keyframes DynamicBackgrounds-pva-scanlines { 0% { background-position-y: 0; } 100% { background-position-y: 6px; } }

.DynamicBackgrounds-fxStack {
  position: absolute;
  inset: 0;
  min-height: 0;
  border-radius: 0;
  animation: none;
  cursor: inherit;
}
.DynamicBackgrounds-fxStack:hover { transform: none; }
.DynamicBackgrounds-fxStack .DynamicBackgrounds-stackFan { zoom: 0.46; margin-top: 12px; }
.DynamicBackgrounds-fxCard {
  background: #2a2c3a;
}
.DynamicBackgrounds-fxCard.c0 { background: linear-gradient(135deg, var(--dbm-accent), var(--dbm-accent-2)); }
.DynamicBackgrounds-fxCard.c1 { background: linear-gradient(135deg, #2dd4bf, #3b82f6); }
.DynamicBackgrounds-fxCard.c2 { background: linear-gradient(135deg, #f59e0b, #ef4444); }
.DynamicBackgrounds-fxDice {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--dbm-accent);
}
.DynamicBackgrounds-fxTile:is(:hover, :focus-visible, .is-fresh) .DynamicBackgrounds-fxDice svg {
  animation: DynamicBackgrounds-pvDice 700ms ease-in-out infinite;
}
@keyframes DynamicBackgrounds-pvDice {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-14deg); }
  75% { transform: rotate(14deg); }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-settingsView,
  .DynamicBackgrounds-fxTile .DynamicBackgrounds-pv,
  .DynamicBackgrounds-fxDice svg,
  .DynamicBackgrounds-fxStack .DynamicBackgrounds-fxCard { animation: none !important; }
  .DynamicBackgrounds-switchKnob,
  .DynamicBackgrounds-fxTile,
  input.DynamicBackgrounds-range::-webkit-slider-thumb { transition: none; }
}

