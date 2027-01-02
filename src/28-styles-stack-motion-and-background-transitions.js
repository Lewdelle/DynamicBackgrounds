/* z-index getrennt animiert, sonst ruckelt die Reise. */
@keyframes DynamicBackgrounds-cardFront {
  from, to { z-index: 400; }
}
@keyframes DynamicBackgrounds-cardBehind {
  from, to { z-index: 1; }
}
@keyframes DynamicBackgrounds-cardToBack-shuffle {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), var(--bm-y-from), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.16, 0.9, 0.3, 1);
  }
  34% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + 16px), calc(var(--bm-y-from) - 74px), 0) rotate(6deg) scale(1.07);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.55, 0, 0.35, 1);
  }
  66% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 9px), 0) rotate(calc(var(--bm-rot-to, 0deg) - 1.5deg)) scale(0.96);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  82% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) - 4px), 0) rotate(calc(var(--bm-rot-to, 0deg) + 0.6deg)) scale(1.01);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), var(--bm-y-to), 0) rotate(var(--bm-rot-to, 0deg)) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-fan {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  30% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + 84px), calc(var(--bm-y-from) + -14px), 0) rotate(24deg) scale(1.03);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  70% {
    transform: translate3d(calc(-50% + var(--bm-x-to) + 34px), calc(var(--bm-y-to) + 6px), 0) rotate(calc(var(--bm-rot-to, 0deg) + 12deg)) scale(0.97);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  84% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: 1;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-peek {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.3, 0, 0.3, 1);
  }
  40% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + 66px), calc(var(--bm-y-from) + 44px), 0) rotate(3deg) scale(1);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  75% {
    transform: translate3d(calc(-50% + var(--bm-x-to) + -6px), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(0.98);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  88% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: 1;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-spotlight {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  }
  30% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + -84px), 0) rotate(0deg) scale(1.18);
    opacity: 1;
    animation-timing-function: linear;
  }
  36% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + -84px), 0) rotate(0deg) scale(1.18);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.55, 0, 0.35, 1);
  }
  70% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 6px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(0.92);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  86% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: 1;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-hop {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1);
  }
  22% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + -72px), 0) rotate(-4deg) scale(1.02);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.5);
  }
  58% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 8px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1.06, 0.9);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  72% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + -14px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(0.97, 1.05);
    opacity: 1;
    animation-timing-function: ease-in;
  }
  86% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 2px), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1.02, 0.98);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

@keyframes DynamicBackgrounds-cardToBack-jelly {
  0% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from)), 0) rotate(0deg) scale(1);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  10% {
    transform: translate3d(calc(-50% + var(--bm-x-from)), calc(var(--bm-y-from) + 8px), 0) rotate(0deg) scale(1.14, 0.86);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  28% {
    transform: translate3d(calc(-50% + var(--bm-x-from) + -10px), calc(var(--bm-y-from) + -96px), 0) rotate(-8deg) scale(0.86, 1.2);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  56% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + 14px), 0) rotate(calc(var(--bm-rot-to, 0deg) + 4deg)) scale(1.14, 0.84);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  72% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to) + -6px), 0) rotate(calc(var(--bm-rot-to, 0deg) + -2deg)) scale(0.94, 1.08);
    opacity: 1;
    animation-timing-function: ease-in-out;
  }
  88% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1.02, 0.99);
    opacity: 1;
    animation-timing-function: ease-out;
  }
  100% {
    transform: translate3d(calc(-50% + var(--bm-x-to)), calc(var(--bm-y-to)), 0) rotate(calc(var(--bm-rot-to, 0deg))) scale(1);
    opacity: var(--bm-op-end, 0);
  }
}

#app-mount .${runtime.baseLayer.bg} {
  display: block;
  isolation: isolate;
  overflow: hidden;
}
[data-db-photo="kette"] > :not([data-db-photo]) {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: none !important;
}
[data-db-photo="bild"] > .DynamicBackgrounds-bgContainer { --dynbg-dimming: 0 !important; --dynbg-photo-dimming: 0; }
[data-db-photo="bild"] > .DynamicBackgrounds-bgContainer::after { backdrop-filter: none !important; }
.DynamicBackgrounds-bgContainer {
  --dynbg-filter: grayscale(var(--dynbg-grayscale, 0%)) contrast(var(--dynbg-contrast, 100%)) saturate(var(--dynbg-saturation, 100%));
  position: absolute;
  inset: 0;
  z-index: -1;
  isolation: isolate;
}

.DynamicBackgrounds-bgContainer::after {
  content: "";
  position: absolute;
  inset: 0;
}

.DynamicBackgrounds-bgContainer[data-blur]::after {
  backdrop-filter: blur(var(--dynbg-blur, 0px));
}

.DynamicBackgrounds-bg {
  position: absolute;
  inset: 0;
  opacity: 0;
  transform: translate(0, 0) scale(1);
  background-size: cover;
  background-repeat: no-repeat;
  background-position: var(--dynbg-layer-x, calc(50% - var(--dynbg-position-x, 0%))) var(--dynbg-layer-y, calc(50% - var(--dynbg-position-y, 0%)));
  transition:
    opacity var(--dynbg-transition-duration, 0ms) ease-out,
    transform var(--dynbg-transition-duration, 0ms) ease-out,
    filter 0s;
}

.DynamicBackgrounds-bg.active {
  opacity: 1;
}

.DynamicBackgrounds-bgContainer[data-adjusting] > .DynamicBackgrounds-bg {
  transition-duration: 0s;
}

.DynamicBackgrounds-bgContainer[data-fx] > .DynamicBackgrounds-bg {
  filter: var(--dynbg-filter);
}

.DynamicBackgrounds-bgContainer[data-fading] > .DynamicBackgrounds-bg {
  mix-blend-mode: plus-lighter;
}

.DynamicBackgrounds-bgContainer:not([data-fading]) > .DynamicBackgrounds-bg:not(.active) {
  display: none;
}

.DynamicBackgrounds-bgContainer[data-transition="fade"] .DynamicBackgrounds-bg {
  transition-property: opacity;
}

.DynamicBackgrounds-bgContainer[data-transition="slide"] .DynamicBackgrounds-bg {
  transform: translateX(-100%);
  transition-property: transform;
}
.DynamicBackgrounds-bgContainer[data-transition="slide"] .DynamicBackgrounds-bg.active {
  transform: translateX(0);
}
.DynamicBackgrounds-bgContainer[data-transition="slide"][data-fading] .DynamicBackgrounds-bg[data-raus] {
  inset: 0 -1px;
  transform: translateX(calc(100% - 2px));
}

.DynamicBackgrounds-bgContainer[data-transition="slideup"] .DynamicBackgrounds-bg {
  transform: translateY(100%);
  transition-property: transform;
}
.DynamicBackgrounds-bgContainer[data-transition="slideup"] .DynamicBackgrounds-bg.active {
  transform: translateY(0);
}
.DynamicBackgrounds-bgContainer[data-transition="slideup"][data-fading] .DynamicBackgrounds-bg[data-raus] {
  inset: -1px 0;
  transform: translateY(calc(-100% + 2px));
}
/* Deckend und 1px überlappend: Die Ebenen grenzen aneinander, sonst schiene der Grund durch. */
.DynamicBackgrounds-bgContainer[data-transition="slide"][data-fading] .DynamicBackgrounds-bg,
.DynamicBackgrounds-bgContainer[data-transition="slideup"][data-fading] .DynamicBackgrounds-bg {
  opacity: 1;
  mix-blend-mode: normal;
}

.DynamicBackgrounds-bgContainer[data-transition="zoom"] .DynamicBackgrounds-bg {
  transform: scale(1.25);
}
.DynamicBackgrounds-bgContainer[data-transition="zoom"] .DynamicBackgrounds-bg.active {
  transform: scale(1);
}

.DynamicBackgrounds-bgContainer[data-transition="zoomout"] .DynamicBackgrounds-bg {
  transform: scale(0.75);
}
.DynamicBackgrounds-bgContainer[data-transition="zoomout"] .DynamicBackgrounds-bg.active {
  transform: scale(1);
}

/* filter lässt sich nicht teilweise überschreiben, deshalb müssen die Regler-Variablen mit. */
.DynamicBackgrounds-bgContainer[data-transition="blur"] .DynamicBackgrounds-bg {
  filter: var(--dynbg-filter) blur(24px);
  transition-property: opacity, filter;
}
.DynamicBackgrounds-bgContainer[data-transition="blur"] .DynamicBackgrounds-bg.active {
  filter: var(--dynbg-filter) blur(0px);
}

.DynamicBackgrounds-bgContainer[data-transition="spin"] .DynamicBackgrounds-bg {
  transform: rotate(-14deg) scale(1.4);
}
.DynamicBackgrounds-bgContainer[data-transition="spin"] .DynamicBackgrounds-bg.active {
  transform: rotate(0deg) scale(1);
}

/* transition-property muss opacity mitführen, sonst verschwindet das alte Bild schlagartig. */
.DynamicBackgrounds-bgContainer[data-transition="curtain"] .DynamicBackgrounds-bg {
  clip-path: inset(0 50% 0 50%);
  transition-property: opacity, clip-path;
}
.DynamicBackgrounds-bgContainer[data-transition="curtain"] .DynamicBackgrounds-bg.active {
  clip-path: inset(0 0 0 0);
}

.DynamicBackgrounds-bgContainer[data-transition="wipe"] .DynamicBackgrounds-bg {
  clip-path: inset(0 100% 0 0);
  transition-property: opacity, clip-path;
}
.DynamicBackgrounds-bgContainer[data-transition="wipe"] .DynamicBackgrounds-bg.active {
  clip-path: inset(0 0 0 0);
}

.DynamicBackgrounds-bgContainer[data-transition="iris"] .DynamicBackgrounds-bg {
  clip-path: circle(0% at 50% 50%);
  transition-property: opacity, clip-path;
}
.DynamicBackgrounds-bgContainer[data-transition="iris"] .DynamicBackgrounds-bg.active {
  clip-path: circle(80% at 50% 50%);
}

/* Transitions behalten ihre Dauer, wenn die Variable auf 0 springt. */

.DynamicBackgrounds-bgContainer[data-transition="heart"] .DynamicBackgrounds-bg {
  z-index: -1;
  transition: none;
}
.DynamicBackgrounds-bgContainer[data-transition="heart"] .DynamicBackgrounds-bg.active {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
}
.DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg.active {
  clip-path: ${herz.voll};
  transition: clip-path var(--dynbg-transition-duration, 0ms) cubic-bezier(0.35, 0.05, 0.65, 0.95);
}
/* Größeres Ziel als bei der aktiven Ebene, sonst läuft die alte lange Transition weiter. */
.DynamicBackgrounds-bgContainer[data-transition="heart"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  clip-path: ${herz.voll.split('var(--bm-herz-r, 100vmax)').join('calc(var(--bm-herz-r, 100vmax) * 1.5)')};
  transition: clip-path min(280ms, var(--dynbg-transition-duration, 0ms)) ease-out, opacity 0s linear var(--dynbg-transition-duration, 0ms);
}

.DynamicBackgrounds-bgContainer[data-transition="smoke"] .DynamicBackgrounds-bg {
  z-index: -1;
  transform: none;
  transition: none;
  mask-repeat: no-repeat;
  mask-size: max(100%, 130vh) 370%;
  mask-position: 50% 0;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"] .DynamicBackgrounds-bg:not(.active) {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
}
.DynamicBackgrounds-bgContainer[data-transition="smoke"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  mask-image: var(--bm-tex-rauchMaske);
  mask-position: 50% 100%;
  transform: translate3d(0, -3%, 0) scale(1.05);
  transition: mask-position var(--dynbg-transition-duration, 0ms) linear, transform var(--dynbg-transition-duration, 0ms) ease-in, opacity 0s linear var(--dynbg-transition-duration, 0ms);
}

.DynamicBackgrounds-bgContainer[data-transition="pixel"] .DynamicBackgrounds-bg {
  z-index: -1;
  transform: none;
  transition: none;
  image-rendering: pixelated;
  mask-repeat: no-repeat;
  mask-size: calc(var(--bm-px-t, 12px) * ${PIXEL_B}) calc(var(--bm-px-t, 12px) * ${PIXEL_H * PIXEL_BILDER});
  mask-position: 50% 0;
}
.DynamicBackgrounds-bgContainer[data-transition="pixel"] .DynamicBackgrounds-bg:not(.active) {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="pixel"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
}
.DynamicBackgrounds-bgContainer[data-transition="pixel"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  mask-image: var(--bm-tex-pixelMaske);
  mask-position: 50% calc(var(--bm-px-t, 12px) * -${PIXEL_H * (PIXEL_BILDER - 1)});
  transition: mask-position ${tinteDauer} steps(${PIXEL_BILDER - 1}, end), opacity 0s linear ${tinteDauer};
}

@property --bm-ink1 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink2 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink3 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink4 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink5 { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --bm-ink6 { syntax: '<length>'; inherits: false; initial-value: 0px; }
.DynamicBackgrounds-bgContainer[data-transition="ink"] {
  --bm-ink-end: calc(max(100vw, 100vh) * 4);
}
.DynamicBackgrounds-bgContainer[data-transition="ink"] .DynamicBackgrounds-bg {
  z-index: -1;
  transform: none;
  transition: none;
  ${tinteReihe(i => `--bm-ink${i}: var(--bm-ink-end);`, '\n  ')}
}
.DynamicBackgrounds-bgContainer[data-transition="ink"] .DynamicBackgrounds-bg.active {
  z-index: 0;
}
.DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg {
  mix-blend-mode: normal;
  ${tinteMaske}
}
.DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg.active {
  transition: ${tinteReihe(i => `--bm-ink${i} calc(${tinteDauer} * ${1 - TINTE_VERZUG[i - 1]}) ${tinteZeit} calc(${tinteDauer} * ${TINTE_VERZUG[i - 1]})`)};
}
.DynamicBackgrounds-bgContainer[data-transition="ink"][data-fading] .DynamicBackgrounds-bg:not(.active) {
  transition: ${tinteReihe(i => `--bm-ink${i} min(280ms, ${tinteDauer}) ease-out`)}, opacity 0s linear ${tinteDauer};
}

.DynamicBackgrounds-bgContainer[data-transition="shatter"][data-scherben] .DynamicBackgrounds-bg {
  transition: none;
  mix-blend-mode: normal;
}
.DynamicBackgrounds-scherben {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.DynamicBackgrounds-bgContainer[data-fx] .DynamicBackgrounds-scherben {
  filter: var(--dynbg-filter);
}
.DynamicBackgrounds-scherbe {
  position: absolute;
  overflow: hidden;
  will-change: transform, opacity;
  animation: DynamicBackgrounds-scherbe-fall var(--dt) cubic-bezier(0.45, 0, 0.9, 0.55) var(--dl) both,
             DynamicBackgrounds-scherbe-weg var(--dt) linear var(--dl) both;
}
.DynamicBackgrounds-scherbe > i {
  position: absolute;
  display: block;
  background-image: var(--bm-sch-bild);
  background-position: var(--dynbg-layer-x, calc(50% - var(--dynbg-position-x, 0%))) var(--dynbg-layer-y, calc(50% - var(--dynbg-position-y, 0%)));
  background-size: cover;
  background-repeat: no-repeat;
}
@keyframes DynamicBackgrounds-scherbe-fall { from { transform: translate3d(0, 0, 0) rotate(0deg); } to { transform: translate3d(var(--dx), var(--dy), 0) rotate(var(--dr)); } }
@keyframes DynamicBackgrounds-scherbe-weg { 0%, 40% { opacity: 1; } 100% { opacity: 0; } }


