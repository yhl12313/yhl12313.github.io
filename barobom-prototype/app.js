(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const TOTAL = 14;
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
    if (slot.dataset.tpl === "plan" && !slot.dataset.hl) node.querySelectorAll(".hl").forEach((h) => h.remove());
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

  /* ── 배율이 낮은 화면(태블릿 등)에서도 시각 보정이 유지되도록
     기기 픽셀이 디자인 1px보다 크거나 비슷하면(배율×DPR < 3) 글자는 픽셀 격자에 맞춰 위아래로 반올림(힌팅)되고
     아이콘은 소수 위치 그대로 그려져, 0.x px 단위로 맞춘 아이콘·글자 보정이 틀어져 보인다.
     스테이지를 한 번 3배 해상도로 그려 GPU 레이어로 고정(will-change)한 뒤 실제 크기로 줄여 보여 주면
     데스크톱 고해상도에서 맞춘 모습 그대로 축소되어 보정이 유지된다. 처음 한 번만 하며 그동안 잠깐 숨긴다. */
  let hiRaster = false;
  function hiRes(applyFit) {
    if (hiRaster || !("willChange" in stage.style)) return;
    const dpr = window.devicePixelRatio || 1;
    const maxK = dpr * Math.max(...screens.map((sc) => Math.min(window.innerWidth / +sc.dataset.w, window.innerHeight / +sc.dataset.h)));
    if (maxK >= 3) return; // 충분히 고해상도면 원래 방식 그대로
    hiRaster = true;
    stage.style.visibility = "hidden";
    stage.style.willChange = "";
    stage.style.transform = `scale(${3 / dpr})`;
    requestAnimationFrame(() => {
      stage.style.willChange = "transform";
      requestAnimationFrame(() => requestAnimationFrame(() => { applyFit(); stage.style.visibility = ""; }));
    });
  }  /* ───────── 2. Stage scaling ───────── */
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
  document.fonts?.ready.then(() => hiRes(fit));

  /* ───────── 2-1. Segmented toggles: one sliding pill (300ms, same ease as screen motion) ───────── */
  $$(".seg, .w-seg").forEach((seg) => {
    const p = document.createElement("span");
    p.className = "seg-pill" + (seg.classList.contains("w-seg") ? " seg-pill--w" : "");
    p.setAttribute("aria-hidden", "true");
    seg.prepend(p);
    seg.classList.add("has-pill");
  });
  function syncPill(seg, instant, item) {
    const pill = seg.firstElementChild;
    const on = item || [...seg.children].find((c) => c.classList.contains("is-on"));
    pill.classList.toggle("is-none", !on);
    if (!on || !seg.offsetWidth) return;
    if (instant) pill.style.transition = "none";
    pill.style.setProperty("--px", on.offsetLeft + "px");
    pill.style.setProperty("--pt", on.offsetTop + "px");
    pill.style.setProperty("--pw", on.offsetWidth + "px");
    pill.style.setProperty("--ph", on.offsetHeight + "px");
    pill.style.setProperty("--pr", getComputedStyle(on).borderTopLeftRadius);
    if (instant) { void pill.offsetWidth; pill.style.transition = ""; }
  }
  const syncPills = (scr, instant) => $$(".has-pill", scr).forEach((seg) => { if (!seg.dataset.swapping) syncPill(seg, instant); });
  // 토글 선택 이동: 알약이 미끄러지는 동안 글자 색은 그대로 두었다가 절반쯤 왔을 때 바꿈
  // (누르는 즉시 바꾸면 흰 글자가 흰 바탕 위에서 사라지거나 파란 알약 위 글자가 회색이 되는 깜빡임이 생김)
  function pillSwap(seg, origin, target, ms) {
    if (!seg || !target) return;
    const items = [...seg.children].filter((c) => !c.classList.contains("seg-pill"));
    seg.dataset.swapping = "1";
    clearTimeout(seg._sw1); clearTimeout(seg._sw2);
    items.forEach((b) => b.classList.toggle("is-on", b === origin));
    syncPill(seg, true, origin || target);
    requestAnimationFrame(() => requestAnimationFrame(() => syncPill(seg, false, target)));
    seg._sw1 = setTimeout(() => items.forEach((b) => b.classList.toggle("is-on", b === target)), ms / 2 + 33);
    seg._sw2 = setTimeout(() => { delete seg.dataset.swapping; }, ms + 80);
  }

  /* ───────── 2-2. Glass lens (Figma GLASS refraction 1 / depth → Chromium backdrop-filter feDisplacementMap) ─────────
     요소 크기·모서리 반경별로 가장자리 변위 맵을 한 번 만들어 SVG 필터로 등록. 안쪽은 변위 0, 가장자리 띠(depth×0.24px)에서
     바깥쪽 배경을 끌어와 굴절처럼 보이게 함 (최대 12px). Chromium 이 아니거나 ?nolens 면 아무것도 안 함 (레이아웃 영향 없음). */
  const lens = (() => {
    const brands = navigator.userAgentData?.brands || [];
    // 기본 꺼짐: 굴절 맵이 화면 전환·버튼을 누른 뒤에 늦게 붙거나 전환 중 잠시 꺼졌다 켜지면서 버튼 뒤에 글로우·블러가 번쩍이는 문제가 있어,
    // 유리는 항상 같은 흐림(blur 12px)으로 고정. ?lens 를 붙였을 때만 굴절 효과를 켬.
    const on = new URLSearchParams(location.search).has("lens") && brands.some((b) => /Chromium/.test(b.brand));
    if (!on) return { apply() {} };
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    document.body.appendChild(svg);
    const SEL = ".glass, .card, .bb-card, .seg--solid, .step, .w-step, .w-side";
    const SCALE = 24; // feDisplacementMap: 변위 = scale × (채널 − 0.5) → 최대 12px
    const made = new Map();
    function mapURL(w, h, rr, band) {
      const k = 0.5, cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
      const cv = document.createElement("canvas");
      cv.width = cw; cv.height = ch;
      const cx = cv.getContext("2d"), img = cx.createImageData(cw, ch), d = img.data;
      const hw = w / 2, hh = h / 2;
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const x = (i + 0.5) / k - hw, y = (j + 0.5) / k - hh;
        const r = Math.min(x < 0 ? (y < 0 ? rr[0] : rr[3]) : (y < 0 ? rr[1] : rr[2]), hw, hh);
        const qx = Math.abs(x) - (hw - r), qy = Math.abs(y) - (hh - r);
        let dist, nx, ny;
        if (qx > 0 && qy > 0) { const L = Math.hypot(qx, qy) || 1; dist = r - L; nx = qx / L; ny = qy / L; }
        else if (qx > qy) { dist = r - qx; nx = 1; ny = 0; }
        else { dist = r - qy; nx = 0; ny = 1; }
        nx *= Math.sign(x) || 1; ny *= Math.sign(y) || 1;
        const t = dist < band ? Math.pow(1 - Math.max(0, dist) / band, 2) : 0;
        const o = (j * cw + i) * 4;
        d[o] = Math.round(128 + 127 * nx * t);
        d[o + 1] = Math.round(128 + 127 * ny * t);
        d[o + 2] = 128; d[o + 3] = 255;
      }
      cx.putImageData(img, 0, 0);
      return cv.toDataURL();
    }
    function filterFor(w, h, rr, depth) {
      const band = Math.min(depth * 0.24, Math.min(w, h) / 2);
      const id = `lens-${w}x${h}-${rr.join("_")}-${depth}`.replace(/\./g, "p");
      if (made.has(id)) return id;
      const f = document.createElementNS(NS, "filter");
      f.id = id;
      f.setAttribute("filterUnits", "userSpaceOnUse");
      f.setAttribute("primitiveUnits", "userSpaceOnUse");
      f.setAttribute("color-interpolation-filters", "sRGB");
      for (const [k2, v] of Object.entries({ x: 0, y: 0, width: w, height: h })) f.setAttribute(k2, v);
      f.innerHTML = `<feImage x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>` +
        `<feDisplacementMap in="SourceGraphic" in2="m" scale="${SCALE}" xChannelSelector="R" yChannelSelector="G"/>`;
      f.firstChild.setAttribute("href", mapURL(w, h, rr, band));
      svg.appendChild(f);
      made.set(id, 1);
      return id;
    }
    function apply(scr) {
      $$(SEL, scr).forEach((el) => {
        if (el.dataset.lens) return;
        const w = el.offsetWidth, h = el.offsetHeight;
        if (!w || !h) return;
        const cs = getComputedStyle(el);
        const rr = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"].map((k2) => parseFloat(cs[k2]) || 0);
        const id = filterFor(w, h, rr, el.matches(".w-step") ? 75 : 100);
        el.style.backdropFilter = `url(#${id}) blur(12px) saturate(1.5)`; // 굴절 + 살짝 흐린 유리(겹침이 비쳐 보이게)
        el.dataset.lens = id;
      });
    }
    return { apply };
  })();

  /* ───────── 3. Routing (#s1..#s9) + screen transitions ───────── */
  const RM = window.matchMedia("(prefers-reduced-motion: reduce)");
  const EASE = "cubic-bezier(0.37, 0, 0.63, 1)", DUR = 700; // ease-in-out(사인형): 천천히 출발·정지, 가운데 최고 속도가 낮아 큰 이동도 끊겨 보이지 않음 // 모든 인터랙션: ease-in-out 0.7초 (CSS --m-ease / --m-dur 와 같음)
  let booted = false, tr = null;
  const stageK = () => stage.getBoundingClientRect().width / stage.offsetWidth;
  function rectIn(el) {
    const k = stageK(), sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: (r.left - sr.left) / k, y: (r.top - sr.top) / k, w: r.width / k, h: r.height / k };
  }
  const houseOf = (scr) => scr.id === "s1" ? $(scr.dataset.view === "plan" ? ".plan" : ".house-3d", scr) : $(".space .house-3d, .space .plan", scr);
  /* 이동 키프레임: 페이드는 최소화 — 요소는 불투명한 채 화면(스테이지) 밖까지 미끄러져 나가고/들어옴.
     끊김 방지: 같은 쪽으로 움직이는 요소들은 "한 덩어리"로 같은 거리·같은 속도로 움직임
     (요소마다 화면 끝까지의 거리가 달라 속도가 제각각이던 것을 없앰). 순차 지연도 없앰. */
  const GAP = 24;
  function offX(el, side) {
    const scr = el.closest(".screen"), r = rectIn(el), sx = rectIn(scr).x, w = scr.offsetWidth;
    return side < 0 ? -(r.x - sx + r.w + GAP) : (w - (r.x - sx) + GAP);
  }
  // 그룹 이동 거리: 그 쪽 요소들이 모두 화면 밖으로 나갈 수 있는 가장 긴 거리를 함께 씀
  const groupD = (els, side) => side * Math.max(0, ...els.filter(Boolean).map((e) => Math.abs(offX(e, side))));
  const TX = (d) => `translateX(${d}px)`;
  function groupOut(A, els, side) { const d = groupD(els, side); els.filter(Boolean).forEach((el) => A(el, [{ transform: "none" }, { transform: TX(d) }])); }
  function groupIn(A, els, side) { const d = groupD(els, side); els.filter(Boolean).forEach((el) => A(el, [{ transform: TX(d) }, { transform: "none" }])); }
  const SLIDE_OUT = (el, side) => [{ transform: "none" }, { transform: TX(offX(el, side)) }];
  const SLIDE_IN = (el, side) => [{ transform: TX(offX(el, side)) }, { transform: "none" }];
  const DROP_OUT = (y) => [{ transform: "none" }, { transform: `translateY(${y}px)` }];
  const DROP_IN = (y) => [{ transform: `translateY(${y}px)` }, { transform: "none" }];
  const HIDE = [{ opacity: 0 }, { opacity: 0 }];
  // 꼭 필요한 곳(제자리에서 바뀌는 글자·집)만 겹쳐 바꿈 — 갑자기 바뀌지 않도록 넓은 구간에 걸쳐 부드럽게
  const LATE_OUT = [{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }];
  const EARLY_IN = [{ opacity: 0 }, { opacity: 1, offset: 0.65 }, { opacity: 1 }];
  const sideOf = (el) => { const r = rectIn(el), s = rectIn(el.closest(".screen")); return r.x - s.x + r.w / 2 < el.closest(".screen").offsetWidth / 2 ? -1 : 1; };
  function slideAwayGrouped(A, els) {
    const L = els.filter((e) => e && sideOf(e) < 0), R = els.filter((e) => e && sideOf(e) > 0);
    groupOut(A, L, -1); groupOut(A, R, 1);
  }

  // FLIP: 들어오는 화면의 공간(집+태그)을 나가는 화면의 집 위치·크기에서 제자리로
  function flip(A, space, src, dst) {
    const a = rectIn(src), b = rectIn(dst), sp = rectIn(space);
    const origin = `${b.x - sp.x}px ${b.y - sp.y}px`;
    A(space, [{ transformOrigin: origin, transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.w / b.w})` }, { transformOrigin: origin, transform: "none" }]);
  }
  const SPECS = {
    // 메인 → 방 제어: 왼쪽 열 ←, 오른쪽 열 → 밖으로, 패널은 오른쪽 밖에서 들어옴, 집은 FLIP
    toRoom(from, to, A) {
      const [lc, rc] = $$(".s1-row > .col-220", from);
      const src = houseOf(from), dst = houseOf(to), space = $(".space", to);
      flip(A, space, src, dst);
      A($(".s1-space", from), HIDE);
      A(lc, SLIDE_OUT(lc, -1));
      A(rc, SLIDE_OUT(rc, 1));
      const panel = $(".panel", to);
      A(panel, SLIDE_IN(panel, 1));
      const hl = $(`.hl[data-room="${space.dataset.room || "living"}"]`, space);
      if (hl) A(hl, EARLY_IN);
    },
    // 방 제어 → 메인: 역방향
    toMain(from, to, A) {
      const [lc, rc] = $$(".s1-row > .col-220", to);
      flip(A, $(".s1-space", to), houseOf(from), houseOf(to));
      A($(".space", from), HIDE);
      const panel = $(".panel", from);
      A(panel, SLIDE_OUT(panel, 1));
      A(lc, SLIDE_IN(lc, -1));
      A(rc, SLIDE_IN(rc, 1));
    },
    /* 3D ↔ 평면 — 참고 영상(녹음 2026-12-07 124905.mp4, 30fps 프레임 측정)과 동일하게, 1초 안에 완료
       방향: 3D→평면, 평면→3D 모두 지금 그림은 왼쪽으로 빠지고, 새 그림은 왼쪽에서 나타나 오른쪽으로 미끄러져 제자리로.
       - 나감: 탭 직후부터 점점 빨라지며(ease-in) 0.26초 동안 왼쪽으로 400px, 끝 구간에서 사라짐
       - 들어옴: 0.23초에 왼쪽 390px 지점에서 나타나 빠르게 출발해 점점 느려지며(easeOutCubic) 0.77초 동안 제자리로 정착
         (영상의 프레임당 이동량 27→23→21→19→15→…→2→1px 처럼 끝으로 갈수록 서서히 멈춤, 반동 없음) */
    swapView(from, to, A) {
      const a = $(".space", from), b = $(".space", to);
      A(a, [
        { transform: "none", opacity: 1 },
        { transform: TX(-400 * 0.6), opacity: 1, offset: 0.6 },
        { transform: TX(-400), opacity: 0 }
      ].map((k, i, arr) => i < arr.length - 1 ? { ...k, easing: "linear" } : k), { duration: 260, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" });
      A(b, [
        { transform: TX(-390), opacity: 0, easing: "linear" },
        { transform: TX(-390 * 0.9), opacity: 1, offset: 0.1, easing: "linear" },
        { transform: "none", opacity: 1 }
      ], { delay: 230, duration: 770, easing: "cubic-bezier(0.33, 1, 0.68, 1)" }); // easeOutCubic: 영상 측정값(1/8→37%, 1/4→55%, 1/2→87%)과 일치
      A($(".panel", from), HIDE); // 나가는 화면의 패널은 전환 내내 숨김 (새 패널의 반투명 유리 밑에 비쳐 파란 글로우로 보이지 않도록)
      const seg = $('.panel [data-seg="view"]', to);
      pillSwap(seg, $(`.seg-item[data-val="${from.id === "s2" ? "3d" : "plan"}"]`, seg), $(`.seg-item[data-val="${from.id === "s2" ? "plan" : "3d"}"]`, seg), 700);
    },
    // 바라봄 카드 → 상세: 카드 묶음은 왼쪽 밖으로, 상세 패널은 오른쪽 밖에서
    toDetail(from, to, A) {
      const cards = $(".bb-cards", from), panel = $(".bb-panel", to);
      A(cards, SLIDE_OUT(cards, -1));
      A(panel, SLIDE_IN(panel, 1));
      A($(".bb-guide", from), LATE_OUT);
      A($(".bb-guide", to), EARLY_IN);
    },
    toCards(from, to, A) {
      const cards = $(".bb-cards", to), panel = $(".bb-panel", from);
      A(panel, SLIDE_OUT(panel, 1));
      A(cards, SLIDE_IN(cards, -1));
      A($(".bb-guide", from), LATE_OUT);
      A($(".bb-guide", to), EARLY_IN);
    },
    // 세탁기 설정 ↔ 진행: 오른쪽 콘텐츠만 화면 밖까지 밀려나고 들어옴 (사이드 내비 고정)
    toRun(from, to, A) {
      const a = $(".s7-main", from), b = $(".ws-main", to), run = $(".w-run", to);
      A(a, SLIDE_OUT(a, -1));
      groupIn(A, [b, run], 1);
    },
    toSetup(from, to, A) {
      const a = $(".ws-main", from), run = $(".w-run", from), b = $(".s7-main", to);
      groupOut(A, [a, run], 1);
      A(b, SLIDE_IN(b, -1));
    },
  };
  /* 월패드 바로봄 ↔ 바라봄, 바라봄 카드 ↔ 상세: 세탁기와 같은 fade through (Material motion, 0.7초)
     1) 나가는 요소가 먼저 사라짐(0~0.25초, 가속) — 위쪽 요소는 위로, 아래쪽 요소는 아래로 12px 벌어지며
     2) 들어오는 요소가 그 뒤에 나타남(0.26~0.7초, 감속) — 화면 가운데 기준으로 92%→100% 커지며(열림),
        또는 위·아래에서 가운데로 모이며(닫힘)
     글자가 겹치는 순간이 없고, 투명도는 유리 요소 하나하나에 직접 적용(유리 모양이 전환 중에도 같음). 헤더는 고정. */
  const FT_OUT = 250, FT_IN = 260;
  const FT_ACC = "cubic-bezier(0.4, 0, 1, 1)", FT_DEC = "cubic-bezier(0, 0, 0.2, 1)";
  function ftOrigin(el) { // 화면 가운데를 기준점으로 → 여러 카드가 한 덩어리처럼 가운데에서 커짐
    const scr = el.closest(".screen"), r = rectIn(el), s = rectIn(scr);
    return `${s.x + scr.offsetWidth / 2 - r.x}px ${s.y + scr.offsetHeight / 2 - r.y}px`;
  }
  function ftSide(el) { const r = rectIn(el), s = rectIn(el.closest(".screen")); return r.y - s.y + r.h / 2 < el.closest(".screen").offsetHeight / 2 ? -1 : 1; }
  const ftOut = (A, el, mode) => {
    if (!el) return;
    if (mode === "shrink") { el.style.transformOrigin = ftOrigin(el); A(el, [{ transform: "none", opacity: 1 }, { transform: "scale(0.96)", opacity: 0 }], { duration: FT_OUT, easing: FT_ACC }); }
    else A(el, [{ transform: "none", opacity: 1 }, { transform: `translateY(${12 * ftSide(el)}px)`, opacity: 0 }], { duration: FT_OUT, easing: FT_ACC });
  };
  const ftIn = (A, el, mode) => {
    if (!el) return;
    if (mode === "grow") { el.style.transformOrigin = ftOrigin(el); A(el, [{ transform: "scale(0.92)", opacity: 0 }, { transform: "none", opacity: 1 }], { delay: FT_IN, duration: 700 - FT_IN, easing: FT_DEC }); }
    else A(el, [{ transform: `translateY(${12 * ftSide(el)}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { delay: FT_IN, duration: 700 - FT_IN, easing: FT_DEC });
  };
  // 화면별 "내용" 요소 (헤더·배경 제외). 유리 요소는 하나하나 따로 움직임
  function wpParts(scr) {
    if (scr.id === "s1") return [$(".home-info", scr), ...$$(".s1-row > .col-220 > *", scr), $(".s1-space", scr), $(".utility", scr)];
    if (scr.id === "s2" || scr.id === "s3") return [$(".home-info", scr), $(".space", scr), $(".panel", scr), $(".utility", scr)];
    if (scr.id === "s4") return [$(".bb-guide", scr), ...$$(".bb-card", scr)];
    return [$(".bb-guide", scr), $(".bb-panel", scr)]; // 바라봄 상세 s5·s6·s10·s11
  }
  const isBig = (el) => el.matches(".bb-card, .bb-panel, .s1-space, .space, .panel");
  function fadeThrough(from, to, A, opening) {
    wpParts(from).filter(Boolean).forEach((el) => ftOut(A, el, !opening && isBig(el) ? "shrink" : "move"));
    wpParts(to).filter(Boolean).forEach((el) => ftIn(A, el, opening && isBig(el) ? "grow" : "move"));
  }
  const MODE_DUR = 700;
  function slidePill(to, fromMode) {
    const seg = $('[data-seg="mode"]', to);
    if (!seg) return;
    const items = $$(".seg-item", seg), target = items.find((b) => b.classList.contains("is-on")), origin = $(`.seg-item[data-val="${fromMode}"]`, seg);
    items.forEach((b) => b.classList.toggle("is-on", b === origin));
    syncPill(seg, true, origin);
    const ms = RM.matches ? 0 : MODE_DUR;
    seg.firstElementChild.style.transition = `transform ${ms}ms ${EASE}, width ${ms}ms ${EASE}, opacity 150ms`;
    requestAnimationFrame(() => requestAnimationFrame(() => syncPill(seg, false, target)));
    setTimeout(() => items.forEach((b) => b.classList.toggle("is-on", b === target)), ms / 2 + 33);
  }
  function bodyOf(scr) { return [...scr.children].filter((c) => !c.matches(".wp-bg, .topbar, [data-tpl], .toast")); }
  const GUIDE_IN = [{ transform: "translateY(-20px)", opacity: 0 }, { transform: "translateY(-6px)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }];
  const GUIDE_OUT = [{ transform: "none", opacity: 1 }, { transform: "translateY(-6px)", opacity: 1, offset: 0.4 }, { transform: "translateY(-20px)", opacity: 0 }];
  /* 바로봄 ↔ 바라봄: 원래의 "좌우로 퍼지고 좌우에서 들어옴" 동선에, 지금 전환과 같은 속도감(fade through 타이밍)을 입힘
     - 나감 0~0.25초(가속): 왼쪽 묶음은 왼쪽으로, 오른쪽 묶음은 오른쪽으로 96px 벌어지며 사라짐, 하단 바는 아래로
     - 들어옴 0.26~0.7초(감속): 바라봄 카드 왼쪽 2장은 왼쪽에서, 오른쪽 2장은 오른쪽에서 96px 거리만큼 모이며 나타남
     - 앞 화면이 완전히 사라진 뒤에 새 화면이 나타나 글자 겹침 없음, 헤더 고정 */
  const SPREAD = 96;
  const sideOut = (A, el, side) => el && A(el, [{ transform: "none", opacity: 1 }, { transform: TX(side * SPREAD), opacity: 0 }], { duration: FT_OUT, easing: FT_ACC });
  const sideIn = (A, el, side) => el && A(el, [{ transform: TX(side * SPREAD), opacity: 0 }, { transform: "none", opacity: 1 }], { delay: FT_IN, duration: 700 - FT_IN, easing: FT_DEC });
  const sideOfX = (el) => { const r = rectIn(el), s = rectIn(el.closest(".screen")); return r.x - s.x + r.w / 2 < el.closest(".screen").offsetWidth / 2 ? -1 : 1; };
  function spreadOut(A, scr) {
    if (scr.id === "s4") { $$(".bb-card", scr).forEach((el) => sideOut(A, el, sideOfX(el))); ftOut(A, $(".bb-guide", scr), "move"); return; }
    if ($(".bb-panel", scr)) { ftOut(A, $(".bb-guide", scr), "move"); ftOut(A, $(".bb-panel", scr), "shrink"); return; } // 바라봄 상세(5·6·10·11)
    const parts = scr.id === "s1" ? [$(".home-info", scr), ...$$(".s1-row > .col-220 > *", scr)] : [$(".home-info", scr), $(".panel", scr)];
    parts.filter(Boolean).forEach((el) => sideOut(A, el, sideOfX(el)));
    const sp = $(".s1-space", scr) || $(".space", scr); if (sp) A(sp, [{ opacity: 1 }, { opacity: 0 }], { duration: FT_OUT, easing: FT_ACC });
    ftOut(A, $(".utility", scr), "move");
  }
  function spreadIn(A, scr) {
    if (scr.id === "s4") { ftIn(A, $(".bb-guide", scr), "move"); $$(".bb-card", scr).forEach((el) => sideIn(A, el, sideOfX(el))); return; }
    [$(".home-info", scr), ...$$(".s1-row > .col-220 > *", scr)].filter(Boolean).forEach((el) => sideIn(A, el, sideOfX(el)));
    const sp = $(".s1-space", scr); if (sp) A(sp, [{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { delay: FT_IN, duration: 700 - FT_IN, easing: FT_DEC });
    ftIn(A, $(".utility", scr), "move");
  }
  SPECS.toBarabom = (from, to, A) => {
    to.classList.add("is-mode"); // 헤더 고정
    A($(".topbar", from), HIDE);
    slidePill(to, "barobom");
    spreadOut(A, from); spreadIn(A, to);
  };
  SPECS.toBarobom = (from, to, A) => {
    to.classList.add("is-mode");
    A($(".topbar", from), HIDE);
    slidePill(to, "barabom");
    spreadOut(A, from); spreadIn(A, to);
  };
  // 바라봄 카드 → 상세(열림), 상세 → 카드(닫힘)
  SPECS.toDetail = (from, to, A) => fadeThrough(from, to, A, true);
  SPECS.toCards = (from, to, A) => fadeThrough(from, to, A, false);

  SPECS.toBarabom.dur = SPECS.toBarobom.dur = MODE_DUR;
  SPECS.swapView.dur = 1000; // 3D↔평면: 나감 0.26초 + 들어옴 0.78초(0.22초부터), 1초에 완료

  /* 세탁기 바로봄(7·8) ↔ 바라봄(9): 월패드와 같은 방식 (0.7초 ease-in-out)
     - 사이드 메뉴·바로봄/바라봄 토글은 제자리 고정, 선택 알약만 미끄러짐(글자색은 절반에서 교대)
     - 제목(소요 시간 ↔ 안내 문구)은 위로 살짝 빠지고 새 제목이 내려오며 바뀜
     - 내용은 한 덩어리로 넘김: 바라봄 코스 카드는 오른쪽 밖에서 들어오고, 바로봄 내용은 왼쪽 사이드 메뉴 뒤로 들어감 */
  function wSlidePill(to, fromMode) {
    const seg = $(".w-seg", to);
    if (!seg) return;
    const items = $$(".w-seg-item", seg), target = items.find((b) => b.classList.contains("is-on")), origin = $(`.w-seg-item[data-val="${fromMode}"]`, seg);
    items.forEach((b) => b.classList.toggle("is-on", b === origin));
    syncPill(seg, true, origin);
    const ms = RM.matches ? 0 : DUR;
    seg.firstElementChild.style.transition = `transform ${ms}ms ${EASE}, width ${ms}ms ${EASE}, opacity 150ms`;
    requestAnimationFrame(() => requestAnimationFrame(() => syncPill(seg, false, target)));
    setTimeout(() => items.forEach((b) => b.classList.toggle("is-on", b === target)), ms / 2 + 33);
  }
  /* 세탁기 바로봄(7·8) ↔ 바라봄(9): Material Design "fade through"를 바탕으로 위아래로 열리고 닫히는 전환 (0.7초)
     - 레퍼런스: Material motion system — 나가는 요소가 먼저 사라진 뒤, 들어오는 요소가 92%→100%로 커지며 나타남
     - 바로봄→바라봄(열림): 코스 줄은 위로, 옵션 카드·시작 버튼(진행 카드)은 아래로 12px 벌어지며 사라짐(0~0.25초, 가속)
                          → 바라봄 코스 카드가 가운데에서 92%→100% 커지며 나타남(0.25~0.7초, 감속)
     - 바라봄→바로봄(닫힘): 카드가 96%로 작아지며 사라짐 → 위·아래에서 가운데로 모이며 나타남
     - 제목은 겹치지 않게: 이전 제목이 다 사라진 뒤(0.25초) 새 제목이 나타남
     - 투명도는 유리 요소 하나하나에 직접 적용(묶음 전체에 걸면 안쪽 유리가 배경을 흐리지 못해 모양이 달라 보임) */
  const W_OUT = 250, W_IN_DELAY = 260;
  const ACC = "cubic-bezier(0.4, 0, 1, 1)", DEC = "cubic-bezier(0, 0, 0.2, 1)";
  const wTitle = (scr) => $(scr.id === "s7" ? ".s7-time" : ".ws-title", scr);
  const wTop = (scr) => scr.id === "s7" ? [$(".w-courses", scr)] : [];
  const wBottom = (scr) => scr.id === "s7" ? [...$$(".w-opt", scr), $(".w-start", scr)] : scr.id === "s8" ? [$(".w-run", scr)]
    : (scr.id === "s12" || scr.id === "s13") ? [...$$(".w-opt", scr), $(".w-start", scr)] : [];
  const wCards = (scr) => scr.id === "s9" ? $$(".w-card", scr) : scr.id === "s14" ? [$(".wr-card", scr)] : [];
  const fadeOutMove = (A, el, y, extra = "") => el && A(el, [{ transform: "none", opacity: 1 }, { transform: `translateY(${y}px) ${extra}`, opacity: 0 }], { duration: W_OUT, easing: ACC });
  const fadeInMove = (A, el, y, extra = "") => el && A(el, [{ transform: `translateY(${y}px) ${extra}`, opacity: 0 }, { transform: "none", opacity: 1 }], { delay: W_IN_DELAY, duration: 700 - W_IN_DELAY, easing: DEC });
  function wTitles(A, from, to) {
    const a = wTitle(from), b = wTitle(to);
    if (a) A(a, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: ACC });
    if (b) A(b, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { delay: W_IN_DELAY + 40, duration: 700 - W_IN_DELAY - 40, easing: DEC });
  }
  SPECS.toWBarabom = (from, to, A) => {
    to.classList.add("is-mode"); // 사이드 메뉴·헤더는 고정
    A($(".w-seg", from), HIDE);
    A($(".w-side", from), HIDE); // 나가는 화면의 사이드바(선택 표시 포함)가 새 반투명 사이드바 밑에 비쳐 파란 잔상이 남지 않도록
    wSlidePill(to, "barobom");
    wTitles(A, from, to);
    wTop(from).forEach((el) => fadeOutMove(A, el, -12));
    wBottom(from).forEach((el) => fadeOutMove(A, el, 12));
    const cards = wCards(to), row = $(".w-cards", to);
    const ox = row ? row.offsetWidth / 2 + row.scrollLeft : 0;
    cards.forEach((el) => { el.style.transformOrigin = `${ox - el.offsetLeft}px 50%`; fadeInMove(A, el, 0, "scale(0.92)"); }); // 줄 가운데를 기준으로 커짐
  };
  SPECS.toWBarobom = (from, to, A) => {
    to.classList.add("is-mode");
    A($(".w-seg", from), HIDE);
    A($(".w-side", from), HIDE); // 나가는 화면의 사이드바(선택 표시 포함)가 새 반투명 사이드바 밑에 비쳐 파란 잔상이 남지 않도록
    wSlidePill(to, "barabom");
    wTitles(A, from, to);
    const cards = wCards(from), row = $(".w-cards", from);
    const ox = row ? row.offsetWidth / 2 + row.scrollLeft : 0;
    cards.forEach((el) => { el.style.transformOrigin = `${ox - el.offsetLeft}px 50%`; fadeOutMove(A, el, 0, "scale(0.96)"); });
    wTop(to).forEach((el) => fadeInMove(A, el, -12));
    wBottom(to).forEach((el) => fadeInMove(A, el, 12));
  };
  // 세탁기 메뉴 이동(코스 선택·진행 ↔ 예약 ↔ 위생 관리): 바로봄 안의 다른 화면이라 토글은 그대로,
  // 제목과 카드만 같은 fade through(위·아래로 사라졌다가 위·아래에서 모이며 나타남)
  SPECS.toWNav = (from, to, A) => {
    to.classList.add("is-mode");
    A($(".w-seg", from), HIDE);
    A($(".w-side", from), HIDE); // 나가는 화면의 사이드바(선택 표시 포함)가 새 반투명 사이드바 밑에 비쳐 파란 잔상이 남지 않도록
    wTitles(A, from, to);
    wTop(from).forEach((el) => fadeOutMove(A, el, -12));
    wBottom(from).forEach((el) => fadeOutMove(A, el, 12));
    wTop(to).forEach((el) => fadeInMove(A, el, -12));
    wBottom(to).forEach((el) => fadeInMove(A, el, 12));
  };
  function pickSpec(a, b) {
    if (a <= 3 && b === 4) return SPECS.toBarabom;
    if (((a >= 4 && a <= 6) || a === 10 || a === 11) && b === 1) return SPECS.toBarobom;
    if (a === 1 && (b === 2 || b === 3)) return SPECS.toRoom;
    if ((a === 2 || a === 3) && b === 1) return SPECS.toMain;
    if (a + b === 5 && a * b === 6) return SPECS.swapView;
    if (a === 4 && (b === 5 || b === 6 || b === 10 || b === 11)) return SPECS.toDetail;
    if ((a === 5 || a === 6 || a === 10 || a === 11) && b === 4) return SPECS.toCards;
    const WB = [7, 8, 12, 13], WE = [9, 14];
    if (WB.includes(a) && WE.includes(b)) return SPECS.toWBarabom;
    if (WE.includes(a) && WB.includes(b)) return SPECS.toWBarobom;
    if ((a === 12 || a === 13 || b === 12 || b === 13) && WB.includes(a) && WB.includes(b)) return SPECS.toWNav;
    if (a === 7 && b === 8) return SPECS.toRun;
    if (a === 8 && b === 7) return SPECS.toSetup;
    return null;
  }

  function show(n) {
    n = Math.max(1, Math.min(TOTAL, n | 0 || 1));
    if (tr) tr.finish(); // 빠른 연속 클릭: 진행 중 전환을 즉시 끝 상태로
    const prev = current, from = screens[prev - 1], to = screens[n - 1];
    const spec = booted && prev !== n ? pickSpec(prev, n) : null;
    current = n;
    $$(".switcher a").forEach((a) => a.classList.toggle("is-on", +a.dataset.s === n));
    $("#switcherCur").textContent = `${n} / ${TOTAL}`;
    // 방 제어에서 메인으로 돌아오면 메인의 보기(3D/평면)를 맞춰 집이 같은 모양으로 이어지게
    if (n === 1 && (prev === 2 || prev === 3)) {
      to.dataset.view = prev === 3 ? "plan" : "3d";
      $$('[data-seg="view"] .seg-item', to).forEach((b) => b.classList.toggle("is-on", b.dataset.val === to.dataset.view));
    }
    bgVideo.handoff(from, to);
    if (!spec) {
      screens.forEach((s, i) => s.classList.toggle("is-active", i === n - 1));
      fit(); syncPills(to, true); lens.apply(to); bgVideo.sync();
      booted = true;
      return;
    }
    to.classList.add("is-active", RM.matches ? "is-xfade" : "is-entering");
    from.classList.add("is-leaving");
    stage.classList.add("is-moving"); // 이동 중에는 무거운 굴절(SVG) 유리 대신 가벼운 흐림만 → 프레임 끊김 방지
    fit(); syncPills(to, true); bgVideo.sync();
    const anims = [];
    const A = (el, kf, o = {}) => {
      if (!el) return;
      el.classList.add("m-anim");
      // 이동은 모두 ease-in-out 0.8초 안에 끝나게: 순차 지연은 짧게 줄이고(최대 ~115ms) 그만큼 길이를 줄여 끝나는 시점을 맞춤
      let t = { duration: DUR, easing: EASE, fill: "both", ...o };
      const total = spec.dur || DUR; // 모든 전환 0.7초 (순차 지연이 있으면 그만큼 짧게 해서 0.7초에 함께 끝남)
      if (!RM.matches) { const d = o.delay || 0; t = { ...t, delay: d, duration: o.duration || total - d, easing: o.easing || EASE }; }
      anims.push([el, el.animate(kf, t)]);
    };
    if (RM.matches) A(to, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "linear" });
    else spec(from, to, A);
    // 새 화면의 배치·그리기가 끝난 뒤(2프레임 후) 모든 움직임을 동시에 시작 → 첫 프레임이 밀리며 끊기는 현상 방지
    anims.forEach(([, a]) => a.pause());
    const go2 = () => anims.forEach(([, a]) => { if (a.playState === "paused") a.play(); });
    requestAnimationFrame(() => requestAnimationFrame(go2));
    setTimeout(go2, 60); // 화면이 그려지지 않는 상황(백그라운드 탭 등)에서도 반드시 시작
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      anims.forEach(([el, a]) => { a.cancel(); el.classList.remove("m-anim"); });
      from.classList.remove("is-active", "is-leaving");
      to.classList.remove("is-entering", "is-xfade", "is-mode");
      if (tr && tr.end === end) tr = null;
      syncPills(to, true);
      lens.apply(to); // 굴절 맵 생성은 움직임이 끝난 뒤에 (시작 순간의 끊김 방지)
      stage.classList.remove("is-moving");
      bgVideo.sync();
    };
    tr = { end, finish: end };
    Promise.all(anims.map(([, a]) => a.finished)).then(end, () => {});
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
    // 화면이 바뀌어도 배경 영상이 같은 시점에서 이어지도록
    function handoff(from, to) {
      if (!ready || from === to) return;
      const a = $(".bg-video", from), b = $(".bg-video", to);
      if (a && b && a.readyState >= 1 && b.readyState >= 1 && Math.abs(a.currentTime - b.currentTime) > 0.05) b.currentTime = a.currentTime;
    }
    reduce.addEventListener?.("change", sync);
    return { sync, handoff };
  })();
  function go(n) {
    if (location.hash !== "#s" + n) location.hash = "s" + n;
    else show(n);
  }
  const fromHash = () => show(parseInt((location.hash.match(/^#s(\d+)/) || [])[1], 10) || 1);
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

  /* ───────── 6. Clock: 시안과 같이 09:41로 고정 (?live 를 붙이면 실제 시각) ───────── */
  const live = new URLSearchParams(location.search).has("live");
  function tick() {
    let txt = "09:41";
    if (live) { const d = new Date(); txt = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
    $$("[data-clock]").forEach((c) => (c.textContent = txt));
  }
  tick();
  if (live) setInterval(tick, 10000);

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

  /* 아이콘 모션 (참고 영상 motion.mp4, 30fps 프레임 분석)
     bulb   조명: 1→1.15 커졌다 되돌아옴(빛이 켜짐) ~0.6초
     thermo 난방: 위로 살짝 올랐다 내려옴 ~0.7초
     fan    공기청정기: 날개가 한 바퀴 회전(천천히 출발·정지) ~1.5초
     wash   세탁: 원 안의 물결이 한 바퀴 돌아감(원은 대칭이라 제자리) ~1초
     drop   헹굴: 물방울이 아래로 떨어지듯 늘어났다 돌아옴 ~1초
     spin   탈수: 나선이 한 바퀴 회전 ~1.3초
     dry    건조: 수증기 선이 위로 피어오름 ~1.1초 */
  const ICON_MOTION = {
    bulb:   { kf: [{ transform: "scale(1)" }, { transform: "scale(1.16)", offset: 0.4 }, { transform: "scale(0.97)", offset: 0.75 }, { transform: "scale(1)" }], ms: 600 },
    thermo: { kf: [{ transform: "none" }, { transform: "translateY(-3px)", offset: 0.45 }, { transform: "translateY(0.5px)", offset: 0.8 }, { transform: "none" }], ms: 700 },
    fan:    { kf: [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], ms: 1500 },
    wash:   { kf: [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], ms: 1000 },
    drop:   { kf: [{ transform: "none" }, { transform: "translateY(2px) scale(0.9, 1.1)", offset: 0.45 }, { transform: "translateY(-0.5px) scale(1.04, 0.96)", offset: 0.75 }, { transform: "none" }], ms: 1000, origin: "50% 100%" },
    spin:   { kf: [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], ms: 1300 },
    dry:    { kf: [{ transform: "none" }, { transform: "translateY(-3px)", offset: 0.5 }, { transform: "none" }], ms: 1100 },
  };
  const ICON_KEY = { "ic-bulb": "bulb", "ic-thermo": "thermo", "ic-fan": "fan", "w-nav-wash": "wash", "w-o-rinse": "drop", "w-o-spin": "spin", "w-nav-dry": "dry" };
  function iconKey(el) {
    const src = el.getAttribute("src") || el.style.getPropertyValue("--i") || "";
    const m = Object.keys(ICON_KEY).find((k) => src.includes(k));
    return m && ICON_KEY[m];
  }
  function playIcon(el) {
    const key = el && iconKey(el), m = key && ICON_MOTION[key];
    if (!m || RM.matches) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.style.transformOrigin = m.origin || "50% 50%";
    el.animate(m.kf, { duration: m.ms, easing: EASE, composite: "add" }); // 기존 위치 보정(translateY 등) 위에 더해서 움직임
  }

  // room selection shared by screens 2/3
  let room = "living";
  function setRoom(r) {
    room = r;
    ["#s2", "#s3"].forEach((id) => {
      const scr = $(id);
      $$(".room-chip", scr).forEach((c) => c.classList.toggle("is-on", c.dataset.room === r));
      $("[data-room-title]", scr).textContent = ROOM_NAMES[r];
      $(".space", scr).dataset.room = r; // 선택한 방의 영역 강조 (거실·침실·주방 모두)
    });
  }

  function setSlider(sl, v) {
    v = Math.round(Math.max(0, Math.min(100, v)));
    sl.style.setProperty("--v", v);
    sl.setAttribute("aria-valuenow", v);
    $("[data-bright]", sl.closest(".ctrl")).textContent = v;
  }
  /* 방 제어 패널 상태 공유: 3D(s2)와 평면(s3)은 같은 방의 같은 기기 → 조명·밝기·난방·온도·공기청정기·모드를 항상 같게.
     한쪽에서 바꾸면 다른 쪽에 그대로 반영 (처음 상태는 3D 화면 기준: 난방 꺼짐) */
  function readPanel(p) {
    const st = {};
    $$("[data-ctrl]", p).forEach((c) => {
      const k = c.dataset.ctrl, sw = $(".switch", c), sl = $(".slider", c), t = $("[data-temp]", c), sel = $(".sel.is-on", c);
      st[k] = { on: sw.classList.contains("is-on"), v: sl ? +sl.getAttribute("aria-valuenow") : null, temp: t ? t.textContent : null, sel: sel ? sel.dataset.val : null };
    });
    return st;
  }
  function writePanel(p, st) {
    $$("[data-ctrl]", p).forEach((c) => {
      const s = st[c.dataset.ctrl]; if (!s) return;
      const sw = $(".switch", c);
      if (sw.classList.contains("is-on") !== s.on) { setSwitch(sw, s.on); syncCtrl(c); }
      const sl = $(".slider", c); if (sl && s.v !== null && +sl.getAttribute("aria-valuenow") !== s.v) setSlider(sl, s.v);
      const t = $("[data-temp]", c); if (t && s.temp !== null && t.textContent !== s.temp) t.textContent = s.temp;
      if (s.sel) $$(".sel", c).forEach((b) => b.classList.toggle("is-on", b.dataset.val === s.sel));
    });
  }
  const roomPanels = () => [$("#s2 .panel"), $("#s3 .panel")].filter(Boolean);
  function sharePanel(src) { const st = readPanel(src); roomPanels().forEach((p) => { if (p !== src) writePanel(p, st); }); }
  ["click", "pointerup", "pointermove", "keydown"].forEach((ev) => document.addEventListener(ev, (e) => {
    const p = e.target.closest && e.target.closest("#s2 .panel, #s3 .panel");
    if (p && (ev !== "pointermove" || $(".slider.is-drag", p))) requestAnimationFrame(() => sharePanel(p));
  }));
  sharePanel($("#s2 .panel"));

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
        if (val !== home) go(val === "barabom" ? 4 : 1); // 화면 전환과 알약 이동은 전환(toBarabom/toBarobom) 안에서 함께
        return;
      }
      if (seg.dataset.seg === "view") {
        if (n === 1) {
          const origin = $$(".seg-item", seg).find((b) => b.classList.contains("is-on"));
          if (origin !== item) pillSwap(seg, origin, item, 700);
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
    if (sw) {
      const on = !sw.classList.contains("is-on");
      setSwitch(sw, on); syncCtrl(sw.closest(".ctrl"));
      if (on) playIcon($(".ctrl-label img", sw.closest(".ctrl"))); // 켜질 때만 아이콘 모션
      return;
    }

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

    const note = e.target.closest(".bb-note");
    if (note) { noteSelect(note.dataset.id); return; }
    const tab = e.target.closest(".bb-tab");
    if (tab) { noteTab(tab.dataset.tab); return; }

    const preset = e.target.closest(".bb-preset");
    if (preset) {
      const panel = preset.closest(".bb-panel");
      if (panel.dataset.kind === "air") { airMode(preset.dataset.air); return; }
      if (panel.dataset.kind === "notice") { noteAct(preset.dataset.noteAct, scr); return; }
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
      if (panel.dataset.kind === "light" || panel.dataset.kind === "temp") bbRender(panel, true);
    });
    airRender(true);
  }
  $$('.bb-panel[data-kind="light"], .bb-panel[data-kind="temp"]').forEach((panel) => {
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

/* ───────── 9-1. 바라봄 공기 청정 (screen 10) ─────────
     방마다 초미세먼지 값과 운전 방식. 단계는 환경부 PM2.5 기준(좋음 ≤15, 보통 ≤35, 나쁨 ≤75, 매우 나쁨 >75) */
  const AIR = { living: { pm: 8, mode: "auto" }, kitchen: { pm: 21, mode: "auto" }, bed: { pm: 12, mode: "off" } };
  const AQ = ["좋음", "보통", "나쁨", "매우 나쁨"];
  const AQ_SAY = ["좋아요", "보통이에요", "나빠요", "매우 나빠요"];
  const MODE_SAY = { auto: "자동으로", sleep: "조용하게", turbo: "강하게" };
  const aqGrade = (pm) => (pm <= 15 ? 0 : pm <= 35 ? 1 : pm <= 75 ? 2 : 3);
  const airPanel = $('.bb-panel[data-kind="air"]');
  function airRender(anim) {
    if (!airPanel) return;
    const a = AIR[BB.room], g = aqGrade(a.pm), name = ROOM_NAMES[BB.room];
    const num = $("[data-air-pm]", airPanel);
    if (anim && num.textContent !== String(a.pm)) rollText(num, String(a.pm), Math.sign(a.pm - +num.textContent));
    else { num.textContent = a.pm; num.dataset.rt = String(a.pm); }
    $("[data-air-info]", airPanel).textContent = a.mode === "off"
      ? `공기 청정기가 꺼져 있어요 · 공기는 ${AQ_SAY[g]}`
      : `지금 ${name} 공기는 ${AQ_SAY[g]} · ${MODE_SAY[a.mode]} 청소 중`;
    airPanel.classList.toggle("is-off", a.mode === "off");
    $$(".bb-preset", airPanel).forEach((b) => { b.classList.toggle("is-on", b.dataset.air !== "off" && b.dataset.air === a.mode); b.disabled = b.dataset.air === "off" && a.mode === "off"; });
    $$(".bb-aq-step", airPanel).forEach((s) => s.classList.toggle("is-on", +s.dataset.g === g));
    const d = $("[data-bb-airdesc]"); if (d) d.textContent = `공기 상태가 ${AQ_SAY[aqGrade(AIR.living.pm)]}`;
  }
  function airMode(mode) {
    const a = AIR[BB.room];
    const wasOff = a.mode === "off";
    a.mode = mode;
    airRender(true);
    if (wasOff && mode !== "off") playIcon($(".art-purifier")); // 켜질 때 (바라봄 카드 아이콘이 있으면)
  }
  airRender();

  /* ───────── 9-2. 바라봄 공지사항 (screen 11) ─────────
     왼쪽 = 공지 목록(새 공지 / 지난 공지 탭), 오른쪽 = 고른 공지 내용. "확인했어요"를 누르면 새 공지 표시가 사라지고 지난 공지로 옮겨짐 */
  const NOTES = [
    { id: "elev", tab: "new", title: "승강기 정기 점검", when: "10월 19일 월요일 · 오후 2시 ~ 4시", body: "이 시간에는 승강기를 쓸 수 없어요. 무거운 짐은 점검 전이나 후에 옮겨 주세요.", alarm: false },
    { id: "fire", tab: "new", title: "소방시설 점검 안내", when: "10월 19일 월요일 · 오후 2시", body: "점검 중에 비상벨이 잠깐 울릴 수 있어요. 놀라지 마시고 그대로 계시면 돼요.", alarm: false },
    { id: "clean", tab: "past", title: "단지 내 소독 안내", when: "10월 12일 월요일 · 오전 10시", body: "복도와 계단을 소독했어요. 소독 후 30분 동안은 창문을 열어 두면 좋아요.", alarm: false },
    { id: "recycle", tab: "past", title: "분리수거 요일 변경", when: "10월 5일 월요일부터", body: "분리수거는 이제 매주 월요일과 목요일에 해요. 오후 6시 이후에 내놓아 주세요.", alarm: false },
  ];
  const NS = { tab: "new", sel: "elev" };
  const notePanel = $('.bb-panel[data-kind="notice"]');
  function noteRender() {
    if (!notePanel) return;
    $$(".bb-tab", notePanel).forEach((b) => b.classList.toggle("is-on", b.dataset.tab === NS.tab));
    const list = NOTES.filter((n) => n.tab === NS.tab);
    if (!list.some((n) => n.id === NS.sel)) NS.sel = list[0] ? list[0].id : null;
    const box = $("[data-notes]", notePanel);
    box.innerHTML = list.length ? list.map((n) => `<button class="bb-note${n.tab === "new" ? " is-new" : ""}${n.id === NS.sel ? " is-on" : ""}" data-id="${n.id}"><span class="bb-note-t">${n.title}</span><span class="bb-note-d">${n.when}</span></button>`).join("")
      : `<p class="bb-notes-empty">새로운 공지가 없어요</p>`;
    const n = NOTES.find((x) => x.id === NS.sel);
    const det = $(".bb-note-detail", notePanel);
    det.style.visibility = n ? "" : "hidden";
    if (n) {
      $("[data-note-title]", notePanel).textContent = n.title;
      $("[data-note-when]", notePanel).textContent = n.when;
      $("[data-note-body]", notePanel).textContent = n.body;
      const rd = $('[data-note-act="read"]', notePanel), al = $('[data-note-act="alarm"]', notePanel);
      rd.disabled = n.tab !== "new"; rd.textContent = n.tab === "new" ? "확인했어요" : "확인했어요 ✓";
      al.classList.toggle("is-on", n.alarm);
    }
    const unread = NOTES.filter((x) => x.tab === "new").length;
    $$(".bb-tab", notePanel)[0].textContent = unread ? `새 공지 ${unread}` : "새 공지";
    const d = $("[data-bb-notedesc]"); if (d) d.textContent = unread ? `새로운 공지가 ${unread}건 있어요` : "새로운 공지가 없어요";
  }
  function fadeSwap(el) { if (el && !RM.matches) el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: "cubic-bezier(0, 0, 0.2, 1)" }); }
  function noteSelect(id) { if (id === NS.sel) return; NS.sel = id; noteRender(); fadeSwap($(".bb-note-detail", notePanel)); }
  function noteTab(t) { if (t === NS.tab) return; NS.tab = t; NS.sel = null; noteRender(); fadeSwap($("[data-notes]", notePanel)); fadeSwap($(".bb-note-detail", notePanel)); }
  function noteAct(act, scr) {
    const n = NOTES.find((x) => x.id === NS.sel); if (!n) return;
    if (act === "read" && n.tab === "new") { n.tab = "past"; toast(scr, "확인했어요"); NS.sel = null; noteRender(); fadeSwap($(".bb-note-detail", notePanel)); return; }
    if (act === "alarm") { n.alarm = !n.alarm; toast(scr, n.alarm ? "하루 전에 다시 알려드릴게요" : "알림을 껐어요"); noteRender(); }
  }
  noteRender();

  /* ───────── 10. 세탁기 (screens 7–9) ───────── */
  // 코스별 기본값: 시간(분)은 Figma 표기 기준 (바로봇 추천 2:19, 기본 2:30, 이불 1:45, 수건 1:30, 털 옷 55분)
  const COURSES = {
    robot:    { name: "바로봇 추천", base: 139, temp: 3, rinse: 3, spin: 5 },
    standard: { name: "표준",       base: 150, temp: 3, rinse: 2, spin: 7 },
    towel:    { name: "타월",       base: 90,  temp: 4, rinse: 2, spin: 8 },
    wool:     { name: "울·섬세",    base: 55,  temp: 1, rinse: 2, spin: 2 },
    bedding:  { name: "이불",       base: 105, temp: 3, rinse: 3, spin: 4 },
    tub:      { name: "통세척",     base: 80,  temp: 4, rinse: 2, spin: 3 }, // 위생 관리(13)에서만 시작, 코스 줄에는 없음
  };
  const TEMPS = ["냉수", "20°C", "30°C", "40°C", "60°C", "90°C"];
  const NAV_START = { washdry: "세탁&건조 시작", wash: "세탁 시작", dry: "건조 시작" };
  const W = { course: "robot", temp: 3, rinse: 3, spin: 5, nav: "washdry",
    run: { total: 139, left: 87, paused: false, done: false, started: false, lock: true } };
  const fmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return h ? (mm ? `${h}시간 ${mm}분` : `${h}시간`) : `${mm}분`; };
  // 옵션에 따라 소요 시간을 조금씩 바꿈 (기본값이면 Figma 시간 그대로)
  function wTotal(id = W.course, o = W) {
    if (o === W && id === W.course && W.nav === "dry" && W.dry) return dryTotal(); // 건조만: 건조 코스·옵션으로 계산
    const c = COURSES[id];
    if (id === "tub") return c.base; // 통세척은 옵션과 상관없이 1시간 20분
    let m = c.base + (o.rinse - c.rinse) * 12 + (o.temp - c.temp) * 6 + (o.spin - c.spin) * 2;
    if (W.nav === "wash") m = Math.round(m * 0.55);
    if (W.nav === "washdry" && W.dry) m += (W.dry.level - 3) * 15; // 세탁&건조의 건조 정도
    if (W.nav === "dry") m = Math.round(m * 0.5);
    return Math.max(20, m);
  }
  const s7 = $("#s7"), s8 = $("#s8"), s9 = $("#s9");
  const busy = () => W.run.started && !W.run.done;
  /* 코스·옵션 변경 모션 (바로봄↔바라봄와 같은 이징 계열)
     - 숫자(소요 시간·수온): 이전 값이 위/아래로 빠지고 새 값이 반대편에서 들어옴(커지면 아래에서 위로)
     - 헹굴 횟수·코스 선택: 새로 켜진 항목이 흐릿하게 시작해 또렷해짐
     - 탈수 막대: 바뀐 칸이 변화 방향으로 한 칸씩 차오르거나 비워짐 */
  let wReady = false;
  function rollText(el, text, dir) {
    if (!el) return;
    const cur = el.dataset.rt ?? el.textContent;
    if (cur === text) return;
    el.dataset.rt = text;
    if (!wReady || RM.matches || !dir) { el.getAnimations().forEach((a) => a.cancel()); el.textContent = text; return; }
    el.getAnimations().forEach((a) => a.cancel());
    const out = el.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-7 * dir}px)`, opacity: 0 }], { duration: 250, easing: "cubic-bezier(0.42, 0, 1, 1)", fill: "forwards" });
    out.onfinish = () => {
      el.textContent = el.dataset.rt;
      out.cancel();
      el.animate([{ transform: `translateY(${9 * dir}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 450, easing: "cubic-bezier(0, 0, 0.58, 1)" });
    };
  }
  function fadeOn(el) {
    if (!wReady || RM.matches || !el) return;
    el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: DUR, easing: EASE });
  }
  let prev7 = null;
  function wRender7() {
    const total = wTotal(), p = prev7;
    $$(".w-course", s7).forEach((b) => {
      const on = b.dataset.course === W.course;
      if (on && p && p.course !== W.course) [$(".wi", b), $("span", b)].forEach(fadeOn);
      b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on));
    });
    rollText($("[data-w-total]", s7), fmt(total), p ? Math.sign(total - p.total) : 0);
    rollText($("[data-w-tempval]", s7), TEMPS[W.temp], p ? Math.sign(W.temp - p.temp) : 0);
    if (p && p.rinse !== W.rinse) fadeOn($(`.w-rinse button[data-rinse="${W.rinse}"]`, s7));
    $$(".w-spin i", s7).forEach((i, k) => {
      let d = 0;
      if (p && wReady && !RM.matches) d = W.spin > p.spin ? (k - p.spin) * 60 : (p.spin - 1 - k) * 60;
      i.style.transitionDelay = d > 0 ? `${d}ms` : "0ms";
    });
    prev7 = { course: W.course, total, temp: W.temp, rinse: W.rinse, spin: W.spin };
    if (typeof resRender === "function" && W.res !== undefined) try { resRender(); } catch (_) {}
    if (typeof navRender === "function") navRender();
    $('[data-w-temp="-1"]', s7).disabled = W.temp === 0;
    $('[data-w-temp="1"]', s7).disabled = W.temp === TEMPS.length - 1;
    $$(".w-rinse button", s7).forEach((b) => { const on = +b.dataset.rinse === W.rinse; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on)); });
    const sp = $(".w-spin", s7);
    $$("i", sp).forEach((i, k) => i.classList.toggle("is-on", k < W.spin));
    sp.setAttribute("aria-valuenow", W.spin);
    if (!cd) $("[data-w-startlabel]", s7).textContent = busy() ? "변경 사항 적용" : W.res ? `${fmtClock(W.res)}에 끝나도록 예약됨 · 누르면 바로 시작` : NAV_START[W.nav];
    $$("[data-w-ctime]", s9).forEach((t) => (t.textContent = fmt(wTotal(t.dataset.wCtime, COURSES[t.dataset.wCtime]))));
    $$(".w-card", s9).forEach((c) => c.classList.toggle("is-on", busy() && c.dataset.course === W.course));
  }
  function wPickCourse(id) {
    const c = COURSES[id];
    Object.assign(W, { course: id, temp: c.temp, rinse: c.rinse, spin: c.spin });
    wRender7();
  }
  // 진행 화면: 앞 막대 = 세탁(세탁→헹굼→탈수), 뒤 막대 = 건조. 5초 = 1분으로 진행 (데모 속도)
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
    $("[data-w-runtitle]", s8).textContent = W.course === "tub" ? "통세척" : W.nav === "dry" ? `${DRY[W.dry.course].name} 건조` : `${COURSES[W.course].name} ${W.nav === "dry" ? "건조" : "세탁"}`;
    $("[data-w-pauselabel]", s8).textContent = r.done ? "새 세탁" : r.paused ? "다시 시작" : "일시정지";
    $("[data-w-pauseicon]", s8).style.setProperty("--i", `var(--ic-${r.done ? "w-c-robot-on" : r.paused ? "w-play" : "w-pause"})`);
    run.classList.toggle("is-paused", paused);
    run.classList.toggle("is-done", r.done);
    // 14. 바라봄 진행: 같은 상태를 쉬운 말로
    const EASY = { "세탁 중": "옷을 빨고 있어요", "헹굼 중": "헹굼을 하고 있어요", "탈수 중": "물기를 빼고 있어요", "건조 중": "옷을 말리고 있어요" };
    const s14 = $("#s14");
    if (s14) {
      const total = r.total || 1;
      $("[data-w-bar2]", s14).style.setProperty("--f", (r.done ? 1 : (total - r.left) / total).toFixed(3));
      $("[data-w-left2]", s14).textContent = r.done ? "다 끝났어요" : fmt(r.left);
      $("[data-w-leftunit]", s14).textContent = r.done ? "" : "남았어요";
      $("[data-w-phase2]", s14).textContent = r.done ? "문을 열고 옷을 꺼내 주세요" : paused ? "잠깐 멈춰 있어요" : W.course === "tub" ? "물로 통 안을 깨끗하게 씻고 있어요" : `지금은 ${EASY[ph.label] || "세탁하고 있어요"}`;
      $("[data-w-easytitle]", s14).textContent = r.done ? "세탁이 끝났어요" : W.course === "tub" ? "통을 씻고 있어요" : W.nav === "dry" ? "건조하고 있어요" : "세탁하고 있어요";
      $("[data-w-pauselabel2]", s14).textContent = r.done ? "새로 세탁하기" : r.paused ? "다시 시작하기" : "잠깐 멈추기";
      $("[data-w-pauseicon2]", s14).style.setProperty("--i", `var(--ic-${r.done ? "w-c-robot-on" : r.paused ? "w-play" : "w-pause"})`);
      $(".wr-card", s14).classList.toggle("is-paused", paused);
      $(".wr-card", s14).classList.toggle("is-done", r.done);
    }
    const lk = $("[data-w-lock]", s8);
    lk.setAttribute("aria-pressed", String(r.lock));
    lk.setAttribute("aria-label", r.lock ? "문 잠김 (누르면 해제)" : "문 열림 (누르면 잠금)");
  }
  // 세탁 진행 중: 단계 아이콘(세탁·헹굴·탈수·건조)이 4초마다 한 번씩 움직임 (일시정지·완료 때는 멈춤)
  let phaseLoopT = null;
  function phaseLoop() {
    clearTimeout(phaseLoopT);
    const r = W.run;
    if (current === 8 && !r.paused && !r.done) playIcon($("[data-w-phaseicon]", s8));
    phaseLoopT = setTimeout(phaseLoop, 4000);
  }
  window.addEventListener("hashchange", () => setTimeout(() => { if (current === 8) phaseLoop(); }, 750)); // 진행 화면에 들어오면 전환이 끝난 뒤 바로 시작
  phaseLoopT = setTimeout(phaseLoop, 900);

  // 남은 시간: 5초 = 1분 (데모 속도). 진행 중일 때만 시간을 모으고, 일시정지·다른 화면에서는 멈춤.
  // 다시 시작하면 멈췄던 지점부터 이어서 5초마다 1분씩 줄어듦 (일시정지 전의 진행분은 그대로 이어짐)
  const MIN_MS = 5000;
  let runAcc = 0, runLast = performance.now();
  setInterval(() => {
    const r = W.run, now = performance.now(), dt = now - runLast;
    runLast = now;
    if (!r.started || r.paused || r.done || current !== 8) return;
    runAcc += dt;
    if (runAcc < MIN_MS) return;
    const m = Math.floor(runAcc / MIN_MS);
    runAcc -= m * MIN_MS;
    r.left = Math.max(0, r.left - m);
    if (r.left === 0) { r.done = true; r.lock = false; runAcc = 0; toast(s8, "세탁이 완료됐어요"); }
    wRender7();
    wRender8();
  }, 250);
  function wStart() {
    runAcc = 0;
    W.res = null; // 바로 시작하면 예약은 취소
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
  /* ── 7번 화면: 세탁&건조 / 세탁 / 건조 구분 ──
     건조 코스·옵션은 실제 제품 기준: 건조 정도 4단계(다림질용·섬세하게·보송하게·뽀송하게), 시간 건조 20~240분(10분 단위),
     구김 방지(끝난 뒤 최대 3시간 동안 5분마다 드럼을 돌려 줌). 센서 건조 코스는 건조 시간이 자동 */
  const DRY = {
    std:     { name: "표준",    base: 100 },
    ai:      { name: "AI 맞춤", base: 110 },
    towel:   { name: "타월",    base: 90 },
    bedding: { name: "이불",    base: 130 },
    time:    { name: "시간",    timed: true },
  };
  const DRY_LEVEL = ["", "다림질용", "섬세하게", "보송하게", "뽀송하게"];
  const DET = ["적게", "보통", "많이"];
  W.dry = { course: "std", level: 3, time: 120, wrinkle: false };
  W.det = 1;
  function dryTotal() {
    const d = W.dry, c = DRY[d.course];
    return c.timed ? d.time : c.base + (d.level - 3) * 15;
  }
  let navShown = "washdry";
  function navRender() {
    s7.dataset.nav = W.nav;
    const d = W.dry, c = DRY[d.course];
    $$("[data-dcourse]", s7).forEach((b) => { const on = b.dataset.dcourse === d.course; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on)); });
    $$("[data-dlevel]", s7).forEach((b) => { b.classList.toggle("is-on", +b.dataset.dlevel <= d.level); b.disabled = !!c.timed; });
    rollText($("[data-w-dlevelval]", s7), c.timed ? "시간대로" : DRY_LEVEL[d.level], 0);
    const tc = $(".w-opt--dtime", s7);
    tc.classList.toggle("is-auto", !c.timed);
    rollText($("[data-w-dtimeval]", s7), c.timed ? fmt(d.time) : "센서가 알아서", 0);
    $('[data-dtime="-1"]', s7).disabled = !c.timed || d.time <= 20;
    $('[data-dtime="1"]', s7).disabled = !c.timed || d.time >= 240;
    $$("[data-dwrinkle]", s7).forEach((b) => { const on = +b.dataset.dwrinkle === (d.wrinkle ? 1 : 0); b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on)); });
    rollText($("[data-w-wdval]", s7), DRY_LEVEL[d.level], 0);
    $$(".w-wd-bars i", s7).forEach((b, k) => b.classList.toggle("is-on", k < d.level));
    // 메뉴가 바뀌면 코스 줄·카드가 아래에서 살짝 올라오며 나타남 (같은 화면 안 전환)
    if (navShown !== W.nav) {
      navShown = W.nav;
      if (wReady && !RM.matches && current === 7) {
        const vis = [...$$(".w-courses, .w-opt", s7)].filter((el) => el.offsetParent);
        vis.forEach((el) => el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: "cubic-bezier(0, 0, 0.2, 1)" }));
      }
    }
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#s7")) return;
    const dc = e.target.closest("[data-dcourse]");
    if (dc) { W.dry.course = dc.dataset.dcourse; if (dc.dataset.dcourse === "bedding") W.dry.level = 4; wRender7(); return; }
    const dl = e.target.closest("[data-dlevel]");
    if (dl && !dl.disabled) { W.dry.level = +dl.dataset.dlevel; wRender7(); return; }
    const dt = e.target.closest("[data-dtime]");
    if (dt && !dt.disabled) { W.dry.time = Math.max(20, Math.min(240, W.dry.time + 10 * +dt.dataset.dtime)); wRender7(); return; }
    const dw = e.target.closest("[data-dwrinkle]");
    if (dw) { W.dry.wrinkle = dw.dataset.dwrinkle === "1"; wRender7(); if (W.dry.wrinkle) toast(s7, "건조가 끝나도 3시간 동안 5분마다 돌려 줄게요"); return; }
    const wb = e.target.closest(".w-wd-bars i");
    if (wb) { W.dry.level = [...wb.parentNode.children].indexOf(wb) + 1; wRender7(); return; }
    if (e.target.closest("[data-wd]")) { W.dry.level = W.dry.level % 4 + 1; wRender7(); return; }
  });
  /* ── 12. 예약 / 13. 위생 관리 / 14. 바라봄 진행 ── */
  const NOW_MIN = 9 * 60 + 41; // 화면 시계 09:41 기준
  function fmtClock(m) { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0"); return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${mm}`; }
  const s12 = $("#s12"), s13 = $("#s13");
  W.res = null;
  let resEnd = 18 * 60 + 30; // 기본: 오후 6:30에 끝나게
  const resMin = () => Math.ceil((NOW_MIN + wTotal()) / 30) * 30; // 지금 시작해도 끝나는 가장 빠른 시간
  function resRender() {
    if (!s12) return;
    const t = wTotal(), lo = resMin(), hi = lo + 24 * 60 - 30;
    resEnd = Math.max(lo, Math.min(hi, resEnd));
    rollText($("[data-w-endval]", s12), fmtClock(resEnd), 0);
    $('[data-w-end="-1"]', s12).disabled = resEnd <= lo;
    $('[data-w-end="1"]', s12).disabled = resEnd >= hi;
    $("[data-w-endnote]", s12).textContent = resEnd >= 24 * 60 || resEnd < NOW_MIN ? "내일 끝나요 · 30분 단위로 바꿀 수 있어요" : "오늘 끝나요 · 30분 단위로 바꿀 수 있어요";
    $("[data-w-ressum]", s12).textContent = `${W.nav === "dry" ? DRY[W.dry.course].name + " 건조" : COURSES[W.course].name} · ${fmt(t)}`;
    $("[data-w-resstart]", s12).textContent = `${fmtClock(resEnd - t)}에 시작해요`;
    const st = $("[data-w-resstate]", s12);
    st.textContent = W.res ? `${fmtClock(W.res)}에 끝나도록 예약했어요` : "아직 예약하지 않았어요";
    st.classList.toggle("is-on", !!W.res);
    $("[data-w-reslabel]", s12).textContent = W.res === resEnd ? "예약 취소" : W.res ? "이 시간으로 바꾸기" : "예약하기";
  }
  function wNavSync() { // 12·13번은 자기 메뉴가 늘 선택, 나머지는 현재 세탁 방식(세탁&건조/세탁/건조)
    $$(".ws").forEach((s) => {
      const on = s.id === "s12" ? "timer" : s.id === "s13" ? "hygiene" : W.nav;
      $$(".w-nav-item", s).forEach((b) => b.classList.toggle("is-on", b.dataset.wnav === on));
    });
  }
  let tubEvery = 30;
  function tubRender() {
    if (!s13) return;
    const n = 28, every = tubEvery, left = every - n;
    $("[data-w-tubn]", s13).textContent = n;
    $("[data-w-tubevery]", s13).textContent = every;
    $("[data-w-tubof]", s13).textContent = `/ ${every}회 세탁`;
    $("[data-w-tubleft]", s13).textContent = left > 0 ? `${left}회 남음` : "지금 권해요";
    $(".ws-title", s13).textContent = left > 0 ? `통세척까지 ${left}회 남았어요` : "통세척을 할 때가 됐어요";
    $("[data-w-tubbar]", s13).style.setProperty("--f", Math.min(1, n / every).toFixed(3));
    $('[data-tubevery="-1"]', s13).disabled = every <= 20;
    $('[data-tubevery="1"]', s13).disabled = every >= 40;
  }
  document.addEventListener("click", (e) => {
    const scr = e.target.closest(".ws");
    if (!scr) return;
    const en = e.target.closest("[data-w-end]");
    if (en) { resEnd += 30 * +en.dataset.wEnd; resRender(); return; }
    if (e.target.closest("[data-w-reserve]")) {
      if (W.res === resEnd) { W.res = null; toast(scr, "예약을 취소했어요"); }
      else { W.res = resEnd; toast(scr, `${fmtClock(resEnd)}에 끝나도록 예약했어요`); }
      resRender(); wRender7();
      return;
    }
    const te = e.target.closest("[data-tubevery]");
    if (te && !te.disabled) { tubEvery = Math.max(20, Math.min(40, tubEvery + 5 * +te.dataset.tubevery)); tubRender(); return; }
    if (e.target.closest("[data-w-tub]")) {
      wPickCourse("tub");
      wStart();
      toast(s8, "통세척을 시작했어요");
      return;
    }
  });
  wNavSync(); resRender(); tubRender();
  function wSetSpin(v) { wCancelCountdown(); W.spin = Math.max(1, Math.min(10, Math.round(v))); wRender7(); }

  document.addEventListener("click", (e) => {
    const scr = e.target.closest(".ws");
    if (!scr) return;
    const n = +scr.id.slice(1);
    const seg = e.target.closest(".w-seg-item");
    if (seg) {
      const box = seg.parentElement, home = box.dataset.wMode;
      // 바라봄: 세탁 중이면 쉬운 진행 화면(14), 아니면 코스 카드(9) / 바로봄: 세탁 중이면 진행(8), 아니면 코스 선택(7)
      if (seg.dataset.val !== home) go(seg.dataset.val === "barabom" ? (busy() ? 14 : 9) : busy() ? 8 : 7); // 알약 이동은 전환 안에서 함께
      return;
    }
    const nav = e.target.closest(".w-nav-item");
    if (nav) {
      const v = nav.dataset.wnav;
      if (v === "timer") { if (n !== 12) go(12); return; }
      if (v === "hygiene") { if (n !== 13) go(13); return; }
      W.nav = v;
      wNavSync();
      wRender7(); resRender();
      if (n === 12 || n === 13) go(busy() ? 8 : 7);
      else if (n === 8 && !busy()) go(7);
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
      if (r.done) { r.started = false; r.done = false; if (W.course === "tub") wPickCourse("robot"); wRender7(); go(n === 14 ? 9 : 7); return; }
      r.started = true; // #s8 직접 진입(Figma 상태)에서도 진행
      r.paused = !r.paused;
      wRender7(); wRender8();
      toast(scr, r.paused ? "일시정지했어요" : "다시 시작했어요");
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
  wReady = true; // 첫 렌더 뒤부터 값 변화에 모션 적용

  // 클릭으로 바뀐 토글 선택 → 알약 이동 (모든 클릭 처리 뒤)
  document.addEventListener("click", () => requestAnimationFrame(() => { if (!tr) syncPills(screens[current - 1]); }));

  fromHash();
  document.fonts?.ready.then(() => { fit(); syncPills(screens[current - 1], true); });
})();

