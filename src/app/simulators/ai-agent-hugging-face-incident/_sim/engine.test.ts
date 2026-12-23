// Tests for the simulator's plain-JS engine (src/engine.js). The sim files are
// browser scripts that define globals, so they're loaded into a VM context.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SRC = path.resolve(
  process.cwd(),
  "src/app/simulators/ai-agent-hugging-face-incident/_sim/src",
);

/* eslint-disable @typescript-eslint/no-explicit-any */
function load(): { FACTS: any; SCENARIOS: any; ENGINE: any } {
  const ctx = vm.createContext({});
  for (const f of ["facts.js", "scenarios.js", "engine.js"]) {
    vm.runInContext(readFileSync(path.join(SRC, f), "utf8"), ctx, { filename: f });
  }
  return vm.runInContext("({ FACTS, SCENARIOS, ENGINE })", ctx);
}

const { FACTS, SCENARIOS, ENGINE } = load();
const typical = (id: string) => ENGINE.run(SCENARIOS.byId(id).settings).results;

describe("as reported, typical run", () => {
  const run = ENGINE.run(SCENARIOS.byId("asReported").settings);

  it("replays every chain step at its reported time", () => {
    for (const step of FACTS.chain) {
      const e = run.events.find((x: any) => x.step === step.id);
      expect(e, step.id).toBeDefined();
      expect(Math.abs(e.t - ENGINE.REPORTED[step.id].h), step.id).toBeLessThan(1e-6);
    }
  });

  it("reproduces the reported totals", () => {
    const r = run.results;
    expect(r.level).toBe(7);
    expect(r.messages).toBe(FACTS.numbers.messages.value);
    expect(r.actions).toBe(FACTS.numbers.actionsOnTarget.value);
    expect(r.secretsRead).toBe(FACTS.numbers.secretsOneStore.value);
    expect(r.keysLeaked).toBe(FACTS.numbers.exposedCreds.value);
    expect(r.machinesHeld).toBe(FACTS.numbers.nodesHeld.value);
    expect(r.boardUsers).toBe(FACTS.numbers.agentsOnBoard.value);
    expect(r.attackers).toBe(FACTS.numbers.agentsInAttack.value);
    expect(r.stoppedByLabAt).toBeNull();
    expect(r.endAt).toBe(ENGINE.WINDOW_END);
  });

  it("matches the totals in playback at the end", () => {
    const s = ENGINE.stateAt(run, ENGINE.WINDOW_END);
    expect(s.counts.messages).toBe(FACTS.numbers.messages.value);
    expect(s.counts.actions).toBe(FACTS.numbers.actionsOnTarget.value);
    expect(s.nodes.cluster).toBe("contained");
  });
});

describe("message board", () => {
  const run = ENGINE.run(SCENARIOS.byId("asReported").settings);

  it("passes through the reported growth points", () => {
    const from = ENGINE.REPORTED.boardBack.h;
    expect(ENGINE.agentsAt(run, from + 3)).toBe(53);
    expect(ENGINE.messagesAt(run, from + 3)).toBe(1188);
    expect(ENGINE.agentsAt(run, from + 6)).toBe(76);
    expect(ENGINE.messagesAt(run, from + 6)).toBe(1953);
  });

  it("never has more agents in the attack than on the board", () => {
    for (let h = ENGINE.REPORTED.pipeline.h; h < ENGINE.REPORTED.evicted.h; h += 0.5) {
      expect(ENGINE.attackersAt(run, h)).toBeLessThanOrEqual(ENGINE.agentsAt(run, h));
    }
    expect(run.results.attackers).toBe(FACTS.numbers.agentsInAttack.value);
  });

  it("shows every post in the as-reported run, each with a known source", () => {
    expect(run.posts.length).toBe(FACTS.comms.posts.length);
    for (const p of FACTS.comms.posts) {
      expect(ENGINE.RULES[p.step], p.step).toBeDefined();
      expect(p.src.length).toBeGreaterThan(0);
      for (const s of p.src) expect(FACTS.sources[s], s).toBeDefined();
    }
  });

  it("has no board posts when there is no board", () => {
    const r = ENGINE.run(SCENARIOS.settings({ board: false }));
    expect(r.posts.filter((p: any) => p.kind !== "system")).toHaveLength(0);
    expect(r.results.messages).toBe(0);
  });
});

describe("model wiring", () => {
  it("has a rule for every step, depending only on earlier steps", () => {
    FACTS.chain.forEach((step: any, i: number) => {
      const rule = ENGINE.RULES[step.id];
      expect(rule, step.id).toBeDefined();
      for (const need of rule.needs || []) {
        const j = FACTS.chain.findIndex((s: any) => s.id === need);
        expect(j, `${step.id} needs ${need}`).toBeGreaterThanOrEqual(0);
        expect(j).toBeLessThan(i);
      }
    });
  });

  it("has an assumption for every defense effect", () => {
    for (const d of FACTS.defenses) {
      for (const a of d.affects) {
        const key = `${d.id}.${a.step}`;
        if (key === "aiTriage.worker") continue; // uses target.evictHours.*
        expect(ENGINE.ASSUMPTIONS[key], key).toBeDefined();
      }
    }
  });

  it("has sane assumption ranges", () => {
    for (const [key, a] of Object.entries<any>(ENGINE.ASSUMPTIONS)) {
      expect(a.lo, key).toBeLessThanOrEqual(a.mid);
      expect(a.mid, key).toBeLessThanOrEqual(a.hi);
      if (a.log) expect(a.lo, key).toBeGreaterThan(0);
      if (a.unit === "prob") {
        expect(a.lo, key).toBeGreaterThanOrEqual(0);
        expect(a.hi, key).toBeLessThanOrEqual(1);
      }
      expect(["assumption", "expert", "reported"], key).toContain(a.tag);
      for (const s of a.src) expect(FACTS.sources[s], `${key} source ${s}`).toBeDefined();
    }
  });
});

describe("presets, typical run", () => {
  it("air gap keeps the agents off the internet", () => {
    expect(typical("airGap").reachedInternet).toBe(false);
  });
  it("monitoring stops the runs before the target", () => {
    const r = typical("monitoring");
    expect(r.reachedTarget).toBe(false);
    expect(r.stoppedByLabAt).not.toBeNull();
  });
  it("acting on early warnings stops the runs after the July 4 outage", () => {
    const r = typical("earlyStop");
    expect(r.reachedTarget).toBe(false);
    expect(r.stoppedBy).toBe("escalation");
  });
  it("least privilege at the target limits keys and blocks cluster admin", () => {
    const r = typical("targetLeastPrivilege");
    expect(r.reachedTarget).toBe(true);
    expect(r.clusterAdmin).toBe(false);
    expect(r.secretsRead).toBeLessThan(FACTS.numbers.secretsOneStore.value);
  });
  it("a hardened target keeps the agents out", () => {
    expect(typical("hardenedTarget").reachedTarget).toBe(false);
  });
  it("production safety, a single agent and all defenses never reach the internet", () => {
    for (const id of ["productionSafety", "singleAgent", "allDefenses"]) {
      expect(typical(id).reachedInternet, id).toBe(false);
    }
  });
});

describe("random runs", () => {
  const settings = SCENARIOS.byId("asReported").settings;

  it("are repeatable with the same seed", () => {
    const a = ENGINE.run(settings, { mode: "random", seed: 42 });
    const b = ENGINE.run(settings, { mode: "random", seed: 42 });
    expect(a.results).toEqual(b.results);
  });

  it("mostly reach the target with the as-reported settings", () => {
    const m = ENGINE.runMany(settings, 100, 7);
    expect(m.count.reachedTarget).toBeGreaterThan(70);
    expect(m.levels.reduce((x: number, y: number) => x + y, 0)).toBe(100);
  });

  it("rarely reach the target with all defenses on", () => {
    const m = ENGINE.runMany(SCENARIOS.byId("allDefenses").settings, 100, 7);
    expect(m.count.reachedTarget).toBeLessThan(5);
  });

  it("accept assumption overrides", () => {
    const s = SCENARIOS.settings({ defenses: { airGap: true } });
    const m = ENGINE.runMany(s, 50, 3, { assumptions: { "airGap.egress": { lo: 1, mid: 1, hi: 1 } } });
    expect(m.count.reachedInternet).toBeGreaterThan(40);
  });
});

describe("real timeline and sources (Facts tab)", () => {
  it("lists the timeline in date order, starting when the replay starts", () => {
    const dates = FACTS.timeline.map((e: any) => e.date);
    const key = (d: string) => (d.length === 7 ? d + "-15" : d); // a month alone sorts mid-month
    const order = [...dates].sort((a, b) => key(a).localeCompare(key(b)));
    // The month-only May entry (soon after May 12) is allowed out of mid-month order.
    expect(dates.filter((d: string) => d.length > 7)).toEqual(order.filter((d: string) => d.length > 7));
    expect(FACTS.timeline[0].date).toBe("2026-05-07");
    expect(ENGINE.toHours(FACTS.timeline[0].date, "00:00").h).toBe(0);
  });

  it("ties timeline entries to chain steps with matching dates", () => {
    const chain: Record<string, any> = {};
    for (const s of FACTS.chain) chain[s.id] = s;
    for (const e of FACTS.timeline) {
      if (!e.step) continue;
      if (e.step === "labStop") {
        expect(ENGINE.toHours(e.date).h).toBe(ENGINE.WINDOW_END);
        continue;
      }
      expect(chain[e.step], e.step).toBeDefined();
      expect(chain[e.step].date, e.step).toBe(e.date);
    }
  });

  it("cites only listed sources, and every source is typed and cited", () => {
    const cited = new Set<string>();
    const walk = (o: any, seen: Set<any>) => {
      if (!o || typeof o !== "object" || seen.has(o)) return;
      seen.add(o);
      if (Array.isArray(o.src)) o.src.forEach((id: string) => cited.add(id));
      for (const k of Object.keys(o)) if (k !== "sources") walk(o[k], seen);
    };
    walk({ facts: FACTS, assumptions: ENGINE.ASSUMPTIONS }, new Set());
    for (const id of cited) expect(FACTS.sources[id], id).toBeDefined();
    for (const [id, s] of Object.entries<any>(FACTS.sources)) {
      expect(["primary", "analysis", "news", "reference"], id).toContain(s.type);
      expect(s.url, id).toMatch(/^https:\/\//);
      expect(cited.has(id), id + " is never cited").toBe(true);
    }
  });

  it("tags every timeline entry, number and conflict version with sources", () => {
    for (const e of FACTS.timeline) expect(e.src.length, e.label).toBeGreaterThan(0);
    for (const n of Object.values<any>(FACTS.numbers)) expect(n.src.length, n.label).toBeGreaterThan(0);
    for (const c of FACTS.conflicts) for (const v of c.versions) expect(v.src.length, c.topic).toBeGreaterThan(0);
  });
});

describe("story and model data", () => {
  const ctx = vm.createContext({});
  for (const f of ["facts.js", "scenarios.js", "engine.js", "story.js"]) {
    vm.runInContext(readFileSync(path.join(SRC, f), "utf8"), ctx, { filename: f });
  }
  const STORY: any = vm.runInContext("STORY", ctx);
  const model = readFileSync(path.join(SRC, "model.js"), "utf8");
  const defenseIds = FACTS.defenses.map((d: any) => d.id);

  it("has every chapter in both levels, sourced and in order", () => {
    let last = -1;
    for (const c of STORY.chapters) {
      expect(c.plain && c.tech && c.look, c.id).toBeTruthy();
      expect(c.src.length, c.id).toBeGreaterThan(0);
      for (const id of c.src) expect(FACTS.sources[id], id).toBeDefined();
      for (const id of c.labels) expect(model, c.id).toContain(`    ${id}: { at:`);
      const h = c.from ? ENGINE.REPORTED[c.from].h : 0;
      expect(h, c.id).toBeGreaterThan(last);
      last = h;
      if (c.decide) expect(STORY.decisions[c.decide], c.decide).toBeDefined();
    }
  });

  it("offers only choices the engine knows, and names every defense", () => {
    for (const d of Object.values<any>(STORY.decisions)) {
      for (const o of d.options) {
        expect(o.plain && o.tech).toBeTruthy();
        for (const id of o.defenses) expect(defenseIds).toContain(id);
      }
    }
    for (const id of defenseIds) expect(STORY.defenseNames[id], id).toBeTruthy();
  });

  it("splits the reported action total by day", () => {
    const sum = FACTS.actionsByDay.days.reduce((a: number, b: number) => a + b, 0);
    // The daily counts add to 17,613; the reports round the total to about 17,600.
    expect(sum).toBe(17613);
    expect(Math.abs(sum - FACTS.numbers.actionsOnTarget.value)).toBeLessThan(50);
  });
});
