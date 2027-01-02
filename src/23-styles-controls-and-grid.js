.DynamicBackgrounds-seg {
  position: relative;
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 2px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-field);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
}
.DynamicBackgrounds-segThumb {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  width: calc(50% - 2px);
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: var(--dbm-radius-ctl);
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  transform: translateX(0);
  transition: transform 420ms var(--dbm-ease-spring);
}
.DynamicBackgrounds-seg[data-pos="1"] .DynamicBackgrounds-segThumb {
  transform: translateX(100%);
}
.DynamicBackgrounds-segBtn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: none;
  color: var(--dbm-text-muted);
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-segBtn:hover { color: var(--dbm-text); }
.DynamicBackgrounds-segBtn.on,
.DynamicBackgrounds-segBtn.on:hover { color: var(--dbm-text); }
.DynamicBackgrounds-segBtn.on::before { content: "\\2713" / ""; color: var(--dbm-rose); }

.DynamicBackgrounds-quickWrap {
  position: relative;
  flex: 1 1 0;
  min-width: 130px;
  max-width: 280px;
}
.DynamicBackgrounds-field {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 10px 0 14px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, box-shadow var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-field:hover,
.DynamicBackgrounds-field.open { border-color: transparent; background: linear-gradient(var(--dbm-field), var(--dbm-field)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-field.filtered .DynamicBackgrounds-fieldIcon { color: var(--dbm-accent); }
.DynamicBackgrounds-fieldIcon { flex: 0 0 auto; color: var(--dbm-text-muted); }
.DynamicBackgrounds-fieldText {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}
.DynamicBackgrounds-fieldArrow {
  flex: 0 0 auto;
  color: var(--dbm-text-muted);
  transition: transform var(--dbm-dur) var(--dbm-ease-spring);
}
.DynamicBackgrounds-field.open .DynamicBackgrounds-fieldArrow { transform: rotate(180deg); }

.DynamicBackgrounds-quickMenu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: 100%;
  max-width: 340px;
  max-height: 280px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.22) transparent;
  padding: 6px;
  box-sizing: border-box;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  box-shadow: 0 0 0 1px var(--dbm-edge), 0 18px 40px -8px rgba(0, 0, 0, 0.75);
  z-index: 30;
  font-size: 14px;
  transform-origin: 24px 0;
  animation: DynamicBackgrounds-menuIn 260ms var(--dbm-ease-out);
}
@keyframes DynamicBackgrounds-menuIn {
  from { opacity: 0; transform: translateY(-8px) scale(0.97); }
  to { opacity: 1; transform: none; }
}
.DynamicBackgrounds-quickMenuItem {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--dbm-radius-md);
  cursor: pointer;
  outline: none;
  transition: background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-quickMenuItem:hover,
.DynamicBackgrounds-quickMenuItem:focus-visible { background: var(--dbm-surface-hover); }
.DynamicBackgrounds-quickMenuItem:focus-visible { box-shadow: inset 0 0 0 2px var(--dbm-accent); }
.DynamicBackgrounds-quickMenuText { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-quickCheck { flex: 0 0 auto; color: var(--dbm-accent); opacity: 0; }
.DynamicBackgrounds-quickMenuItem.on { color: color-mix(in srgb, var(--dbm-accent) 40%, var(--dbm-text)); font-weight: 700; }
.DynamicBackgrounds-quickMenuItem.on .DynamicBackgrounds-quickCheck { opacity: 1; }

.DynamicBackgrounds-moreWrap { position: relative; display: inline-flex; }
.DynamicBackgrounds-barBtn.open { border-color: transparent; background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box; color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-moreMenu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 232px;
  max-width: 340px;
  max-height: 360px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.22) transparent;
  padding: 6px;
  box-sizing: border-box;
  border-radius: var(--dbm-radius-lg);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  box-shadow: 0 0 0 1px var(--dbm-edge), 0 18px 40px -8px rgba(0, 0, 0, 0.75);
  z-index: 40;
  font-size: 14px;
  outline: none;
  transform-origin: calc(100% - 19px) 0;
  animation: DynamicBackgrounds-menuIn 260ms var(--dbm-ease-out);
}
.DynamicBackgrounds-moreItem {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: var(--dbm-radius-md);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  outline: none;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-moreItem:hover,
.DynamicBackgrounds-moreItem:focus-visible { background: var(--dbm-surface-hover); }
.DynamicBackgrounds-moreItem:focus-visible { box-shadow: inset 0 0 0 2px var(--dbm-accent); }
.DynamicBackgrounds-moreIcon { flex: 0 0 18px; width: 18px; height: 18px; color: var(--dbm-text-muted); }
.DynamicBackgrounds-moreItem:is(:hover, :focus-visible) .DynamicBackgrounds-moreIcon { color: var(--dbm-accent); }
.DynamicBackgrounds-moreText { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-moreItem[aria-haspopup] > svg:last-child { color: var(--dbm-text-muted); }
.DynamicBackgrounds-moreItem.danger,
.DynamicBackgrounds-moreItem.danger .DynamicBackgrounds-moreIcon { color: var(--dbm-danger-text); }
.DynamicBackgrounds-moreItem.danger:is(:hover, :focus-visible) { background: rgba(209, 83, 83, 0.18); }
.DynamicBackgrounds-moreItem.disabled { cursor: default; opacity: 0.6; }
.DynamicBackgrounds-moreItem.disabled:hover { background: transparent; }
.DynamicBackgrounds-moreItem.disabled .DynamicBackgrounds-moreIcon { color: var(--dbm-text-muted); }
.DynamicBackgrounds-moreSep { height: 1px; margin: 6px 8px; background: var(--dbm-line); }

.DynamicBackgrounds-toolEnd {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.DynamicBackgrounds-barBtn {
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-barBtn:hover {
  border-radius: var(--dbm-radius-swap);
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  color: var(--dbm-text);
  transform: scale(1.1);
}
.DynamicBackgrounds-barBtn:active { transform: scale(0.92); }
.DynamicBackgrounds-barBtn.primary {
  border-color: var(--dbm-accent);
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
}
.DynamicBackgrounds-barBtn.primary:hover { border-color: var(--dbm-text); background: var(--dbm-accent); color: var(--dbm-on-accent); }
.DynamicBackgrounds-barSub {
  position: absolute;
  top: calc(100% + 2px);
  left: 50%;
  max-width: 96px;
  overflow: hidden;
  transform: translateX(-50%);
  color: var(--dbm-text-muted);
  font-size: 10px;
  font-weight: 700;
  line-height: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
}
.DynamicBackgrounds-barBtn { position: relative; }
.DynamicBackgrounds-barBadge {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  box-sizing: border-box;
  border-radius: 1px 8px;
  background: var(--dbm-accent);
  color: var(--dbm-on-accent);
  font-size: 10px;
  font-weight: 800;
  line-height: 16px;
  text-align: center;
  pointer-events: none;
}

.DynamicBackgrounds-barBtn:focus-visible,
.DynamicBackgrounds-field:focus-visible,
.DynamicBackgrounds-segBtn:focus-visible,
.DynamicBackgrounds-chip:focus-visible,
.DynamicBackgrounds-addTile:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: 2px;
}

.DynamicBackgrounds-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), border-radius 250ms var(--dbm-ease-out), box-shadow var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-chip svg { flex: none; }
.DynamicBackgrounds-chip:hover {
  border-radius: var(--dbm-radius-swap);
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  transform: translateX(-2px);
}
.DynamicBackgrounds-chip.delete {
  margin-left: auto;
}
.DynamicBackgrounds-chip.delete:hover,
.DynamicBackgrounds-chip.delete:focus-visible {
  background: var(--dbm-danger-text);
  color: #170712;
  transform: none;
}

.DynamicBackgrounds-chip.private[aria-pressed="true"] {
  border: 2px solid transparent;
  background: linear-gradient(var(--dbm-accent), var(--dbm-accent)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-on-accent);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-chip.private[aria-pressed="true"]:hover { background: linear-gradient(var(--dbm-accent), var(--dbm-accent)) padding-box, var(--dbm-rim) border-box; }
.DynamicBackgrounds-privateMark {
  flex: none;
  margin-left: 6px;
  vertical-align: -2px;
  color: var(--dbm-text-muted);
}

.DynamicBackgrounds-categoryBar {
  display: flex;
  gap: 8px;
  padding: 0 12px 6px 2px;
  align-items: center;
}
.DynamicBackgrounds-categoryBar[data-open]::before {
  content: attr(data-open);
  order: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--dbm-text);
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.DynamicBackgrounds-categoryBar[data-open]::after {
  content: '';
  order: 1;
  flex: none;
  width: 14px;
  height: 14px;
  background: var(--dbm-rose);
  mask: var(--dbm-heart) center / contain no-repeat;
}
.DynamicBackgrounds-categoryBar > .DynamicBackgrounds-chip.delete { order: 2; }

.DynamicBackgrounds-categoryButton {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font-size: 18px;
  cursor: pointer;
  transition: transform var(--dbm-dur) var(--dbm-ease-spring), background-color var(--dbm-dur-fast) ease;
}
.DynamicBackgrounds-categoryButton:hover {
  background: var(--dbm-surface-hover);
  transform: scale(1.1);
}
.DynamicBackgrounds-categoryInputRow {
  display: flex;
  gap: 8px;
  padding: 0 12px 10px 2px;
}
.DynamicBackgrounds-categoryInput {
  flex: 1;
  height: 36px;
  padding: 0 14px;
  border-radius: var(--dbm-radius-ctl);
  border: 1px solid var(--dbm-edge);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font-size: 14px;
  outline: none;
}
.DynamicBackgrounds-categoryInput:focus {
  border-color: transparent;
  background: linear-gradient(var(--dbm-field), var(--dbm-field)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}


.DynamicBackgrounds-gridWrapper {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: max-content;
  align-content: start;
  gap: 12px;
  padding: 12px;
  margin-bottom: 0.5rem;
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(60vh, calc(100vh - 216px));
  overflow-y: auto;
  scrollbar-gutter: stable;
  scroll-behavior: smooth;
  transform: translateZ(0);
  mask-image: linear-gradient(to bottom, transparent, #000 12px, #000 calc(100% - 12px), transparent), linear-gradient(#000, #000);
  mask-size: calc(100% - 10px) 100%, 10px 100%;
  mask-position: left top, right top;
  mask-repeat: no-repeat;
}

.DynamicBackgrounds-gridWrapper > * {
  padding: 6px;
  box-sizing: border-box;
  min-height: 100px;
  margin-bottom: 12px;
}

.DynamicBackgrounds-gridWrapper::-webkit-scrollbar {
  width: 10px;
}
.DynamicBackgrounds-gridWrapper::-webkit-scrollbar-track {
  background: rgba(0,0,0,0.12);
  border-radius: 10px;
}
.DynamicBackgrounds-gridWrapper::-webkit-scrollbar-thumb {
  background: rgba(255,255,255,0.06);
  border-radius: 10px;
  border: 2px solid rgba(0,0,0,0.18);
}
.DynamicBackgrounds-gridWrapper::-webkit-scrollbar-thumb:hover {
  background: rgba(255,255,255,0.12);
}

