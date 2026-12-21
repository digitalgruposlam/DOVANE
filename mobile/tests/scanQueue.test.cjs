const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function createHarness(scanPhoto) {
  const storage = new Map();
  const slots = [];
  let cursor = 0;
  let effects = [];
  let rendering = false;
  let needsRender = false;
  let session = null;
  let spends = 0;
  let garments = 0;
  const react = {
    createContext: () => ({ Provider: "provider" }),
    useContext: () => null,
    useRef(initial) {
      const index = cursor++;
      return (slots[index] ||= { current: initial });
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], (value) => {
        slots[index] = typeof value === "function" ? value(slots[index]) : value;
        if (rendering) needsRender = true;
      }];
    },
    useEffect(effect, dependencies) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || dependencies.some((value, i) => value !== previous.dependencies[i])) {
        effects.push(() => {
          previous?.cleanup?.();
          slots[index] = { dependencies, cleanup: effect() };
        });
      }
    },
  };
  const modules = {
    react,
    "react/jsx-runtime": { jsx: (_type, props) => props },
    "@react-native-async-storage/async-storage": {
      __esModule: true,
      default: {
        getItem: async (key) => storage.get(key) ?? null,
        setItem: async (key, value) => { storage.set(key, value); },
        removeItem: async (key) => { storage.delete(key); },
      },
    },
    "../auth/api": { analyzeGarmentPhoto: scanPhoto, uploadImage: async () => ({ url: "https://image" }) },
    "../auth/AuthContext": { useAuth: () => ({ ready: true, session }) },
    "../auth/session": { readSession: async () => session },
    "../auth/TrialNotice": {
      useTrialNotice: () => ({
        guardTokens: () => false,
        explainTrial: () => false,
        noteSpend: async () => { spends++; },
      }),
    },
    "../utils/cropImage": {},
    "../utils/normalizeImage": {},
    "./placeGarment": { placeGarment: () => ({ step: "arriba", subtype: "Camisa" }) },
    "./userWardrobe": { addGarment: async () => { garments++; return { id: "garment" }; } },
  };
  const source = fs.readFileSync(path.join(__dirname, "..", "src", "outfit", "scanQueue.tsx"), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      if (!(name in modules)) throw new Error(`Unexpected import: ${name}`);
      return modules[name];
    },
    console,
    Promise,
    Date,
    Math,
    encodeURIComponent,
  });
  return {
    storage,
    setSession(email) { session = email ? { email, tokens: 10 } : null; },
    render() {
      let result;
      do {
        cursor = 0;
        effects = [];
        needsRender = false;
        rendering = true;
        result = exports.ScanQueueProvider({ children: null }).value;
        rendering = false;
      } while (needsRender);
      effects.forEach((effect) => effect());
      return result;
    },
    get spends() { return spends; },
    get garments() { return garments; },
  };
}

async function settle() {
  for (let i = 0; i < 8; i++) await new Promise((resolve) => setImmediate(resolve));
}

test("histories remain isolated and survive sign out and return", async () => {
  const app = createHarness(async () => ({ accepted: true, lightOk: false }));
  app.storage.set("dovane.scanHistory", JSON.stringify([{ id: "unknown", status: "saved" }]));
  app.setSession(" A@Example.com ");
  app.render();
  await settle();
  let queue = app.render();
  assert.equal(queue.jobs.length, 0);
  queue.enqueue([{ uri: "https://image" }]);
  await settle();
  queue = app.render();
  assert.equal(queue.jobs.length, 1);
  assert.equal(queue.jobs[0].status, "skipped");

  app.setSession("b@example.com");
  assert.equal(app.render().jobs.length, 0);
  await settle();
  assert.equal(app.render().jobs.length, 0);
  app.setSession(null);
  app.render();
  app.setSession("a@example.com");
  app.render();
  await settle();
  queue = app.render();
  assert.equal(queue.jobs.length, 1);
  assert.equal(queue.jobs[0].status, "skipped");

  await queue.clearHistory();
  assert.equal(app.render().jobs.length, 0);
  assert.equal(app.storage.has("dovane.scanHistory:a%40example.com"), false);
});

test("a scan completing after an account switch cannot affect the new account", async () => {
  let finishScan;
  const app = createHarness(() => new Promise((resolve) => { finishScan = resolve; }));
  app.setSession("a@example.com");
  app.render();
  await settle();
  app.render().enqueue([{ uri: "https://image" }]);
  await settle();
  assert.equal(typeof finishScan, "function");
  app.setSession("b@example.com");
  app.render();
  await settle();
  finishScan({ accepted: true, lightOk: true, tokens: 9 });
  await settle();
  assert.equal(app.render().jobs.length, 0);
  assert.equal(app.spends, 0);
  assert.equal(app.garments, 0);
});

test("clearing history cancels a scan in progress", async () => {
  let finishScan;
  const app = createHarness(() => new Promise((resolve) => { finishScan = resolve; }));
  app.setSession("a@example.com");
  app.render();
  await settle();
  app.render().enqueue([{ uri: "https://image" }]);
  await settle();
  await app.render().clearHistory();
  app.render();
  await settle();
  finishScan({ accepted: true, lightOk: true, tokens: 9 });
  await settle();
  assert.equal(app.render().jobs.length, 0);
  assert.equal(app.spends, 0);
  assert.equal(app.garments, 0);
});

test("wardrobe work is rejected if the session changed before rendering", async () => {
  const app = createHarness(async () => ({}));
  app.setSession("a@example.com");
  app.render();
  await settle();
  const queue = app.render();
  app.setSession("b@example.com");
  let called = false;
  await assert.rejects(queue.withWardrobe(async () => { called = true; }), /sesión cambió/);
  assert.equal(called, false);
});
