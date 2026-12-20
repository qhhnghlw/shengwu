// 心脏课件：老师按键推进（→ / 空格 / 翻页笔下一页；← / 翻页笔上一页），每步 提问 → 演示 → 结论
(function () {
  const L = window.LESSON;
  const $ = (id) => document.getElementById(id);
  const app = $("app");
  // 教具（D473）：教具页先写 window.BLOCK = {no, name, from, to}，只走这一段；老页面没有它，照旧
  const BLK = window.BLOCK || null;
  const LO = BLK ? BLK.from : 0, HI = BLK ? BLK.to : L.steps.length - 1;
  const state = { step: LO, phase: 0, sub: 0, preview: false, recs: new Set(), vertical: new URLSearchParams(location.search).get("vertical") === "1" };

  // 按窗口等比缩放（横屏 1920×1080，竖屏录制模式 1080×1920）
  function fit() {
    app.classList.toggle("vertical", state.vertical);
    const W = state.vertical ? 1080 : 1920;
    const H = state.vertical ? 1920 : 1080;
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    app.style.transform = `translate(${(window.innerWidth - W * s) / 2}px, ${(window.innerHeight - H * s) / 2}px) scale(${s})`;
    if ($("vertBtn")) $("vertBtn").className = state.vertical ? "on" : "";
  }
  window.addEventListener("resize", fit);
  fit();

  // 步骤条
  const stepsEl = $("steps");
  L.steps.forEach((st, i) => {
    const b = document.createElement("button");
    b.innerHTML = `<b>${st.exam ? "考" : st.quiz ? "✓" : i + 1}</b>${st.tab}`;
    b.onclick = () => go(i, 0);
    if (i < LO || i > HI) b.style.display = "none";
    stepsEl.appendChild(b);
  });

  function img(src, cls) {
    return src ? `<img src="${encodeURI(src)}?v=20261218b" alt="" class="${cls || ""}">` : "";
  }

  // 心脏图上的位置：Blender 算好的比例坐标（画面/位置.js），换成 700×1000 的画布坐标
  const P = window.HEART_POS || {};
  const at = (k) => {   // "右心房@0,-60" 表示在右心房的位置上再挪一点
    const [name, off] = k.split("@");
    const p = P[name] || [0.5, 0.5];
    const [dx, dy] = off ? off.split(",").map(Number) : [0, 0];
    return [p[0] * 700 + dx, p[1] * 1000 + dy];
  };
  // 荧光高亮瓣膜层（同步 D448 视频规范：700×1000 坐标，绿=朝下开 / 金=顶上关死或挡住 / 红=关不严翻卷裂开）
  function valveHighlightSvg(mode, pulse) {
    const valves = [
      { lx: 168, ly: 550, rx: 291, ry: 550 }, // 三尖瓣
      { lx: 375, ly: 541, rx: 489, ry: 541 }, // 二尖瓣
    ];
    const pal =
      mode === "open"
        ? { stroke: "#22ff99", fill: "rgba(34,255,153,0.42)", ring: "rgba(34,255,153,0.28)" }
        : mode === "leak"
          ? { stroke: "#ff3b30", fill: "rgba(255,59,48,0.46)", ring: "rgba(255,59,48,0.34)" }
          : { stroke: "#ffd84d", fill: "rgba(255,216,77,0.48)", ring: "rgba(255,216,77,0.30)" };
    const angleDeg = mode === "open" ? 66 : mode === "leak" ? -54 : mode === "block" && pulse ? -22 : -10;
    const rad = (angleDeg * Math.PI) / 180;
    const body = valves
      .map((v) => {
        const mx = (v.lx + v.rx) / 2, my = (v.ly + v.ry) / 2;
        const leafLen = ((v.rx - v.lx) / 2) * 0.96;
        const lTipX = v.lx + Math.cos(rad) * leafLen, lTipY = v.ly + Math.sin(rad) * leafLen;
        const rTipX = v.rx - Math.cos(rad) * leafLen, rTipY = v.ry + Math.sin(rad) * leafLen;
        const thick = 11;
        const nx = -Math.sin(rad) * thick, ny = Math.cos(rad) * thick;
        const lPoly = `${v.lx},${v.ly} ${lTipX.toFixed(1)},${lTipY.toFixed(1)} ${(lTipX + nx).toFixed(1)},${(lTipY + ny).toFixed(1)} ${(v.lx + nx * 0.6).toFixed(1)},${(v.ly + ny * 0.6).toFixed(1)}`;
        const rPoly = `${v.rx},${v.ry} ${rTipX.toFixed(1)},${rTipY.toFixed(1)} ${(rTipX - nx).toFixed(1)},${(rTipY + ny).toFixed(1)} ${(v.rx - nx * 0.6).toFixed(1)},${(v.ry + ny * 0.6).toFixed(1)}`;
        const openFan = mode === "open" ? `<path d="M${v.lx},${v.ly} L${lTipX.toFixed(1)},${lTipY.toFixed(1)} L${rTipX.toFixed(1)},${rTipY.toFixed(1)} L${v.rx},${v.ry} Z" fill="${pal.ring}" />` : "";
        const leakGap =
          mode === "leak"
            ? `<rect x="${(lTipX + 3).toFixed(1)}" y="${(Math.min(lTipY, my) - 8).toFixed(1)}" width="${Math.max(12, rTipX - lTipX - 6).toFixed(1)}" height="${(Math.abs(my - lTipY) + 22).toFixed(1)}" rx="8" fill="rgba(255,59,48,0.36)" stroke="#ff6b60" stroke-width="2.5" stroke-dasharray="6 4"/>`
            : "";
        const shutLine =
          mode === "shut"
            ? `<line x1="${v.lx - 8}" y1="${my - 8}" x2="${v.rx + 8}" y2="${my - 8}" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><circle cx="${mx}" cy="${my - 8}" r="12" fill="rgba(255,255,255,0.72)"/>`
            : "";
        const shieldArc =
          mode === "block" && pulse
            ? `<path d="M${v.lx + 6},${my + 8} Q${mx},${my - 26} ${v.rx - 6},${my + 8}" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>`
            : "";
        return `${openFan}${leakGap}<polygon points="${lPoly}" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="5.5" stroke-linejoin="round"/><polygon points="${rPoly}" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="5.5" stroke-linejoin="round"/><circle cx="${v.lx}" cy="${v.ly}" r="5.5" fill="#fff" stroke="${pal.stroke}" stroke-width="2.5"/><circle cx="${v.rx}" cy="${v.ry}" r="5.5" fill="#fff" stroke="${pal.stroke}" stroke-width="2.5"/>${shutLine}${shieldArc}`;
      })
      .join("");
    return `<svg class="ov valve-hl" viewBox="0 0 700 1000" style="z-index:5;pointer-events:none"><defs><filter id="vGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#vGlow)">${body}</g></svg>`;
  }

  // 血流：静脉血蓝、动脉血红，线上的短段一直往前走；正在收缩的腔发光一缩一缩
  function flowSvg(f) {
    const col = { 静: "#3b6fd8", 动: "#e0342a" };
    const dur = (2.2 / (f.speed || 1)).toFixed(2);
    const glow = (f.squeeze || []).map((k) => { const [x, y] = at(k); return `<circle class="sq" cx="${x}" cy="${y}" r="85"/>`; }).join("");
    const paths = f.paths.map(([kind, keys]) => {
      const pts = keys.map(at);
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const [px, py] = pts[i - 1], [x, y] = pts[i];
        d += ` Q${px},${py} ${(px + x) / 2},${(py + y) / 2}`;
        if (i === pts.length - 1) d += ` T${x},${y}`;
      }
      return `<path d="${d}" class="flow-bg" stroke="${col[kind]}"/><path d="${d}" class="flow" stroke="${col[kind]}" style="animation-duration:${dur}s" marker-end="url(#ah-${kind})"/>`;
    }).join("");
    const marks = Object.entries(col).map(([k, c]) => `<marker id="ah-${k}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0L10,5L0,10z" fill="${c}"/></marker>`).join("");
    return `<svg class="ov" viewBox="0 0 700 1000"><defs><radialGradient id="gl"><stop offset="0" stop-color="#ffd36b" stop-opacity=".95"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>${marks}</defs>${glow}${paths}</svg>` +
      (f.squeeze || []).map((k) => { const [x, y] = at(k); return `<span class="sqlab" style="left:${x / 7}%;top:${y / 10 - 6}%">收缩</span>`; }).join("");
  }
  // 标签：[位置名, 文字, 往左右挪的像素, 往上下挪的像素]，挪开时画一根引线指回原位
  function tags(list) {
    return list.map(([k, t, dx, dy]) => {
      const [x, y] = at(k);
      const tx = x + (dx || 0), ty = y + (dy || 0);
      return `<svg class="ov"><line x1="${(x / 7).toFixed(2)}%" y1="${(y / 10).toFixed(2)}%" x2="${(tx / 7).toFixed(2)}%" y2="${(ty / 10).toFixed(2)}%"/></svg><span class="lab" style="left:${tx / 7}%;top:${ty / 10}%">${t}</span>`;
    }).join("");
  }

  // 第 7 步互动：拖血滴往心房推。瓣膜关着时推到瓣膜就被挡住、松手弹回心室；
  // 打开“假设瓣膜关不严”后能漏过去，心房里出现“倒流了”
  function setupPush(sides) {
    const fig = document.querySelector("#pic .fig");
    if (!fig) return;
    let leak = false;
    const col = { 静: "#3b6fd8", 动: "#e0342a" };
    const ctl = document.createElement("div");
    ctl.className = "pushctl";
    ctl.innerHTML = `<button data-a="go">推一下 →</button><button data-a="leak">假设瓣膜关不严</button><button data-a="zoom">放大看瓣膜</button>`;
    $("stage").appendChild(ctl);
    let zoomed = false;
    function setValveOverlay(mode, pulse) {
      fig.querySelectorAll(".valve-hl").forEach((n) => n.remove());
      fig.insertAdjacentHTML("beforeend", valveHighlightSvg(mode, pulse));
    }
    setValveOverlay("block", false);
    const drops = sides.map(([kind, from, valve, to]) => {
      const A = at(from), V_ = at(valve), B = at(to);
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const tv = ((V_[0] - A[0]) * (B[0] - A[0]) + (V_[1] - A[1]) * (B[1] - A[1])) / (len * len);   // 瓣膜在这条路上的位置
      const el = document.createElement("div");
      el.className = "drop";
      el.style.background = col[kind];
      const stop = document.createElement("span");
      stop.className = "stopmark";
      stop.style.left = V_[0] / 7 + "%"; stop.style.top = V_[1] / 10 + "%";
      const back = document.createElement("span");
      back.className = "leakmark";
      back.style.left = B[0] / 7 + "%"; back.style.top = (B[1] - 60) / 10 + "%";
      back.textContent = "倒流回心房";
      fig.append(stop, back, el);
      const d = { el, stop, back, t: 0, A, B, tv, max() { return leak ? 1 : tv - 0.06; } };
      d.set = (t, anim) => {
        d.t = Math.max(0, Math.min(d.max(), t));
        el.style.transition = anim ? "left .5s cubic-bezier(.3,1.6,.5,1), top .5s cubic-bezier(.3,1.6,.5,1)" : "none";
        el.style.left = (A[0] + (B[0] - A[0]) * d.t) / 7 + "%";
        el.style.top = (A[1] + (B[1] - A[1]) * d.t) / 10 + "%";
        const hit = !leak && t >= tv - 0.06;
        if (hit && !d.hit) {
          flash(d.stop, "挡住了");   // 刚撞上那一下才闪，同时瓣膜真顶鼓+亮金护盾弧
          setValveOverlay("block", true);
          const picImg = fig.querySelector("img");
          if (picImg && !leak) {
            picImg.src = encodeURI("画面/动效/push_04.png");
            setTimeout(() => {
              if (!leak) {
                picImg.src = encodeURI("画面/动效/push_00.png");
                setValveOverlay("block", false);
              }
            }, 650);
          }
        }
        d.hit = hit;
        if (leak && d.t > tv + 0.1) d.back.classList.add("on");
      };
      d.reset = () => { d.back.classList.remove("on"); d.set(0, true); };
      // 拖动：只看沿路方向的分量
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const r = fig.getBoundingClientRect();
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
          if (!leak) setTimeout(d.reset, 250);
        };
        const move = (ev) => {
          if (ev.buttons === 0) return up();   // 松手的消息丢了也不再跟着鼠标走
          const x = (ev.clientX - r.left) / r.width * 700, y = (ev.clientY - r.top) / r.height * 1000;
          d.set(((x - A[0]) * (B[0] - A[0]) + (y - A[1]) * (B[1] - A[1])) / (len * len), false);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
      });
      d.set(0, false);
      return d;
    });
    function flash(node, text) {
      node.textContent = text;
      node.classList.remove("on"); void node.offsetWidth; node.classList.add("on");
    }
    ctl.onclick = (e) => {
      const a = e.target.dataset.a;
      if (a === "go") drops.forEach((d, i) => setTimeout(() => { d.set(1, true); if (!leak) setTimeout(d.reset, 900); }, i * 350));
      if (a === "leak") {
        leak = !leak;
        e.target.classList.toggle("on", leak);
        e.target.textContent = leak ? "恢复：瓣膜关严" : "假设瓣膜关不严";
        fig.classList.toggle("leaky", leak);
        const picImg = fig.querySelector("img");
        if (picImg) picImg.src = encodeURI(leak ? "画面/动效/leak_04.png" : "画面/动效/push_00.png");
        setValveOverlay(leak ? "leak" : "block", false);
        drops.forEach((d) => d.reset());
      }
      if (a === "zoom") {
        zoomed = !zoomed;
        e.target.classList.toggle("on", zoomed);
        e.target.textContent = zoomed ? "恢复全景" : "放大看瓣膜";
        fig.style.transition = "transform 0.35s ease";
        fig.style.transformOrigin = "47% 55%";
        fig.style.transform = zoomed ? "scale(1.85)" : "scale(1)";
      }
    };
  }

  // 第 1 步：整颗心转一圈。自己慢慢转；按住左右拖就跟着手转，松手后接着自己转
  let spinTimer = null;
  function setupSpin(sp, live) {
    clearInterval(spinTimer);
    const srcs = Array.from({ length: sp.n }, (_, i) => encodeURI(`${sp.dir}${String(i).padStart(2, "0")}.webp`));
    srcs.forEach((u) => { const im = new Image(); im.src = u; });   // 先全部载入，拖起来不闪
    const pic = $("pic");
    pic.innerHTML = `<div class="fig spin"><img src="${srcs[0]}" alt=""></div>`;
    if (!live) { pic.classList.add("dim"); return; }
    const fig = pic.querySelector(".fig"), im = fig.querySelector("img");
    let k = 0, dragging = false;
    const show = (i) => { k = ((i % sp.n) + sp.n) % sp.n; im.src = srcs[k]; };
    spinTimer = setInterval(() => { if (!dragging) show(k + 1); }, 140);
    fig.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      dragging = true;
      const x0 = e.clientX, k0 = k, w = fig.getBoundingClientRect().width;
      const move = (ev) => {
        if (ev.buttons === 0) return up();
        show(k0 - Math.round((ev.clientX - x0) / w * sp.n));   // 拖过一个心脏宽度转一整圈
      };
      const up = () => { dragging = false; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    const tip = document.createElement("span");
    tip.className = "spintip";
    tip.textContent = "← 按住左右拖，转着看 →";
    fig.appendChild(tip);
  }

  // 第 8 步：拖心跳快慢。收缩发光的节奏、血流走的速度一起按比例变
  function setupRate() {
    const box = document.createElement("div");
    box.className = "pushctl ratebox";
    box.innerHTML = `<div class="ratelab"><span>安静</span><b>心跳</b><span>跳绳后</span></div><input type="range" min="1" max="2.4" step="0.01" value="1">`;
    $("stage").appendChild(box);
    const inp = box.querySelector("input");
    const apply = () => {
      const v = Number(inp.value);
      document.querySelectorAll("#pic .flow").forEach((p) => { p.style.animationDuration = (2.2 / v).toFixed(2) + "s"; });
      document.querySelectorAll("#pic .sq").forEach((c) => { c.style.animationDuration = (1.1 / v).toFixed(2) + "s"; });
    };
    inp.addEventListener("input", apply);
    inp.addEventListener("keydown", (e) => e.stopPropagation());   // 滑块上按方向键只拖滑块，不翻页
    apply();
  }

  function render() {
    const st = L.steps[state.step];
    clearInterval(spinTimer);
    [...stepsEl.children].forEach((b, i) => { b.className = i === state.step ? "cur" : i < state.step ? "done" : ""; });
    $("phase").textContent = `${st.exam ? "考" : st.quiz ? "自测" : "第 " + (state.step + 1) + " 步"} · ${st.phase}`;
    const stage = $("stage");
    stage.querySelectorAll(".paper,.exampic,.quiz,.bars,.pushctl").forEach((n) => n.remove());
    $("q").innerHTML = "";
    $("hint").textContent = "";
    $("pic").innerHTML = "";
    $("pic").className = "pic";
    $("todo").hidden = true;
    $("note").textContent = "";

    if (st.exam) return renderExam(st);
    if (st.quiz) return renderQuiz(st);

    $("q").innerHTML = st.q;
    $("hint").textContent = st.hint || "";
    if (st.pic) {
      const show = state.phase >= 1;
      const vMode = st.tab === "心房收缩" ? "open" : st.tab === "心室收缩" ? "shut" : null;
      $("pic").innerHTML = `<div class="fig">${img(st.pic)}${show && vMode ? valveHighlightSvg(vMode, false) : ""}${show && st.flow ? flowSvg(st.flow) : ""}${show ? tags(st.labels || (st.flow && st.flow.tags) || []) : ""}</div>` +
        (show && st.inset ? `<figure class="inset">${img(st.inset[0])}<figcaption>${st.inset[1]}</figcaption></figure>` : "");
      if (state.phase === 0) $("pic").classList.add("dim");
      if (show && vMode) {
        const zbtn = document.createElement("div");
        zbtn.className = "pushctl";
        zbtn.innerHTML = `<button data-a="zoom">放大看瓣膜</button>`;
        let z = false;
        zbtn.onclick = (ev) => {
          if (ev.target.dataset.a !== "zoom") return;
          z = !z;
          ev.target.classList.toggle("on", z);
          ev.target.textContent = z ? "恢复全景" : "放大看瓣膜";
          const f = document.querySelector("#pic .fig");
          if (f) { f.style.transition = "transform 0.35s ease"; f.style.transformOrigin = "47% 55%"; f.style.transform = z ? "scale(1.85)" : "scale(1)"; }
        };
        stage.appendChild(zbtn);
      }
    }
    if (st.todo && state.phase >= 1) {
      $("todo").hidden = false;
      $("todo").className = st.pic ? "todo small" : "todo";
      $("todo").textContent = st.todo;
    }
    if (st.bars && state.phase >= 1) {
      const d = document.createElement("div");
      d.className = "bars";
      d.innerHTML = st.bars.map(([t, w]) => `<div>${t}<i style="width:${state.phase >= 1 ? w : 0}%"></i></div>`).join("");
      stage.appendChild(d);
    }
    if (st.push && state.phase >= 1) setupPush(st.push);
    if (st.spin) setupSpin(st.spin, state.phase >= 1);
    if (st.rate && state.phase >= 1) setupRate();
    $("note").textContent = st.pic && /状态/.test(st.pic) ? "剖面为示意，比例按真人数据" : "";
    $("concl").className = "card concl" + (state.phase >= 2 ? "" : " hide");
    $("concl").innerHTML = st.concl + (st.src ? `<small>${st.src}</small>` : "");
    if (state.phase >= 2 && st.record) st.record.forEach((r) => state.recs.add(r));
    $("record").textContent = `记录 ${state.recs.size}/${L.records.length}`;
    $("record").title = L.records.map((r, i) => (state.recs.has(i) ? "已填 " : "未填 ") + r).join("\n");
    $("next").className = "next" + (state.phase === 2 ? " ghost" : "");
    $("next").textContent = ["学生回答后，继续 →", "出结论 →", state.step < L.steps.length - 1 ? "下一步 →" : "完"][state.phase];
    renderGuide(st);
  }

  function renderExam(st) {
    const it = st.items[state.sub];
    const stage = $("stage");
    $("q").innerHTML = `考试怎么考 <span style="font-size:26px;color:#8a7f76">第 ${state.sub + 1} / ${st.items.length} 题</span>`;
    const p = document.createElement("div");
    p.className = "paper" + (state.phase >= 1 ? " solved" : "");
    p.innerHTML = `<div class="src">${it.src}</div><div class="stem">${it.stem}</div><div class="trap">${it.trap}</div>`;
    stage.appendChild(p);
    const pic = document.createElement("div");
    pic.className = "exampic";
    if (it.pic && it.flow) {
      const on = state.phase >= 1;
      pic.innerHTML = `<div class="fig">${img(it.pic)}${on ? flowSvg(it.flow) + tags(it.flow.tags || []) : ""}</div>`;
    } else pic.innerHTML = it.pic ? img(it.pic) : `<div class="todo" style="width:80%">${it.todo || "画面待渲"}</div>`;
    stage.appendChild(pic);
    $("concl").className = "card concl";
    $("concl").innerHTML = st.concl;
    $("next").className = "next" + (state.phase >= 1 ? " ghost" : "");
    $("next").textContent = state.phase === 0 ? "看解法 →" : state.sub < st.items.length - 1 ? "下一题 →" : "去自测 →";
    renderGuide(st);
  }

  function renderQuiz(st) {
    const stage = $("stage");
    $("q").innerHTML = "自测：每题点一个答案";
    const box = document.createElement("div");
    box.className = "quiz";
    st.items.forEach((it, qi) => {
      const d = document.createElement("div");
      d.className = "qz";
      d.innerHTML = `<p>${qi + 1}. ${it.q}</p>`;
      it.opts.forEach((o, oi) => {
        const b = document.createElement("button");
        b.textContent = o;
        b.onclick = () => {
          b.className = oi === it.a ? "right" : "wrong";
          if (oi !== it.a && !d.querySelector(".back")) {
            const bk = document.createElement("button");
            bk.className = "back";
            bk.textContent = `回看第 ${it.back + 1} 步`;
            bk.onclick = () => go(it.back, 1);
            d.appendChild(bk);
          }
        };
        d.appendChild(b);
      });
      box.appendChild(d);
    });
    stage.appendChild(box);
    $("concl").className = "card concl";
    $("concl").innerHTML = st.concl;
    $("next").className = "next ghost";
    $("next").textContent = "完";
    renderGuide(st);
  }

  function renderGuide(st) {
    $("guide").hidden = !state.preview;
    $("guide").innerHTML = `<b>教师指引（学生看不到）</b>${st.guide || ""}`;
    $("modeBtn").textContent = state.preview ? "预览模式" : "上课模式";
    $("modeBtn").className = state.preview ? "" : "on";
  }

  function go(step, phase) {
    state.step = Math.max(0, Math.min(L.steps.length - 1, step));
    state.phase = phase;
    state.sub = 0;
    render();
  }
  function next() {
    const st = L.steps[state.step];
    if (st.exam) {
      if (state.phase === 0) { state.phase = 1; return render(); }
      if (state.sub < st.items.length - 1) { state.sub++; state.phase = 0; return render(); }
      return state.step < HI ? go(state.step + 1, 0) : undefined;
    }
    if (st.quiz) return;
    if (state.phase < 2) { state.phase++; return render(); }
    if (state.step < HI) go(state.step + 1, 0);
  }
  function prev() {
    const st = L.steps[state.step];
    if (st.exam && (state.phase > 0 || state.sub > 0)) {
      if (state.phase > 0) state.phase = 0; else { state.sub--; state.phase = 1; }
      return render();
    }
    if (state.phase > 0 && !st.quiz && !st.exam) { state.phase--; return render(); }
    if (state.step > LO) go(state.step - 1, L.steps[state.step - 1].exam || L.steps[state.step - 1].quiz ? 0 : 2);
  }
  $("next").onclick = next;
  document.addEventListener("keydown", (e) => {
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
    if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
    if (e.key === "f" || e.key === "F") { e.preventDefault(); $("fsBtn").click(); }
  });

  // 课堂计时（往上走，点一下暂停）
  let t0 = Date.now(), paused = 0, pauseAt = null;
  $("clock").onclick = () => {
    if (pauseAt) { paused += Date.now() - pauseAt; pauseAt = null; $("clock").classList.remove("run"); }
    else { pauseAt = Date.now(); $("clock").classList.add("run"); }
  };
  // 活动倒计时（点一下开始 2 分钟，再点停止）
  let timerEnd = null;
  $("timer").onclick = () => { timerEnd = timerEnd ? null : Date.now() + 120000; };
  const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  setInterval(() => {
    const el = (pauseAt || Date.now()) - t0 - paused;
    $("clock").textContent = "课堂 " + mmss(el).padStart(5, "0");
    const tb = $("timer");
    if (timerEnd) {
      const left = timerEnd - Date.now();
      tb.textContent = "活动 " + mmss(left);
      tb.className = "t " + (left <= 0 ? "alarm" : "run");
    } else { tb.textContent = "活动 2:00"; tb.className = "t"; }
  }, 250);

  $("modeBtn").onclick = () => { state.preview = !state.preview; render(); };
  $("guideBtn").onclick = () => { state.preview = true; render(); };
  if ($("vertBtn")) $("vertBtn").onclick = () => { state.vertical = !state.vertical; fit(); };
  $("fsBtn").onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); };

  if (BLK) {
    document.title = `教具 ${BLK.no} · ${BLK.name} · 输送血液的泵——心脏`;
    const t = document.querySelector(".top .title");
    if (t) t.insertAdjacentHTML("afterbegin", `<span style="background:#1f1b18;color:#ffd84d;border-radius:999px;padding:4px 14px;margin-right:12px;font-size:.8em">教具 ${BLK.no}</span>`);
  }
  window.__jj = { get cur() { return state.step - LO; }, go: (i) => go(LO + i, 0), n: HI - LO + 1, ready: () => true };
  render();
})();
