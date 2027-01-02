.DynamicBackgrounds-why { display: flex; flex: 0 0 auto; align-items: center; gap: 10px; min-height: 46px; margin: 0 2px -6px; padding: 10px 12px 0 2px; box-sizing: border-box; border-top: 1px solid var(--dbm-line); font-size: 13px; }
.DynamicBackgrounds-why > svg { flex: none; color: var(--dbm-rose); }
.DynamicBackgrounds-whyLabel { flex: none; color: var(--dbm-text-muted); }
.DynamicBackgrounds-whyText { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dbm-text); font-weight: 700; }
.DynamicBackgrounds-whyText span { color: var(--dbm-text-muted); font-weight: 500; }

.DynamicBackgrounds-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 18px;
  border: 1px solid var(--dbm-edge);
  border-radius: var(--dbm-radius-md);
  background: var(--dbm-surface-raised);
  color: var(--dbm-text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
a.DynamicBackgrounds-btn { box-sizing: border-box; text-decoration: none; }
.DynamicBackgrounds-btn.small { min-height: 30px; padding: 0 13px; font-size: 12px; }
.DynamicBackgrounds-btn.primary { border-color: var(--dbm-accent); background: var(--dbm-accent); color: var(--dbm-on-accent); }
.DynamicBackgrounds-btn:hover:not(:disabled) { border-radius: var(--dbm-radius-swap); border-color: var(--dbm-text); box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-btn:disabled { border: 1px dashed var(--dbm-edge); background: none; color: var(--dbm-text-muted); cursor: default; }
.DynamicBackgrounds-btn:focus-visible,
.DynamicBackgrounds-target:focus-visible,
.DynamicBackgrounds-rowTool:focus-visible,
.DynamicBackgrounds-pick:focus-visible,
.DynamicBackgrounds-rules .DynamicBackgrounds-switch:focus-visible { outline: 2px solid var(--dbm-text); outline-offset: 3px; }

.DynamicBackgrounds-order { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; padding: 0; list-style: none; color: var(--dbm-text-muted); font-size: 13px; }
.DynamicBackgrounds-order li { display: inline-flex; align-items: center; gap: 6px; }
.DynamicBackgrounds-order li + li::before { content: '\\203A' / ''; margin-right: 2px; font-size: 16px; }
.DynamicBackgrounds-order li.on { color: var(--dbm-text); font-weight: 700; }
.DynamicBackgrounds-order li.on svg { color: var(--dbm-rose); }

.DynamicBackgrounds-day { position: relative; padding-top: 30px; }
.DynamicBackgrounds-dayTrack { display: flex; gap: 3px; height: 46px; }
.DynamicBackgrounds-daySeg { container-type: inline-size; position: relative; min-width: 0; display: flex; align-items: center; box-sizing: border-box; border: 1px solid var(--dbm-line); border-radius: 2px 14px; background: var(--dbm-field); color: var(--dbm-text-muted); font-size: 12px; font-weight: 700; white-space: nowrap; }
.DynamicBackgrounds-daySeg span { min-width: 0; padding: 0 10px; overflow: hidden; text-overflow: ellipsis; }
@container (max-width: 57px) { .DynamicBackgrounds-daySeg span { display: none; } }
.DynamicBackgrounds-daySeg.on { border: 2px solid transparent; background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); color: var(--dbm-text); }
.DynamicBackgrounds-daySeg.rest { border: 1px dashed var(--dbm-edge); background: none; }
.DynamicBackgrounds-dayNow { position: absolute; top: 0; z-index: 2; display: flex; align-items: center; gap: 5px; transform: translateX(-9px); color: var(--dbm-text); font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums; }
.DynamicBackgrounds-dayNow::before { content: ''; width: 18px; height: 16px; background: var(--dbm-rose); mask: var(--dbm-heart) center / contain no-repeat; }
.DynamicBackgrounds-dayNow::after { content: ''; position: absolute; left: 8px; top: 19px; width: 2px; height: 57px; background: var(--dbm-text); }
.DynamicBackgrounds-dayTicks { display: flex; justify-content: space-between; margin-top: 6px; color: var(--dbm-text-muted); font-size: 11px; font-variant-numeric: tabular-nums; }

.DynamicBackgrounds-ruleList { display: flex; flex-direction: column; gap: 10px; }
.DynamicBackgrounds-rule { display: grid; grid-template-columns: 92px 20px minmax(0, 1fr) 32px; align-items: center; gap: 6px 10px; }
.DynamicBackgrounds-arrow { display: grid; place-items: center; color: var(--dbm-text-muted); }
.DynamicBackgrounds-rule > .DynamicBackgrounds-fieldNote,
.DynamicBackgrounds-rule > .DynamicBackgrounds-saveFail { grid-column: 3 / -1; }
.DynamicBackgrounds-rule .DynamicBackgrounds-fieldNote svg { vertical-align: -1px; }
.DynamicBackgrounds-textInput.DynamicBackgrounds-timeInput { width: 92px; height: 44px; text-align: center; font-size: 15px; font-variant-numeric: tabular-nums; }
.DynamicBackgrounds-target { display: flex; align-items: center; gap: 11px; min-width: 0; height: 44px; padding: 3px 12px 3px 4px; box-sizing: border-box; border: 1px solid var(--dbm-edge); border-radius: var(--dbm-radius-md); background: var(--dbm-field); color: var(--dbm-text); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
.DynamicBackgrounds-target > i { flex: none; display: grid; place-items: center; width: 56px; height: 34px; border-radius: 1px 12px; background: var(--dbm-surface-raised) center / cover; color: var(--dbm-text-muted); }
.DynamicBackgrounds-target > b { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; }
.DynamicBackgrounds-target > span { flex: none; color: var(--dbm-text-muted); }
.DynamicBackgrounds-target > svg { flex: none; margin-left: auto; color: var(--dbm-text-muted); }
.DynamicBackgrounds-target.on { border: 2px solid transparent; background: linear-gradient(var(--dbm-surface-hover), var(--dbm-surface-hover)) padding-box, var(--dbm-rim) border-box; box-shadow: var(--dbm-glow); }
.DynamicBackgrounds-target.rest { border: 1px dashed var(--dbm-edge); background: none; }
.DynamicBackgrounds-tag { flex: none; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: var(--dbm-radius-sm); background: var(--dbm-text); color: #170712; font-style: normal; font-size: 11px; font-weight: 800; line-height: 16px; }
.DynamicBackgrounds-rowTool { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: var(--dbm-radius-ctl); background: none; color: var(--dbm-text-muted); cursor: pointer; }
.DynamicBackgrounds-rowTool:hover { background: var(--dbm-surface-hover); color: var(--dbm-text); }
.DynamicBackgrounds-sectionActions { display: flex; align-items: center; gap: 12px; }
.DynamicBackgrounds-sectionActions span { color: var(--dbm-text-muted); font-size: 12px; }
.DynamicBackgrounds-firstTime { margin-top: 14px; }
.DynamicBackgrounds-sectionBody > .DynamicBackgrounds-firstTime { align-self: flex-start; margin-top: 0; }
.DynamicBackgrounds-saveFail { display: flex; flex-direction: column; gap: 10px; }
.DynamicBackgrounds-status { display: flex; align-items: flex-start; gap: 9px; color: var(--dbm-text); font-size: 13px; }
.DynamicBackgrounds-status.bad > svg { flex: none; color: var(--dbm-danger-text); }
.DynamicBackgrounds-status b { display: block; }
.DynamicBackgrounds-status span { color: var(--dbm-text-muted); }
.DynamicBackgrounds-buttons { display: flex; flex-wrap: wrap; gap: 10px; }

.DynamicBackgrounds-rule.server { grid-template-columns: 214px 20px minmax(0, 1fr) 32px; }
.DynamicBackgrounds-server { display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--dbm-text); font-size: 13px; font-weight: 700; }
.DynamicBackgrounds-server b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.DynamicBackgrounds-serverIcon { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 2px 14px; background: center / cover; color: #fff; font-size: 14px; font-weight: 800; }
.DynamicBackgrounds-serverIcon.unknown { box-sizing: border-box; border: 1px dashed var(--dbm-edge); color: var(--dbm-text); }
.DynamicBackgrounds-status.warn > svg { flex: none; color: #f0bc5e; }
.DynamicBackgrounds-status.info > svg { flex: none; color: var(--dbm-cyan); }
.DynamicBackgrounds-pick .DynamicBackgrounds-imageWrapper .DynamicBackgrounds-serverIcon { width: 64px; height: 64px; font-size: 20px; }

.DynamicBackgrounds-pickerBar { display: flex; align-items: center; gap: 12px; padding: 4px 22px; }
.DynamicBackgrounds-pickerBar .DynamicBackgrounds-seg { grid-template-columns: repeat(3, 1fr); }
.DynamicBackgrounds-pickerBar .DynamicBackgrounds-segThumb { width: calc(33.333% - 1.333px); }
.DynamicBackgrounds-pickerBar .DynamicBackgrounds-seg[data-pos="2"] .DynamicBackgrounds-segThumb { transform: translateX(200%); }
.DynamicBackgrounds-pickerNote { padding: 6px 22px 0; }
.DynamicBackgrounds-pickGrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: start; gap: 16px; height: min(420px, calc(100vh - 180px)); overflow-y: auto; padding: 14px 22px 22px; box-sizing: border-box; }
.DynamicBackgrounds-pick { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 0; border: 0; background: none; color: var(--dbm-text); font: inherit; text-align: left; cursor: pointer; }
.DynamicBackgrounds-pick .DynamicBackgrounds-imageWrapper { flex: none; width: 100%; color: var(--dbm-text-muted); }
.DynamicBackgrounds-pickNone { grid-column: 1 / -1; }
@media (forced-colors: active) {
  .DynamicBackgrounds-daySeg { background: Canvas; color: CanvasText; border-color: CanvasText; forced-color-adjust: none; }
  .DynamicBackgrounds-daySeg.on, .DynamicBackgrounds-target.on { border-color: Highlight; }
  .DynamicBackgrounds-daySeg.on { background: Canvas; color: CanvasText; box-shadow: none; }
  .DynamicBackgrounds-daySeg.rest { border-color: GrayText; }
  .DynamicBackgrounds-dayNow::before { background: Highlight; forced-color-adjust: none; }
  .DynamicBackgrounds-dayNow::after { background: Highlight; forced-color-adjust: none; }
  .DynamicBackgrounds-tag { background: Highlight; color: HighlightText; forced-color-adjust: none; }
}

