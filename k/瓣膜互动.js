
(function () {
  const ROUTES = {
    右: { kind: "静", start: "右心室@0,40", atrium: ["三尖瓣", "右心房@0,-60"], artery: ["肺动脉0", "肺动脉1", "肺动脉2"] },
    左: { kind: "动", start: "左心室@0,40", atrium: ["二尖瓣", "左心房@0,-60"], artery: ["主动脉0", "主动脉1", "主动脉2", "主动脉3", "主动脉4"], behind: [212, 445] },
  };
  const ROUNDS = [
    {
      q: "心室使劲一挤，血往<em>哪儿</em>走？", opts: ["倒回心房", "只进动脉", "两边都去"], real: 1,
      tips: { atrium: "按住我，往心房推", artery: "再往动脉推推看" }, self: "让心室自己挤 →", next: "要是瓣膜关不严呢？再猜 →",
      why: [
        "心房和心室之间有瓣膜。心室一挤，血正好把它顶上关住，倒不回去。",
        "血一顶，心房这边的瓣膜就关上，只剩动脉这条路。",
        "心房这边的瓣膜被血顶上关住了，走不通，只剩动脉这条路。",
        "心房这边的瓣膜被血顶上关住，只剩动脉这条路。",
      ],
      concl: "瓣膜<mark>只能朝一个方向开</mark>：血从心房来，它打开；血想倒回去，它就关上，<mark>防止血液倒流</mark>。",
    },
    {
      q: "假设瓣膜<em>关不严</em>，心室再一挤，血往哪儿走？", opts: ["照样只进动脉", "全漏回心房", "一部分漏回心房"], real: 2,
      tips: { atrium: "再往心房推推看" }, self: "让心室自己挤 →", next: "从头再来一遍",
      why: [
        "瓣膜合不拢，中间留着缝，血会顺着缝漏回去一部分。",
        "动脉那条路还开着，血照样往前走，漏回去的只是一部分。",
        "瓣膜合不拢，中间留着缝；动脉那条路也开着，所以两边都有。",
        "瓣膜合不拢，中间留着缝；动脉那条路也开着，所以只漏回去一部分。",
      ],
      concl: "瓣膜关不严，每挤一下都有<mark>一部分血倒流回心房</mark>，这一下往前送的血就少了。<small>想一想：心脏要送出同样多的血，会不会更累？</small>",
    },
  ];
  const GAP = 34;
  const GLIDE = 300;
  const SPEED = 900;
  function line(pts) {
    const out = [];
    let s = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(len / 3));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push({ x: ax + (bx - ax) * k / n, y: ay + (by - ay) * k / n, s: s + len * k / n });
      s += len;
    }
    return out;
  }
  function makeSide(r, at) {
    const V = at(r.start), atrium = line([V, ...r.atrium.map(at)]), artery = line([V, ...r.artery.map(at)]);
    const v = at(r.atrium[0]);
    return { kind: r.kind, behind: r.behind, atrium, artery, valve: v, valveS: Math.hypot(v[0] - V[0], v[1] - V[1]) };
  }
  const endS = (pts) => pts[pts.length - 1].s;
  function posAt(pts, s) {
    if (s <= 0) return pts[0];
    for (let i = 1; i < pts.length; i++) if (pts[i].s >= s) return pts[i];
    return pts[pts.length - 1];
  }
  const hiddenAt = (side, path, p) => !!side.behind && path === "artery" && p.y > side.behind[0] && p.y < side.behind[1];
  function aim(side, cur, x, y, lean) {
    let best = null;
    for (const branch of ["atrium", "artery"]) for (const p of side[branch]) {
      const d = Math.hypot(p.x - x, p.y - y) - (branch === cur ? 12 : 0) - (lean && branch === "artery" ? 90 : 0);
      if (!best || d < best.d) best = { branch, s: p.s, d };
    }
    return best;
  }
  const limitOf = (side, branch, leak) => branch === "atrium" && !leak ? side.valveS - GAP : endS(side[branch]);
  function step(side, drop, goal, leak, dt, speed) {
    let left = (speed || SPEED) * dt;
    if (drop.branch !== goal.branch) {
      const back = Math.min(left, drop.s);
      drop.s -= back; left -= back;
      if (drop.s > 0) return;
      drop.branch = goal.branch;
    }
    const to = Math.max(0, Math.min(limitOf(side, drop.branch, leak), goal.s)), d = to - drop.s;
    drop.s += Math.sign(d) * Math.min(Math.abs(d), left);
  }
  const BEAT = 3.2, DOTS = 6;
  function beat(t, leak) {
    t = ((t % BEAT) + BEAT) % BEAT;
    const squeeze = Math.max(0, Math.min(1, (t - 1.2) / 0.4)), filling = t < 1.2, dots = [];
    for (let i = 0; i < DOTS; i++) {
      if (filling) {
        const u = (t - i * 0.09) / 0.7;
        dots.push(u <= 0 ? null : { path: "atrium", f: 1 - Math.min(1, u) });
      } else {
        const u = (t - 1.35 - i * 0.12) / 0.85, back = leak && i % 3 === 2;
        dots.push(u >= 1 && !back ? null : { path: back ? "atrium" : "artery", f: Math.max(0, Math.min(1, u)) });
      }
    }
    return { frame: Math.round(squeeze * 9), filling, valve: filling ? "open" : leak ? "leak" : "shut", dots };
  }
  function mount(o) {
    const COL = { 静: "#3b6fd8", 动: "#e0342a" };
    const sides = Object.values(ROUTES).map((r) => makeSide(r, o.at)), S = sides[0];
    const el = (cls, parent, html) => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; if (parent) parent.appendChild(d); return d; };
    const im = o.fig.querySelector("img");
    const VENT = Array.from({ length: 10 }, (_, i) => encodeURI(`画面/动效/vent_0${i}.webp`));
    const PIC = { still: encodeURI("画面/动效/push_00.png"), hit: encodeURI("画面/动效/push_04.png"), leak: encodeURI("画面/动效/leak_04.png") };
    [...VENT, ...Object.values(PIC)].forEach((u) => { const i = new Image(); i.src = u; });
    const show = (u) => { if (show.u !== u) { show.u = u; im.src = u; } };
    el("vgtags", o.fig, o.tags([["右心房", "右心房", -70, -30], ["右心室", "右心室", -110, 60], ["左心房", "左心房", 60, -40], ["左心室", "左心室", 60, 40], ["肺动脉2", "肺动脉", 0, -40], ["主动脉3", "主动脉", 100, -50]]));
    const valveEl = el("vgvalve", o.fig);
    const valve = (mode, pulse) => { const k = mode + !!pulse; if (valve.k !== k) { valve.k = k; valveEl.innerHTML = o.valveSvg(mode, pulse); } };
    const dots = sides.map((s) => Array.from({ length: DOTS }, () => { const d = el("vgdot", o.fig); d.style.background = COL[s.kind]; return d; }));
    const way = el("vgway", o.fig, `<svg class="ov" viewBox="0 0 700 1000"><defs><marker id="vgah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0,0L10,5L0,10z" fill="#ffd84d"/></marker></defs><path d="M${S.artery.map((q) => q.x.toFixed(1) + "," + q.y.toFixed(1)).join("L")}" fill="none" stroke="#ffd84d" stroke-width="7" stroke-dasharray="4 18" stroke-linecap="round" marker-end="url(#vgah)"/></svg>`);
    const drop = el("drop vgdrop", o.fig), tip = el("vgtip", o.fig), flash = el("stopmark", o.fig);
    drop.style.background = COL[S.kind];
    flash.style.left = S.valve[0] / 7 + "%"; flash.style.top = (S.valve[1] - 49) / 10 + "%";
    const put = (n, p) => { n.style.left = p.x / 7 + "%"; n.style.top = p.y / 10 + "%"; };
    const box = el("vg", o.side), guessEl = el("card vgguess", box), traceEl = el("vgtrace", box), whyEl = el("card vgwhy", box), conclEl = el("card concl", box), srcBtn = document.createElement("button");
    srcBtn.className = "vgsrc"; srcBtn.textContent = "讲的什么 · 依据和简化";
    box.appendChild(srcBtn);
    const src = el("vgpanel", o.side, `<div class="vgbody">${SRC}</div>`);
    src.hidden = true;
    srcBtn.onclick = () => { src.hidden = false; };
    const close = document.createElement("button");
    close.className = "vgclose"; close.textContent = "收起";
    close.onclick = () => { src.hidden = true; };
    const bar = el("vgbar", null, "<b>讲的什么 · 依据和简化</b>");
    bar.appendChild(close);
    src.insertBefore(bar, src.firstChild);
    const legend = el("vglegend", o.stage, '<span><i style="background:#ff4b40"></i>动脉血</span><span><i style="background:#4b8bff"></i>静脉血（画成蓝色，实为暗红）</span>');
    const ctl = el("pushctl", o.stage);
    if (o.focus) ctl.appendChild(o.focus);
    let round, stage, guess, st, goal, held, off, tried, auto, hitT, clock, raf = 0, last = 0, dead = false;
    function start(r) {
      round = r; stage = "guess"; guess = -1; st = { branch: "atrium", s: 0 }; goal = { branch: "atrium", s: 0 };
      held = false; off = null; tried = { atrium: false, artery: false }; auto = null; hitT = 0; clock = 0;
      show(r ? PIC.leak : PIC.still); valve(r ? "leak" : "block", false);
      draw();
    }
    const leak = () => round === 1;
    const R = () => ROUNDS[round];
    function pick(i) { if (stage === "guess") { guess = i; draw(); } }
    function draw() {
      const seen = stage === "seen";
      o.stage.querySelector(".q").innerHTML = R().q;
      o.stage.querySelector(".hint").textContent = seen ? "看两边：血从心房下来，心室一挤，往哪儿走" : "先猜，再按住蓝色的血推一推";
      box.classList[seen ? "add" : "remove"]("seen");
      const row = (t, on, no) => `<div class="${on ? "on" : ""}"><span>${t}</span><b>${on ? no : "还没试"}</b></div>`;
      traceEl.innerHTML = `<h4>血走得通吗</h4>` + row("往心房", tried.atrium, leak() ? "漏过去了" : "瓣膜挡住") + row("往动脉", tried.artery || (seen && leak()), "走得通");
      if (!seen) {
        guessEl.innerHTML = `<div class="k">${stage === "guess" ? "先猜一猜（也可以不猜，直接推）" : "猜的先放着，推一推看"}</div>`;
        R().opts.forEach((t, i) => {
          const b = document.createElement("button");
          b.textContent = t; b.className = guess === i ? "on" : ""; b.disabled = stage !== "guess";
          b.onclick = () => pick(i);
          guessEl.appendChild(b);
        });
      } else guessEl.innerHTML = `<div class="vs"><span>你猜的<b>${guess < 0 ? "没猜" : R().opts[guess]}</b></span><span class="real">实际<b>${R().opts[R().real]}</b></span></div>`;
      whyEl.hidden = !seen; conclEl.hidden = !seen;
      whyEl.textContent = seen ? R().why[guess < 0 ? 3 : guess] : "";
      conclEl.innerHTML = seen ? R().concl : "";
      const busy = !!auto || stage === "wait";
      o.next.textContent = seen ? R().next : busy ? "心室在挤，看血往哪走…" : R().self;
      o.next.className = "next" + (seen && round === 1 ? " ghost" : "") + (busy ? " busy" : "");
    }
    function hit() {
      hitT = 0.65;
      flash.textContent = "瓣膜关上，过不去";
      flash.classList.remove("on"); void flash.offsetWidth; flash.classList.add("on");
    }
    function reached(branch) {
      if (tried[branch]) return;
      tried[branch] = true;
      if (branch === "atrium" && !leak()) hit();
      const all = leak() ? tried.atrium : tried.atrium && tried.artery;
      if (all) {
        held = false; auto = null; stage = "wait"; clock = 0;
      }
      draw();
    }
    function tick(now) {
      if (dead) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      frame(dt);
    }
    function frame(dt) {
      clock += dt;
      const seen = stage === "seen";
      if (stage === "wait" && clock > 1) { stage = "seen"; clock = 0; draw(); if (o.onSeen) o.onSeen(); return; }
      if (!seen && stage !== "wait") {
        let glide = false;
        if (auto) {
          goal = { branch: auto[0], s: 1e4 };
          if (tried[auto[0]] && (auto.hold -= dt) <= 0) { auto.shift(); auto.hold = 1; if (!auto.length) { auto = null; draw(); } }
        } else if (!held && st.branch === "atrium" && !leak()) goal = { branch: st.branch, s: 0 };
        if (st.branch === "artery" && st.s > S.valveS + 40 && !tried.artery) { goal = { branch: "artery", s: 1e4 }; held = false; glide = true; }
        else if (leak() && st.branch === "atrium" && st.s > S.valveS + 20 && !tried.atrium) { goal = { branch: "atrium", s: 1e4 }; held = false; glide = true; }
        step(S, st, goal, leak(), dt, glide || auto ? GLIDE : 0);
        if (stage === "guess" && st.s > 12) { stage = "push"; draw(); }
        const lim = limitOf(S, st.branch, leak());
        const at = st.s >= lim - 1;
        if (at && st.branch === "atrium" && !leak() && tried.atrium && !st.hit && goal.s > lim) hit();
        if (at && goal.s >= lim) reached(st.branch);
        st.hit = at;
        if (stage === "push" && tried.artery && !tried.atrium && at && !auto) { if ((st.rest = (st.rest || 0) + dt) > 0.9) { st = { branch: "atrium", s: 0 }; goal = { branch: "atrium", s: 0 }; } }
      }
      if (hitT > 0) { hitT -= dt; }
      if (seen) {
        const b = beat(clock, leak());
        show(!b.filling && leak() ? PIC.leak : VENT[b.frame]);
        valve(b.valve, false);
        sides.forEach((s, k) => b.dots.forEach((d, i) => {
          const n = dots[k][i];
          n.style.display = d ? "block" : "none";
          if (!d) return;
          const p = posAt(s[d.path], d.f * endS(s[d.path]));
          if (hiddenAt(s, d.path, p)) { n.style.display = "none"; return; }
          const sp = (i - (DOTS - 1) / 2) * 7;
          put(n, { x: p.x + sp, y: p.y + (i % 2 ? 9 : -9) });
        }));
      } else {
        dots.forEach((l) => l.forEach((n) => { n.style.display = "none"; }));
        if (!leak()) { show(hitT > 0 ? PIC.hit : PIC.still); valve("block", hitT > 0); }
      }
      const p = posAt(S[st.branch], st.s);
      put(drop, p);
      drop.style.display = seen ? "none" : "block";
      const ask = !seen && stage !== "wait" && !held && !auto && st.s < 60;
      way.style.display = !seen && stage !== "wait" && tried.atrium && !tried.artery && !leak() ? "block" : "none";
      tip.style.display = ask ? "block" : "none";
      if (ask) { put(tip, p); tip.textContent = tried.atrium && R().tips.artery ? R().tips.artery : tried.artery ? "再往心房推推看" : R().tips.atrium; }
    }
    const xy = (e) => { const r = o.fig.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 700, (e.clientY - r.top) / r.height * 1000]; };
    function down(e) {
      if (stage === "seen" || stage === "wait") return;
      const [x, y] = xy(e), p = posAt(S[st.branch], st.s);
      if (e.target !== tip && Math.hypot(p.x - x, p.y - y) > 90) return;
      e.preventDefault();
      held = true; auto = null; off = { x0: x, y0: y, dx: p.x - x, dy: p.y - y, lean: tried.atrium && !leak() };
      goal = { branch: st.branch, s: st.s };
    }
    function move(e) {
      if (!held) return;
      if (e.pointerType === "mouse" && e.buttons === 0) { held = false; return; }
      const [x, y] = xy(e), k = Math.max(0, 1 - Math.hypot(x - off.x0, y - off.y0) / 120);
      if (k === 0) off.dx = off.dy = 0;
      goal = aim(S, goal.branch, x + off.dx * k, y + off.dy * k, off.lean);
    }
    const up = () => { held = false; };
    o.fig.classList.add("vgfig");
    o.fig.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    start(0);
    raf = requestAnimationFrame(tick);
    return {
      next() {
        if (stage === "seen") return start(round ? 0 : 1);
        if (stage === "wait" || auto) return;
        held = false;
        if (tried.artery) st = { branch: "atrium", s: 0 };
        auto = leak() ? ["atrium"] : ["atrium", "artery"].filter((b) => !tried[b]);
        auto.hold = 1;
        draw();
      },
      prev() { start(stage === "guess" && round ? 0 : round); },
      dispose() {
        dead = true; cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
        box.remove(); src.remove(); ctl.remove(); legend.remove();
      },
      frame, pick, get s() { return { round, stage, guess, tried, branch: st.branch, pos: st.s, tip: tip.textContent }; },
    };
  }
  const SRC = `
  <h3>这一块讲什么</h3>
  <p>心室收缩时，血为什么只往动脉走、不倒回心房：靠的是瓣膜。</p>
  <h3>查得到出处的</h3>
  <ul>
    <li>心房和心室之间有瓣膜；心室收缩时它关上，防止血倒回心房。</li>
    <li>右心室把血送进肺动脉，左心室把血送进主动脉。</li>
    <li>瓣膜不能正常工作时叫“关闭不全”等瓣膜病，有的天生就有，有的是后来得的。</li>
  </ul>
  <p>出处：OpenStax《Anatomy and Physiology 2e》19.1 Heart Anatomy（英文，网上免费看）<br><a href="https://openstax.org/books/anatomy-and-physiology-2e/pages/19-1-heart-anatomy" target="_blank" rel="noopener">openstax.org/books/anatomy-and-physiology-2e</a></p>
  <h3>为了看清，我们简化了的</h3>
  <ul>
    <li>静脉血画成蓝色，真实是暗红色。</li>
    <li>血画成一滴一滴的，真实的是满满一腔血一起走。</li>
    <li>瓣膜上发亮的颜色是我们加的，真实的瓣膜是白色半透明的薄片。</li>
    <li>主动脉从肺动脉后面绕上去，被挡住的那一段看不见血，不是血没了。</li>
    <li>动脉口也有瓣膜，这里没画它开合。</li>
    <li>漏回去多少、走得多快，都不是真实比例。</li>
  </ul>
  <p class="tail">“关不严”是假设，用来看清瓣膜的作用；看病听医生的。</p>`;
  window.HEART_VALVE = { mount, line, makeSide, posAt, aim, step, limitOf, endS, hiddenAt, beat, ROUTES, ROUNDS, BEAT };
})();
