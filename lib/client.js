window.__ModuleLoader__.load({id:"dsh-pets",factory:require=>{var module={exports:{}};var exports=module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/api.ts
function url(path) {
  return new URL(`api/pets/${path}`, document.baseURI).toString();
}
async function call(path, init) {
  const response = await fetch(url(path), { credentials: "same-origin", cache: "no-store", ...init });
  const body = await response.json().catch(() => ({ ok: false, error: `HTTP ${response.status}` }));
  if (!response.ok || body.ok === false) throw new Error(body.error ?? `HTTP ${response.status}`);
  return body;
}
var post = (path, body) => call(path, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body)
});
var api = {
  state: () => call("state"),
  settings: (patch) => post("settings", patch),
  activity: (body) => post("activity", body),
  create: () => post("create", {}),
  remove: (key) => post("remove", { key }),
  rename: (key, displayName) => post("rename", { key, displayName }),
  importSource: (source) => post("import?kind=source", { source }),
  async importFile(file, displayName) {
    const q = new URLSearchParams({ fileName: file.name });
    if (displayName) q.set("displayName", displayName);
    return await call(`import?${q.toString()}`, {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: await file.arrayBuffer()
    });
  },
  /** Save a reference image into the Pets workspace; returns its absolute path. */
  reference: (data, ext) => call(`reference?ext=${encodeURIComponent(ext)}`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: data
  }),
  /** True for the one window that should act on an event every window receives. */
  claim: async (seq) => (await post("claim", { seq })).claimed,
  events: (after, signal) => call(`events?after=${after}`, { signal }),
  spriteUrl: (pet) => `${url("sprite")}?key=${encodeURIComponent(pet.key)}&rev=${pet.revision}`
};

// src/client/components.tsx
var import_react3 = require("react");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/i18n.ts
var en = {
  nav: "Pets",
  title: "Pets",
  show: "Show pet",
  showHint: "Also toggled with /pet.",
  display: "Where the pet appears",
  displayGlobal: "All apps",
  displayApp: "In app only",
  shortcut: "Global shortcut \u2325Space",
  shortcutHint: "Open Quick Chat from any app.",
  size: "Pet size",
  reset: "Reset",
  choose: "Pet",
  libraryHint: "Import from a pet gallery, GitHub or local files. Compatible with Codex Pets: the pets you already have there appear here too.",
  mini: "Mini",
  miniMeta: "Controls only",
  miniHint: "Floating controls without a pet",
  builtin: "Built-in",
  created: "Created",
  imported: "Imported",
  linked: "Linked",
  rename: "Rename",
  renamePrompt: "New name",
  renameTitle: (name) => `Rename ${name}`,
  save: "Save",
  remove: "Remove",
  removeTitle: (name) => `Remove ${name}?`,
  removeImported: "The pet is removed from your library. You can import it again later.",
  removeCreated: "The pet and all of its working files (references, generated images and previews) are deleted. This cannot be undone.",
  petChatFailed: (reason) => `Could not open the Pets chat: ${reason}`,
  import: "Import",
  importing: "Importing\u2026",
  importTitle: "Import pet",
  importHint: "Paste a pet gallery link or pet id (codex-pets.net), a GitHub repository or folder link, or a local path. You can also choose a pet kit (.zip), PNG or WebP file.",
  importPlaceholder: "Link, pet id or path",
  importAlready: "These pets are already in your library.",
  importNothing: "No pets were found there.",
  chooseFile: "Choose file\u2026",
  cancel: "Cancel",
  create: "Create",
  status: { running: "Running", "needs-input": "Needs input", ready: "Ready", blocked: "Blocked", idle: "Idle" },
  threads: "Threads",
  noThreads: "No active threads",
  commandLabel: "Show or hide pet",
  newChat: "New chat",
  placeholder: "Ask DeepSeek\u2026",
  send: "Send",
  collapse: "Collapse",
  dismiss: "Dismiss",
  hide: "Hide pet",
  resetPosition: "Reset position",
  open: "Open",
  thinking: "Thinking\u2026",
  waitingYou: "Waiting for you",
  stepsDone: (n) => `${n} done`,
  moreThreads: (n) => `+${n} more`
};
var zh = {
  nav: "\u5BA0\u7269",
  title: "\u5BA0\u7269",
  show: "\u663E\u793A\u5BA0\u7269",
  showHint: "\u4E5F\u53EF\u4EE5\u8F93\u5165 /pet \u5207\u6362\u3002",
  display: "\u663E\u793A\u4F4D\u7F6E",
  displayGlobal: "\u5168\u5C40",
  displayApp: "\u4EC5\u5E94\u7528\u5185",
  shortcut: "\u5168\u5C40\u5FEB\u6377\u952E \u2325\u7A7A\u683C",
  shortcutHint: "\u5728\u4EFB\u4F55\u5E94\u7528\u4E2D\u6253\u5F00\u5FEB\u901F\u5BF9\u8BDD\u3002",
  size: "\u5BA0\u7269\u5927\u5C0F",
  reset: "\u91CD\u7F6E",
  choose: "\u5BA0\u7269",
  libraryHint: "\u53EF\u4ECE\u5BA0\u7269\u56FE\u5E93\u3001GitHub \u6216\u672C\u5730\u6587\u4EF6\u5BFC\u5165\u3002\u517C\u5BB9 Codex Pets\uFF0C\u5DF2\u6709\u7684\u5BA0\u7269\u4F1A\u81EA\u52A8\u51FA\u73B0\u5728\u8FD9\u91CC\u3002",
  mini: "Mini",
  miniMeta: "\u4EC5\u63A7\u4EF6",
  miniHint: "\u53EA\u663E\u793A\u60AC\u6D6E\u63A7\u4EF6\uFF0C\u4E0D\u663E\u793A\u5BA0\u7269",
  builtin: "\u5185\u7F6E",
  created: "\u81EA\u5236",
  imported: "\u5DF2\u5BFC\u5165",
  linked: "\u5173\u8054",
  rename: "\u91CD\u547D\u540D",
  renamePrompt: "\u65B0\u540D\u79F0",
  renameTitle: (name) => `\u91CD\u547D\u540D\u300C${name}\u300D`,
  save: "\u4FDD\u5B58",
  remove: "\u5220\u9664",
  removeTitle: (name) => `\u5220\u9664\u300C${name}\u300D\uFF1F`,
  removeImported: "\u5BA0\u7269\u5C06\u4ECE\u5E93\u4E2D\u79FB\u9664\uFF0C\u4E4B\u540E\u53EF\u4EE5\u91CD\u65B0\u5BFC\u5165\u3002",
  removeCreated: "\u5BA0\u7269\u548C\u5B83\u7684\u5168\u90E8\u5DE5\u4F5C\u6587\u4EF6\uFF08\u53C2\u8003\u56FE\u3001\u751F\u6210\u7684\u56FE\u7247\u548C\u9884\u89C8\uFF09\u90FD\u4F1A\u88AB\u5220\u9664\uFF0C\u65E0\u6CD5\u6062\u590D\u3002",
  petChatFailed: (reason) => `\u65E0\u6CD5\u6253\u5F00 Pets \u5BF9\u8BDD\uFF1A${reason}`,
  import: "\u5BFC\u5165",
  importing: "\u5BFC\u5165\u4E2D\u2026",
  importTitle: "\u5BFC\u5165\u5BA0\u7269",
  importHint: "\u7C98\u8D34\u5BA0\u7269\u56FE\u5E93\u94FE\u63A5\u6216\u5BA0\u7269 ID\uFF08codex-pets.net\uFF09\u3001GitHub \u4ED3\u5E93\u6216\u6587\u4EF6\u5939\u94FE\u63A5\uFF0C\u6216\u672C\u5730\u8DEF\u5F84\uFF1B\u4E5F\u53EF\u4EE5\u9009\u62E9\u5BA0\u7269\u5305\uFF08.zip\uFF09\u3001PNG \u6216 WebP \u6587\u4EF6\u3002",
  importPlaceholder: "\u94FE\u63A5\u3001\u5BA0\u7269 ID \u6216\u8DEF\u5F84",
  importAlready: "\u8FD9\u4E9B\u5BA0\u7269\u5DF2\u7ECF\u5728\u4F60\u7684\u5BA0\u7269\u5E93\u91CC\u4E86\u3002",
  importNothing: "\u90A3\u91CC\u6CA1\u6709\u627E\u5230\u5BA0\u7269\u3002",
  chooseFile: "\u9009\u62E9\u6587\u4EF6\u2026",
  cancel: "\u53D6\u6D88",
  create: "\u521B\u5EFA",
  status: { running: "\u8FD0\u884C\u4E2D", "needs-input": "\u9700\u8981\u8F93\u5165", ready: "\u5DF2\u5B8C\u6210", blocked: "\u53D7\u963B", idle: "\u7A7A\u95F2" },
  threads: "\u5BF9\u8BDD",
  noThreads: "\u6682\u65E0\u6D3B\u52A8\u5BF9\u8BDD",
  commandLabel: "\u663E\u793A\u6216\u9690\u85CF\u5BA0\u7269",
  newChat: "\u65B0\u5BF9\u8BDD",
  placeholder: "\u5411 DeepSeek \u63D0\u95EE\u2026",
  send: "\u53D1\u9001",
  collapse: "\u6536\u8D77",
  dismiss: "\u5173\u95ED",
  hide: "\u9690\u85CF\u5BA0\u7269",
  resetPosition: "\u6062\u590D\u9ED8\u8BA4\u4F4D\u7F6E",
  open: "\u6253\u5F00",
  thinking: "\u601D\u8003\u4E2D\u2026",
  waitingYou: "\u7B49\u4F60\u56DE\u590D",
  stepsDone: (n) => `\u5DF2\u5B8C\u6210 ${n} \u6B65`,
  moreThreads: (n) => `\u8FD8\u6709 ${n} \u4E2A`
};
function lang() {
  return document.documentElement.lang || navigator.language || "en";
}
function strings() {
  return lang().toLowerCase().startsWith("zh") ? zh : en;
}

// src/client/sprite.tsx
var import_react = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
var ROWS = {
  idle: { row: 0, ms: [280, 110, 110, 140, 140, 320] },
  "running-right": { row: 1, ms: [120, 120, 120, 120, 120, 120, 120, 220] },
  "running-left": { row: 2, ms: [120, 120, 120, 120, 120, 120, 120, 220] },
  waving: { row: 3, ms: [140, 140, 140, 280] },
  jumping: { row: 4, ms: [140, 140, 140, 140, 280] },
  failed: { row: 5, ms: [140, 140, 140, 140, 140, 140, 140, 240] },
  waiting: { row: 6, ms: [150, 150, 150, 150, 150, 260] },
  running: { row: 7, ms: [120, 120, 120, 120, 120, 220] },
  review: { row: 8, ms: [150, 150, 150, 150, 150, 280] }
};
var reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
var sheets = /* @__PURE__ */ new Map();
function loadSheet(pet) {
  const url2 = api.spriteUrl(pet);
  let p = sheets.get(url2);
  if (p === void 0) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        resolve(img);
      };
      img.onerror = () => {
        sheets.delete(url2);
        reject(new Error("sprite failed to load"));
      };
      img.src = url2;
    });
    sheets.set(url2, p);
  }
  return p;
}
function PetSprite({ pet, animation = "idle", height, look, className }) {
  const ref = (0, import_react.useRef)(null);
  const [img, setImg] = (0, import_react.useState)();
  const state = (0, import_react.useRef)({ animation, look, start: performance.now() });
  if (state.current.animation !== animation) state.current = { animation, look, start: performance.now() };
  state.current.look = look;
  (0, import_react.useEffect)(() => {
    let live = true;
    loadSheet(pet).then((i) => {
      if (live) setImg(i);
    }).catch(() => {
    });
    return () => {
      live = false;
    };
  }, [pet.key, pet.revision]);
  const width = Math.round(height * pet.cellWidth / pet.cellHeight);
  (0, import_react.useEffect)(() => {
    const canvas = ref.current;
    if (!canvas || !img) return;
    const dpr = globalThis.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const g = canvas.getContext("2d");
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    const cw = img.naturalWidth / pet.columns;
    const ch = img.naturalHeight / pet.rows;
    let raf = 0;
    let last = -1;
    const draw = (now) => {
      const s = state.current;
      let row = (ROWS[s.animation] ?? ROWS.idle).row;
      let frame = 0;
      if (s.look !== void 0 && pet.rows >= 11 && s.animation === "idle") {
        const idx = Math.round((s.look % 360 + 360) % 360 / 22.5) % 16;
        row = idx < 8 ? 9 : 10;
        frame = idx % 8;
      } else if (!reducedMotion()) {
        const ms = (ROWS[s.animation] ?? ROWS.idle).ms;
        const total = ms.reduce((a, b) => a + b, 0);
        let t = (now - s.start) % total;
        for (let i = 0; i < ms.length; i++) {
          if (t < ms[i]) {
            frame = i;
            break;
          }
          t -= ms[i];
        }
      }
      const key = row * 16 + frame;
      if (key !== last) {
        last = key;
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.drawImage(img, frame * cw, row * ch, cw, ch, 0, 0, canvas.width, canvas.height);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [img, width, height, pet.columns, pet.rows]);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", { ref, className, role: "img", "aria-label": pet.displayName, style: { width, height, display: "block" } });
}
function animationFor(status) {
  return { running: "running", "needs-input": "waiting", ready: "review", blocked: "failed" }[status] ?? "idle";
}

// src/client/store.ts
var import_react2 = require("react");
var snapshot = { state: void 0, error: void 0, threads: [], busy: false, live: {}, notice: void 0 };
var listeners = /* @__PURE__ */ new Set();
function set(patch) {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}
function get() {
  return snapshot;
}
function subscribe(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function useStore(select) {
  return (0, import_react2.useSyncExternalStore)(subscribe, () => select(snapshot));
}
var actions = {
  createPet: async () => {
    throw new Error("Pet creation is not available");
  }
};
var inflight;
function refresh() {
  inflight ??= api.state().then((state) => {
    set({ state, error: void 0, live: state.live ?? snapshot.live });
  }).catch((error) => {
    set({ error: error instanceof Error ? error.message : String(error) });
  }).finally(() => {
    inflight = void 0;
  });
  return inflight;
}
async function run(task) {
  set({ busy: true, error: void 0 });
  try {
    await task();
  } catch (error) {
    set({ error: error instanceof Error ? error.message : String(error) });
  } finally {
    set({ busy: false });
    await refresh();
  }
}

// src/client/components.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function Row({ title, description, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-row", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-row-text", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-row-title", children: title }),
      description && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-row-desc", children: description })
    ] }),
    children !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-row-control", children })
  ] });
}
function PetCard({ pet, selected, onSelect }) {
  const t = strings();
  const [hover, setHover] = (0, import_react3.useState)(false);
  const [dialog, setDialog] = (0, import_react3.useState)();
  const source = { builtin: t.builtin, created: t.created, imported: t.imported, linked: t.linked }[pet.source];
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    "div",
    {
      className: `dsh-pets-card${selected ? " selected" : ""}`,
      onMouseEnter: () => {
        setHover(true);
      },
      onMouseLeave: () => {
        setHover(false);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "dsh-pets-card-main", onClick: onSelect, "aria-pressed": selected, title: pet.description, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-card-stage", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PetSprite, { pet, animation: hover ? "waving" : "idle", height: 84 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-card-name", children: pet.displayName }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-card-meta", children: source })
        ] }),
        pet.removable && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-card-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", title: t.rename, "aria-label": t.rename, onClick: () => {
            setDialog("rename");
          }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { viewBox: "0 0 24 24", width: "13", height: "13", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinejoin: "round" }) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", title: t.remove, "aria-label": t.remove, onClick: () => {
            setDialog("remove");
          }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { viewBox: "0 0 24 24", width: "13", height: "13", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }) }) })
        ] }),
        dialog === "rename" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RenameDialog, { pet, onClose: () => {
          setDialog(void 0);
        } }),
        dialog === "remove" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RemoveDialog, { pet, onClose: () => {
          setDialog(void 0);
        } })
      ]
    }
  );
}
function RenameDialog({ pet, onClose }) {
  const t = strings();
  const [name, setName] = (0, import_react3.useState)(pet.displayName);
  const save = () => {
    const value = name.trim();
    if (!value) return;
    onClose();
    if (value !== pet.displayName) void run(() => api.rename(pet.key, value));
  };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    import_dsh_client_ui_primitives.Modal,
    {
      open: true,
      title: t.renameTitle(pet.displayName),
      closeLabel: t.cancel,
      onClose,
      footer: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-pets-flex" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", onClick: onClose, children: t.cancel }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "primary", disabled: !name.trim(), onClick: save, children: t.save })
      ] }),
      children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "input",
        {
          className: "dsh-pets-field",
          value: name,
          placeholder: t.renamePrompt,
          "aria-label": t.renamePrompt,
          maxLength: 60,
          "data-modal-autofocus": true,
          onChange: (e) => {
            setName(e.target.value);
          },
          onKeyDown: (e) => {
            if (e.key === "Enter") save();
          }
        }
      )
    }
  );
}
function RemoveDialog({ pet, onClose }) {
  const t = strings();
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    import_dsh_client_ui_primitives.Modal,
    {
      open: true,
      title: t.removeTitle(pet.displayName),
      description: pet.source === "created" ? t.removeCreated : t.removeImported,
      closeLabel: t.cancel,
      onClose,
      footer: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-pets-flex" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", onClick: onClose, "data-modal-autofocus": true, children: t.cancel }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "primary", onClick: () => {
          onClose();
          void run(() => api.remove(pet.key));
        }, children: t.remove })
      ] })
    }
  );
}
function ImportDialog({ onClose }) {
  const t = strings();
  const [source, setSource] = (0, import_react3.useState)("");
  const [pending, setPending] = (0, import_react3.useState)(false);
  const [message, setMessage] = (0, import_react3.useState)();
  const file = (0, import_react3.useRef)(null);
  const finish = async (task) => {
    setPending(true);
    setMessage(void 0);
    try {
      const result = await task();
      if (result.pets.length === 0) {
        await refresh();
        setMessage(result.skipped?.length ? t.importAlready : t.importNothing);
        return;
      }
      await api.settings({ petKey: result.pets[0].key });
      await refresh();
      onClose();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setPending(false);
    }
  };
  const submit = () => {
    if (source.trim() && !pending) void finish(() => api.importSource(source.trim()));
  };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    import_dsh_client_ui_primitives.Modal,
    {
      open: true,
      title: t.importTitle,
      description: t.importHint,
      closeLabel: t.cancel,
      onClose,
      footer: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", disabled: pending, onClick: () => file.current?.click(), children: t.chooseFile }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "dsh-pets-flex" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", disabled: pending, onClick: onClose, children: t.cancel }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "primary", disabled: pending || !source.trim(), onClick: submit, children: pending ? t.importing : t.import })
      ] }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "input",
          {
            className: "dsh-pets-field",
            value: source,
            placeholder: t.importPlaceholder,
            "data-modal-autofocus": true,
            disabled: pending,
            onChange: (e) => {
              setSource(e.target.value);
            },
            onKeyDown: (e) => {
              if (e.key === "Enter") submit();
            }
          }
        ),
        message && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-message error", role: "alert", children: message }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "input",
          {
            ref: file,
            type: "file",
            hidden: true,
            accept: ".zip,.png,.webp,application/zip,image/png,image/webp",
            onChange: (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void finish(() => api.importFile(f));
            }
          }
        )
      ]
    }
  );
}
function PetsSection({ close }) {
  const t = strings();
  const state = useStore((s) => s.state);
  const error = useStore((s) => s.error);
  const busy = useStore((s) => s.busy);
  const [importing, setImporting] = (0, import_react3.useState)(false);
  (0, import_react3.useEffect)(() => {
    void refresh();
    const onFocus = () => {
      void refresh();
    };
    globalThis.addEventListener("focus", onFocus);
    return () => {
      globalThis.removeEventListener("focus", onFocus);
    };
  }, []);
  if (state === void 0) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets", children: error && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-message error", children: error }) });
  }
  const { settings, pets } = state;
  const update = (patch) => run(() => api.settings(patch));
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Row, { title: t.show, description: t.showHint, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Switch, { checked: settings.visible, label: t.show, onChange: (visible) => {
      void update({ visible });
    } }) }),
    state.miniSupported && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Row, { title: t.display, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      import_dsh_client_ui_primitives.SegmentedControl,
      {
        id: "dsh-pets-display",
        value: settings.display,
        label: t.display,
        options: [{ value: "global", label: t.displayGlobal }, { value: "app", label: t.displayApp }],
        onChange: (display) => {
          void update({ display });
        }
      }
    ) }),
    state.miniSupported && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Row, { title: t.shortcut, description: t.shortcutHint, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Switch, { checked: settings.shortcut, label: t.shortcut, onChange: (shortcut) => {
      void update({ shortcut });
    } }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Row, { title: t.size, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-size", children: [
      settings.scale !== 1 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", size: "sm", onClick: () => {
        void update({ scale: 1 });
      }, children: t.reset }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "input",
        {
          type: "range",
          min: 50,
          max: 200,
          step: 5,
          value: Math.round(settings.scale * 100),
          "aria-label": t.size,
          onChange: (e) => {
            set({ state: { ...state, settings: { ...settings, scale: Number(e.target.value) / 100 } } });
          },
          onPointerUp: () => {
            void update({ scale: get().state?.settings.scale ?? 1 });
          },
          onKeyUp: () => {
            void update({ scale: get().state?.settings.scale ?? 1 });
          }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "dsh-pets-value", children: [
        Math.round(settings.scale * 100),
        "%"
      ] })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-row dsh-pets-library-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-row-text", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-row-title", children: t.choose }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-row-desc", children: t.libraryHint })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-row-control", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", size: "sm", disabled: busy, onClick: () => {
          setImporting(true);
        }, children: t.import }),
        state.canCreate && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          import_dsh_client_ui_primitives.Button,
          {
            variant: "primary",
            size: "sm",
            disabled: busy,
            onClick: () => {
              void run(async () => {
                await actions.createPet();
                close?.();
              });
            },
            children: t.create
          }
        )
      ] })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-message error", role: "alert", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "dsh-pets-grid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: `dsh-pets-card${settings.petKey === "mini" ? " selected" : ""}`, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
        "button",
        {
          type: "button",
          className: "dsh-pets-card-main",
          "aria-pressed": settings.petKey === "mini",
          onClick: () => {
            void update({ petKey: "mini" });
          },
          title: t.miniHint,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-card-stage dsh-pets-mini-glyph", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { viewBox: "0 0 64 28", width: "64", height: "28", children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "1", y: "1", width: "62", height: "26", rx: "13", fill: "none", stroke: "currentColor", strokeWidth: "1.5" }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("g", { fill: "none", stroke: "currentColor", strokeWidth: "2.7", strokeLinecap: "round", strokeLinejoin: "round", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { transform: "translate(14.5 7.4) scale(0.55)", d: "M21 3 3 10.4l7.2 3.1M21 3l-7.4 18-3.4-7.5M21 3 10.2 13.5" }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { transform: "translate(35.5 7.4) scale(0.55)", d: "M5 7h14M5 12h14M5 17h14" })
              ] })
            ] }) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-card-name", children: t.mini }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "dsh-pets-card-meta", children: t.miniMeta })
          ]
        }
      ) }),
      pets.map((pet) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        PetCard,
        {
          pet,
          selected: settings.petKey === pet.key,
          onSelect: () => {
            void update({ petKey: pet.key });
          }
        },
        pet.key
      ))
    ] }),
    importing && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ImportDialog, { onClose: () => {
      setImporting(false);
    } })
  ] });
}

// src/client/icon.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var HEAD = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAAAXNSR0IArs4c6QAAADhlWElmTU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAAqACAAQAAAABAAAAYKADAAQAAAABAAAAYAAAAACK+310AAAqeElEQVR4Ae3dB7SdVbUv8G+TAAEBKYogLYCIIlIEBQXhoNgQFHu5qNyr4lDsiNf2FIc+UK9ie8pTUbFeFGzX3g8WLGBFFHtQVEDAgpy9Axv2+/9msk52YgLnHEJ7MsdY+doqc/5nWXOt79snXXcz3YzAzQjcjMDNCNyMwM0I3IzAvyICvZuA0PPC4zYp66RclrIo5f8burEqYL0gvGfKA1N2TNk75ZYpF6d8O+X7KaemnJNyk6YbmwLmB81DU54zf/78vbbccst5t7zlLbv111+/u9WtbtVtsMEG3eLFi7tf/epX3U9+8pPzc/6h1H1lykUpN0m6MSlgsyB47Lx58x53xzvecT7Ac95FEd2tb33rbr311uuuvPLK7tJLL+2uuOKKKj/60Y+6c88997Npd3jKhSk3ORJfbwy0W5g4OUAftOOOO66x9tprd71er8DfcMMNu3XXXbcbDofd3/72t25qaqrAx/Rtb3vb7uKLL94h987L5Xfcu6nRjcEDNgpon4rF32PrrbfuLr/88gL573//e5cyCvBXRAHzb3Ob26yx+eablzeMRqPyBmBTyJe//OWzcnrvlD+7d1MiMfeGpqMC8D1Y829+85vur3/966Vh6Espv0o53fEf//jHlikTv/71r+++YMGCfe9+97uvYT4QinKdKt0WKbdIuckpAPM3JG2cwX+w3XbbjXK8KuX9KbKfNVJWRSbp3+69996j+9///qP73e9+2gKeEm5ydEPPAfustdZaz/vLX/6yOGHl+RMTEy9atGiReA7UDVOElUemPCpFKrpryqKUzc4777ydt9122+6qq67iORR265R/S9Fmp5R1U/6W0k+50dINPQfsFWQmU05JeXwK2iDlP3fYYYcHHnzwwXeOUir2m5jPOuus7sUvfvGV0tM///nP3cYbb9wlNFUoeulLX9rtsssuXZTZ/fSnP+1OO+204ec+97mf5/qd6e8tKZen3EwrIMAA3pXy5JTbp2zu+gUveEEcYuWUtHOU2D/65Cc/OYoHjHbaaafRH//4x5VWzjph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";
function PetsIcon({ size = 16, active = false }) {
  const px = Math.round(size * 1.2);
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
    "img",
    {
      src: HEAD,
      width: px,
      height: px,
      alt: "",
      "aria-hidden": "true",
      draggable: false,
      style: { display: "block", margin: (size - px) / 2, objectFit: "contain", opacity: active ? 1 : 0.85 }
    }
  );
}

// src/client/inapp.tsx
var import_react6 = require("react");

// src/client/capsule.tsx
var import_react5 = require("react");

// src/client/fit.tsx
var import_react4 = require("react");
var import_jsx_runtime4 = require("react/jsx-runtime");
function Fit({ children }) {
  const ref = (0, import_react4.useRef)(null);
  const [dx, setDx] = (0, import_react4.useState)(0);
  (0, import_react4.useLayoutEffect)(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const left = r.left - dx, right = r.right - dx;
    const next = left < 8 ? 8 - left : right > globalThis.innerWidth - 8 ? globalThis.innerWidth - 8 - right : 0;
    if (Math.abs(next - dx) > 0.5) setDx(next);
  });
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { ref, className: "dsh-pets-fit", style: dx ? { transform: `translateX(${Math.round(dx)}px)` } : void 0, children });
}

// src/client/capsule.tsx
var import_jsx_runtime5 = require("react/jsx-runtime");
var COLOR = {
  running: "#8aa9ff",
  "needs-input": "#ffb35c",
  ready: "#4fd69c",
  blocked: "#ff6b6b"
};
function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1e3));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
function useNow(active) {
  const [now, setNow] = (0, import_react5.useState)(Date.now());
  (0, import_react5.useEffect)(() => {
    if (!active) return;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1e3);
    return () => {
      clearInterval(id);
    };
  }, [active]);
  return now;
}
function Ring({ status }) {
  const c = COLOR[status];
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: `dsh-cap-ring s-${status}`, style: { color: c }, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("svg", { viewBox: "0 0 20 20", width: "18", height: "18", children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "10", cy: "10", r: "7.5", fill: "none", stroke: "currentColor", strokeOpacity: "0.22", strokeWidth: "2.2" }),
    status === "running" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("g", { className: "dsh-cap-arc", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("linearGradient", { id: "dsh-cap-tail", x1: "0", y1: "0", x2: "1", y2: "1", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("stop", { offset: "0", stopColor: "currentColor", stopOpacity: "0" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("stop", { offset: "1", stopColor: "currentColor", stopOpacity: "1" })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M3.2 13.6A7.5 7.5 0 0 1 10 2.5", fill: "none", stroke: "url(#dsh-cap-tail)", strokeWidth: "2.2", strokeLinecap: "round" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M10 2.5a7.5 7.5 0 0 1 7.5 7.5", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "17.5", cy: "10", r: "1.6", fill: "currentColor" })
    ] }),
    status === "needs-input" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "10", cy: "10", r: "7.5", fill: "none", stroke: "currentColor", strokeWidth: "2.2" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M10 6.2v4.6M10 13.6v.2", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round" })
    ] }),
    status === "ready" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "10", cy: "10", r: "7.5", fill: "currentColor" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { className: "dsh-cap-check", d: "M6.6 10.2l2.3 2.3 4.6-4.8", fill: "none", stroke: "#0e1a14", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" })
    ] }),
    status === "blocked" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("circle", { cx: "10", cy: "10", r: "7.5", fill: "currentColor" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M7.4 7.4l5.2 5.2M12.6 7.4l-5.2 5.2", stroke: "#2a0d0d", strokeWidth: "2", strokeLinecap: "round" })
    ] })
  ] }) });
}
function Capsule({ status, title, live, more, onOpen, onMore }) {
  const t = strings();
  const [open, setOpen] = (0, import_react5.useState)(false);
  const running = status === "running" && live !== void 0 && live.endedAt === void 0;
  const now = useNow(running);
  const elapsed = live ? (live.endedAt ?? now) - live.startedAt : void 0;
  const steps = (live?.steps ?? []).filter((s) => s.status !== "running");
  const pillText = running && live?.current && live.current !== "Thinking" ? live.current : title;
  const current = status === "needs-input" ? t.waitingYou : live?.current === "Thinking" ? t.thinking : live?.current;
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "dsh-cap", style: { ["--cap"]: COLOR[status] }, children: [
    open && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Fit, { children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "dsh-cap-card", role: "dialog", "aria-label": title, children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "dsh-cap-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-cap-head-title", children: title }),
        elapsed !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-cap-time", children: clock(elapsed) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: `dsh-cap-bar${running ? " live" : ""}`, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { style: { width: running ? void 0 : status === "ready" ? "100%" : "35%" } }) }),
      current && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "dsh-cap-current", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Ring, { status }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: current })
      ] }),
      steps.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("ol", { className: "dsh-cap-steps", children: steps.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("li", { className: `st-${s.status}`, style: { animationDelay: `${i * 40}ms` }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("i", { "aria-hidden": "true", children: s.status === "done" ? "\u2713" : s.status === "error" ? "\u2715" : "\u2022" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: s.label })
      ] }, i)) }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "dsh-cap-foot", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: live ? t.stepsDone(live.done) : t.status[status] }),
        more > 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", onClick: onMore, children: t.moreThreads(more) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "primary", onClick: onOpen, children: t.open })
      ] })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Fit, { children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { type: "button", className: `dsh-cap-pill s-${status}`, "aria-expanded": open, onClick: () => {
      setOpen((v) => !v);
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Ring, { status }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: "dsh-cap-label", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("b", { children: t.status[status] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-cap-sep", children: "\xB7" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-cap-title", children: pillText }, pillText)
      ] }),
      elapsed !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-cap-time", children: clock(elapsed) })
    ] }, status) })
  ] });
}

// src/client/inapp.tsx
var import_jsx_runtime6 = require("react/jsx-runtime");
var POS_KEY = "dsh-pets:position-v2";
var PANEL_W = 264;
var EDGE = 8;
function Centered({ className, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className, style: { transform: "translateX(-50%)" }, children });
}
function clampPos(p, w, h) {
  return {
    right: Math.min(Math.max(-w * 0.06, p.right), globalThis.innerWidth - w * 0.94),
    bottom: Math.min(Math.max(-h * 0.04, p.bottom), globalThis.innerHeight - h)
  };
}
function loadPos() {
  try {
    const v = JSON.parse(localStorage.getItem(POS_KEY) ?? "");
    if (Number.isFinite(v.right) && Number.isFinite(v.bottom)) return v;
  } catch {
  }
  return void 0;
}
function defaultPos(petW) {
  return { right: Math.max(28, Math.round(PANEL_W / 2 + EDGE - petW / 2)), bottom: 96 };
}
var quickChatListeners = /* @__PURE__ */ new Set();
function requestQuickChat() {
  for (const l of quickChatListeners) l();
}
function AppPet({ actions: actions2 }) {
  const t = strings();
  const state = useStore((s) => s.state);
  const threads = useStore((s) => s.threads);
  const live = useStore((s) => s.live);
  const [pos, setPos] = (0, import_react6.useState)(loadPos);
  const [hover, setHover] = (0, import_react6.useState)(false);
  const rootRef = (0, import_react6.useRef)(null);
  const hoverOff = (0, import_react6.useRef)();
  const within = (x, y) => {
    const root = rootRef.current;
    if (!root) return false;
    let { left, top: top2, right, bottom } = root.getBoundingClientRect();
    for (const el of root.querySelectorAll(".dsh-pets-fit > *, .dsh-pets-float-top > *")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      left = Math.min(left, r.left);
      top2 = Math.min(top2, r.top);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
    }
    const m = 10;
    return x >= left - m && x <= right + m && y >= top2 - m && y <= bottom + m;
  };
  const enter = () => {
    if (hoverOff.current) {
      clearTimeout(hoverOff.current);
      hoverOff.current = void 0;
    }
    setHover(true);
  };
  const scheduleLeave = () => {
    if (!hoverOff.current) hoverOff.current = setTimeout(() => {
      hoverOff.current = void 0;
      setHover(false);
    }, 500);
  };
  const leave = (e) => {
    if (!within(e.clientX, e.clientY)) scheduleLeave();
  };
  (0, import_react6.useEffect)(() => {
    if (!hover) return;
    const onMove = (e) => {
      if (within(e.clientX, e.clientY)) enter();
      else scheduleLeave();
    };
    globalThis.addEventListener("pointermove", onMove);
    return () => {
      globalThis.removeEventListener("pointermove", onMove);
    };
  }, [hover]);
  (0, import_react6.useEffect)(() => () => {
    clearTimeout(hoverOff.current);
  }, []);
  const [chat, setChat] = (0, import_react6.useState)(false);
  const [tray, setTray] = (0, import_react6.useState)(false);
  const [text, setText] = (0, import_react6.useState)("");
  const [sending, setSending] = (0, import_react6.useState)(false);
  const [oneShot, setOneShot] = (0, import_react6.useState)();
  const [look, setLook] = (0, import_react6.useState)();
  const [menu, setMenu] = (0, import_react6.useState)();
  const petRef = (0, import_react6.useRef)(null);
  const inputRef = (0, import_react6.useRef)(null);
  const drag = (0, import_react6.useRef)();
  const lastStatus = (0, import_react6.useRef)("idle");
  const visible = state !== void 0 && state.settings.visible && (state.settings.display === "app" || !state.miniSupported);
  const pet = state?.pets.find((p) => p.key === state.settings.petKey);
  const status = threads[0]?.status ?? "idle";
  const play = (name, ms) => {
    setOneShot(name);
    globalThis.setTimeout(() => {
      setOneShot((cur) => cur === name ? void 0 : cur);
    }, ms);
  };
  (0, import_react6.useEffect)(() => {
    if (visible) play("waving", 1500);
  }, [visible]);
  (0, import_react6.useEffect)(() => {
    if (status === "ready" && lastStatus.current !== "ready") play("jumping", 1200);
    lastStatus.current = status;
  }, [status]);
  (0, import_react6.useEffect)(() => {
    const open = () => {
      setChat(true);
      setTray(false);
      globalThis.setTimeout(() => inputRef.current?.focus(), 30);
    };
    quickChatListeners.add(open);
    return () => {
      quickChatListeners.delete(open);
    };
  }, []);
  (0, import_react6.useEffect)(() => {
    if (!visible || !pet || pet.rows < 11) return;
    const onMove = (e) => {
      const el = petRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.4);
      const d = Math.hypot(dx, dy);
      setLook(d > r.height * 0.55 && d < 700 ? (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360 : void 0);
    };
    globalThis.addEventListener("pointermove", onMove);
    return () => {
      globalThis.removeEventListener("pointermove", onMove);
    };
  }, [visible, pet?.key, pet?.rows]);
  if (!visible || state === void 0) return null;
  const scale = state.settings.scale;
  const petH = pet ? Math.round(132 * scale) : 40;
  const petW = pet ? Math.round(petH * pet.cellWidth / pet.cellHeight) : 132;
  const at = clampPos(pos ?? defaultPos(petW), petW, petH);
  const below = at.bottom > 240;
  const animation = oneShot ?? animationFor(status);
  const showControls = !pet || hover || chat || tray;
  const extendLeft = at.right + petW / 2 < 92;
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, start: at, moved: false };
    e.target.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setPos(clampPos({ right: d.start.right - dx, bottom: d.start.bottom - dy }, petW, petH));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = void 0;
    if (!d) return;
    if (d.moved) {
      localStorage.setItem(POS_KEY, JSON.stringify(at));
      return;
    }
    play("jumping", 900);
    setTray((v) => !v);
    setChat(false);
  };
  const send = async () => {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    try {
      await actions2.newChat(value);
      setText("");
      setChat(false);
      setTray(true);
      play("waving", 1300);
    } finally {
      setSending(false);
    }
  };
  const hide = () => {
    setMenu(void 0);
    void api.settings({ visible: false }).then((r) => {
      if (state) set({ state: { ...state, settings: r.settings } });
    });
  };
  const top = threads[0];
  const capsule = top && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
    Capsule,
    {
      status: top.status,
      title: top.title,
      live: live[top.id],
      more: threads.length - 1,
      onOpen: () => {
        actions2.openThread(top.id);
      },
      onMore: () => {
        setTray(true);
        setChat(false);
      }
    }
  );
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
    "div",
    {
      ref: rootRef,
      className: "dsh-pets-app",
      style: { right: at.right, bottom: at.bottom, width: petW, height: petH },
      onMouseEnter: enter,
      onMouseOver: enter,
      onMouseMove: enter,
      onMouseLeave: leave,
      children: [
        status !== "idle" && below && threads[0] && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Centered, { className: "dsh-pets-float-top", children: capsule }),
        pet && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "div",
          {
            ref: petRef,
            className: "dsh-pets-app-pet",
            title: pet.displayName,
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onContextMenu: (e) => {
              e.preventDefault();
              setMenu({ x: e.clientX, y: e.clientY });
            },
            children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PetSprite, { pet, animation, height: Math.round(132 * scale), look: oneShot ? void 0 : look })
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Centered, { className: `dsh-pets-stack ${below ? "below" : "above"}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Fit, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: `dsh-pets-controls${showControls ? " show" : ""}${extendLeft ? " left" : ""}`, role: "toolbar", "aria-label": t.title, children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
              "button",
              {
                type: "button",
                title: t.newChat,
                "aria-pressed": chat,
                onClick: () => {
                  setChat((v) => !v);
                  setTray(false);
                  globalThis.setTimeout(() => inputRef.current?.focus(), 30);
                },
                children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { viewBox: "0 0 24 24", width: "17", height: "17", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d: "M21 3 3 10.4l7.2 3.1M21 3l-7.4 18-3.4-7.5M21 3 10.2 13.5", fill: "none", stroke: "currentColor", strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round" }) })
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("button", { type: "button", title: t.threads, "aria-pressed": tray, onClick: () => {
              setTray((v) => !v);
              setChat(false);
            }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { viewBox: "0 0 24 24", width: "17", height: "17", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d: "M5 7h14M5 12h14M5 17h14", fill: "none", stroke: "currentColor", strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round" }) }),
              status !== "idle" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: `dsh-pets-badge s-${status}` })
            ] }),
            (chat || tray) && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "dsh-pets-collapse", title: t.collapse, onClick: () => {
              setChat(false);
              setTray(false);
            }, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { viewBox: "0 0 24 24", width: "17", height: "17", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d: below ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6", fill: "none", stroke: "currentColor", strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round" }) }) })
          ] }) }),
          status !== "idle" && !below && threads[0] && capsule,
          chat && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Fit, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("form", { className: "dsh-pets-card-glass dsh-pets-chat", onSubmit: (e) => {
            e.preventDefault();
            void send();
          }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
              "input",
              {
                ref: inputRef,
                value: text,
                placeholder: t.placeholder,
                disabled: sending,
                onChange: (e) => {
                  setText(e.target.value);
                },
                onKeyDown: (e) => {
                  if (e.key === "Escape") setChat(false);
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "submit", disabled: !text.trim() || sending, "aria-label": t.send, children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("svg", { viewBox: "0 0 24 24", width: "14", height: "14", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("path", { d: "M12 19V5M5 12l7-7 7 7", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round" }) }) })
          ] }) }),
          tray && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Fit, { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "dsh-pets-card-glass dsh-pets-tray", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "dsh-pets-tray-head", children: t.threads }),
            threads.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "dsh-pets-tray-empty", children: t.noThreads }),
            threads.slice(0, 6).map((th) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("button", { type: "button", className: "dsh-pets-tray-row", onClick: () => {
              actions2.openThread(th.id);
              setTray(false);
            }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: `dsh-pets-dot s-${th.status}` }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "dsh-pets-tray-title", children: th.title }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "dsh-pets-tray-status", children: t.status[th.status] })
            ] }, th.id))
          ] }) })
        ] }),
        menu && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "dsh-pets-menu-scrim", onPointerDown: () => {
            setMenu(void 0);
          } }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "dsh-pets-card-glass dsh-pets-menu", style: { left: menu.x, top: menu.y }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", onClick: () => {
              setMenu(void 0);
              setChat(true);
              globalThis.setTimeout(() => inputRef.current?.focus(), 30);
            }, children: t.newChat }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", onClick: () => {
              setMenu(void 0);
              localStorage.removeItem(POS_KEY);
              setPos(loadPos());
            }, children: t.resetPosition }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", onClick: hide, children: t.hide })
          ] })
        ] })
      ]
    }
  );
}
function Notice() {
  const notice = useStore((s) => s.notice);
  (0, import_react6.useEffect)(() => {
    if (!notice) return;
    const id = globalThis.setTimeout(() => {
      set({ notice: void 0 });
    }, 1e4);
    return () => {
      globalThis.clearTimeout(id);
    };
  }, [notice]);
  if (!notice) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "dsh-pets-card-glass dsh-pets-notice", role: "alert", children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: notice }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", "aria-label": strings().dismiss, onClick: () => {
      set({ notice: void 0 });
    }, children: "\xD7" })
  ] });
}

// src/client/styles.ts
var STYLES = `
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
/* \u2303 (34px + 2px gap) only extends the bar to the right: an equal left margin keeps \u270E and \u{1F514} where they were. */
/* \u2303 sits outside the bar's layout as an attached glass button, so the bar never changes width and \u270E / \u{1F514}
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
`;

// src/client/index.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
var inject = ["slots", "sessions", "uiSession"];
function installStyles() {
  const el = document.createElement("style");
  el.dataset.plugin = "dsh-pets";
  el.textContent = STYLES;
  document.head.append(el);
  return () => {
    el.remove();
  };
}
function trackActivity(ctx) {
  const order = ["needs-input", "blocked", "ready", "running"];
  let timer;
  let lastSent = "";
  const compute = () => {
    const statuses = ctx.uiSession.sessionStatus.getSnapshot();
    const list = ctx.sessions.list.getSnapshot();
    const threads = [];
    const seen = /* @__PURE__ */ new Set();
    for (const [id, entry] of statuses) {
      const row = list.byId[id];
      if (row === void 0 || row.origin === "subagent") continue;
      const status = entry.pendingInteraction !== void 0 ? "needs-input" : entry.running === true ? "running" : entry.completionUnread ? "ready" : void 0;
      if (status === void 0) continue;
      seen.add(id);
      threads.push({ id, title: row.displayTitle, status });
    }
    for (const row of Object.values(list.byId)) {
      if (!seen.has(row.id) && row.running && row.origin !== "subagent" && statuses.get(row.id)?.running !== false) {
        threads.push({ id: row.id, title: row.displayTitle, status: "running" });
      }
    }
    return threads.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  };
  const push = (force = false) => {
    timer = void 0;
    const threads = compute();
    set({ threads });
    const body = { threads, lang: lang() };
    const key = JSON.stringify(body);
    if (!force && key === lastSent) return;
    lastSent = key;
    api.activity(body).catch(() => {
      lastSent = "";
    });
  };
  const schedule = () => {
    timer ??= setTimeout(push, 250);
  };
  const offs = [ctx.uiSession.sessionStatus.subscribe(schedule), ctx.sessions.list.subscribe(schedule)];
  const heartbeat = setInterval(() => {
    push(true);
  }, 3e4);
  push(true);
  return () => {
    for (const off of offs) off();
    clearInterval(heartbeat);
    if (timer !== void 0) clearTimeout(timer);
  };
}
function openThread(ctx, id) {
  const workspace = ctx.get("uiWorkspace");
  if (workspace?.openSession) workspace.openSession(id);
  globalThis.focus?.();
}
async function newChat(ctx, text, open = false, cwd) {
  const id = await ctx.sessions.create(cwd ? { cwd } : {});
  if (open) openThread(ctx, id);
  await ctx.sessions.using(id, { source: "controllerOperation" }, async (reference) => {
    const binding = await reference.ready;
    const result = await binding.session.prompt([{ type: "text", text }], "queue");
    if (result && result.ok === false) throw new Error(String(result.error?.message ?? "prompt rejected"));
  });
}
async function petChat(ctx, petsDir) {
  const workspaces = ctx.get("workspaces");
  const ui = ctx.get("uiWorkspace");
  if (workspaces?.create && ui?.connectWorkspace) {
    const items = workspaces.list?.getSnapshot?.().items ?? [];
    let workspace = items.find((item) => item.path === petsDir);
    if (!workspace) {
      const legacyPath = petsDir.replace(/\/created\/?$/, "/pets");
      const legacy = items.find((item) => item.path === legacyPath);
      if (legacy) await workspaces.rename?.(legacy.workspaceId, "Pets (old)").catch(() => void 0);
      workspace = await workspaces.create({ path: petsDir });
      await workspaces.rename?.(workspace.workspaceId, "Pets").catch(() => void 0);
    }
    return await ui.connectWorkspace(workspace.workspaceId, { agentPreset: "standard" });
  }
  return await ctx.sessions.create({ cwd: petsDir });
}
async function once(event, task) {
  try {
    if (!await api.claim(event.seq)) return;
    await task();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn("[dsh-pets]", event.type, "failed", error);
    set({ notice: event.type === "pet-chat" ? strings().petChatFailed(reason) : reason });
  }
}
function listen(ctx) {
  const controller = new AbortController();
  let after = -1;
  const handle = (event) => {
    switch (event.type) {
      case "open-thread":
        if (event.id) openThread(ctx, event.id);
        break;
      case "new-chat":
        if (event.text) void once(event, () => newChat(ctx, event.text));
        break;
      case "focus-app":
        globalThis.focus?.();
        break;
      case "quick-chat":
        globalThis.focus?.();
        requestQuickChat();
        break;
      case "settings":
      case "library":
        void refresh();
        break;
      case "activity":
        if (event.live) set({ live: event.live });
        break;
      case "pet-chat":
        if (event.prompt) void once(event, () => startPetChat(ctx, event));
        break;
    }
  };
  void (async () => {
    while (!controller.signal.aborted) {
      try {
        if (after < 0) after = (await api.state()).seq;
        const response = await api.events(after, controller.signal);
        for (const event of response.events) handle(event);
        after = response.seq;
      } catch {
        if (controller.signal.aborted) return;
        await new Promise((resolve) => setTimeout(resolve, 3e3));
        after = -1;
      }
    }
  })();
  return () => {
    controller.abort();
  };
}
async function startPetChat(ctx, event) {
  const { petsDir } = await api.create();
  const paths = [];
  if (event.sessionId && event.attachments?.length) {
    await ctx.sessions.using(event.sessionId, { source: "controllerOperation" }, async (reference) => {
      const binding = await reference.ready;
      for (const attachment of event.attachments ?? []) {
        const read = await binding.session.readAttachment(attachment);
        const data = read?.ok === false ? void 0 : (read?.value ?? read)?.data;
        if (!data) continue;
        const ext = attachment.mediaType.split("/")[1]?.replace("jpeg", "jpg") ?? "png";
        paths.push((await api.reference(data, ext)).path);
      }
    });
  }
  const text = paths.length > 0 ? `${event.prompt}

Reference images: ${paths.join(", ")}` : event.prompt;
  const id = await petChat(ctx, petsDir);
  openThread(ctx, id);
  await ctx.sessions.using(id, { source: "controllerOperation" }, async (reference) => {
    const binding = await reference.ready;
    const result = await binding.session.prompt([{ type: "text", text }], "queue");
    if (result && result.ok === false) throw new Error(String(result.error?.message ?? "prompt rejected"));
  });
}
function apply(ctx) {
  ctx.effect(installStyles, "dsh-pets: styles");
  ctx.effect(() => trackActivity(ctx), "dsh-pets: activity");
  ctx.effect(() => listen(ctx), "dsh-pets: mini events");
  void refresh();
  actions.createPet = async () => {
    const { petsDir } = await api.create();
    openThread(ctx, await petChat(ctx, petsDir));
  };
  ctx.slots.inject("settings.section", () => ctx.slots.register({
    name: "settings.section",
    id: "dsh-pets",
    order: 60,
    label: () => strings().nav
  }, PetsSection));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "dsh-pets-in-window",
    order: 90
  }, () => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(AppPet, { actions: { openThread: (id) => {
    openThread(ctx, id);
  }, newChat: (text) => newChat(ctx, text) } })));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "dsh-pets-notice",
    order: 91
  }, Notice));
  ctx.slots.inject("settings.section.icon", () => ctx.slots.register({
    name: "settings.section.icon",
    id: "dsh-pets"
  }, ({ size, active }) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PetsIcon, { size: size ?? 16, active: active === true })));
}

return module.exports}});
