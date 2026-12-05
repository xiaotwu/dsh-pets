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
  remove: "Remove",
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
  remove: "\u5220\u9664",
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
var snapshot = { state: void 0, error: void 0, threads: [], busy: false, live: {} };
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
            const name = globalThis.prompt(t.renamePrompt, pet.displayName);
            if (name?.trim()) void run(() => api.rename(pet.key, name.trim()));
          }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { viewBox: "0 0 24 24", width: "13", height: "13", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinejoin: "round" }) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", title: t.remove, "aria-label": t.remove, onClick: () => {
            void run(() => api.remove(pet.key));
          }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { viewBox: "0 0 24 24", width: "13", height: "13", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }) }) })
        ] })
      ]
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
var HEAD = "data:image/png;base64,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";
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
      style: { display: "block", margin: (size - px) / 2, objectFit: "contain", opacity: active ? 1 : 0.9 }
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
function listen(ctx) {
  const controller = new AbortController();
  let after = -1;
  const handle = (event) => {
    switch (event.type) {
      case "open-thread":
        if (event.id) openThread(ctx, event.id);
        break;
      case "new-chat":
        if (event.text) newChat(ctx, event.text).catch((error) => {
          console.warn("[dsh-pets] new chat failed", error);
        });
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
        if (event.prompt) startPetChat(ctx, event).catch((error) => {
          console.warn("[dsh-pets] /pet chat failed", error);
        });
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
  ctx.slots.inject("settings.section.icon", () => ctx.slots.register({
    name: "settings.section.icon",
    id: "dsh-pets"
  }, ({ size, active }) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PetsIcon, { size: size ?? 16, active: active === true })));
}

return module.exports}});
