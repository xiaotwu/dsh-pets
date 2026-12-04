// Settings page follows the app's own settings rows and tokens; the in-app pet has its own glass look.
export const STYLES = `
.dsh-pets { display: flex; flex-direction: column; width: 100%; color: var(--dsw-alias-label-primary); }
.dsh-pets-row { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 16px 0;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2); }
.dsh-pets-row-text { min-width: 0; }
.dsh-pets-row-title { font-size: 14px; line-height: 20px; }
.dsh-pets-row-desc { margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-pets-row-control { display: flex; align-items: center; gap: 8px; flex: none; }
.dsh-pets-library-head { border-bottom: none; padding-bottom: 12px; }
.dsh-pets-size { display: flex; align-items: center; gap: 10px; }
.dsh-pets-size input[type=range] { width: 140px; accent-color: var(--dsw-alias-brand-primary, #4d6bfe); }
.dsh-pets-value { min-width: 38px; text-align: right; font-size: 13px; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary); }
.dsh-pets-message { font-size: 12px; line-height: 18px; margin: 0 0 12px; }
.dsh-pets-message.error { color: var(--dsw-alias-state-error-primary, #e5484d); }
.dsh-pets-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 10px; padding-bottom: 8px; }
.dsh-pets-card { position: relative; border-radius: var(--dsw-radius-md, 12px); border: 1px solid var(--dsw-alias-border-l2); overflow: hidden; }
.dsh-pets-card.selected { border-color: var(--dsw-alias-brand-primary, #4d6bfe); box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary, #4d6bfe) inset; }
.dsh-pets-card-main { all: unset; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; width: 100%; padding: 10px 8px; cursor: pointer; }
.dsh-pets-card-main:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-pets-card-main:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4d6bfe); outline-offset: -2px; }
.dsh-pets-card-stage { height: 88px; display: flex; align-items: flex-end; justify-content: center; }
.dsh-pets-mini-glyph { align-items: center; color: var(--dsw-alias-label-secondary); }
.dsh-pets-card-name { font-size: 13px; line-height: 18px; margin-top: 6px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-pets-card-meta { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
.dsh-pets-card-actions { display: none; position: absolute; top: 6px; right: 6px; gap: 2px; }
.dsh-pets-card:hover .dsh-pets-card-actions, .dsh-pets-card:focus-within .dsh-pets-card-actions { display: flex; }
.dsh-pets-card-actions button { width: 24px; height: 24px; display: grid; place-items: center; border: 0; border-radius: 6px; cursor: pointer;
  color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2, Canvas); }
.dsh-pets-card-actions button:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
.dsh-pets-field { box-sizing: border-box; width: 100%; height: 36px; padding: 0 12px; border-radius: var(--dsw-radius-md, 10px); font: inherit; font-size: 13px;
  color: var(--dsw-alias-label-primary); background: transparent; border: 1px solid var(--dsw-alias-border-l2); outline: none; }
.dsh-pets-field:focus { border-color: var(--dsw-alias-brand-primary, #4d6bfe); }
.dsh-pets-field::placeholder { color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.dsh-pets .dsh-pets-message, .dsh-pets-field + .dsh-pets-message { margin-top: 8px; }
.dsh-pets-flex { flex: 1; }
.s-running i, .dsh-pets-dot.s-running { background: #3e63dd; }
.s-needs-input i, .dsh-pets-dot.s-needs-input { background: #f76b15; }
.s-ready i, .dsh-pets-dot.s-ready { background: #30a46c; }
.s-blocked i, .dsh-pets-dot.s-blocked { background: #e5484d; }
.dsh-pets-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; display: inline-block; }

/* In-app pet */
@keyframes dsh-pets-pop { from { opacity: 0; transform: translateY(10px) scale(.92); } to { opacity: 1; transform: none; } }
@keyframes dsh-pets-fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.dsh-pets-app { position: fixed; z-index: 60; pointer-events: none; animation: dsh-pets-pop .28s cubic-bezier(.2,.9,.3,1.2); --glass: rgba(24,27,40,.78); }
.dsh-pets-stack { position: absolute; display: flex; gap: 6px; pointer-events: none; width: 264px; }
.dsh-pets-stack.below { top: calc(100% + 4px); flex-direction: column; }
.dsh-pets-stack.above { bottom: calc(100% + 4px); flex-direction: column-reverse; }
.dsh-pets-stack.align-center, .dsh-pets-float-top.align-center { left: 50%; transform: translateX(-50%); align-items: center; }
.dsh-pets-stack.align-end, .dsh-pets-float-top.align-end { right: 0; align-items: flex-end; }
.dsh-pets-stack.align-start, .dsh-pets-float-top.align-start { left: 0; align-items: flex-start; }
.dsh-pets-stack > * { pointer-events: auto; }
.dsh-pets-float-top { position: absolute; bottom: calc(100% + 4px); }
.dsh-pets-app > * { pointer-events: auto; }
.dsh-pets-app > .dsh-pets-stack { pointer-events: none; }
.dsh-pets-controls:not(.show) { display: none; }
.dsh-pets-app-pet { cursor: grab; touch-action: none; user-select: none; filter: drop-shadow(0 6px 10px rgba(20,30,80,.18)); }
.dsh-pets-app-pet:active { cursor: grabbing; }
.dsh-pets-bubble { display: inline-flex; align-items: center; gap: 7px; max-width: 260px; padding: 5px 12px; border-radius: 999px;
  font-size: 12px; font-weight: 500; color: #fff; background: rgba(22,26,46,.88); box-shadow: 0 4px 14px rgba(0,0,0,.18);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; animation: dsh-pets-fade .2s ease-out; }
.dsh-pets-bubble i { width: 7px; height: 7px; border-radius: 50%; flex: none; }
.dsh-pets-controls { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: var(--glass);
  -webkit-backdrop-filter: blur(18px) saturate(1.4); backdrop-filter: blur(18px) saturate(1.4);
  border: 1px solid rgba(255,255,255,.12); box-shadow: 0 6px 20px rgba(0,0,0,.2);
  opacity: 0; transform: translateY(-4px); transition: opacity .16s, transform .16s; visibility: hidden; }
.dsh-pets-controls.show { opacity: 1; transform: none; visibility: visible; }
.dsh-pets-controls button { position: relative; width: 34px; height: 28px; border: 0; border-radius: 9px; background: transparent; color: #fff;
  display: grid; place-items: center; cursor: pointer; }
.dsh-pets-controls button:hover, .dsh-pets-controls button[aria-pressed="true"] { background: rgba(255,255,255,.14); }
.dsh-pets-badge { position: absolute; top: 4px; right: 7px; width: 7px; height: 7px; border-radius: 50%; box-shadow: 0 0 0 1.5px rgba(24,27,40,.9); }
.dsh-pets-card-glass { width: 264px; box-sizing: border-box; border-radius: 14px; color: #fff; background: var(--glass);
  -webkit-backdrop-filter: blur(20px) saturate(1.4); backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid rgba(255,255,255,.12); box-shadow: 0 10px 30px rgba(0,0,0,.25); animation: dsh-pets-fade .16s ease-out; }
.dsh-pets-chat { display: flex; align-items: center; gap: 6px; padding: 6px 6px 6px 12px; }
.dsh-pets-chat input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; color: #fff; font: inherit; font-size: 13px; }
.dsh-pets-chat input::placeholder { color: rgba(255,255,255,.5); }
.dsh-pets-chat button { width: 26px; height: 26px; border-radius: 50%; border: 0; background: #4d6bfe; color: #fff; display: grid; place-items: center; cursor: pointer; }
.dsh-pets-chat button:disabled { background: rgba(255,255,255,.16); cursor: default; }
.dsh-pets-tray { padding: 8px 6px 6px; }
.dsh-pets-tray-head { font-size: 11px; font-weight: 600; opacity: .55; padding: 0 8px 6px; letter-spacing: .02em; }
.dsh-pets-tray-empty { font-size: 12px; opacity: .5; padding: 2px 8px 6px; }
.dsh-pets-tray-row { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 8px; border-radius: 8px; cursor: pointer; font-size: 12.5px; }
.dsh-pets-tray-row:hover { background: rgba(255,255,255,.1); }
.dsh-pets-tray-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-pets-tray-status { font-size: 11px; opacity: .55; flex: none; }
.dsh-pets-menu-scrim { position: fixed; inset: 0; z-index: 61; }
.dsh-pets-menu { position: fixed; z-index: 62; width: auto; min-width: 150px; padding: 4px; }
.dsh-pets-menu button { all: unset; box-sizing: border-box; display: block; width: 100%; padding: 6px 10px; border-radius: 7px; font-size: 12.5px; cursor: pointer; }
.dsh-pets-menu button:hover { background: rgba(255,255,255,.12); }
.s-running.dsh-pets-badge, .s-running.dsh-pets-bubble i { background: #6f8cff; }
.s-needs-input.dsh-pets-badge, .s-needs-input.dsh-pets-bubble i { background: #ff9a3c; }
.s-ready.dsh-pets-badge, .s-ready.dsh-pets-bubble i { background: #3ccf8e; }
.s-blocked.dsh-pets-badge, .s-blocked.dsh-pets-bubble i { background: #ff5a5f; }
@media (prefers-reduced-motion: reduce) { .dsh-pets-app, .dsh-pets-card-glass, .dsh-pets-bubble { animation: none; } .dsh-pets-controls { transition: none; } }
`
