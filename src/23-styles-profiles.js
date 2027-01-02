.DynamicBackgrounds-profileWrap {
  position: absolute;
  top: 12px;
  right: 24px;
  z-index: 8;
}
.DynamicBackgrounds-profileChip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(300px, 52vw);
  height: 32px;
  padding: 0 10px 0 13px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: rgba(14, 11, 20, .88);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.DynamicBackgrounds-profileChip span, .DynamicBackgrounds-profileChip svg { color: var(--dbm-text-muted); flex: none; }
.DynamicBackgrounds-profileChip b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-profileChip.open, .DynamicBackgrounds-profileChip:hover {
  border-color: transparent;
  background: linear-gradient(#0e0b14, #0e0b14) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
}
.DynamicBackgrounds-profileWrap button:focus-visible {
  outline: 2px solid var(--dbm-text);
  outline-offset: -2px;
}
.DynamicBackgrounds-profilePanel {
  width: min(316px, calc(92vw - 48px));
  min-width: 0;
  max-height: min(360px, calc(80vh - 60px));
  animation: none;
}
.DynamicBackgrounds-profileRow {
  display: flex;
  align-items: center;
  gap: 4px;
}
.DynamicBackgrounds-profileRow .DynamicBackgrounds-moreItem { flex: 1; min-width: 0; border: 1px solid transparent; }
.DynamicBackgrounds-profileRow.on .DynamicBackgrounds-moreItem {
  background: linear-gradient(var(--dbm-surface-raised), var(--dbm-surface-raised)) padding-box, var(--dbm-rim) border-box;
  box-shadow: var(--dbm-glow);
  font-weight: 700;
}
.DynamicBackgrounds-profileMark { width: 16px; height: 16px; flex: none; color: var(--dbm-rose); }
.DynamicBackgrounds-profileRule { flex: none; display: inline-flex; align-items: center; gap: 4px; color: var(--dbm-text-muted); font-size: 12px; font-weight: 600; }
.DynamicBackgrounds-profileTool {
  flex: none;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--dbm-radius-ctl);
  background: transparent;
  color: var(--dbm-text-muted);
  cursor: pointer;
}
.DynamicBackgrounds-profileTool:hover:not(:disabled) { background: var(--dbm-surface-hover); color: var(--dbm-text); }
.DynamicBackgrounds-profilePanel button:disabled { cursor: default; }
.DynamicBackgrounds-profilePanel button:disabled:not(.DynamicBackgrounds-profileButton) { opacity: .6; }
.DynamicBackgrounds-profilePanel.profileDialog { padding: 14px 16px 16px; }
.DynamicBackgrounds-profilePanel strong { overflow-wrap: anywhere; }
.DynamicBackgrounds-profileForm { margin-top: 8px; }
.DynamicBackgrounds-profileForm input {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 10px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  color: var(--dbm-text);
  background: var(--dbm-field);
  font: inherit;
}
.DynamicBackgrounds-profileForm input:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }
.DynamicBackgrounds-profileForm input[aria-invalid="true"] { border-color: var(--dbm-danger-text); outline-color: var(--dbm-danger-text); }
.DynamicBackgrounds-profileNote {
  margin: 8px 8px 6px;
  color: var(--dbm-text-muted);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-profilePanel.profileDialog .DynamicBackgrounds-profileNote { margin-left: 0; }
.DynamicBackgrounds-profileNote.error { color: var(--dbm-danger-text); }
.DynamicBackgrounds-profileNote.error svg { margin-right: 6px; vertical-align: -2px; }
.DynamicBackgrounds-profileTitle { display: flex; align-items: flex-start; gap: 8px; }
.DynamicBackgrounds-profileTitle svg { flex: none; }
.DynamicBackgrounds-profileTitle.delete svg { color: #f0bc5e; }
.DynamicBackgrounds-profileTitle.error svg { color: var(--dbm-danger-text); }
.DynamicBackgrounds-profileActions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.DynamicBackgrounds-profileButton {
  padding: 6px 12px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-ctl);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.DynamicBackgrounds-profileButton.primary { background: var(--dbm-accent); color: var(--dbm-on-accent); border-color: var(--dbm-accent); }
.DynamicBackgrounds-profileButton.danger { background: var(--dbm-danger-text); color: #170712; border-color: transparent; }
.DynamicBackgrounds-profileButton:hover:not(:disabled) { border-color: var(--dbm-text); border-radius: var(--dbm-radius-swap); }
.DynamicBackgrounds-profileButton:disabled { border: 1px dashed var(--dbm-edge); color: var(--dbm-text-muted); background: transparent; }
.DynamicBackgrounds-profileScope {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 2px 2px -4px;
  color: var(--dbm-text);
  font-size: 15px;
}
.DynamicBackgrounds-profileScope strong { flex: none; }
.DynamicBackgrounds-profileScope span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--dbm-text-muted);
  font-size: 12px;
  font-weight: 500;
}
.DynamicBackgrounds-profileScope::after { content: ''; flex: 1; min-width: 12px; height: 1px; background: var(--dbm-line); }
.DynamicBackgrounds-profileEditing {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  overflow-wrap: anywhere;
}
.DynamicBackgrounds-profileEditing svg { flex: none; }
@media (forced-colors: active) {
  .DynamicBackgrounds-profilePanel, .DynamicBackgrounds-profileRow.on .DynamicBackgrounds-moreItem { border: 1px solid ButtonText; }
}
