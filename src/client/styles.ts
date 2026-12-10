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
.dsh-pets-stack { position: absolute; left: 50%; display: flex; align-items: center; gap: 6px; pointer-events: none; width: 264px; }
.dsh-pets-stack.below { top: calc(100% + 4px); flex-direction: column; }
.dsh-pets-stack.above { bottom: calc(100% + 4px); flex-direction: column-reverse; }
.dsh-pets-stack > * { pointer-events: auto; }
.dsh-pets-fit { display: flex; justify-content: center; pointer-events: auto; }
/* Invisible bridge over the gap between the pet and its controls, so crossing it keeps the hover. */
.dsh-pets-controls.show { position: relative; }
/* ⌃ (34px + 2px gap) only extends the bar to the right: an equal left margin keeps ✎ and 🔔 where they were. */
/* ⌃ sits outside the bar's layout as an attached glass button, so the bar never changes width and ✎ / 🔔
   never move. It goes on the right, or on the left when the pet is close to the window's right edge. */
.dsh-pets-controls .dsh-pets-collapse { position: absolute; top: 0; left: calc(100% + 4px); width: 38px; height: 100%;
  border-radius: 999px; animation: dsh-pets-fade .16s ease-out; }
.dsh-pets-controls .dsh-pets-collapse:hover { background: rgba(60,66,92,.7); }
.dsh-pets-controls.left .dsh-pets-collapse { left: auto; right: calc(100% + 4px); }
.dsh-pets-controls.show::after { content: ''; position: absolute; left: -12px; right: -12px; height: 14px; }
.dsh-pets-stack.below .dsh-pets-controls.show::after { bottom: 100%; }
.dsh-pets-stack.above .dsh-pets-controls.show::after { top: 100%; }
.dsh-pets-float-top { position: absolute; left: 50%; bottom: calc(100% + 6px); display: flex; flex-direction: column; align-items: center; }
.dsh-pets-app > * { pointer-events: auto; }
.dsh-pets-app > .dsh-pets-stack { pointer-events: none; }
/* Hidden controls keep their space (visibility only), so showing them on hover never moves the capsule. */
.dsh-pets-app-pet { cursor: grab; touch-action: none; user-select: none; filter: drop-shadow(0 6px 10px rgba(20,30,80,.18)); }
.dsh-pets-app-pet:active { cursor: grabbing; }
.dsh-pets-bubble { display: inline-flex; align-items: center; gap: 7px; max-width: 260px; padding: 5px 12px; border-radius: 999px;
  font-size: 12px; font-weight: 500; color: #fff; background: rgba(22,26,46,.88); box-shadow: 0 4px 14px rgba(0,0,0,.18);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; animation: dsh-pets-fade .2s ease-out; }
.dsh-pets-bubble i { width: 7px; height: 7px; border-radius: 50%; flex: none; }
.dsh-pets-controls { display: flex; gap: 2px; padding: 4px; border-radius: 999px;
  opacity: 0; transform: translateY(-4px); transition: opacity .16s, transform .16s; visibility: hidden; }
.dsh-pets-controls.show { opacity: 1; transform: none; visibility: visible; }
.dsh-pets-controls button { position: relative; width: 34px; height: 30px; padding: 0; border: 0; border-radius: 999px; background: transparent; color: #fff;
  display: grid; place-items: center; cursor: pointer; }
.dsh-pets-controls button:hover, .dsh-pets-controls button[aria-pressed="true"] { background: rgba(255,255,255,.14); }
.dsh-pets-badge { position: absolute; top: 4px; right: 7px; width: 7px; height: 7px; border-radius: 50%; box-shadow: 0 0 0 1.5px rgba(24,27,40,.9); }
.dsh-pets-notice { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 61; width: auto !important; max-width: min(520px, calc(100vw - 32px));
  display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 16px; font-size: 13px; line-height: 1.4; border-radius: 18px; }
.dsh-pets-notice button { flex: none; width: 24px; height: 24px; border: 0; border-radius: 999px; background: rgba(255,255,255,.12); color: inherit; cursor: pointer; font-size: 15px; line-height: 1; }
.dsh-pets-card-glass { width: 264px; box-sizing: border-box; border-radius: 18px; color: #fff; animation: dsh-pets-fade .16s ease-out; }
/* Capsule glass, shared by the capsule's look: translucent frosted fill, a top inner highlight, a thin light
   edge and a soft shadow. Single-line pieces are full pills; multi-line cards use 18px corners. */
.dsh-pets-controls, .dsh-pets-controls .dsh-pets-collapse, .dsh-pets-card-glass {
  background: rgba(24,28,44,.5); -webkit-backdrop-filter: blur(22px) saturate(1.8); backdrop-filter: blur(22px) saturate(1.8);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 10px 28px rgba(8,12,30,.3), 0 0 0 1px rgba(255,255,255,.16); }
.dsh-pets-chat { display: flex; align-items: center; gap: 6px; height: 38px; padding: 0 6px 0 14px; border-radius: 999px; }
/* A lighter version of the capsule's flowing light: a slow blue spot running round the rim and a faint sheen. */
.dsh-pets-chat { position: relative; isolation: isolate; overflow: hidden; }
.dsh-pets-chat::before { content: ''; position: absolute; inset: 0; border-radius: inherit; padding: 1px; z-index: -1; pointer-events: none; opacity: .55;
  background: conic-gradient(from var(--dsh-cap-a), transparent 0deg, #8aa9ff 50deg, transparent 120deg, transparent 360deg);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
  animation: dsh-cap-rim 5s linear infinite; transition: opacity .2s; }
.dsh-pets-chat:focus-within::before { opacity: .85; }
.dsh-pets-chat::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 34%; z-index: -1; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.08), transparent); animation: dsh-cap-sheen 7s ease-in-out 1s infinite; }
@media (prefers-reduced-motion: reduce) { .dsh-pets-chat::before, .dsh-pets-chat::after { animation: none; } .dsh-pets-chat::after { display: none; } }
.dsh-pets-chat input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; color: #fff; font: inherit; font-size: 13px; }
.dsh-pets-chat input::placeholder { color: rgba(255,255,255,.5); }
.dsh-pets-chat button { width: 26px; height: 26px; border-radius: 50%; border: 0; background: #4d6bfe; color: #fff; display: grid; place-items: center; cursor: pointer; }
.dsh-pets-chat button:disabled { background: rgba(255,255,255,.16); cursor: default; }
.dsh-pets-tray { padding: 8px 6px 6px; }
.dsh-pets-tray-head { font-size: 11px; font-weight: 600; opacity: .55; padding: 0 8px 6px; letter-spacing: .02em; }
.dsh-pets-tray-empty { font-size: 12px; opacity: .5; padding: 2px 8px 6px; }
.dsh-pets-tray-row { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 8px; border-radius: 10px; cursor: pointer; font-size: 12.5px; }
.dsh-pets-tray-row:hover { background: rgba(255,255,255,.1); }
.dsh-pets-tray-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-pets-tray-status { font-size: 11px; opacity: .55; flex: none; }
.dsh-pets-menu-scrim { position: fixed; inset: 0; z-index: 61; }
.dsh-pets-menu { position: fixed; z-index: 62; width: auto; min-width: 150px; padding: 4px; border-radius: 14px; }
.dsh-pets-menu button { all: unset; box-sizing: border-box; display: block; width: 100%; padding: 6px 10px; border-radius: 7px; font-size: 12.5px; cursor: pointer; }
.dsh-pets-menu button:hover { background: rgba(255,255,255,.12); }
.s-running.dsh-pets-badge, .s-running.dsh-pets-bubble i { background: #6f8cff; }
.s-needs-input.dsh-pets-badge, .s-needs-input.dsh-pets-bubble i { background: #ff9a3c; }
.s-ready.dsh-pets-badge, .s-ready.dsh-pets-bubble i { background: #3ccf8e; }
.s-blocked.dsh-pets-badge, .s-blocked.dsh-pets-bubble i { background: #ff5a5f; }
@media (prefers-reduced-motion: reduce) { .dsh-pets-app, .dsh-pets-card-glass, .dsh-pets-bubble { animation: none; } .dsh-pets-controls { transition: none; } }

/* Glass capsule */
@property --dsh-cap-a { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@keyframes dsh-cap-spin { to { transform: rotate(360deg); } }
@keyframes dsh-cap-rim { to { --dsh-cap-a: 360deg; } }
@keyframes dsh-cap-pulse { 50% { opacity: .45; transform: scale(.9); } }
@keyframes dsh-cap-flow { from { transform: translateX(-100%); } to { transform: translateX(270%); } }
@keyframes dsh-cap-in { from { opacity: 0; transform: translateY(8px) scale(.9); } 60% { opacity: 1; transform: translateY(-2px) scale(1.03); } to { transform: none; } }
@keyframes dsh-cap-sheen { 0%, 62% { transform: translateX(-120%) skewX(-20deg); } 100% { transform: translateX(320%) skewX(-20deg); } }
@keyframes dsh-cap-breathe { 50% { box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 10px 28px rgba(8,12,30,.3), 0 0 22px 2px color-mix(in srgb, var(--cap) 42%, transparent); } }
@keyframes dsh-cap-alert { 0%, 100% { transform: none; } 20% { transform: translateY(-2px) rotate(-1.2deg); } 40% { transform: translateY(0) rotate(1.2deg); } 60% { transform: none; } }
@keyframes dsh-cap-shake { 20%, 60% { transform: translateX(-4px); } 40%, 80% { transform: translateX(4px); } }
@keyframes dsh-cap-draw { from { stroke-dashoffset: 14; } to { stroke-dashoffset: 0; } }
@keyframes dsh-cap-rise { from { opacity: 0; transform: translateY(70%); } to { opacity: .92; transform: none; } }
@keyframes dsh-cap-step { from { opacity: 0; transform: translateX(-6px); } }
.dsh-cap { display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: auto; --cap: #8aa9ff;
  --cap-glass: rgba(24, 28, 44, .5); --cap-edge: rgba(255, 255, 255, .16); }
.dsh-cap-pill { all: unset; position: relative; box-sizing: border-box; display: inline-flex; align-items: center; gap: 8px; max-width: 260px; height: 32px;
  padding: 0 12px 0 8px; border-radius: 999px; cursor: pointer; font-size: 12px; color: #f2f4ff; isolation: isolate; overflow: hidden;
  background: var(--cap-glass); -webkit-backdrop-filter: blur(22px) saturate(1.8); backdrop-filter: blur(22px) saturate(1.8);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 10px 28px rgba(8,12,30,.3), 0 0 0 1px var(--cap-edge);
  animation: dsh-cap-in .42s cubic-bezier(.2,.9,.25,1.2), dsh-cap-breathe 2.6s ease-in-out .42s infinite; transition: transform .18s ease; }
.dsh-cap-pill::before { content: ''; position: absolute; inset: 0; border-radius: inherit; padding: 1px; z-index: -1;
  background: conic-gradient(from var(--dsh-cap-a), transparent 0deg, color-mix(in srgb, var(--cap) 85%, white) 40deg, transparent 110deg, transparent 360deg);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
  animation: dsh-cap-rim 2.4s linear infinite; }
.dsh-cap-pill::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; z-index: -1; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,.16), transparent); animation: dsh-cap-sheen 4.2s ease-in-out infinite; }
.dsh-cap-pill.s-needs-input { animation: dsh-cap-in .42s cubic-bezier(.2,.9,.25,1.2), dsh-cap-breathe 1.1s ease-in-out infinite, dsh-cap-alert 2.4s ease-in-out .5s infinite; }
.dsh-cap-pill.s-ready::before, .dsh-cap-pill.s-blocked::before { animation: none; background: linear-gradient(color-mix(in srgb, var(--cap) 55%, transparent), color-mix(in srgb, var(--cap) 25%, transparent)); }
.dsh-cap-pill.s-ready { animation: dsh-cap-in .5s cubic-bezier(.2,.9,.25,1.35), dsh-cap-breathe 3.6s ease-in-out .5s infinite; }
.dsh-cap-pill.s-blocked { animation: dsh-cap-in .3s ease-out, dsh-cap-shake .45s ease-in-out .3s 1; }
.dsh-cap-pill:hover { transform: translateY(-1px) scale(1.02); }
.dsh-cap-pill:focus-visible { outline: 2px solid var(--cap); outline-offset: 2px; }
.dsh-cap-label { display: flex; align-items: center; gap: 5px; min-width: 0; }
.dsh-cap-label b { font-weight: 600; color: var(--cap); flex: none; }
.dsh-cap-sep { opacity: .4; flex: none; }
.dsh-cap-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .92; animation: dsh-cap-rise .3s ease-out; }
.dsh-cap-time { font-variant-numeric: tabular-nums; opacity: .6; flex: none; font-size: 11.5px; }
.dsh-cap-ring { display: grid; place-items: center; flex: none; width: 18px; height: 18px; filter: drop-shadow(0 0 4px color-mix(in srgb, currentColor 60%, transparent)); }
.dsh-cap-ring .dsh-cap-arc { transform-origin: 10px 10px; animation: dsh-cap-spin .9s linear infinite; }
.dsh-cap-ring.s-needs-input { animation: dsh-cap-pulse 1.1s ease-in-out infinite; }
.dsh-cap-check { stroke-dasharray: 14; animation: dsh-cap-draw .45s ease-out .15s both; }
.dsh-cap-card { box-sizing: border-box; width: 264px; padding: 12px 12px 10px; border-radius: 18px; font-size: 12px; color: #f2f4ff;
  background: var(--cap-glass); -webkit-backdrop-filter: blur(24px) saturate(1.8); backdrop-filter: blur(24px) saturate(1.8);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 16px 40px rgba(8,12,30,.35), 0 0 0 1px var(--cap-edge), 0 0 30px -6px color-mix(in srgb, var(--cap) 45%, transparent);
  transform-origin: 50% 100%; animation: dsh-cap-in .36s cubic-bezier(.2,.9,.25,1.15); }
.dsh-cap-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; }
.dsh-cap-head-title { flex: 1; min-width: 0; font-weight: 600; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-cap-bar { position: relative; height: 4px; border-radius: 2px; background: rgba(255,255,255,.1); overflow: hidden; margin-bottom: 10px; }
.dsh-cap-bar span { position: absolute; inset: 0 auto 0 0; border-radius: 2px; background: var(--cap); box-shadow: 0 0 8px var(--cap); transition: width .5s ease; }
.dsh-cap-bar.live span { width: 40%; background: linear-gradient(90deg, transparent, var(--cap), white, var(--cap), transparent); animation: dsh-cap-flow 1.3s ease-in-out infinite; }
.dsh-cap-current { display: flex; align-items: center; gap: 8px; padding: 7px 8px; margin-bottom: 8px; border-radius: 10px; background: rgba(255,255,255,.07); }
.dsh-cap-current span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-cap-steps { list-style: none; margin: 0 0 8px; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.dsh-cap-steps li { display: flex; align-items: center; gap: 8px; padding: 2px 4px; opacity: .62; animation: dsh-cap-step .3s ease-out both; }
.dsh-cap-steps li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-cap-steps li i { width: 12px; flex: none; text-align: center; font-style: normal; color: #4fd69c; }
.dsh-cap-steps li.st-running { opacity: 1; }
.dsh-cap-steps li.st-running i { color: var(--cap); animation: dsh-cap-pulse 1s ease-in-out infinite; }
.dsh-cap-steps li.st-error i { color: #ff6b6b; }
.dsh-cap-foot { display: flex; align-items: center; gap: 6px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,.1); }
.dsh-cap-foot > span { flex: 1; opacity: .55; }
.dsh-cap-foot button { all: unset; cursor: pointer; padding: 4px 10px; border-radius: 8px; font-size: 12px; background: rgba(255,255,255,.1); transition: background .15s; }
.dsh-cap-foot button:hover { background: rgba(255,255,255,.18); }
.dsh-cap-foot button.primary { background: var(--cap); color: #0d1222; font-weight: 600; }
@media (prefers-reduced-motion: reduce) {
  .dsh-cap-arc, .dsh-cap-ring, .dsh-cap-bar.live span, .dsh-cap-steps li, .dsh-cap-steps li i, .dsh-cap-pill, .dsh-cap-pill::before,
  .dsh-cap-pill::after, .dsh-cap-card, .dsh-cap-title, .dsh-cap-check { animation: none !important; }
}
`
