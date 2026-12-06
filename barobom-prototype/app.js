(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const TOTAL = 9;
  const BARE = new URLSearchParams(location.search).has("bare"); // ?bare : 캡처/비교용 (전환기 숨김, 여백 0)
  if (BARE) document.documentElement.classList.add("bare");
  const stage = $("#stage");
  const screens = $$(".screen");
  const ROOM_NAMES = { living: "거실", bed: "침실", kitchen: "주방" };

  /* ───────── 1. Templates (shared top bar / panel / utility bar / plan) ───────── */
  $$("[data-tpl]").forEach((slot) => {
    const tpl = document.getElementById("tpl-" + slot.dataset.tpl);
    const node = tpl.content.firstElementChild.cloneNode(true);
    // carry slot data-* to the node
    for (const [k, v] of Object.entries(slot.dataset)) if (k !== "tpl") node.dataset[k] = v;
    if (slot.dataset.tpl === "plan" && !slot.dataset.hl) node.querySelector(".hl")?.remove();
    if (slot.classList.length) node.classList.add(...slot.classList);
    slot.replaceWith(node);
  });

  // mode toggle initial state (바라봄 screens carry data-mode="barabom")
  $$(".topbar[data-mode]").forEach((tb) => {
    $$('[data-seg="mode"] .seg-item', tb).forEach((b) => b.classList.toggle("is-on", b.dataset.val === tb.dataset.mode));
  });

  // panel initial state per screen (as in Figma)
  $$(".panel").forEach((panel) => {
    $$(`.seg-item`, panel).forEach((b) => b.classList.toggle("is-on", b.dataset.val === panel.dataset.view));
    setSwitch($('[data-ctrl="heat"] .switch', panel), panel.dataset.heat === "on");
    $$(".ctrl", panel).forEach(syncCtrl);
  });

  /* ───────── 2. Stage scaling ───────── */
  let current = 1;
  function fit() {
    const scr = screens[current - 1];
    const w = +scr.dataset.w, h = +scr.dataset.h;
    const W0 = window.innerWidth, H0 = window.innerHeight;
    const pad = BARE ? 0 : W0 < 700 ? 12 : 40;
    // 전환기가 스테이지를 가리지 않도록: 전환기(좁은 화면은 접힌 버튼만) 오른쪽 또는 아래 영역 중 더 크게 보이는 쪽에 배치
    let box = { x: pad, y: pad, w: W0 - pad * 2, h: H0 - pad * 2 };
    if (!BARE) {
      const swEl = $("#switcher");
      const r = (W0 < 900 ? $("#switcherToggle") : swEl).getBoundingClientRect();
      const right = { x: r.right + 16, y: pad, w: W0 - r.right - 16 - pad, h: H0 - pad * 2 };
      const below = { x: pad, y: r.bottom + 12, w: W0 - pad * 2, h: H0 - r.bottom - 12 - pad };
      const sc = (b) => Math.min(b.w / w, b.h / h);
      const full = sc(box);
      // 가운데 정렬만으로 겹치지 않으면 그대로 사용
      const fx = (W0 - w * full) / 2, fy = (H0 - h * full) / 2;
      if (fx < r.right + 8 && fy < r.bottom + 8) box = sc(right) >= sc(below) ? right : below;
    }
    const s = Math.min(box.w / w, box.h / h);
    stage.style.width = w + "px";
    stage.style.height = h + "px";
    stage.style.transform = `translate(${box.x + (box.w - w * s) / 2}px, ${box.y + (box.h - h * s) / 2}px) scale(${s})`;
  }
  window.addEventListener("resize", fit);

  /* ───────── 3. Routing (#s1..#s9) ───────── */
  function show(n) {
    n = Math.max(1, Math.min(TOTAL, n | 0 || 1));
    current = n;
    screens.forEach((s, i) => s.classList.toggle("is-active", i === n - 1));
    $$(".switcher a").forEach((a) => a.classList.toggle("is-on", +a.dataset.s === n));
    $("#switcherCur").textContent = `${n} / ${TOTAL}`;
    fit();
    bgVideo.sync();
  }

  /* ───────── 3-1. Background video (배경 / 기하학적 3D 유리 자리) ─────────
     영상 파일이 실제로 있을 때만(HEAD 확인) src를 붙임 → 없거나 실패하면 poster(첫 프레임)만 깔끔하게 보임.
     활성 화면의 영상만 재생, 나머지는 일시정지. prefers-reduced-motion 이면 재생하지 않고 poster 표시. */
  const bgVideo = (() => {
    const SRC = "assets/bg-video.mp4";
    const vids = $$(".bg-video");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let ready = false;
    vids.forEach((v) => { v.autoplay = false; v.muted = true; }); // 재생은 sync()가 결정
    function sync() {
      if (!ready) return;
      vids.forEach((v) => {
        const on = !reduce.matches && v.closest(".screen")?.classList.contains("is-active");
        if (on) v.play().catch(() => {});
        else if (!v.paused) { v.pause(); if (reduce.matches) v.load(); } // load() → 다시 poster 표시
      });
    }
    function enable() {
      vids.forEach((v) => {
        v.addEventListener("error", () => { v.removeAttribute("src"); v.load(); }, { once: true }); // 디코드 실패 → poster 유지
        v.src = SRC;
      });
      ready = true;
      sync();
    }
    // file:// 에서는 fetch 자체가 콘솔 오류를 내므로 확인하지 않고 poster만 사용
    if (/^https?:$/.test(location.protocol)) {
      fetch(SRC, { method: "HEAD", cache: "no-cache" })
        .then((r) => { if (r.ok && /video|octet-stream/.test(r.headers.get("content-type") || "video")) enable(); })
        .catch(() => {});
    }
    reduce.addEventListener?.("change", sync);
    return { sync };
  })();
  function go(n) {
    if (location.hash !== "#s" + n) location.hash = "s" + n;
    else show(n);
  }
  const fromHash = () => show(parseInt((location.hash.match(/^#s(\d)/) || [])[1], 10) || 1);
  window.addEventListener("hashchange", fromHash);

  /* ───────── 4. Keyboard nav ───────── */
  document.addEventListener("keydown", (e) => {
    if (e.target.closest?.('[role="slider"]') && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") go(current === TOTAL ? 1 : current + 1);
    else if (e.key === "ArrowLeft") go(current === 1 ? TOTAL : current - 1);
    else if (e.key === "Escape" && (current === 2 || current === 3 || current === 4)) go(1);
    else if (e.key === "Escape" && (current === 5 || current === 6)) go(4);
  });

  /* ───────── 5. Switcher collapse ───────── */
  const sw = $("#switcher");
  const swPref = localStorage.getItem("bb-switcher");
  // 기본: 좁은 화면(모바일)에서는 접힌 상태로 시작해 스테이지를 가리지 않음
  if (swPref === "0" || (swPref === null && window.innerWidth < 900)) sw.classList.add("is-collapsed");
  $("#switcherToggle").setAttribute("aria-expanded", String(!sw.classList.contains("is-collapsed")));
  $("#switcherToggle").addEventListener("click", () => {
    const c = sw.classList.toggle("is-collapsed");
    $("#switcherToggle").setAttribute("aria-expanded", String(!c));
    localStorage.setItem("bb-switcher", c ? "0" : "1");
    fit();
  });

  /* ───────── 6. Live clock (keeps design look; ?t=0941 freezes) ───────── */
  const frozen = new URLSearchParams(location.search).get("t");
  function tick() {
    let txt;
    if (frozen && /^\d{4}$/.test(frozen)) txt = frozen.slice(0, 2) + ":" + frozen.slice(2);
    else { const d = new Date(); txt = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
    $$("[data-clock]").forEach((c) => (c.textContent = txt));
  }
  tick();
  setInterval(tick, 10000);

  /* ───────── 7. Toast ───────── */
  function toast(scr, msg) {
    const t = $(".toast", scr);
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("is-show"), 1600);
  }

  /* ───────── 8. Controls ───────── */
  function setSwitch(btn, on) {
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-checked", String(on));
  }
  function syncCtrl(ctrl) {
    const sw = $(".switch", ctrl);
    ctrl.classList.toggle("is-off", !sw.classList.contains("is-on"));
  }

  // room selection shared by screens 2/3
  let room = "living";
  function setRoom(r) {
    room = r;
    ["#s2", "#s3"].forEach((id) => {
      const scr = $(id);
      $$(".room-chip", scr).forEach((c) => c.classList.toggle("is-on", c.dataset.room === r));
      $("[data-room-title]", scr).textContent = ROOM_NAMES[r];
      $(".space", scr).classList.toggle("no-hl", r !== "living");
    });
  }

  function setSlider(sl, v) {
    v = Math.round(Math.max(0, Math.min(100, v)));
    sl.style.setProperty("--v", v);
    sl.setAttribute("aria-valuenow", v);
    $("[data-bright]", sl.closest(".ctrl")).textContent = v;
  }

  document.addEventListener("click", (e) => {
    const scr = e.target.closest(".screen");
    if (!scr) return;
    const n = +scr.id.slice(1);

    const item = e.target.closest(".seg-item");
    if (item) {
      const seg = item.closest("[data-seg]");
      const val = item.dataset.val;
      if (seg.dataset.seg === "mode") {
        const home = seg.closest(".topbar").dataset.mode || "barobom";
        if (val !== home) {
          $$(".seg-item", seg).forEach((b) => b.classList.toggle("is-on", b === item));
          setTimeout(() => { go(val === "barabom" ? 4 : 1); $$(".seg-item", seg).forEach((b) => b.classList.toggle("is-on", b.dataset.val === home)); }, 220);
        }
        return;
      }
      if (seg.dataset.seg === "view") {
        if (n === 1) {
          $$(".seg-item", seg).forEach((b) => b.classList.toggle("is-on", b === item));
          scr.dataset.view = val;
        } else if (n === 2 && val === "plan") go(3);
        else if (n === 3 && val === "3d") go(2);
        return;
      }
    }

    const chip = e.target.closest(".room-chip");
    if (chip) {
      if (n === 1) { setRoom(chip.dataset.room); go(scr.dataset.view === "plan" ? 3 : 2); }
      else if (chip.classList.contains("is-on")) go(1);
      else setRoom(chip.dataset.room);
      return;
    }

    const sw = e.target.closest(".switch");
    if (sw) { setSwitch(sw, !sw.classList.contains("is-on")); syncCtrl(sw.closest(".ctrl")); return; }

    const step = e.target.closest(".step");
    if (step) {
      const el = $("[data-temp]", step.closest(".ctrl"));
      el.textContent = Math.max(18, Math.min(30, +el.textContent + +step.dataset.step));
      return;
    }

    const sel = e.target.closest(".sel");
    if (sel) { $$(".sel", sel.parentElement).forEach((b) => b.classList.toggle("is-on", b === sel)); return; }

    const bbRoom = e.target.closest(".bb-room");
    if (bbRoom) { setBbRoom(bbRoom.dataset.val); return; }

    const preset = e.target.closest(".bb-preset");
    if (preset) {
      const panel = preset.closest(".bb-panel");
      if (panel.dataset.kind === "light") bbSet(panel, +preset.dataset.preset, true);
      else bbMode(panel, preset.dataset.mode);
      return;
    }

    const back = e.target.closest("[data-go]");
    if (back) { go(+back.dataset.go); return; }

    const t = e.target.closest("[data-toast]");
    if (t) { toast(scr, t.dataset.toast); return; }

    const notice = e.target.closest(".notice");
    if (notice) toast(scr, notice.firstElementChild.textContent);
  });

  // slider drag (pointer) + keyboard
  $$(".slider").forEach((sl) => {
    const valAt = (x) => {
      const r = sl.getBoundingClientRect();
      return ((x - r.left) / r.width) * 100;
    };
    sl.addEventListener("pointerdown", (e) => {
      sl.setPointerCapture(e.pointerId);
      sl.classList.add("is-drag");
      setSlider(sl, valAt(e.clientX));
    });
    sl.addEventListener("pointermove", (e) => { if (sl.classList.contains("is-drag")) setSlider(sl, valAt(e.clientX)); });
    const end = () => sl.classList.remove("is-drag");
    sl.addEventListener("pointerup", end);
    sl.addEventListener("pointercancel", end);
    sl.addEventListener("keydown", (e) => {
      const v = +sl.getAttribute("aria-valuenow");
      if (e.key === "ArrowRight" || e.key === "ArrowUp") { setSlider(sl, v + 5); e.preventDefault(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") { setSlider(sl, v - 5); e.preventDefault(); }
    });
  });

  /* ───────── 9. 바라봄 조명 / 냉·난방 패널 (screens 5–6) ───────── */
  const BB = {
    room: "living",
    light: { living: 80, kitchen: 60, bed: 30 },
    temp: { living: { set: 27, now: 19, mode: "off", last: "heat" }, kitchen: { set: 24, now: 21, mode: "heat", last: "heat" }, bed: { set: 22, now: 18, mode: "off", last: "heat" } },
  };
  const T_MIN = 18, T_MAX = 28;
  const MODE_LABEL = { heat: "난방 설정 온도", cool: "냉방 설정 온도", off: "난방 설정 온도" };

  function bbRender(panel, anim) {
    const sl = $(".bb-slider", panel);
    const r = BB.room, name = ROOM_NAMES[r];
    sl.classList.toggle("is-anim", !!anim);
    if (panel.dataset.kind === "light") {
      const v = BB.light[r];
      sl.style.setProperty("--p", v / 100);
      sl.setAttribute("aria-valuenow", v);
      $("[data-bb-val]", panel).textContent = v;
      $("[data-bb-info]", panel).textContent = v === 0 ? `지금 ${name} 조명은 꺼져 있어요` : `지금 ${name} 밝기는 ${v}%예요`;
      panel.classList.toggle("is-off", v === 0);
      $$(".bb-preset", panel).forEach((b) => b.classList.toggle("is-on", +b.dataset.preset === v));
      $("[data-bb-bright]").textContent = BB.light.living;
    } else {
      const t = BB.temp[r];
      sl.style.setProperty("--p", (t.set - T_MIN) / (T_MAX - T_MIN));
      sl.setAttribute("aria-valuenow", t.set);
      $("[data-bb-val]", panel).textContent = t.set;
      $("[data-bb-label]", panel).textContent = MODE_LABEL[t.mode === "off" ? t.last : t.mode];
      $("[data-bb-info]", panel).textContent = `지금 ${r === "living" ? "방" : name}은 ${t.now}°C예요`;
      panel.classList.toggle("is-off", t.mode === "off");
      $$(".bb-preset", panel).forEach((b) => {
        b.classList.toggle("is-on", b.dataset.mode !== "off" && b.dataset.mode === t.mode);
        b.disabled = b.dataset.mode === "off" && t.mode === "off";
      });
    }
    if (anim) { clearTimeout(sl._a); sl._a = setTimeout(() => sl.classList.remove("is-anim"), 280); }
  }
  function bbSet(panel, v, anim) {
    if (panel.dataset.kind === "light") BB.light[BB.room] = Math.round(Math.max(0, Math.min(100, v)));
    else {
      const t = BB.temp[BB.room];
      t.set = Math.round(Math.max(T_MIN, Math.min(T_MAX, v)));
      if (t.mode === "off") t.mode = t.last; // 막대를 움직이면 켜짐
    }
    bbRender(panel, anim);
  }
  function bbMode(panel, mode) {
    const t = BB.temp[BB.room];
    if (mode !== "off") t.last = mode;
    t.mode = mode;
    bbRender(panel, true);
  }
  function setBbRoom(r) {
    BB.room = r;
    $$(".bb-panel").forEach((panel) => {
      $$(".bb-room", panel).forEach((b) => b.classList.toggle("is-on", b.dataset.val === r));
      bbRender(panel, true);
    });
  }
  $$(".bb-panel").forEach((panel) => {
    bbRender(panel);
    const sl = $(".bb-slider", panel);
    const light = panel.dataset.kind === "light";
    const valAt = (x) => {
      const rc = sl.getBoundingClientRect(), k = rc.width / sl.offsetWidth;
      const p = Math.max(0, Math.min(1, (x - rc.left - 32 * k) / (rc.width - 94 * k)));
      return light ? p * 100 : T_MIN + p * (T_MAX - T_MIN);
    };
    sl.addEventListener("pointerdown", (e) => {
      sl.setPointerCapture(e.pointerId);
      sl.classList.add("is-drag");
      bbSet(panel, valAt(e.clientX), true);
    });
    sl.addEventListener("pointermove", (e) => { if (sl.classList.contains("is-drag")) bbSet(panel, valAt(e.clientX)); });
    const end = () => sl.classList.remove("is-drag");
    sl.addEventListener("pointerup", end);
    sl.addEventListener("pointercancel", end);
    sl.addEventListener("keydown", (e) => {
      const v = +sl.getAttribute("aria-valuenow"), st = light ? 5 : 1;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") { bbSet(panel, v + st, true); e.preventDefault(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") { bbSet(panel, v - st, true); e.preventDefault(); }
    });
  });

  /* ───────── 10. 세탁기 (screens 7–9) ───────── */
  // 코스별 기본값: 시간(분)은 Figma 표기 기준 (바로봇 추천 2:19, 기본 2:30, 이불 1:45, 수건 1:30, 털 옷 55분)
  const COURSES = {
    robot:    { name: "바로봇 추천", base: 139, temp: 3, rinse: 3, spin: 5 },
    standard: { name: "표준",       base: 150, temp: 3, rinse: 2, spin: 7 },
    towel:    { name: "타월",       base: 90,  temp: 4, rinse: 2, spin: 8 },
    wool:     { name: "울·섬세",    base: 55,  temp: 1, rinse: 2, spin: 2 },
    bedding:  { name: "이불",       base: 105, temp: 3, rinse: 3, spin: 4 },
  };
  const TEMPS = ["냉수", "20°C", "30°C", "40°C", "60°C", "90°C"];
  const NAV_START = { washdry: "세탁&건조 시작", wash: "세탁 시작", dry: "건조 시작" };
  const W = { course: "robot", temp: 3, rinse: 3, spin: 5, nav: "washdry",
    run: { total: 139, left: 87, paused: false, done: false, started: false, lock: true } };
  const fmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return h ? (mm ? `${h}시간 ${mm}분` : `${h}시간`) : `${mm}분`; };
  // 옵션에 따라 소요 시간을 조금씩 바꿈 (기본값이면 Figma 시간 그대로)
  function wTotal(id = W.course, o = W) {
    const c = COURSES[id];
    let m = c.base + (o.rinse - c.rinse) * 12 + (o.temp - c.temp) * 6 + (o.spin - c.spin) * 2;
    if (W.nav === "wash") m = Math.round(m * 0.55);
    if (W.nav === "dry") m = Math.round(m * 0.5);
    return Math.max(20, m);
  }
  const s7 = $("#s7"), s8 = $("#s8"), s9 = $("#s9");
  const busy = () => W.run.started && !W.run.done;
  function wRender7() {
    $$(".w-course", s7).forEach((b) => { const on = b.dataset.course === W.course; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on)); });
    $("[data-w-total]", s7).textContent = fmt(wTotal());
    $("[data-w-tempval]", s7).textContent = TEMPS[W.temp];
    $('[data-w-temp="-1"]', s7).disabled = W.temp === 0;
    $('[data-w-temp="1"]', s7).disabled = W.temp === TEMPS.length - 1;
    $$(".w-rinse button", s7).forEach((b) => { const on = +b.dataset.rinse === W.rinse; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on)); });
    const sp = $(".w-spin", s7);
    $$("i", sp).forEach((i, k) => i.classList.toggle("is-on", k < W.spin));
    sp.setAttribute("aria-valuenow", W.spin);
    if (!cd) $("[data-w-startlabel]", s7).textContent = busy() ? "변경 사항 적용" : NAV_START[W.nav];
    $$("[data-w-ctime]", s9).forEach((t) => (t.textContent = fmt(wTotal(t.dataset.wCtime, COURSES[t.dataset.wCtime]))));
    $$(".w-card", s9).forEach((c) => c.classList.toggle("is-on", busy() && c.dataset.course === W.course));
  }
  function wPickCourse(id) {
    const c = COURSES[id];
    Object.assign(W, { course: id, temp: c.temp, rinse: c.rinse, spin: c.spin });
    wRender7();
  }
  // 진행 화면: 앞 막대 = 세탁(세탁→헹굼→탈수), 뒤 막대 = 건조. 1초 = 1분으로 빠르게 진행 (데모 속도)
  const WASH_SHARE = 0.485;
  const PHASES = [
    { at: 0, label: "세탁 중", icon: "w-nav-wash.svg" },
    { at: 0.4, label: "헹굼 중", icon: "w-o-rinse.svg" },
    { at: 0.8, label: "탈수 중", icon: "w-o-spin.svg" },
  ];
  function wRender8() {
    const r = W.run, run = $(".w-run", s8);
    const el = r.total - r.left;
    const wash = r.total * (W.nav === "dry" ? 0 : W.nav === "wash" ? 1 : WASH_SHARE), dry = r.total - wash;
    const f0 = wash ? Math.min(1, el / wash) : 1, f1 = dry ? Math.max(0, (el - wash) / dry) : 0;
    $('[data-w-bar="0"]', s8).style.setProperty("--f", f0.toFixed(3));
    $('[data-w-bar="1"]', s8).style.setProperty("--f", f1.toFixed(3));
    let ph = { label: "건조 중", icon: "w-nav-dry.svg" };
    if (el < wash) ph = PHASES.filter((p) => f0 >= p.at).pop();
    if (r.done) ph = { label: "완료", icon: "w-nav-washdry-on.svg" };
    const paused = r.paused && !r.done;
    $("[data-w-phase]", s8).textContent = paused ? "일시정지됨" : ph.label;
    $("[data-w-phaseicon]", s8).style.setProperty("--i", `var(--ic-${(paused ? "w-pause.svg" : ph.icon).slice(0, -4)})`);
    $("[data-w-left]", s8).textContent = r.done ? "세탁이 끝났어요" : `${fmt(r.left)} 남음`;
    $("[data-w-runtitle]", s8).textContent = `${COURSES[W.course].name} ${W.nav === "dry" ? "건조" : "세탁"}`;
    $("[data-w-pauselabel]", s8).textContent = r.done ? "새 세탁" : r.paused ? "다시 시작" : "일시정지";
    $("[data-w-pauseicon]", s8).style.setProperty("--i", `var(--ic-${r.done ? "w-c-robot-on" : r.paused ? "w-play" : "w-pause"})`);
    run.classList.toggle("is-paused", paused);
    run.classList.toggle("is-done", r.done);
    const lk = $("[data-w-lock]", s8);
    lk.setAttribute("aria-pressed", String(r.lock));
    lk.setAttribute("aria-label", r.lock ? "문 잠김 (누르면 해제)" : "문 열림 (누르면 잠금)");
  }
  setInterval(() => {
    const r = W.run;
    if (!r.started || r.paused || r.done || current !== 8) return;
    r.left = Math.max(0, r.left - 1);
    if (r.left === 0) { r.done = true; r.lock = false; toast(s8, "세탁이 완료됐어요"); }
    wRender7();
    wRender8();
  }, 1000);
  function wStart() {
    const t = wTotal(), r = W.run;
    if (busy()) { // 진행 중 옵션 변경 → 지난 시간은 유지하고 남은 시간 재계산
      const el = r.total - r.left;
      r.total = Math.max(t, el + 1); r.left = r.total - el;
    } else Object.assign(r, { total: t, left: t, paused: false, done: false, lock: true });
    r.started = true;
    wRender7(); wRender8();
    go(8);
  }
  // 시작 전 3초 카운트다운 (다시 누르면 취소, 다른 설정을 바꿔도 취소)
  let cd = null;
  function wCancelCountdown(msg) {
    if (!cd) return;
    clearInterval(cd.h); cd = null;
    $("[data-w-start]", s7).classList.remove("is-count");
    wRender7();
    if (msg) toast(s7, msg);
  }
  function wCountdown() {
    if (cd) { wCancelCountdown("시작을 취소했어요"); return; }
    const btn = $("[data-w-start]", s7), lab = $("[data-w-startlabel]", s7);
    cd = { n: 3 };
    btn.classList.add("is-count");
    const paint = () => (lab.textContent = `${cd.n}초 후 시작 · 누르면 취소`);
    paint();
    cd.h = setInterval(() => {
      cd.n -= 1;
      if (cd.n > 0) return paint();
      clearInterval(cd.h); cd = null;
      btn.classList.remove("is-count");
      wStart();
    }, 1000);
  }
  window.addEventListener("hashchange", () => wCancelCountdown());
  function wSetSpin(v) { wCancelCountdown(); W.spin = Math.max(1, Math.min(10, Math.round(v))); wRender7(); }

  document.addEventListener("click", (e) => {
    const scr = e.target.closest(".ws");
    if (!scr) return;
    const n = +scr.id.slice(1);
    const seg = e.target.closest(".w-seg-item");
    if (seg) {
      const box = seg.parentElement, home = box.dataset.wMode;
      if (seg.dataset.val !== home) {
        $$(".w-seg-item", box).forEach((b) => b.classList.toggle("is-on", b === seg));
        setTimeout(() => {
          go(seg.dataset.val === "barabom" ? 9 : busy() ? 8 : 7);
          $$(".w-seg-item", box).forEach((b) => b.classList.toggle("is-on", b.dataset.val === home));
        }, 220);
      }
      return;
    }
    const nav = e.target.closest(".w-nav-item");
    if (nav) {
      const v = nav.dataset.wnav;
      if (v === "timer" || v === "hygiene") { toast(scr, `${nav.textContent.trim()} 화면은 시안에 없어요`); return; }
      W.nav = v;
      $$(".w-nav-item").forEach((b) => b.classList.toggle("is-on", b.dataset.wnav === v));
      wRender7();
      if (n === 8 && !busy()) go(7);
      return;
    }
    if (cd && !e.target.closest("[data-w-start]")) wCancelCountdown("설정이 바뀌어 시작을 취소했어요");
    const course = e.target.closest("[data-course]");
    if (course) {
      if (n === 9 && course.closest(".w-cards").classList.contains("is-drag")) return;
      if (!(n === 9 && busy() && course.dataset.course === W.course)) wPickCourse(course.dataset.course);
      if (n === 9) go(7);
      return;
    }
    const st = e.target.closest("[data-w-temp]");
    if (st) { W.temp = Math.max(0, Math.min(TEMPS.length - 1, W.temp + +st.dataset.wTemp)); wRender7(); return; }
    const ri = e.target.closest("[data-rinse]");
    if (ri) { W.rinse = +ri.dataset.rinse; wRender7(); return; }
    if (e.target.closest("[data-w-start]")) { busy() ? wStart() : wCountdown(); return; }
    if (e.target.closest("[data-w-pause]")) {
      const r = W.run;
      if (r.done) { r.started = false; r.done = false; wRender7(); go(7); return; }
      r.started = true; // #s8 직접 진입(Figma 상태)에서도 진행
      r.paused = !r.paused;
      wRender7(); wRender8();
      toast(s8, r.paused ? "일시정지했어요" : "다시 시작했어요");
      return;
    }
    if (e.target.closest("[data-w-lock]")) {
      W.run.lock = !W.run.lock; wRender8();
      toast(s8, W.run.lock ? "문을 잠갔어요" : "문 잠금을 해제했어요");
      return;
    }
    if (e.target.closest("[data-w-options]")) { W.run.started = true; wRender7(); go(7); }
  });
  // 탈수 막대: 클릭·드래그·키보드
  (() => {
    const sp = $(".w-spin", s7);
    const at = (x) => { const r = sp.getBoundingClientRect(); return ((x - r.left) / r.width) * 10 + 0.5; };
    sp.addEventListener("pointerdown", (e) => { sp.setPointerCapture(e.pointerId); sp._d = 1; wSetSpin(at(e.clientX)); });
    sp.addEventListener("pointermove", (e) => { if (sp._d) wSetSpin(at(e.clientX)); });
    sp.addEventListener("pointerup", () => (sp._d = 0));
    sp.addEventListener("pointercancel", () => (sp._d = 0));
    sp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") { wSetSpin(W.spin + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") { wSetSpin(W.spin - 1); e.preventDefault(); }
    });
  })();
  // 바라봄 카드: 마우스 드래그로 가로 스크롤 (휠도 가로로), 터치는 기본 스크롤
  (() => {
    const row = $("[data-w-cards]", s9);
    let sx = 0, sl = 0, moved = false, down = false;
    row.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; down = true; moved = false; sx = e.clientX; sl = row.scrollLeft; });
    row.addEventListener("pointermove", (e) => {
      if (!down) return;
      const k = row.getBoundingClientRect().width / row.offsetWidth, dx = (e.clientX - sx) / k;
      if (!moved && Math.abs(dx) > 4) { moved = true; row.setPointerCapture(e.pointerId); row.classList.add("is-drag"); }
      if (moved) row.scrollLeft = sl - dx;
    });
    const end = () => { down = false; setTimeout(() => row.classList.remove("is-drag"), 0); };
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", end);
    row.addEventListener("wheel", (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { row.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  })();
  wRender7();
  wRender8();

  fromHash();
  document.fonts?.ready.then(fit);
})();
