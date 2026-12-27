/*
  Progressive enhancement for a municipality's page in the mobility plan tracker (layout: mobility-plan).
  Without this file every action is still there, grouped by area. With it:
    1. "Late" labels appear once an unfinished action's due period has ended, going by today's date.
    2. The buttons group the actions by due date and show one status at a time.
    3. The status bars and squares have tooltips.
*/
(function () {
  "use strict";

  const root = document.querySelector(".mp-plan");
  if (!root) return;
  root.classList.add("has-js");

  const all = (selector, parent = root) => Array.from(parent.querySelectorAll(selector));
  const items = all(".mp-item").sort((a, b) => a.dataset.n - b.dataset.n);
  const areas = all(".mp-area");
  const dues = all("[data-due-id]");

  /* 1. Late labels. The date comes from the plan's due_periods in _data/mobility_plans/plans/. */
  const isLate = (item) => Boolean(item.dataset.lateFrom) && Date.now() >= Date.parse(item.dataset.lateFrom);
  items.filter(isLate).forEach((item) => {
    all("[data-late]", item).forEach((el) => { el.hidden = false; });
  });
  areas.forEach((area) => {
    const count = all(".mp-item", area).filter(isLate).length;
    const label = area.querySelector("[data-late-count]");
    label.hidden = count === 0;
    label.querySelector("span").textContent = count + " late";
  });

  /* 2. Grouping and filtering. Each action is in the page once and moves between the two views. */
  let group = "area";
  let filter = "all";
  const count = root.querySelector("[data-count]");

  function update() {
    all("[data-view]").forEach((view) => { view.hidden = view.dataset.view !== group; });
    all("[data-group]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.group === group));
    all("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.filter === filter));

    items.forEach((item) => {
      item.hidden = filter !== "all" && item.dataset.status !== filter;
      const home = group === "area"
        ? areas.find((area) => area.dataset.areaId === item.dataset.area)
        : dues.find((due) => due.dataset.dueId === item.dataset.due);
      home.querySelector(".mp-list").append(item);
    });
    areas.concat(dues).forEach((section) => {
      section.hidden = !section.querySelector(".mp-item:not([hidden])");
    });
  }

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-group], [data-filter]");
    if (!button) return;
    if (button.dataset.group) {
      group = button.dataset.group;
    } else {
      filter = button.dataset.filter;
      // Picking a status opens the areas that have it. "All" closes them again.
      areas.forEach((area) => { area.open = filter !== "all"; });
    }
    update();
    count.textContent = "Showing " + items.filter((item) => !item.hidden).length + " of " + items.length + " actions";
  });
  root.querySelector(".mp-controls").hidden = false;

  /*
    3. Tooltips, with the Popover API. popover="hint" lets a tooltip open without closing other popovers.
    A browser that has popovers but not "hint" treats it as "manual", so everything that closes the tooltip is done here too.
    A browser with no popovers gets the same box, shown and hidden with the hidden attribute.
    Screen readers get the same words from each button's or square group's label, so the tooltip is hidden from them.
  */
  const tip = document.createElement("div");
  tip.className = "mp-tip";
  tip.setAttribute("aria-hidden", "true");
  const hasPopover = typeof tip.showPopover === "function";
  if (hasPopover) tip.setAttribute("popover", "hint");
  else tip.hidden = true;
  document.body.append(tip);

  let anchor = null;
  let timer;
  const isOpen = () => (hasPopover ? tip.matches(":popover-open") : !tip.hidden);

  function place() {
    const a = anchor.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const gap = 6;
    const edge = 8;
    const right = document.documentElement.clientWidth - edge - t.width;
    const above = a.top - t.height - gap;
    tip.style.left = Math.max(edge, Math.min(a.left + (a.width - t.width) / 2, right)) + "px";
    tip.style.top = (above >= edge ? above : a.bottom + gap) + "px";
  }
  function show(el, text) {
    clearTimeout(timer);
    anchor = el;
    tip.textContent = text;
    if (!isOpen()) {
      if (hasPopover) tip.showPopover();
      else tip.hidden = false;
    }
    place();
  }
  function hide() {
    clearTimeout(timer);
    if (!isOpen()) return;
    if (hasPopover) tip.hidePopover();
    else tip.hidden = true;
  }
  // A short wait lets the pointer cross the gap and rest on the tooltip itself.
  function hideSoon() {
    clearTimeout(timer);
    timer = setTimeout(hide, 150);
  }

  // Hover is for a mouse or pen. A finger taps: on a bar that opens the tooltip, on an area that opens the area.
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    const el = event.target.closest(".mp-plan [data-tip]");
    if (el) show(el, el.dataset.tip);
    else if (tip.contains(event.target)) clearTimeout(timer);
    else if (isOpen()) hideSoon();
  });
  document.documentElement.addEventListener("pointerleave", hideSoon);
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-tip]");
    if (button) show(button, button.dataset.tip);
  });
  // The keyboard can't point at one square, so an area shows all its statuses at once.
  root.addEventListener("focusin", (event) => {
    if (!event.target.matches(":focus-visible")) return;
    if (event.target.matches("button[data-tip]")) {
      show(event.target, event.target.dataset.tip);
    } else if (event.target.matches(".mp-area > summary")) {
      const squares = event.target.querySelector(".mp-squares");
      show(squares, squares.getAttribute("aria-label"));
    }
  });
  root.addEventListener("focusout", hide);
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest("[data-tip], .mp-tip")) hide();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hide();
  });
  const follow = () => { if (isOpen()) place(); };
  window.addEventListener("scroll", follow, { passive: true, capture: true });
  window.addEventListener("resize", follow);
})();
