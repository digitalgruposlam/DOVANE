import assert from "node:assert/strict";
import test from "node:test";
import { planDiversity, readRecommendations } from "../src/ai/outfitDiversity.ts";
import { generateVaneOutfit } from "../src/ai/vaneOutfit.ts";
import { completeJsonText } from "../src/ai/textProviders.ts";
import { getRecommendations, recordRecommendation } from "../src/data/outfitRecommendations.ts";

const wardrobe = [
  { id: "a", name: "Playera", step: "arriba", subtype: "Playera" },
  { id: "d", name: "Camisa", step: "arriba", subtype: "Camisa" },
  { id: "b", name: "Jeans", step: "abajo", subtype: "Jeans" },
  { id: "e", name: "Pantalón", step: "abajo", subtype: "Pantalón" },
  { id: "c", name: "Tenis", step: "calzado", subtype: "Tenis" },
];

test("anchors rotate away from recent outfits and preserve a small wardrobe", () => {
  const plan = planDiversity(wardrobe, [["a", "b", "c"]], false, () => 0.5);
  assert.ok(["d", "e"].includes(plan.anchor.id));
  assert.ok(plan.ordered.indexOf(plan.anchor) < plan.ordered.findIndex((item) => item.id === "a"));
  assert.equal(planDiversity(wardrobe, [], true, () => 0.5).anchor, undefined);
  const small = wardrobe.filter((item) => ["a", "b", "c"].includes(item.id));
  assert.ok(planDiversity(small, [["a", "b", "c"]], false).anchor);
  assert.deepEqual(readRecommendations([["a", "b", "c"]]), [["a", "b", "c"]]);
  assert.throws(() => readRecommendations([null]), /historial/);
});

test("recommendation histories are per user and limited to the last 30", async () => {
  const rows = new Map();
  const pool = {
    async query(sql, params) {
      if (sql.includes("SELECT payload")) {
        return [[...(rows.has(params[0]) ? [{ payload: rows.get(params[0]) }] : [])]];
      }
      const [email, outfit] = params;
      const existing = rows.get(email) ?? [];
      rows.set(email, [...existing.slice(-29), JSON.parse(outfit)]);
      return [{}];
    },
  };
  for (let i = 0; i < 32; i++) await recordRecommendation(pool, "a@example.com", [`id-${i}`]);
  await recordRecommendation(pool, "b@example.com", ["other"]);
  const first = await getRecommendations(pool, "a@example.com");
  assert.equal(first.length, 30);
  assert.deepEqual(first[0], ["id-2"]);
  assert.deepEqual(await getRecommendations(pool, "b@example.com"), [["other"]]);
});

test("VANE sends diverse anchors, structured Gemini output, and preserves revisions", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalOrder = process.env.AI_TEXT_ORDER;
  const originalKey = process.env.GEMINI_API_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalOrder === undefined) delete process.env.AI_TEXT_ORDER;
    else process.env.AI_TEXT_ORDER = originalOrder;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });
  process.env.AI_TEXT_ORDER = "gemini";
  process.env.GEMINI_API_KEY = "test-key";
  const requests = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    requests.push(body);
    const prompt = body.contents[0].parts[0].text;
    const anchor = prompt.match(/PRENDA ANCLA: (\w+)/)?.[1];
    const items = [anchor === "d" ? "d" : "a", anchor === "e" ? "e" : "b", "c"];
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        reply: "Tu look", itemIds: items, score: 80, reasons: ["Combinación"],
        wardrobeGap: false, anchorIncompatible: false,
      }) }] } }],
    }), { status: 200 });
  };

  const history = [];
  for (let i = 0; i < 4; i++) {
    const result = await generateVaneOutfit({ message: "Para hoy", wardrobe, quick: true, history });
    if (history.length) assert.notDeepEqual(result.itemIds, history.at(-1));
    history.push(result.itemIds);
  }
  const config = requests[0].generationConfig;
  assert.equal(config.temperature, 0.85);
  assert.equal(config.topP, 0.95);
  assert.equal(config.responseMimeType, "application/json");
  assert.ok(config.responseSchema.required.includes("itemIds"));
  assert.match(requests[1].contents[0].parts[0].text, /COMBINACIONES RECIENTES/);

  await generateVaneOutfit({
    message: "Cambia solo el calzado", wardrobe, revision: true, history,
    currentItemIds: ["a", "b", "c"],
  });
  const revision = requests.at(-1).contents[0].parts[0].text;
  assert.doesNotMatch(revision, /PRENDA ANCLA:/);
  assert.match(revision, /Cambia solo el calzado/);
  assert.match(revision, /OUTFIT ACTUAL: a \+ b \+ c/);
});

test("VANE does not fabricate an outfit from an invalid model response", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalOrder = process.env.AI_TEXT_ORDER;
  const originalKey = process.env.GEMINI_API_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalOrder === undefined) delete process.env.AI_TEXT_ORDER;
    else process.env.AI_TEXT_ORDER = originalOrder;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });
  process.env.AI_TEXT_ORDER = "gemini";
  process.env.GEMINI_API_KEY = "test-key";
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: JSON.stringify({
      reply: "Tu look", itemIds: ["a", "unknown", "c"], score: 80, reasons: [],
    }) }] } }],
  }), { status: 200 });
  await assert.rejects(generateVaneOutfit({ message: "Para hoy", wardrobe }), /outfit válido/);
});

test("quick looks retry a missing anchor; explicit incompatibility is allowed only for normal looks", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalOrder = process.env.AI_TEXT_ORDER;
  const originalKey = process.env.GEMINI_API_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalOrder === undefined) delete process.env.AI_TEXT_ORDER;
    else process.env.AI_TEXT_ORDER = originalOrder;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });
  process.env.AI_TEXT_ORDER = "gemini";
  process.env.GEMINI_API_KEY = "test-key";
  let calls = 0;
  globalThis.fetch = async (_url, init) => {
    calls++;
    const prompt = JSON.parse(init.body).contents[0].parts[0].text;
    const anchor = prompt.match(/PRENDA ANCLA: (\w+)/)[1];
    const ids = [anchor === "a" ? "d" : "a", anchor === "b" ? "e" : "b", "c"];
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        reply: "Tu look", itemIds: ids, score: 80, reasons: [],
        wardrobeGap: false, anchorIncompatible: true,
      }) }] } }],
    }), { status: 200 });
  };
  await generateVaneOutfit({ message: "Solo camisas", wardrobe });
  assert.equal(calls, 1);
  await assert.rejects(generateVaneOutfit({ message: "Para hoy", wardrobe, quick: true }), /prenda elegida/);
  assert.equal(calls, 3);
});

test("Groq uses diverse settings for outfits without changing other text features", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalOrder = process.env.AI_TEXT_ORDER;
  const originalKey = process.env.GROQ_API_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalOrder === undefined) delete process.env.AI_TEXT_ORDER;
    else process.env.AI_TEXT_ORDER = originalOrder;
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
  });
  process.env.AI_TEXT_ORDER = "groq";
  process.env.GROQ_API_KEY = "test-key";
  const requests = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    requests.push(body);
    const anchor = body.messages[0].content.match(/PRENDA ANCLA: (\w+)/)?.[1];
    const ids = [anchor === "d" ? "d" : "a", anchor === "e" ? "e" : "b", "c"];
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        reply: "Tu look", itemIds: ids, score: 80, reasons: [],
        wardrobeGap: false, anchorIncompatible: false,
      }) } }],
    }), { status: 200 });
  };
  await generateVaneOutfit({ message: "Para hoy", wardrobe, quick: true });
  await completeJsonText("Otro proceso");
  assert.equal(requests[0].temperature, 0.85);
  assert.equal(requests[0].top_p, 0.95);
  assert.equal(requests[0].response_format.type, "json_object");
  assert.equal(requests[1].temperature, 0.55);
  assert.equal(requests[1].top_p, undefined);
});
