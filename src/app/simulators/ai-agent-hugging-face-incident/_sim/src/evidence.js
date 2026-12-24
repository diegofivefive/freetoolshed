// Evidence: what is documented and what is illustrative, the cited timeline (tied to the
// replay), numbers, the agents' messages, where sources disagree, and every source.
"use strict";
(function () {
  var el = SIM.el, S = SIM.S, pane = document.getElementById("paneEvidence"), rows = [];
  function section(title, open) { var d = el("details", null, null, pane); d.open = !!open; el("summary", null, title, d); return d; }
  function list(items, parent) { var ul = el("ul", "plain", null, parent); items.forEach(function (x) { el("li", null, x, ul); }); }
  function day(d) { var p = d.split("-").map(Number); var m = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][p[1] - 1]; return (p[2] ? m + " " + p[2] + ", " : m + " ") + p[0]; }
  function paint() {
    var tech = SIM.tech(), openNow = Array.prototype.map.call(pane.querySelectorAll("details"), function (d) { return d.open && d.firstChild.textContent; });
    pane.textContent = ""; rows = [];
    var was = function (t, dflt) { return openNow.length ? openNow.indexOf(t) >= 0 : dflt; };
    el("h2", null, "What we know, and how", pane);
    el("p", "body", "This is a real event, told from the published investigations. The sources were last checked on December 23, 2026.", pane);
    var d = section("What's documented here", was("What's documented here", true)); list(STORY.legend.documented, d);
    d = section("What's illustrative", was("What's illustrative", true)); list(STORY.legend.illustrative, d);

    d = section("The timeline", was("The timeline", true));
    el("p", "note", "Select an entry up to July 19, 2026, to see that moment on the model.", d);
    var ul = el("ul", "events", null, d);
    FACTS.timeline.forEach(function (e) {
      var li = el("li", null, null, ul), t = e.step === "labStop" ? ENGINE.WINDOW_END : e.step ? ENGINE.REPORTED[e.step].h : ENGINE.toHours(e.date).h;
      var inside = t <= ENGINE.WINDOW_END && e.date.length > 7, box = inside ? SIM.button("", null, li, function () { SIM.pause(); SIM.seek(SIM.secAt(t)); }) : li;
      el("b", null, day(e.date), box); el("span", null, e.label, box);
      if (tech && e.note) el("p", "note", e.note, li);
      SIM.sources(e.src, li);
      if (inside) rows.push({ li: li, t: t });
    });

    d = section("The numbers", was("The numbers", false));
    var tb = el("table", null, null, d);
    Object.keys(FACTS.numbers).forEach(function (k) {
      var n = FACTS.numbers[k], tr = el("tr", null, null, tb), th = el("th", null, n.label, tr);
      if (tech && n.note) el("p", "note", n.note, th);
      if (tech) SIM.sources(n.src, th);
      el("td", "n", Array.isArray(n.value) ? n.value.map(function (x) { return Math.round(x * 100); }).join(" to ") + "%" : SIM.num(n.value) + (n.of ? " of " + n.of : ""), tr);
    });

    d = section("What the agents said to each other", was("What the agents said to each other", false));
    el("p", "note", "Paraphrased from the investigators' reports. Nothing technical is shown.", d);
    FACTS.comms.posts.forEach(function (p) {
      if (!p.text && !tech) return;
      var q = el("p", "quote", null, d); el("b", null, ENGINE.fmt(ENGINE.REPORTED[p.step].h + p.offsetH, false) + " ", q);
      q.appendChild(document.createTextNode((p.text ? "\u201c" + p.text + "\u201d " : "") + (p.context || "")));
    });
    FACTS.comms.themes.forEach(function (t) { if (t.detailedOnly && !tech) return; var q = el("p", "quote", null, d); el("b", null, t.title + ". ", q); q.appendChild(document.createTextNode(t.text)); });

    if (tech) {
      d = section("Where sources disagree", was("Where sources disagree", true));
      FACTS.conflicts.forEach(function (c) { el("h3", null, c.topic, d); c.versions.forEach(function (v) { var q = el("p", "quote", v.text, d); SIM.sources(v.src, q); }); });
      d = section("How the what-if model works", was("How the what-if model works", false));
      list(["The incident is a chain of 17 steps. A step needs the earlier ones it builds on, and takes the reported time, stretched for fewer agents or no message board.",
        "Defenses block a step, make it rarer, detect it, limit it or speed the response. Which step each one affects is reported, expert-cited or assumed, and marked next to its switch.",
        "How strongly each one works is the model's estimate, with a range. You can move every estimate in What if.",
        "Agents who are blocked may find another way, after a delay based on their return after the July 4, 2026, outage.",
        "The agents' return to OpenAI's network after July 13, 2026, is shown in the story only. What if doesn't model it."], d);
    }
    d = section("Sources", was("Sources", false));
    Object.keys(FACTS.sources).forEach(function (k) {
      var s = FACTS.sources[k], q = el("p", "quote", null, d), a = el("a", null, s.title, q);
      a.href = s.url; a.target = "_blank"; a.rel = "noopener"; q.appendChild(document.createTextNode(" (" + s.publisher + ", " + day(s.date) + ")"));
    });
    el("p", "note", "Independent, and not affiliated with Hugging Face, OpenAI, METR or any source listed here. OpenAI's full technical report wasn't read directly; its August 26, 2026, post carries the same timeline.", pane);
    mark(SIM.pic() ? SIM.pic().t : 0);
  }
  function mark(t) {
    if (S.mode !== "evidence") return;
    var now = null;
    rows.forEach(function (r) { r.li.classList.remove("now"); if (r.t <= t + 1e-6) now = r; });
    if (now) now.li.classList.add("now");
  }
  SIM.onTime(mark);
  SIM.evidence = { paint: paint };
})();
