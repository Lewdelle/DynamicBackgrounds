.DynamicBackgrounds-settings {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.DynamicBackgrounds-settings-lock {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.DynamicBackgrounds-settings-lock:disabled {
  opacity: 0.5;
}

.DynamicBackgrounds-settings-interval {
  display: flex;
  align-items: center;
  gap: 6px;
}

.DynamicBackgrounds-settings-interval .DynamicBackgrounds-numField {
  width: 9ch;
}

.DynamicBackgrounds-settings-danger {
  padding: 8px 16px;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-danger-text);
  color: #170712;
  font: inherit;
  cursor: pointer;
}

.DynamicBackgrounds-settings-danger:disabled {
  opacity: 0.5;
  cursor: default;
}

.DynamicBackgrounds-settings-problem {
  color: var(--text-danger, #f23f43);
}

.DynamicBackgrounds-filterChips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.DynamicBackgrounds-filterChip {
  padding: 5px 12px;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--dbm-dur-fast) ease, color var(--dbm-dur-fast) ease, border-color var(--dbm-dur-fast) ease;
}
a.DynamicBackgrounds-filterChip { text-decoration: none; }
.DynamicBackgrounds-filterChip:hover {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
}
.DynamicBackgrounds-filterChip.active {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-filterChip:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}
.DynamicBackgrounds-filterChip:disabled {
  opacity: 0.5;
  cursor: default;
}

.DynamicBackgrounds-trophySummary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
  color: var(--dbm-text-muted);
  font-size: 13px;
}
.DynamicBackgrounds-trophySummary strong {
  color: var(--dbm-text);
  font-size: 18px;
  font-weight: 800;
}
.DynamicBackgrounds-trophyGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.DynamicBackgrounds-trophyCard {
  --tc: var(--dbm-line);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  padding: 12px 14px;
  border: 2px solid var(--tc);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface);
  color: var(--dbm-text);
}
.DynamicBackgrounds-trophyCard.secret { border-style: dashed; }
.DynamicBackgrounds-trophyCard[data-tier] { --tc: #ffd166; }
.DynamicBackgrounds-trophyCard[data-tier="bronze"] { --tc: #cd7f32; }
.DynamicBackgrounds-trophyCard[data-tier="silver"] { --tc: #c9d1d9; }
.DynamicBackgrounds-trophyCard[data-tier="rainbow"] {
  border-color: transparent;
  background:
    linear-gradient(var(--dbm-surface), var(--dbm-surface)) padding-box,
    linear-gradient(115deg, #ff5e7e, #ffd166, #5eead4, #7c8cff, #ff5e7e) border-box;
}
.DynamicBackgrounds-trophyHead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.DynamicBackgrounds-trophyName { font-size: 14px; font-weight: 800; }
.DynamicBackgrounds-trophyTier {
  color: var(--tc);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.DynamicBackgrounds-trophyCard:not([data-tier]) .DynamicBackgrounds-trophyTier { color: var(--dbm-text-muted); }
.DynamicBackgrounds-trophyText {
  margin: 0;
  color: var(--dbm-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
.DynamicBackgrounds-trophyBar {
  height: 6px;
  overflow: hidden;
  border-radius: 1px 5px;
  background: var(--dbm-field);
}
.DynamicBackgrounds-trophyFill {
  height: 100%;
  border-radius: 1px 5px;
  background: var(--dbm-rim);
  transform-origin: 0 50%;
}
.DynamicBackgrounds-trophyProgress {
  color: var(--dbm-text-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.DynamicBackgrounds-trophyCard:is(:hover, :focus-within) { z-index: 3; }

.DynamicBackgrounds-trophyHeader {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.DynamicBackgrounds-trophyLevel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 420px;
}
.DynamicBackgrounds-trophyLevelNum {
  color: var(--dbm-text);
  font-size: 22px;
  font-weight: 800;
}
.DynamicBackgrounds-trophyLevelBar { height: 8px; }
.DynamicBackgrounds-trophyTabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.DynamicBackgrounds-trophyTab {
  padding: 5px 12px;
  border: 1px solid var(--dbm-line);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.DynamicBackgrounds-trophyTab:hover {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
}
.DynamicBackgrounds-trophyTab.active {
  border-color: transparent;
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  color: var(--dbm-text);
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-trophyTab:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}
.DynamicBackgrounds-trophyTabCount {
  margin-left: 6px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  opacity: 0.7;
}
.DynamicBackgrounds-trophyControls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
}
.DynamicBackgrounds-trophySearch {
  flex: 1 1 180px;
  min-width: 0;
  max-width: 280px;
  box-sizing: border-box;
  padding: 6px 10px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-field);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
}
.DynamicBackgrounds-trophySearch:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}

.DynamicBackgrounds-trophyGift {
  position: relative;
  display: inline-flex;
  align-items: center;
  margin-left: auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dbm-accent);
  cursor: default;
}
.DynamicBackgrounds-trophyGift:focus-visible {
  outline: 2px solid var(--dbm-accent);
  outline-offset: 2px;
}
.DynamicBackgrounds-trophyGift::after {
  content: attr(data-tip);
  position: absolute;
  right: -6px;
  bottom: calc(100% + 8px);
  z-index: 6;
  width: max-content;
  max-width: 200px;
  padding: 6px 9px;
  border-radius: 1px 9px;
  background: #232428;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
  color: #f2f3f5;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  pointer-events: none;
  visibility: hidden;
}
.DynamicBackgrounds-trophyGift:is(:hover, :focus-visible)::after { visibility: visible; }

.DynamicBackgrounds-rewardGrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 10px;
  margin-top: 12px;
}
.DynamicBackgrounds-rewardItem {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface);
  box-shadow: inset 0 0 0 1px var(--dbm-line);
  color: var(--dbm-text);
}
.DynamicBackgrounds-rewardItem.on { border: 2px solid transparent;
  padding: 8px 10px;
  background: linear-gradient(var(--dbm-surface), var(--dbm-surface)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-rewardItem[data-status="locked"] { opacity: 0.6; }
.DynamicBackgrounds-rewardHead {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
}
.DynamicBackgrounds-rewardName {
  min-width: 0;
  font-size: 14px;
  font-weight: 800;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-rewardStatus {
  margin-left: auto;
  color: var(--dbm-text-muted);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.DynamicBackgrounds-miniIcon { flex: none; }

.DynamicBackgrounds-filterChip.locked {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  border-radius: var(--dbm-radius-md);
  text-align: left;
}
.DynamicBackgrounds-extraName {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.DynamicBackgrounds-extraHint {
  font-size: 11px;
  font-weight: 500;
  line-height: 1.3;
}
.DynamicBackgrounds-filterChips.scroll {
  max-height: 8.5rem;
  overflow-y: auto;
  align-content: flex-start;
}

