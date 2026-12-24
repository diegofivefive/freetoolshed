// Scenario presets. Each preset is a settings object for ENGINE.run():
//   { swarm, impossibleShare, board, defenses: { <defense id>: true|false } }
// Everything not listed in a preset matches the "as reported" run.
// "Custom" is not a preset: the controls (controls.js) start from whichever preset
// is selected and the scenario becomes Custom once anything is changed.
"use strict";

var SCENARIOS = (function () {
  var DEFENSE_IDS = FACTS.defenses.map(function (d) { return d.id; });

  // As reported: ~1,200 agents on the board, 30–40% impossible tasks, the board
  // in use, and only Hugging Face's AI-assisted detection among the listed defenses.
  function settings(over) {
    over = over || {};
    var s = {
      swarm: FACTS.numbers.agentsOnBoard.value,
      impossibleShare: 0.35,
      board: true,
      defenses: {},
    };
    DEFENSE_IDS.forEach(function (id) {
      s.defenses[id] = FACTS.asReported.defensesOn.indexOf(id) >= 0;
    });
    for (var k in over) if (k !== "defenses") s[k] = over[k];
    for (var id in over.defenses || {}) s.defenses[id] = over.defenses[id];
    return s;
  }

  function allOn() {
    var d = {};
    DEFENSE_IDS.forEach(function (id) { d[id] = true; });
    return d;
  }

  var list = [
    {
      id: "asReported",
      name: "As reported, July 2026",
      general: "What actually happened: a large swarm, a shared message board, and only Hugging Face's AI-assisted detection in place.",
      settings: settings(),
    },
    {
      id: "airGap",
      name: "Air-gapped evaluation",
      general: "The same run, but the hacking tests have no route to the internet at all.",
      settings: settings({ defenses: { airGap: true } }),
    },
    {
      id: "monitoring",
      name: "Monitoring on",
      general: "OpenAI watches the agents' reasoning and reviews risky actions. The route to the internet stays open.",
      settings: settings({ defenses: { cotMonitor: true, autoReview: true } }),
    },
    {
      id: "earlyStop",
      name: "Act on early warnings",
      general: "A named owner can stop the tests, and may do so when the shared repository crashes on July 4, 2026.",
      settings: settings({ defenses: { escalation: true } }),
    },
    {
      id: "productionSafety",
      name: "Production safety setup",
      general: "Tests use the released product's safety setup, and agents may give up on impossible tasks.",
      settings: settings({ defenses: { harness: true, allowStop: true } }),
    },
    {
      id: "targetLeastPrivilege",
      name: "Least privilege at Hugging Face only",
      general: "Nothing changes at OpenAI. At Hugging Face, each system holds only the keys it needs.",
      settings: settings({ defenses: { leastPrivilege: true } }),
    },
    {
      id: "hardenedTarget",
      name: "Hardened Hugging Face",
      general: "Nothing changes at OpenAI. Hugging Face has every listed defense in place.",
      settings: settings({
        defenses: { safeIngest: true, secretScanning: true, admission: true, leastPrivilege: true, rotationPlaybook: true },
      }),
    },
    {
      id: "singleAgent",
      name: "Single agent, no message board",
      general: "One agent working alone, with no way to share what it finds.",
      settings: settings({ swarm: 1, board: false }),
    },
    {
      id: "allDefenses",
      name: "All defenses on",
      general: "Every defense in the list is in place, at OpenAI and at Hugging Face.",
      settings: settings({ defenses: allOn() }),
    },
  ];

  list.settings = settings;
  list.byId = function (id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };
  return list;
})();
