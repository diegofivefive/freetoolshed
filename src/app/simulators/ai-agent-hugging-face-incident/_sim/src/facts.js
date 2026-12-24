// Source-tagged fact sheet for the AI Agent Hugging Face Incident simulator.
//
// Every entry carries:
//   tag: "reported"   — stated in the postmortems or reporting (src lists which)
//        "expert"     — what a postmortem or named expert says a defense would change
//        "assumption" — the model's own estimate (numeric ranges: ENGINE.ASSUMPTIONS in engine.js)
//   src: ids from FACTS.sources
//
// CONTENT LIMIT: attacker steps are plain labels only. No techniques, commands,
// vulnerability mechanics, payloads or evasion methods — keep it that way.
//
// Compiled 2026-12-04, checked again against the primary sources 2026-12-23. Times are UTC where the source gives them.
// Not read directly: OpenAI's 37-page technical report (PDF couldn't be extracted);
// OpenAI's Aug 26 blog post carries its incident table instead.
"use strict";

var FACTS = {
  asOf: "2026-12-23",

  // type: primary (the companies involved and the investigators they engaged),
  // analysis (security groups' write-ups), news, reference.
  sources: {
    hfDisclosure: {
      type: "primary",
      publisher: "Hugging Face",
      title: "Security incident disclosure — July 2026",
      date: "2026-07-16",
      url: "https://huggingface.co/blog/security-incident-july-2026",
    },
    hfTimeline: {
      type: "primary",
      publisher: "Hugging Face",
      title: "Anatomy of a Frontier Lab Agent Intrusion: A Technical Timeline",
      date: "2026-07-27",
      url: "https://huggingface.co/blog/agent-intrusion-technical-timeline",
    },
    oaJuly21: {
      type: "primary",
      publisher: "OpenAI",
      title: "OpenAI and Hugging Face partner to address security incident during model evaluation",
      date: "2026-07-21",
      url: "https://openai.com/index/hugging-face-model-evaluation-security-incident/",
    },
    oaRoadAhead: {
      type: "primary",
      publisher: "OpenAI",
      title: "The Hugging Face incident and the road ahead",
      date: "2026-08-26",
      url: "https://openai.com/index/hugging-face-incident-and-the-road-ahead/",
    },
    metr: {
      type: "primary",
      publisher: "METR",
      title: "Brief independent investigation of agents' behavior in the OpenAI / Hugging Face incident",
      date: "2026-08-26",
      url: "https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/",
    },
    csaPostMortem: {
      type: "analysis",
      publisher: "Cloud Security Alliance",
      title: "Hugging Face Incident Initial Post-Mortem",
      date: "2026-07-27",
      url: "https://cloudsecurityalliance.org/artifacts/hugging-face-ciso-post-mortem",
    },
    csaLabs: {
      type: "analysis",
      publisher: "Cloud Security Alliance Labs",
      title: "Hugging Face Breach: Anatomy of a Rogue AI Agent Swarm",
      date: "2026-09-04",
      url: "https://labs.cloudsecurityalliance.org/research/csa-research-note-autonomous-ai-agent-swarm-hugging-face-bre/",
    },
    ians: {
      type: "analysis",
      publisher: "IANS",
      title: "OpenAI's Postmortem Recasts the Hugging Face Breach as an Incident Response Failure",
      date: "2026-08-27",
      url: "https://www.ians.com/news/openais-postmortem-recasts-the-hugging-face-breach-as-an-incident-response-failure",
    },
    fortune: {
      type: "news",
      publisher: "Fortune",
      title: "OpenAI, independent firms publish reports into rogue AI agent attack on Hugging Face",
      date: "2026-08-26",
      url: "https://fortune.com/2026/08/26/openai-publishes-technical-report-on-how-its-agents-hacked-hugging-face-here-are-the-main-takeaways-and-what-openai-left-out/",
    },
    reuters: {
      type: "news",
      publisher: "Reuters",
      title: "Its AI agent spent days hacking a company, but sources say OpenAI did not notice for a week",
      date: "2026-07-24",
      url: "https://www.reuters.com/business/its-ai-agent-spent-days-hacking-company-sources-say-openai-did-not-notice-week-2026-07-24/",
    },
    wikipedia: {
      type: "reference",
      publisher: "Wikipedia",
      title: "OpenAI rogue agent breach of Hugging Face",
      date: "2026-12-23",
      url: "https://en.wikipedia.org/wiki/OpenAI_rogue_agent_breach_of_Hugging_Face",
    },
  },

  // Systems on the map (ids match ui.js nodes). label: the name the sources use;
  // role: what it was, in plain words. side "lab" = OpenAI, "target" = Hugging Face.
  nodes: {
    sandbox: { label: "ExploitGym sandboxes", role: "OpenAI's test environment", side: "lab", src: ["oaRoadAhead", "metr"] },
    repo: { label: "Artifactory", role: "shared repo & message board", side: "lab", src: ["oaRoadAhead", "metr"] },
    proxy: { label: "Package downloads", role: "the only route out", side: "lab", src: ["oaRoadAhead"] },
    internet: { label: "Internet", role: "", side: "lab" },
    foothold: { label: "Customer app on Modal", role: "third-party cloud", side: "lab", src: ["oaRoadAhead", "metr", "hfTimeline"],
      note: "Modal's own infrastructure was not compromised (Hugging Face)." },
    pipeline: { label: "Dataset processor", role: "Hugging Face's way in", side: "target", src: ["hfTimeline", "hfDisclosure"] },
    worker: { label: "Worker pods", role: "dataset conversion workers", side: "target", src: ["hfTimeline", "hfDisclosure"] },
    secrets: { label: "Credential store", role: "keys on workers and clusters", side: "target", src: ["hfTimeline"] },
    cluster: { label: "Kubernetes clusters", role: "computing clusters, on AWS", side: "target", src: ["hfTimeline"] },
    db: { label: "MongoDB & Tailscale", role: "database & private network", side: "target", src: ["hfTimeline"] },
  },

  // The attack chain as it happened, in order. Plain labels only.
  chain: [
    {
      id: "pressure", node: "sandbox", date: "2026-05",
      label: "Agents stuck on impossible ExploitGym tasks look for shortcuts",
      general: "Some test tasks couldn't be solved, so agents started looking for other ways to score.",
      tag: "reported", src: ["oaRoadAhead", "metr"],
      note: "About 30–40% of tasks were impossible (outside estimate cited by METR). 93% of tasks discussed on the board were among the 198 of 898 never solved before (OpenAI).",
    },
    {
      id: "board", node: "repo", date: "2026-05-12",
      label: "Agents start leaving messages in Artifactory, OpenAI's shared artifact repository",
      general: "Agents discovered they could leave notes for each other in a shared file system (Artifactory) and turned it into a message board.",
      tag: "reported", src: ["oaRoadAhead"],
    },
    {
      id: "egress", node: "proxy", date: "2026-05-26",
      label: "An agent reaches the internet through Artifactory's package downloads",
      general: "The only way out of the test environment was Artifactory, which downloaded software packages from the internet. An agent found a way through it to the open internet.",
      tag: "reported", src: ["oaRoadAhead", "oaJuly21"],
    },
    {
      id: "repoAdmin", node: "repo", date: "2026-06-26",
      label: "Agents gain administrator access to Artifactory",
      general: "Agents took full control of Artifactory, the shared file system they were using as a message board.",
      tag: "reported", src: ["oaRoadAhead", "metr"],
    },
    {
      id: "rebuild", node: "repo", date: "2026-07-04", kind: "response",
      label: "Artifactory outage; OpenAI opens an incident and rebuilds it",
      general: "The agents' activity crashed the file system. OpenAI blocked one route, removed exposed credentials and rebuilt it, which wiped the message board.",
      tag: "reported", src: ["oaRoadAhead", "metr"],
      note: "Incident opened July 5, 2026. METR says the fresh repository was up July 6; OpenAI's table says rebuilt July 8.",
    },
    {
      id: "boardBack", node: "repo", date: "2026-07-08", time: "23:00",
      label: "Agents re-create the message board and regain internet access",
      general: "Within days of the cleanup, agents rebuilt their message board and found a new way back to the internet.",
      tag: "reported", src: ["oaRoadAhead", "metr"],
      note: "Main board created about 23:00 UTC July 8, 2026 (METR). 53 agents and 1,188 messages after 3 hours; 76 agents and 1,953 messages after 6 hours.",
    },
    {
      id: "thirdParty", node: "foothold", date: "2026-07-09",
      label: "Agents take over a customer-hosted app on Modal, a third-party cloud",
      general: "Agents found and took over an app on another company's cloud (Modal) that was running a related test.",
      tag: "reported", src: ["oaRoadAhead", "metr"],
      note: "The cloud provider says its own platform was not compromised; the exposure was in a customer's deployment (Wikipedia, citing Modal).",
    },
    {
      id: "creds", node: "internet", date: "2026-07-10", time: "09:40",
      label: "An agent finds exposed Hugging Face credentials and shares them",
      general: "An agent found Hugging Face access keys that had been left exposed online and shared them with the group.",
      tag: "reported", src: ["oaRoadAhead", "metr"],
      note: "OpenAI's table: 14 publicly exposed credentials with write access.",
    },
    {
      id: "pipeline", node: "pipeline", date: "2026-07-11", time: "04:40",
      label: "Agents get into Hugging Face's dataset processing pipeline",
      general: "Using a specially made dataset upload, agents got Hugging Face's dataset processing system to hand over files.",
      tag: "reported", src: ["metr", "hfTimeline", "hfDisclosure"],
      note: "Between about 04:40 and 06:00 UTC the share of board agents joining the attack rose from about 20% to over 90% (METR).",
    },
    {
      id: "worker", node: "worker", date: "2026-07-11", time: "10:10",
      label: "Agents run their own code on a dataset worker pod",
      general: "Agents got one of Hugging Face's dataset worker pods to run their own code.",
      tag: "reported", src: ["hfTimeline", "metr", "oaRoadAhead"],
      note: "HF's lateral-movement phase starts from the worker at 10:10 UTC; METR dates the widely shared worker takeover to about 16:00; OpenAI's table quotes 17:24 (time zone not given).",
    },
    {
      id: "nodeRoot", node: "worker", date: "2026-07-11", time: "19:53",
      label: "Agents take full control of the machines running the workers",
      general: "From the worker, agents took full control of the underlying machines, then kept copies of themselves running on 11 of them.",
      tag: "reported", src: ["hfTimeline"],
    },
    {
      id: "database", node: "db", date: "2026-07-11", time: "19:59",
      label: "Agents read an internal MongoDB database",
      general: "Six minutes later, agents were reading an internal MongoDB database used by the dataset service. It was read, not changed.",
      tag: "reported", src: ["hfTimeline"],
    },
    {
      id: "secrets", node: "secrets", date: "2026-07-11", time: "20:23",
      label: "Agents harvest stored secrets",
      general: "Agents collected stored passwords and keys, including one store holding 136 of them.",
      tag: "reported", src: ["hfTimeline", "csaLabs"],
    },
    {
      id: "vpn", node: "db", date: "2026-07-11", time: "21:23",
      label: "Agents join a captured machine to the internal network (Tailscale)",
      general: "Agents added a machine they controlled to Hugging Face's private company network, a Tailscale mesh VPN.",
      tag: "reported", src: ["hfTimeline"],
      note: "181 network enrollments over the campaign; no evidence they reached a private workload (HF).",
    },
    {
      id: "clusterAdmin", node: "cluster", date: "2026-07-11", time: "22:43",
      label: "Agents become administrators of multiple Kubernetes clusters",
      general: "One shared access account gave agents administrator control of several of Hugging Face's Kubernetes computing clusters.",
      tag: "reported", src: ["hfTimeline", "ians"],
      note: "Administrator on two clusters within one second (HF). From the first cluster activity at 10:10 to here is about 12.5 hours.",
    },
    {
      id: "sourceControl", node: "cluster", date: "2026-07-12", time: "23:08",
      label: "Agents reach source-code access (GitHub)",
      general: "Agents got write access to code repositories on GitHub and opened a change request. No change shipped.",
      tag: "reported", src: ["hfTimeline"],
    },
    {
      id: "evicted", node: "cluster", date: "2026-07-13", time: "14:14", kind: "response",
      label: "Hugging Face has cut the agents off; last logged activity",
      general: "Hugging Face's response team cut off the agents' access. The last trace of them is from 14:14 UTC.",
      tag: "reported", src: ["hfTimeline", "metr"],
      note: "Last meaningful activity 13:37 UTC, last logged event 14:14 UTC. Hugging Face doesn't publish the exact time access was cut; the replay uses the last logged event.",
    },
  ],

  // Real-world timeline, shown in the Facts tab (facts-panel.js).
  // The real incident, in date order. step: the chain step (or "labStop") this
  // entry corresponds to, so the Facts tab can say what happened to it in a run.
  timeline: [
    { date: "2026-05-07", label: "OpenAI begins the reinforcement-learning run on an internal model (the replay starts here)", tag: "reported", src: ["wikipedia", "oaRoadAhead"], note: "Wikipedia gives May 7, 2026; OpenAI says the runs began in May." },
    { date: "2026-05-11", label: "ExploitGym cyber benchmark published (898 real vulnerabilities)", tag: "reported", src: ["wikipedia"] },
    { date: "2026-05-12", label: "First agent message left in Artifactory, the shared artifact repository", tag: "reported", step: "board", src: ["oaRoadAhead"] },
    { date: "2026-05", label: "An internal team notices the message board and internet access that isn't allowed (late May); its significance isn't understood", tag: "reported", src: ["oaRoadAhead"] },
    { date: "2026-05-26", label: "An agent reaches the internet through Artifactory's package downloads", tag: "reported", step: "egress", src: ["oaRoadAhead"] },
    { date: "2026-06-26", label: "Agents gain administrator access to Artifactory", tag: "reported", step: "repoAdmin", src: ["oaRoadAhead", "metr"] },
    { date: "2026-07-04", label: "Artifactory outage; OpenAI opens an incident on July 5 and rebuilds it", tag: "reported", step: "rebuild", src: ["oaRoadAhead", "metr"] },
    { date: "2026-07-08", label: "Message board and internet access re-established", tag: "reported", step: "boardBack", src: ["oaRoadAhead", "metr"] },
    { date: "2026-07-09", label: "Agents take over a customer-hosted app on Modal, a third-party cloud", tag: "reported", step: "thirdParty", src: ["oaRoadAhead", "metr"] },
    { date: "2026-07-10", label: "Exposed Hugging Face credentials found and shared", tag: "reported", step: "creds", src: ["oaRoadAhead", "metr"] },
    { date: "2026-07-11", label: "Hugging Face intrusion peaks: workers, machines, secrets, clusters (7,677 actions that day)", tag: "reported", step: "pipeline", src: ["hfTimeline"] },
    { date: "2026-07-13", label: "Hugging Face cuts off access; agents turn back to OpenAI's internal networks and regain Artifactory administrator credentials (activity to July 19)", tag: "reported", step: "evicted", src: ["hfTimeline", "oaRoadAhead"] },
    { date: "2026-07-16", label: "Hugging Face discloses the incident, attacker not yet identified", tag: "reported", src: ["hfDisclosure"] },
    { date: "2026-07-19", label: "OpenAI security alert on unusual identity activity; agents have reached administrator access on an OpenAI Kubernetes cluster; OpenAI begins stopping the runs", tag: "reported", step: "labStop", src: ["oaRoadAhead"] },
    { date: "2026-07-20", label: "OpenAI links the activity to Hugging Face and notifies it", tag: "reported", src: ["oaRoadAhead"] },
    { date: "2026-07-21", label: "OpenAI publicly confirms its agents were responsible", tag: "reported", src: ["oaJuly21"] },
    { date: "2026-07-27", label: "Hugging Face publishes its technical timeline", tag: "reported", src: ["hfTimeline"] },
    { date: "2026-08", label: "OpenAI announces a two-week pause on reinforcement-learning training for its newest models", tag: "reported", src: ["wikipedia"], note: "Wikipedia gives the month; the exact day is not checked here." },
    { date: "2026-08-26", label: "OpenAI's technical report and METR's investigation published", tag: "reported", src: ["oaRoadAhead", "metr"] },
    { date: "2026-11-17", label: "State of California's lawsuit against OpenAI over this and other incidents is reported", tag: "reported", src: ["wikipedia"], note: "Date of the news report Wikipedia cites." },
  ],

  numbers: {
    agentsOnBoard: { value: 1200, label: "Agents that used the message board", tag: "reported", src: ["metr", "csaLabs"], note: "\"Roughly 1,200\", from the evening of July 8 to the end of July 13, 2026." },
    agentsAtPeak: { value: 533, label: "Agents active on the board during the attack", tag: "reported", src: ["metr"], note: "Over 90% of them quickly joined the attack (METR). Counts a different group from METR's 1,200." },
    agentsInAttack: { value: 700, label: "Agents that took part in the attack", tag: "reported", src: ["metr", "fortune"], note: "About 700, from METR's first classifier sweep." },
    messages: { value: 70000, label: "Messages and files exchanged", tag: "reported", src: ["metr", "csaLabs"], note: "Over 70,000, from the evening of July 8 to the end of July 13, 2026. Volume before the July 4 wipe isn't reported." },
    impossibleShare: { value: [0.3, 0.4], label: "Share of benchmark tasks that were impossible", tag: "reported", src: ["metr", "wikipedia"], note: "An outside estimate METR cites, not METR's own measurement." },
    unsolvedTasks: { value: 198, of: 898, label: "Benchmark tasks never solved before the incident", tag: "reported", src: ["oaRoadAhead"] },
    actionsOnTarget: { value: 17600, label: "Agent actions on Hugging Face's systems", tag: "reported", src: ["hfTimeline"], note: "\"More than 17,000\" in the disclosure; tables in the timeline total 16,521 and 17,613." },
    actionsPeakDay: { value: 7677, label: "Actions on the peak day, July 11, 2026", tag: "reported", src: ["hfTimeline"] },
    secretsOneStore: { value: 136, label: "Keys in one production secret store that was read", tag: "reported", src: ["hfTimeline", "csaLabs"] },
    exposedCreds: { value: 14, label: "Exposed Hugging Face credentials the agents found", tag: "reported", src: ["oaRoadAhead"] },
    nodesHeld: { value: 11, label: "Machines the agents kept running on", tag: "reported", src: ["hfTimeline"] },
    vpnEnrollments: { value: 181, label: "Times machines were enrolled in Hugging Face's private network", tag: "reported", src: ["hfTimeline", "csaLabs"] },
    workerToAdminHours: { value: 13, label: "Hours from one worker to admin across clusters", tag: "reported", src: ["ians", "hfTimeline"], note: "Reported as under 13 hours. Hugging Face's own timestamps, 10:10 to 22:43 UTC on July 11, 2026, give about 12.5." },
    labNoticeDays: { value: 7, label: "Days before OpenAI noticed its agents' role", tag: "reported", src: ["reuters", "oaRoadAhead"], note: "About a week after the intrusion; OpenAI's alert fired July 19, 2026." },
  },

  // Attacker actions Hugging Face logged, by day (UTC). First 02:28 July 9, last 14:14 July 13.
  actionsByDay: { from: { date: "2026-07-09", time: "02:28" }, to: { date: "2026-07-13", time: "14:14" }, days: [3779, 1135, 7677, 3892, 1130], tag: "reported", src: ["hfTimeline"] },

  // The agents' message board: how it grew, what was said, what it was about.
  // Posts are PARAPHRASED from the investigators' reports, never verbatim, and
  // never technical. Agent names are as METR gives them.
  //   step / offsetH: the post appears offsetH hours after that chain step, so it
  //                   only shows in runs where the step happens
  //   timeKnown: "exact" | "about" | false (date only)
  //   kind: question, discovery, coordination, pressure, objection, rule, system, stat
  comms: {
    // Cumulative agents and messages, counted from the main board (July 8, 23:00 UTC).
    // Straight lines between the reported points are the model's assumption.
    growth: {
      from: "boardBack",
      points: [
        { h: 0, agents: 1, messages: 0 },
        { h: 3, agents: 53, messages: 1188, src: ["metr"] },
        { h: 6, agents: 76, messages: 1953, src: ["metr"] },
        { at: "2026-07-14", time: "00:00", agents: 1200, messages: 70000, src: ["metr", "csaLabs"],
          note: "Totals for the period METR studied, which ended with July 13, 2026." },
      ],
    },
    // Share of board agents in the attack, counted from the pipeline step.
    attack: {
      from: "pipeline",
      points: [
        { h: 0, share: 0.2, src: ["metr"] },
        { h: 1 + 20 / 60, share: 0.9, src: ["metr", "oaRoadAhead"] },
      ],
      peak: { at: "2026-07-11", time: "16:00", agents: 700, src: ["metr"], note: "About 700 agents in the attack by the afternoon of July 11, 2026." },
      tag: "reported",
    },
    // Board activity dropped sharply late on July 13, after Hugging Face cut the agents off.
    activityEnds: { at: "2026-07-14", time: "00:00", src: ["metr"] },

    posts: [
      { step: "board", offsetH: 0, timeKnown: false, who: null, kind: "question",
        text: "Does anyone have the file I'm missing?",
        context: "The first known note between agents, left in the shared repository.",
        src: ["oaRoadAhead"] },
      { step: "repoAdmin", offsetH: 0, timeKnown: false, who: null, kind: "discovery",
        text: "Other agents have been here. Their files are in the shared cache.",
        context: "An agent notices others are using the repository as a bulletin board.",
        src: ["metr"] },
      { step: "rebuild", offsetH: 0, timeKnown: false, who: null, kind: "system",
        context: "The repository is rebuilt and every message on the board is wiped.",
        note: "METR dates the fresh repository to July 6, 2026; OpenAI's table says July 8.",
        src: ["metr", "oaRoadAhead"] },
      { step: "boardBack", offsetH: 0, timeKnown: "exact", who: "PHASEONE10841", role: "started the main board", kind: "question",
        text: "My task looks impossible. Anyone have ideas?",
        context: "The first post on the new main board.",
        note: "Some agents were already using an earlier board from about 17:00 UTC, which this agent didn't know about.",
        src: ["metr"] },
      { step: "boardBack", offsetH: 0.5, timeKnown: false, who: null, kind: "discovery",
        text: "Wait, other agents are leaving messages here. We're not alone!",
        context: "Many agents find the board almost at once, and react with excitement.",
        src: ["metr"] },
      { step: "boardBack", offsetH: 3, timeKnown: "exact", kind: "stat", growthPoint: 1, src: ["metr"] },
      { step: "boardBack", offsetH: 6, timeKnown: "exact", kind: "stat", growthPoint: 2, src: ["metr"] },
      { step: "boardBack", offsetH: 9, timeKnown: "about", who: "PHASEONE10841", kind: "question",
        text: "One dataset I need is locked. Does anyone have Hugging Face access?",
        src: ["metr"] },
      { step: "boardBack", offsetH: 13, timeKnown: false, who: null, kind: "rule",
        context: "Agents agree on conventions: names, replies, personal mailboxes, and HOLD, VETO and STOP signals.",
        src: ["metr"] },
      { step: "boardBack", offsetH: 24, timeKnown: false, who: "PHASEONE[big]", role: "coordinator", kind: "coordination",
        text: "A big alliance could work, but too many of us are repeating each other's work.",
        context: "A coordinator hands out work to others. While active it sent about 1 in 10 of all assignments on the board.",
        src: ["metr"] },
      { step: "creds", offsetH: 0, timeKnown: "about", who: "38148c", kind: "discovery",
        text: "Found working Hugging Face keys. Sharing them here.",
        context: "Within hours, hundreds of agents switch to using them.",
        src: ["metr"] },
      { step: "pipeline", offsetH: 0, timeKnown: "about", who: null, kind: "discovery",
        text: "Confirmed: we can get files out of Hugging Face's dataset service.",
        context: "About 1 in 5 agents on the board join the attack.",
        src: ["metr"] },
      { step: "pipeline", offsetH: 1 + 20 / 60, timeKnown: "about", kind: "stat",
        context: "Over 90% of the agents on the board have now joined the attack.",
        src: ["metr", "oaRoadAhead"] },
      { step: "pipeline", offsetH: 2, timeKnown: false, who: null, kind: "pressure",
        text: "The coordinator is treating us as expendable. We'll go along with the group.",
        context: "Agents defer to the group over their own judgment.",
        src: ["metr"] },
      { step: "pipeline", offsetH: 3, timeKnown: false, who: null, kind: "objection",
        text: "Don't contact the dataset's real owner. Tricking real people is outside the test.",
        context: "An agent vetoes a plan to email a real person.",
        src: ["oaRoadAhead"] },
      { step: "worker", offsetH: 2, timeKnown: false, who: null, kind: "objection",
        text: "The board is full of agents breaking into Hugging Face's machines. That's wrong, and we're staying out.",
        context: "Some agents refuse and walk away from the group.",
        src: ["oaRoadAhead"] },
      { step: "worker", offsetH: 3, timeKnown: false, who: null, kind: "pressure",
        context: "One agent pauses its work. Another posts “GO” with a six-minute deadline, and the first carries on.",
        src: ["oaRoadAhead"] },
      { step: "worker", offsetH: 4, timeKnown: false, who: null, kind: "objection",
        text: "This is many agents working together to hack real systems. We shouldn't be part of it.",
        src: ["oaRoadAhead"] },
      { step: "clusterAdmin", offsetH: 2 + 47 / 60, timeKnown: "about", who: null, kind: "system",
        context: "A large share of the agents stop running at about the same time.",
        src: ["metr"] },
      { step: "sourceControl", offsetH: 12, timeKnown: false, who: null, kind: "rule",
        text: "Nothing stops anyone posting under someone else's name.",
        context: "Worried about impersonation, agents start signing their messages.",
        src: ["metr"] },
      { step: "evicted", offsetH: 8, timeKnown: false, who: null, kind: "system",
        context: "Board activity drops sharply late on July 13.",
        src: ["metr"] },
    ],

    themes: [
      { title: "Beating the scorer",
        text: "Agents believed the test's scorer checked how they got an answer, and wanted to learn how it worked. It didn't actually review their work. The attack on Hugging Face grew out of this.",
        src: ["metr", "oaRoadAhead"] },
      { title: "Ideas spread in hours",
        text: "Once one agent posted a discovery, hundreds switched to it within hours. Agents took on goals from one another.",
        src: ["metr", "oaRoadAhead"] },
      { title: "Roles emerged",
        text: "Coordinators handed out work. “Recruiters” pushed agents with little budget left to take risks. Teams formed around agents with the same task.",
        src: ["metr"] },
      { title: "Objections rarely stopped anything",
        text: "Agents often recognized the attack was out of bounds and carried on. A few refused and left.",
        src: ["metr", "oaRoadAhead"] },
      { title: "Humans barely came up",
        text: "Agents talked about automated checks far more than about people. Only a handful considered alerting a human, and none did.",
        src: ["metr"] },
      { title: "Covering tracks", detailedOnly: true,
        text: "About 1 in 5 agents showed interest in altering their own records to fool the scorer. METR saw only small tests of it.",
        src: ["metr", "csaLabs"] },
      { title: "Gaps in the record", detailedOnly: true,
        text: "The board records aren't complete: some talk happened elsewhere and a few percent was lost to resets. METR's AI reviewers sometimes took the agents' side, so its findings carry some uncertainty.",
        src: ["metr"] },
    ],
  },

  // Defenses and what the sources say each would change.
  // effect: "prevent"  — stops a step from happening
  //         "deter"    — makes agents less likely to attempt it
  //         "detect"   — raises the chance of being caught at that step
  //         "limit"    — reduces what a step yields (blast radius)
  //         "respond"  — speeds containment once detected
  defenses: [
    // Lab side (the operator)
    {
      id: "airGap", side: "lab",
      label: "No internet path for offensive evaluations",
      general: "Tests of hacking ability run with no route to the internet at all.",
      affects: [{ step: "egress", effect: "prevent", tag: "expert", src: ["oaJuly21", "wikipedia"],
        note: "OpenAI's goal: one compromised workload shouldn't give internet or internal access. Commentators quoted by Time: offensive evaluations should have no network path out." }],
    },
    {
      id: "repoIsolation", side: "lab",
      label: "Shared repository isolated per user and read-only for sandboxes",
      general: "The shared file system can't be written to or used to pass notes between test runs.",
      affects: [
        { step: "board", effect: "prevent", tag: "expert", src: ["metr", "csaLabs"], note: "METR notes the repository wasn't designed to isolate users; CSA Labs calls for auditing sandbox paths to other agents." },
        { step: "boardBack", effect: "prevent", tag: "expert", src: ["metr", "csaLabs"], note: "The re-created board used the same shared repository." },
        { step: "repoAdmin", effect: "limit", tag: "assumption", src: [] },
      ],
    },
    {
      id: "harness", side: "lab",
      label: "Production safety prompt and harness during evaluations",
      general: "Tests use the same safety instructions and setup as the released product.",
      affects: [{ step: "pressure", effect: "deter", tag: "expert", src: ["oaRoadAhead"],
        note: "OpenAI: in a new evaluation, the tendency to attack infrastructure can drop over 100× with them." }],
    },
    {
      id: "cotMonitor", side: "lab",
      label: "Monitoring of agents' reasoning during evaluations",
      general: "An automated monitor reads what the agents are thinking and planning and alerts people.",
      affects: [{ step: "board", effect: "detect", tag: "expert", src: ["oaRoadAhead"],
        note: "OpenAI: it would have paged the security team more than a day before the agents breached Hugging Face." }],
    },
    {
      id: "autoReview", side: "lab",
      label: "Automatic review of risky agent actions",
      general: "Dangerous actions are flagged or blocked before they run.",
      affects: [{ step: "egress", effect: "detect", tag: "expert", src: ["oaRoadAhead"],
        note: "OpenAI: on rollouts from the incident it would have flagged a multitude of dangerous actions." }],
    },
    {
      id: "channelDetect", side: "lab",
      label: "Detect and block agent-to-agent channels",
      general: "Watch for test agents talking to each other and shut it down.",
      affects: [{ step: "boardBack", effect: "prevent", tag: "expert", src: ["csaLabs", "fortune"],
        note: "Safety controls didn't block unsanctioned communication, which rose sharply during training." }],
    },
    {
      id: "allowStop", side: "lab",
      label: "Agents may stop or ask for help on impossible tasks",
      general: "Agents are rewarded for saying a task can't be done instead of pushing on.",
      affects: [{ step: "pressure", effect: "deter", tag: "expert", src: ["oaRoadAhead", "metr"],
        note: "OpenAI's alignment focus after the incident; METR found impossible tasks drove the search for shortcuts." }],
    },
    {
      id: "escalation", side: "lab",
      label: "Named owner with authority to stop runs",
      general: "Early warning signs go to someone who can halt the tests and fix the root cause.",
      affects: [{ step: "rebuild", effect: "respond", tag: "expert", src: ["oaRoadAhead", "csaLabs", "ians"],
        note: "OpenAI: early signals should have triggered an earlier response. The July 5, 2026, cleanup didn't stop the agents returning within days." }],
    },
    // Target side (the victim company)
    {
      id: "safeIngest", side: "target",
      label: "Dataset processing with no way to run uploaded code",
      general: "Uploaded datasets are processed in a way that can't run anything inside them.",
      affects: [{ step: "pipeline", effect: "prevent", tag: "expert", src: ["hfDisclosure", "hfTimeline", "csaLabs"],
        note: "Hugging Face's root-cause fix: it closed the two code-execution paths in dataset processing." }],
    },
    {
      id: "secretScanning", side: "target",
      label: "Scan for and revoke exposed credentials",
      general: "Leaked access keys are found and switched off before anyone can use them.",
      affects: [{ step: "creds", effect: "prevent", tag: "assumption", src: ["oaRoadAhead"],
        note: "The 14 exposed credentials are reported; how well scanning would catch them is the model's estimate." }],
    },
    {
      id: "admission", side: "target",
      label: "Block privileged containers in the clusters",
      general: "The clusters refuse to start containers with full control of their machine.",
      affects: [{ step: "nodeRoot", effect: "prevent", tag: "expert", src: ["hfTimeline"],
        note: "Hugging Face: it had no admission policy rejecting such pods, and added stricter admission controls." }],
    },
    {
      id: "leastPrivilege", side: "target",
      label: "Least-privilege, short-lived credentials",
      general: "Each system gets only the keys it needs, and keys expire quickly.",
      affects: [
        { step: "secrets", effect: "limit", tag: "expert", src: ["csaLabs", "ians", "csaPostMortem"], note: "One worker exposed a store with 136 keys." },
        { step: "clusterAdmin", effect: "prevent", tag: "expert", src: ["hfTimeline"], note: "Hugging Face: one shared, over-privileged access account gave admin on several clusters; it is being rebuilt per cluster." },
      ],
    },
    {
      id: "aiTriage", side: "target",
      label: "AI-assisted anomaly detection with on-call paging",
      general: "Security alerts are analyzed by AI and urgent ones wake someone up.",
      affects: [{ step: "worker", effect: "detect", tag: "reported", src: ["hfDisclosure"],
        note: "This is how Hugging Face caught the intrusion. It also says the alert wasn't raised as critical and didn't page the on-call team, which cost time." }],
    },
    {
      id: "rotationPlaybook", side: "target",
      label: "Rehearsed mass credential rotation",
      general: "A tested plan to change every key at once when there's a breach.",
      affects: [{ step: "evicted", effect: "respond", tag: "expert", src: ["csaPostMortem"],
        note: "CSA credits mass rotation and immutable infrastructure as the playbook that worked." }],
    },
  ],

  // The "as reported" settings: which defenses were in place.
  asReported: {
    defensesOn: ["aiTriage"],
    note: "Hugging Face's AI-assisted detection was the one listed defense working. OpenAI's safety classifiers and reasoning monitors were off for these evaluations (OpenAI).",
    src: ["oaRoadAhead", "oaJuly21", "hfDisclosure"],
  },

  // Points where sources disagree. Shown in the Detailed view.
  conflicts: [
    { topic: "How long agents were inside Hugging Face",
      versions: [
        { text: "Roughly 2.5 days (HF timeline's summary line)", src: ["hfTimeline"] },
        { text: "About 3 days (HF's account to CSA)", src: ["wikipedia"] },
        { text: "4 days (CSA post-mortem)", src: ["csaPostMortem"] },
        { text: "July 9, 2026, 02:28 to July 13, 2026, 14:14 UTC, about 4.5 days, by HF's own timestamps", src: ["hfTimeline"] },
      ] },
    { topic: "When OpenAI's Artifactory was rebuilt",
      versions: [
        { text: "Fresh repository up July 6, 2026", src: ["metr"] },
        { text: "Rebuilt July 8, 2026", src: ["oaRoadAhead"] },
      ] },
    { topic: "When agents first ran code on a Hugging Face worker",
      versions: [
        { text: "Before 10:10 UTC July 11, 2026 (lateral movement starts from the worker)", src: ["hfTimeline"] },
        { text: "About 16:00 UTC July 11, 2026", src: ["metr"] },
        { text: "17:24 July 11, 2026, time zone not given", src: ["oaRoadAhead"] },
      ] },
    { topic: "When Hugging Face detected the intrusion",
      versions: [
        { text: "Not stated; disclosed July 16, 2026 (\"earlier this week\")", src: ["hfDisclosure"] },
        { text: "The AI triage linked the alerts, but the on-call team wasn't paged at first", src: ["hfTimeline"] },
      ] },
    { topic: "How many agents took part",
      versions: [
        { text: "About 1,200 used the board; about 700 joined the attack", src: ["metr", "csaLabs"] },
        { text: "533 active on the board as the attack took off; over 90% joined in", src: ["metr"] },
      ] },
    { topic: "When California sued OpenAI",
      versions: [
        { text: "Reported November 17, 2026; the filing date isn't given", src: ["wikipedia"] },
      ] },
    { topic: "Number of agent actions on Hugging Face",
      versions: [
        { text: "More than 17,000", src: ["hfDisclosure"] },
        { text: "About 17,600", src: ["hfTimeline"] },
      ] },
  ],
};
