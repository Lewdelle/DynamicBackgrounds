.DynamicBackgrounds-bgContainer[data-ambient="kenburns"] {
  animation: bm-kenburns calc(40s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-kenburns {
  0%   { transform: scale(1.06) translate3d(0, 0, 0); }
  50%  { transform: scale(1.14) translate3d(-2.5%, -1.8%, 0); }
  100% { transform: scale(1.06) translate3d(0, 0, 0); }
}

.DynamicBackgrounds-bgContainer[data-ambient="drift"] {
  animation: bm-drift calc(26s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-drift {
  0%   { transform: scale(1.05) translate3d(-1.2%, 0, 0); }
  50%  { transform: scale(1.05) translate3d(1.2%, -0.8%, 0); }
  100% { transform: scale(1.05) translate3d(-1.2%, 0, 0); }
}

.DynamicBackgrounds-bgContainer[data-ambient="pulse"] {
  animation: bm-pulse calc(14s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-pulse {
  0%, 100% { transform: scale(1.02); filter: brightness(1); }
  50%      { transform: scale(1.05); filter: brightness(1.08); }
}

.DynamicBackgrounds-bgContainer[data-ambient="sway"] {
  animation: bm-sway calc(22s * var(--dynbg-ambient-factor, 1)) ease-in-out infinite;
}
@keyframes bm-sway {
  0%, 100% { transform: rotate(-2deg) scale(1.1); }
  50%      { transform: rotate(2deg) scale(1.1); }
}

.DynamicBackgrounds-bgContainer[data-ambient="dream"]::before {
  content: '';
  position: absolute;
  inset: -50%;
  z-index: 1;
  pointer-events: none;
  opacity: 0.26;
  background: linear-gradient(135deg, #ff7ab8, #9b7bff 28%, #5ad1ff 52%, #7dffc6 74%, #ffd37a);
  animation: bm-dream calc(70s * var(--dynbg-ambient-factor, 1)) linear infinite;
}
@keyframes bm-dream {
  to { transform: rotate(360deg); }
}

.DynamicBackgrounds-bgContainer[data-ambient="glitch"] {
  animation: bm-glitch calc(6s * var(--dynbg-ambient-factor, 1)) steps(1) infinite;
}
/* Die Keyframes für bm-glitch erzeugt updateGlitchKeyframes(). */

.DynamicBackgrounds-bgContainer[data-ambient="grain"]::before,
.DynamicBackgrounds-bgContainer[data-ambient="scanlines"]::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

.DynamicBackgrounds-bgContainer[data-ambient="grain"]::before {
  background-image:
    radial-gradient(rgba(255,255,255,0.55) 0.5px, transparent 0.6px),
    radial-gradient(rgba(0,0,0,0.45) 0.5px, transparent 0.6px);
  background-size: 3px 3px, 4px 4px;
  background-position: 0 0, 1px 2px;
  opacity: 0.16;
  mix-blend-mode: overlay;
  animation: bm-grain calc(0.7s * var(--dynbg-ambient-factor, 1)) steps(4) infinite;
}
@keyframes bm-grain {
  0%   { background-position: 0 0, 1px 2px; }
  25%  { background-position: 1px 2px, 2px 0; }
  50%  { background-position: 2px 1px, 0 1px; }
  75%  { background-position: 0 2px, 2px 2px; }
  100% { background-position: 0 0, 1px 2px; }
}

.DynamicBackgrounds-bgContainer[data-ambient="scanlines"]::before {
  background-image: repeating-linear-gradient(
    to bottom,
    rgba(0,0,0,0.22) 0 1px,
    transparent 1px 3px
  );
  opacity: 0.5;
  animation: bm-scanroll calc(8s * var(--dynbg-ambient-factor, 1)) linear infinite;
}
@keyframes bm-scanroll {
  0%   { background-position-y: 0; }
  100% { background-position-y: 3px; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-bgContainer[data-ambient] { animation: none !important; }
  .DynamicBackgrounds-bgContainer[data-ambient]::before { animation: none !important; }
  .DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg,
  .DynamicBackgrounds-bgContainer[data-transition="smoke"][data-fading] .DynamicBackgrounds-bg,
  .DynamicBackgrounds-bgContainer[data-transition="pixel"][data-fading] .DynamicBackgrounds-bg,
  .DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg { transition: none !important; }
}

.DynamicBackgrounds-bgContainer[data-parallax] {
  transition: translate 0.7s cubic-bezier(0.2, 0.8, 0.2, 1), scale 0.4s ease-out;
}

.DynamicBackgrounds-atmo {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  contain: strict;
}
.DynamicBackgrounds-atmo[data-paused] * { animation-play-state: paused !important; }
.DynamicBackgrounds-atmoLayer {
  position: absolute;
  background-repeat: no-repeat;
  background-size: 100% 100%;
}

.DynamicBackgrounds-atmo[data-atmo="smoke"] .DynamicBackgrounds-atmoCanvas { position: absolute; inset: 0; width: 100%; height: 100%; }

.DynamicBackgrounds-atmo[data-atmo="glitter"] .DynamicBackgrounds-atmoLayer { inset: -3%; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l1 { background-image: var(--bm-tex-glitzerA); opacity: calc(var(--bm-atmo-st, 0.6) * 0.7); animation: bm-funkeln-1 calc(3.4s * var(--bm-atmo-f, 1)) ease-in-out infinite, bm-schweben-1 calc(46s * var(--bm-atmo-f, 1)) ease-in-out infinite alternate; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l2 { background-image: var(--bm-tex-glitzerB); opacity: calc(var(--bm-atmo-st, 0.6) * 0.7); animation: bm-funkeln-2 calc(4.7s * var(--bm-atmo-f, 1)) ease-in-out -1.9s infinite, bm-schweben-2 calc(38s * var(--bm-atmo-f, 1)) ease-in-out infinite alternate; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l3 { background-image: var(--bm-tex-glitzerC); opacity: calc(var(--bm-atmo-st, 0.6) * 0.65); animation: bm-funkeln-3 calc(6.1s * var(--bm-atmo-f, 1)) ease-in-out -3s infinite, bm-schweben-1 calc(31s * var(--bm-atmo-f, 1)) ease-in-out -9s infinite alternate; }
.DynamicBackgrounds-atmo[data-atmo="glitter"] .l4 { background-image: var(--bm-tex-glitzerD); opacity: calc(var(--bm-atmo-st, 0.6) * 0.75); animation: bm-funkeln-3 calc(8.3s * var(--bm-atmo-f, 1)) ease-in-out -5s infinite, bm-schweben-2 calc(52s * var(--bm-atmo-f, 1)) ease-in-out -14s infinite alternate; }
@keyframes bm-funkeln-1 { 0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.25); } 45% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.9); } 70% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.45); } }
@keyframes bm-funkeln-2 { 0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.85); } 35% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.2); } 65% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.7); } }
@keyframes bm-funkeln-3 { 0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * 0.15); } 50% { opacity: calc(var(--bm-atmo-st, 0.6) * 1); } }
@keyframes bm-schweben-1 { from { transform: translate3d(-0.8%, 1%, 0); } to { transform: translate3d(0.8%, -1.2%, 0); } }
@keyframes bm-schweben-2 { from { transform: translate3d(1%, -0.6%, 0) scale(1); } to { transform: translate3d(-1%, 0.8%, 0) scale(1.02); } }

.DynamicBackgrounds-atmo[data-atmo="snow"] .DynamicBackgrounds-atmoLayer { left: 0; top: -60%; width: 100%; height: 160%; background-repeat: repeat-y; background-size: 100% 37.5%; }
.DynamicBackgrounds-atmo[data-atmo="snow"] .l1 { background-image: var(--bm-tex-schneeFern); opacity: calc(var(--bm-atmo-st, 0.6) * 0.85); animation: bm-schnee-1 calc(52s * var(--bm-atmo-f, 1)) linear infinite; }
.DynamicBackgrounds-atmo[data-atmo="snow"] .l2 { background-image: var(--bm-tex-schneeMitte); opacity: calc(var(--bm-atmo-st, 0.6) * 0.9); animation: bm-schnee-2 calc(30s * var(--bm-atmo-f, 1)) linear infinite; }
.DynamicBackgrounds-atmo[data-atmo="snow"] .l3 { background-image: var(--bm-tex-schneeNah); opacity: calc(var(--bm-atmo-st, 0.6) * 0.9); animation: bm-schnee-3 calc(16s * var(--bm-atmo-f, 1)) linear infinite; }
@keyframes bm-schnee-1 { 0% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(0.6%, 9.375%, 0); } 50% { transform: translate3d(0, 18.75%, 0); } 75% { transform: translate3d(-0.6%, 28.125%, 0); } 100% { transform: translate3d(0, 37.5%, 0); } }
@keyframes bm-schnee-2 { 0% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(1.2%, 9.375%, 0); } 50% { transform: translate3d(0, 18.75%, 0); } 75% { transform: translate3d(-1.2%, 28.125%, 0); } 100% { transform: translate3d(0, 37.5%, 0); } }
@keyframes bm-schnee-3 { 0% { transform: translate3d(0, 0, 0); } 25% { transform: translate3d(2.2%, 9.375%, 0); } 50% { transform: translate3d(0, 18.75%, 0); } 75% { transform: translate3d(-2.2%, 28.125%, 0); } 100% { transform: translate3d(0, 37.5%, 0); } }

.DynamicBackgrounds-atmo[data-atmo="blossoms"] .DynamicBackgrounds-petal {
  position: absolute;
  left: var(--x);
  top: 0;
  width: var(--s);
  height: var(--s);
  background-size: contain;
  background-position: center;
  background-repeat: no-repeat;
  opacity: calc(var(--bm-atmo-st, 0.6) * var(--o, 0.9));
  animation: bm-blatt calc(var(--d, 12s) * var(--bm-atmo-f, 1)) linear var(--v, 0s) infinite;
}
@keyframes bm-blatt {
  0%   { transform: translate3d(0, -15vh, 0) rotate(0deg) rotateY(0deg); }
  25%  { transform: translate3d(var(--sw), 22vh, 0) rotate(calc(var(--rot) * 0.25)) rotateY(calc(var(--flip) * 0.25)); }
  50%  { transform: translate3d(calc(var(--sw) * -0.6), 52vh, 0) rotate(calc(var(--rot) * 0.5)) rotateY(calc(var(--flip) * 0.5)); }
  75%  { transform: translate3d(var(--sw), 84vh, 0) rotate(calc(var(--rot) * 0.75)) rotateY(calc(var(--flip) * 0.75)); }
  100% { transform: translate3d(0, 115vh, 0) rotate(var(--rot)) rotateY(var(--flip)); }
}

.DynamicBackgrounds-atmo .DynamicBackgrounds-mote {
  position: absolute;
  background-repeat: no-repeat;
  background-size: 100% 100%;
}

.DynamicBackgrounds-atmo[data-atmo="fireflies"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: var(--y0);
  width: var(--s);
  height: var(--s);
  margin: calc(var(--s) / -2) 0 0 calc(var(--s) / -2);
  opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.6);
  animation: bm-kaefer-bahn calc(var(--dm) * var(--bm-atmo-f, 1)) ease-in-out var(--vm) infinite, bm-kaefer-glut calc(var(--dp) * var(--bm-atmo-f, 1)) ease-in-out var(--vp) infinite;
}
@keyframes bm-kaefer-bahn {
  0%, 100% { transform: translate3d(0, 0, 0); }
  28%      { transform: translate3d(var(--ax), calc(var(--ay) * -0.6), 0); }
  55%      { transform: translate3d(calc(var(--ax) * 0.25), var(--ay), 0); }
  80%      { transform: translate3d(calc(var(--ax) * -0.8), calc(var(--ay) * 0.35), 0); }
}
@keyframes bm-kaefer-glut {
  0%, 100% { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.06); }
  22%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o)); }
  34%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.42); }
  46%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.95); }
  66%      { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o) * 0.08); }
}

.DynamicBackgrounds-atmo[data-atmo="hearts"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: 0;
  width: var(--s);
  height: var(--s);
  margin-left: calc(var(--s) / -2);
  opacity: calc(var(--bm-atmo-st, 0.6) * var(--o));
  animation: bm-herz-auf calc(var(--d) * var(--bm-atmo-f, 1)) linear var(--v) infinite, bm-herz-wiegen calc(var(--dw) * var(--bm-atmo-f, 1)) ease-in-out var(--vw) infinite alternate;
}
@keyframes bm-herz-auf {
  0%   { translate: 0 108vh; opacity: 0; }
  9%   { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o)); }
  78%  { opacity: calc(var(--bm-atmo-st, 0.6) * var(--o)); }
  100% { translate: 0 -14vh; opacity: 0; }
}
@keyframes bm-herz-wiegen {
  from { transform: translateX(calc(var(--sw) * -1)) rotate(calc(var(--rot) * -1)); }
  to   { transform: translateX(var(--sw)) rotate(var(--rot)); }
}

.DynamicBackgrounds-atmo[data-atmo="shootingstars"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: var(--y0);
  width: var(--w);
  aspect-ratio: 16 / 1;
  margin-top: calc(var(--w) / -32);
  rotate: var(--ang);
  opacity: 0;
  background-image: var(--bm-tex-sternschnuppe);
  animation: bm-stern calc(var(--d) * var(--bm-atmo-f, 1)) linear var(--v) infinite;
}
@keyframes bm-stern {
  0%   { opacity: 0; transform: translateX(0); animation-timing-function: cubic-bezier(0.25, 0.6, 0.45, 1); }
  0.7% { opacity: calc(var(--bm-atmo-st, 0.6) * 1.4); }
  4%   { opacity: calc(var(--bm-atmo-st, 0.6) * 1.1); }
  6.5% { opacity: 0; transform: translateX(var(--len)); }
  100% { opacity: 0; transform: translateX(var(--len)); }
}

.DynamicBackgrounds-atmo[data-atmo="rain"] .DynamicBackgrounds-atmoLayer { inset: 0; }
.DynamicBackgrounds-atmo[data-atmo="rain"] .l1 { background-image: var(--bm-tex-regenA); opacity: min(1, calc(var(--bm-atmo-st, 0.6) * 1.5)); }
.DynamicBackgrounds-atmo[data-atmo="rain"] .l2 { background-image: var(--bm-tex-regenB); opacity: min(1, calc(var(--bm-atmo-st, 0.6) * 1.5)); }
.DynamicBackgrounds-atmo[data-atmo="rain"] .DynamicBackgrounds-mote {
  left: var(--x);
  top: var(--y0);
  width: var(--s);
  height: var(--s);
  margin-left: calc(var(--s) / -2);
  opacity: min(1, calc(var(--bm-atmo-st, 0.6) * 1.5));
}
.DynamicBackgrounds-tropfen {
  position: absolute;
  inset: calc(var(--s) / -2);
  background: var(--bm-tex-regenTropfen) center / 100% 100% no-repeat;
  animation: bm-regen-lauf calc(var(--d) * var(--bm-atmo-f, 1)) ease-in-out var(--v) infinite;
}
.DynamicBackgrounds-spur {
  position: absolute;
  left: calc(var(--s) / 2 - var(--tw) / 2);
  top: calc(var(--s) / 2);
  width: var(--tw);
  height: var(--L);
  transform-origin: 50% 0;
  transform: scaleY(0);
  opacity: 0;
  border-radius: var(--tw);
  background: linear-gradient(to right, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.14) 32%, rgba(255, 255, 255, 0.3) 50%, rgba(255, 255, 255, 0.1) 70%, rgba(255, 255, 255, 0));
  animation: bm-regen-spur calc(var(--d) * var(--bm-atmo-f, 1)) ease-in-out var(--v) infinite;
}
@keyframes bm-regen-lauf {
  0%   { transform: translate3d(0, 0, 0); opacity: 0; }
  5%   { transform: translate3d(0, 0, 0); opacity: 1; }
  13%  { transform: translate3d(0, 0, 0); }
  18%  { transform: translate3d(0, calc(var(--L) * 0.14), 0); }
  25%  { transform: translate3d(0, calc(var(--L) * 0.14), 0); }
  32%  { transform: translate3d(0, calc(var(--L) * 0.5), 0); }
  37%  { transform: translate3d(0, calc(var(--L) * 0.5), 0); }
  44%  { transform: translate3d(0, calc(var(--L) * 0.82), 0); }
  48%  { transform: translate3d(0, calc(var(--L) * 0.82), 0); }
  54%  { transform: translate3d(0, var(--L), 0); opacity: 1; }
  60%  { transform: translate3d(0, var(--L), 0); opacity: 0; }
  100% { transform: translate3d(0, var(--L), 0); opacity: 0; }
}
@keyframes bm-regen-spur {
  0%, 13% { transform: scaleY(0); opacity: 0; }
  18%  { transform: scaleY(0.14); opacity: 1; }
  25%  { transform: scaleY(0.14); }
  32%  { transform: scaleY(0.5); }
  37%  { transform: scaleY(0.5); }
  44%  { transform: scaleY(0.82); }
  48%  { transform: scaleY(0.82); }
  54%  { transform: scaleY(1); opacity: 1; }
  62%  { transform: scaleY(1); opacity: 0.8; }
  86%  { transform: scaleY(1); opacity: 0; }
  100% { transform: scaleY(1); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .DynamicBackgrounds-atmo * { animation: none !important; }
  .DynamicBackgrounds-petal { top: var(--y0, 50%); }
  .DynamicBackgrounds-atmo[data-atmo="hearts"] .DynamicBackgrounds-mote { top: var(--y0, 50%); }
  .DynamicBackgrounds-atmo[data-atmo="shootingstars"] .DynamicBackgrounds-mote { opacity: calc(var(--bm-atmo-st, 0.6) * 0.8); transform: translateX(calc(var(--len) * 0.35)); }
}
`);
  }

