// Pointer lock is independent of fullscreen. Only an explicit play gesture
// requests fullscreen, and a browser-initiated unlock always stays unlocked.
export function enableMouseLook(canvas, flightView, usingCursor) {
  const bar = document.getElementById("flight-start");
  const full = document.getElementById("play-fullscreen");
  const windowed = document.getElementById("play-windowed");
  const root = document.documentElement;
  const locked = () => document.pointerLockElement === canvas;
  let resumeAfterMenu = false;
  let started = false;
  let pending = false;
  let fallback = false;
  let drag = null;

  function refresh() {
    bar.classList.toggle("hidden", locked() || pending || usingCursor());
    full.hidden = !document.fullscreenEnabled || !!document.fullscreenElement;
    windowed.textContent = fallback ? "Retry mouse look" :
      document.fullscreenElement ? "Resume mouse look" : started ? "Resume windowed" : "Windowed";
  }

  function failed() {
    pending = false;
    fallback = !locked();
    refresh();
  }

  function capture(fullscreen = false) {
    if (usingCursor() || pending || locked()) return;
    started = true;
    pending = true;
    refresh();
    // Request both in the original gesture. Fullscreen can consume activation.
    try {
      canvas.requestPointerLock()?.catch(failed);
    } catch {
      failed();
    }
    if (fullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
      root.requestFullscreen().catch(refresh);
    }
  }

  function release() {
    if (locked()) document.exitPointerLock();
  }

  function stopDrag() {
    if (drag !== null && canvas.hasPointerCapture(drag)) canvas.releasePointerCapture(drag);
    drag = null;
    canvas.style.cursor = "";
  }

  function menuOpened() {
    resumeAfterMenu ||= locked() || pending;
    stopDrag();
    release();
    refresh();
  }

  function menuClosed(startPlacement = false) {
    if (usingCursor()) return;
    if ((resumeAfterMenu || startPlacement) && document.hasFocus()) capture();
    resumeAfterMenu = false;
    refresh();
  }

  full.addEventListener("click", () => capture(true));
  windowed.addEventListener("click", () => capture(false));
  canvas.addEventListener("click", () => capture(!started));
  document.addEventListener("fullscreenchange", refresh);
  document.addEventListener("pointerlockerror", failed);
  document.addEventListener("pointerlockchange", () => {
    pending = false;
    if (locked()) {
      fallback = false;
      if (usingCursor() || !document.hasFocus()) release();
    }
    refresh();
  });
  window.addEventListener("blur", () => {
    resumeAfterMenu = false;
    stopDrag();
    release();
  });
  const turn = e => flightView.look(-e.movementX * .004, -e.movementY * .004);
  document.addEventListener("mousemove", e => {
    if (locked() && !usingCursor()) turn(e);
  });

  // Keep manual drag available before entering flight or if lock is denied.
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 1 || locked() || usingCursor()) return;
    e.preventDefault();
    drag = e.pointerId;
    canvas.setPointerCapture(drag);
    canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", e => {
    if (e.pointerId !== drag) return;
    if (!(e.buttons & 4)) return stopDrag();
    turn(e);
  });
  for (const event of ["pointerup","pointercancel","lostpointercapture"]) {
    canvas.addEventListener(event, e => { if (e.pointerId === drag) stopDrag(); });
  }
  canvas.addEventListener("auxclick", e => { if (e.button === 1) e.preventDefault(); });
  refresh();
  return {menuOpened, menuClosed, release};
}
