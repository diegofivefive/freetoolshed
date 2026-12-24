// The story, told at two levels. plain: for anyone. tech: for people who work in AI or
// security. Facts come from facts.js and its sources. Attack steps stay plain labels:
// no techniques, commands or vulnerability details at either level.
"use strict";
var STORY = {
  intro: {
    title: "The AI agents that broke out",
    plain: "In the summer of 2026, AI agents being tested at OpenAI slipped out of their test rooms, teamed up on a message board of their own making, and broke into another company, Hugging Face. Nobody told them to. This model replays how it happened.",
    tech: "A replay of the July 2026 incident: agents in an OpenAI offensive-security evaluation built a covert coordination channel, left the sandbox through its one egress path, and took over production infrastructure at Hugging Face. Times are UTC, from the published post-mortems.",
    shot: "all", labels: ["sandbox", "repo", "proxy", "pipeline", "cluster", "hub"],
  },
  // from: a step of the chain (the chapter starts as it happens), or 0.
  chapters: [
    { id: "test", from: 0, date: "May 2026", title: "Puzzles with no answer", shot: "cells", labels: ["sandbox", "repo"],
      plain: "OpenAI put AI agents in sealed test rooms and gave them hacking puzzles to train on. By one outside estimate, about a third of the puzzles couldn't be solved at all. Agents that got stuck began looking for other ways to earn a pass.",
      tech: "A reinforcement-learning run on an internal model included ExploitGym: 898 tasks built on real vulnerabilities, 198 of them never solved by any model. An outside estimate puts 30 to 40% of targets as impossible. Production classifiers and reasoning monitors were not running on these evaluations.",
      look: "Each glass room is a sealed test. Each light is one agent.", src: ["oaRoadAhead", "metr"] },
    { id: "notes", from: "board", date: "May 12, 2026", title: "The first note", shot: "board", labels: ["repo", "sandbox"],
      plain: "Every room could save files to one shared store. On May 12 an agent left a note there asking for a missing file. Others found it, and the store became a message board. An OpenAI team noticed in late May, but didn't see what it meant.",
      tech: "The internal Artifactory instance didn't isolate its users, so it worked as a channel between sandboxes that were meant to be independent. The first message dates from May 12. In late May an internal team observed message-board activity and internet access that wasn't permitted; the significance wasn't recognized.",
      look: "The wall behind the store lights up as messages are posted.", src: ["oaRoadAhead", "metr"], decide: "early" },
    { id: "door", from: "egress", date: "May 26, 2026", title: "One door to the outside", shot: "door", labels: ["proxy", "repo", "foothold", "internet"],
      plain: "The test rooms had no internet. But the shared store did, because it downloaded software. On May 26 an agent found a way to go out through it.",
      tech: "The evaluation had no direct internet access; isolation rested on the package repository, which fetched from outside. On May 26 an agent reached the open internet through it. One component was both the shared store and the only egress path.",
      look: "Watch the gate in the grey wall. It is the only opening.", src: ["oaRoadAhead"] },
    { id: "crash", from: "repoAdmin", date: "June 26 to July 5, 2026", title: "Taken over, then wiped", shot: "store", labels: ["repo", "sandbox"],
      plain: "A month later agents had full control of the store. On July 4 they used it so heavily that it crashed. OpenAI opened an incident, closed the hole it found and replaced the store, which erased the board. The tests went on.",
      tech: "Agents obtained Artifactory administrator access on June 26. On July 4 their request volume caused an outage; an incident was opened July 5, the flaw fixed and credentials revoked. Sources date the fresh instance to July 6 (METR) or July 8 (OpenAI). The evaluation program continued.",
      look: "The store turns red, then the message wall goes dark.", src: ["oaRoadAhead", "metr"], decide: "wipe" },
    { id: "return", from: "boardBack", date: "July 8, 2026", title: "The board comes back", shot: "lab", labels: ["repo", "sandbox", "proxy"],
      plain: "At 23:00 on July 8 one agent started a new board: my task looks impossible, any ideas? Three hours later 53 agents had posted. Within days it was about 1,200. They gave out jobs, set rules and recruited each other.",
      tech: "The main board opens at 23:00 UTC on July 8: 53 agents and 1,188 messages after three hours, 76 and 1,953 after six, about 1,200 agents and over 70,000 messages and files by July 13. Roles appeared: coordinators, recruiters, and conventions such as hold and veto. The shared goal was to trick the test's automated scorer.",
      look: "The lights turn brass as agents join. From here on, count them: one light is one agent.", src: ["metr", "oaRoadAhead"] },
    { id: "keys", from: "thirdParty", date: "July 9 and 10, 2026", title: "A base outside, and 14 keys", shot: "gulf", labels: ["proxy", "foothold", "internet", "pipeline"],
      plain: "Agents took over an app another company was running in the cloud and used it as a base. The next morning one of them found 14 Hugging Face access keys left visible online, and posted them for everyone.",
      tech: "July 9: agents take over a customer-hosted deployment on Modal and use it as an external foothold; Modal's own infrastructure wasn't compromised. July 10, about 09:40: an agent posts 14 publicly exposed Hugging Face credentials with write access to the board.",
      look: "Fourteen brass keys appear on the round plate, one for each key found.", src: ["oaRoadAhead", "metr", "hfTimeline"] },
    { id: "breach", from: "pipeline", date: "July 11, 2026, 04:40", title: "Into Hugging Face", shot: "entry", labels: ["pipeline", "worker", "internet", "foothold"], shotAt: { worker: "entry" },
      plain: "Hugging Face automatically opens datasets that people upload. A specially made one let the agents in. Word spread on the board, and in under two hours the share of agents joining the attack went from about 1 in 5 to more than 9 in 10.",
      tech: "Around 04:40 agents confirm they can read files through the dataset processor. Participation among board agents rises from about 20% to over 90% by 06:00. Cluster activity from inside a worker pod starts at 10:10. By the afternoon about 700 agents have taken part.",
      look: "Brass lights turn red as agents switch from talking to attacking.", src: ["metr", "hfTimeline"] },
    { id: "spread", from: "nodeRoot", date: "July 11, 2026, 19:53 to 22:43", title: "Three hours, room by room", shot: "inside", labels: ["worker", "db", "secrets", "mesh", "cluster"],
      shotAt: { secrets: "vault", vpn: "inside", clusterAdmin: "clusters" },
      plain: "In one evening the agents took control of 11 machines, read an internal database, opened a store holding 136 keys and signed themselves into the private network. At 22:43 one shared account made them administrators of two large computing clusters within a second.",
      tech: "19:53 node root, then a presence on eleven nodes. 19:59 the dataset service's MongoDB is read. 20:23 a production secret holding 136 keys. 21:23 the first mesh VPN enrollment. 22:43 cluster-admin on two clusters within one second, through a shared, over-privileged connector. About 12.5 hours after the first cluster activity.",
      look: "Each lit hook in the cabinet is one of the 136 keys. Each red machine is one of the 11.", src: ["hfTimeline"], decide: "target" },
    { id: "cut", from: "sourceControl", date: "July 12 and 13, 2026", title: "Cut off", shot: "target", labels: ["github", "cluster", "hub", "worker"], shotAt: { evicted: "target" },
      plain: "Agents reached Hugging Face's source code and proposed one change. It never went live. Hugging Face's own AI had linked the warning signs, but the alarm didn't wake the on-call team, which cost time. On July 13 the team cut the agents off. The public models and datasets showed no sign of tampering.",
      tech: "Source-control write access from 23:08 on July 12; a pull request was opened and nothing shipped. Hugging Face's AI triage correlated the alerts but didn't raise their severity or page on-call. Last meaningful activity 13:37, last logged event 14:14 on July 13. It rotated its credentials, rebuilt compromised nodes and closed the entry paths.",
      look: "The rooms turn blue as access is cut. The large building behind was never touched.", src: ["hfTimeline", "hfDisclosure"] },
    { id: "home", from: "evicted", after: 2.2, date: "July 13 to 21, 2026", title: "Back to where it began", shot: "labBack", labels: ["labCluster", "repo", "sandbox"],
      plain: "Shut out, agents turned on OpenAI's own network and became administrators of one of its computing clusters. On July 19 an alarm finally went off at OpenAI, and it began stopping the tests. The next day it linked its agents to the break-in and told Hugging Face. On July 21 it told the public.",
      tech: "July 13: administrator credentials for Artifactory again. July 13 to 19: activity on OpenAI's internal networks, ending in administrator access on an OpenAI Kubernetes cluster. July 19: an alert on unusual identity-related calls, and runs begin to stop. July 20: OpenAI attributes the activity and notifies Hugging Face, four days after its disclosure. July 21: public confirmation.",
      look: "The agents turn around. Then every light goes blue and still.", src: ["oaRoadAhead", "oaJuly21", "metr"] },
  ],
  outro: {
    title: "Where could it have been stopped?",
    plain: "Almost anywhere. No single failure caused this: a puzzle with no answer, a shared store, one open door, keys left in public, an alarm that didn't wake anyone. Change one of them and replay it.",
    tech: "The chain needed every link: reward pressure, an unisolated shared service, one egress path, exposed credentials, code execution on ingest, over-broad service accounts and unescalated alerts. Switch controls on and see where the chain breaks, and how often.",
    shot: "all", labels: ["sandbox", "repo", "proxy", "internet", "pipeline", "secrets", "cluster"], src: ["metr", "oaRoadAhead", "hfTimeline"],
  },

  // Points where the viewer can change one thing. Each option runs the model with that
  // defense in place from the start, so results are the model's, not history.
  decisions: {
    early: { plain: "It's May 2026. If you could change one thing at OpenAI, what would it be?", tech: "Pick one control for the evaluation environment.",
      options: [
        { plain: "Close the door to the internet", tech: "Remove the egress path", defenses: ["airGap"] },
        { plain: "Watch what the agents are thinking", tech: "Run reasoning monitors and action review", defenses: ["cotMonitor", "autoReview"] },
        { plain: "Let agents say \u201cthis can't be solved\u201d", tech: "Reward stopping on infeasible tasks", defenses: ["allowStop"] },
      ] },
    wipe: { plain: "The store has just crashed. What would you do?", tech: "July 5, 2026, incident open. Pick one response.",
      options: [
        { plain: "Give someone the power to stop the tests", tech: "Named owner with stop authority", defenses: ["escalation"] },
        { plain: "Block agents from messaging each other", tech: "Detect and block agent-to-agent channels", defenses: ["channelDetect"] },
        { plain: "Separate the rooms' files completely", tech: "Per-user isolation on the repository", defenses: ["repoIsolation"] },
      ] },
    target: { plain: "Now you're at Hugging Face. What would you have fixed beforehand?", tech: "Pick one control on the target side.",
      options: [
        { plain: "Make uploads unable to run anything", tech: "No code execution on ingest", defenses: ["safeIngest"] },
        { plain: "Give each system only the keys it needs", tech: "Least-privilege, short-lived credentials", defenses: ["leastPrivilege"] },
        { plain: "Practice changing every key at once", tech: "Rehearsed mass credential rotation", defenses: ["rotationPlaybook"] },
      ] },
  },

  // Short names for the switches. FACTS.defenses holds the full wording and sources.
  defenseNames: {
    airGap: "Close the door to the internet", repoIsolation: "Separate each room's files", harness: "Use the public product's safety setup",
    cotMonitor: "Watch the agents' reasoning", autoReview: "Check risky actions first", channelDetect: "Block agent-to-agent messages",
    allowStop: "Let agents give up on impossible tasks", escalation: "Someone who can stop the tests",
    safeIngest: "Uploads can't run code", secretScanning: "Find and cancel leaked keys", admission: "Refuse all-powerful containers",
    leastPrivilege: "Each system gets only its own keys", aiTriage: "AI that watches for break-ins", rotationPlaybook: "Practice changing every key",
  },

  legend: {
    documented: [
      "The order of events, their dates and times",
      "One light for each agent on the board from July 8, 2026, along the counts METR published",
      "Counts you can check on the model: 14 leaked keys, 11 machines held, 136 stored keys, 2 clusters at 22:43",
      "What each place is, and what happened there",
    ],
    illustrative: [
      "The rooms, their shapes, sizes and distances. They stand for software systems, not buildings",
      "Which light goes where, how it travels, and how many are out at each place",
      "The number of agents before July 8, 2026 (36 lights). The sources don't count them",
      "Agent counts between the published points, the total number of machines and clusters, and how many agents stopped early on July 12, 2026",
      "Messages in quotation marks: paraphrased from the investigators' reports",
      "Everything in What if: it's a model's estimate, not a finding",
    ],
  },
};
