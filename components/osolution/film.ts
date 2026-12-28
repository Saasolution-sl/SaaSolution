import { createGaze } from './gaze';

/** Runs the scroll film inside the product page. Returns a function that stops it. */
export function runFilm(root: HTMLElement) {
  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const film = $('.osd-film'), stage = $('.osd-stage'), scene = $('.osd-scene'), word = $('.osd-word'), bear = $('.osd-bear'), open = $('.osd-open'), glass = $('.osd-glass');
  const headset = $('.osd-headset'), paw = $('.osd-paw'), world = $('.osd-world'), intro = $('.osd-intro'), puton = $('.osd-puton'), places = [...world.children] as HTMLElement[], chapters = [...root.querySelectorAll<HTMLElement>('.osd-ch')];

  // Film timing, as fractions of the scroll. Everything below is a pure function of the scroll position.
  const T = { swipe: .05, across: .12, grab: .16, lift: .185, worn: .265, release: .285, gone: .335, boot: .33, push: .35, inside: .46, end: .985 };
  const step = (T.end - T.inside) / chapters.length;

  const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const ease = (t: number) => t * t * (3 - 2 * t), out = (t: number) => 1 - (1 - t) ** 3;
  const show = (el: HTMLElement, o: number) => { el.style.opacity = `${o}`; el.style.visibility = o > .002 ? 'visible' : 'hidden'; };
  /** Reads a value list at time p. Frames are [time, ...values], eased between frames. */
  const track = (frames: number[][], p: number) => {
    if (p <= frames[0][0]) return frames[0].slice(1);
    for (let i = 1; i < frames.length; i++) if (p <= frames[i][0]) { const a = frames[i - 1], b = frames[i], t = ease(span(p, a[0], b[0])); return a.slice(1).map((v, k) => mix(v, b[k + 1], t)); }
    return frames[frames.length - 1].slice(1);
  };

  // With a mouse, the bear turns his head to look at the pointer.
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches, gaze = mouse ? createGaze(bear as HTMLImageElement) : null;

  let vw = 0, vh = 0, W = 0, H = 0, upright = false, zoom = 1, wordRect = { l: 0, w: 1 };
  let cur = 0, last = -1, mx = 0, my = 0, gx = 0, gy = 0, aware = 0, watching = 0, before = 0, request = 0;
  function measure() {
    vw = stage.clientWidth; vh = stage.clientHeight; upright = vw <= vh;
    W = upright ? Math.min(vw * 2.1, vh * 1.03) : Math.max(vh * 16 / 9, Math.min(vw, vh * 1.95), vw * .75); H = W * .5625;
    // The glass is clear for 5.2% of the scene's width above and below its middle, before the nose notch.
    zoom = Math.max(vh / 2 / (W * .052), vw / 2 / (W * .11)) * 1.35;
    const wordW = upright ? vw * .94 : vw * .95, wordH = wordW * 172 / 907;
    scene.style.setProperty('--w', W + 'px'); scene.style.setProperty('--word-w', wordW + 'px');
    scene.style.setProperty('--word-top', (upright ? -wordH * .35 : H - vh + vh * .15) + 'px');
    wordRect = { l: (vw - wordW) / 2, w: wordW };
    gaze?.resize(W);
    last = -1;
  }

  // Paw: fingertip x and y in scene units, size, turn. Headset: centre x and y, size, turn.
  const PAW = [[T.swipe, 1.25, .30, 1.35, -16], [T.across, -.12, .60, 1.45, 7], [T.grab, .29, .66, 1.12, 2], [T.lift, .29, .66, 1.12, 2], [T.worn, .615, .40, .9, -5], [T.release, .615, .40, .9, -5], [T.gone, 1.2, .72, 1, 8]];
  const SET = [[.105, .16, 1.3, .95, -34], [T.grab, .18, .70, 1, -14], [T.lift, .18, .70, 1, -14], [T.worn, .5, .3796, 1, 0]];
  // On an upright screen only the middle of the scene is visible, so the grab happens further in.
  const inward = (p: number) => upright ? .19 * span(p, T.across, T.grab) * (1 - ease(span(p, T.lift, T.worn))) : 0;

  // At the top of the page the bear sometimes swats at a pointer that stays near his face, and always just misses.
  const REST = 6000, TRIES = 3, SWAT = 1250, TOP = .004;
  let px = 0, py = 0, near = 0, tries = 0, rested = 0, swatAt = -1, aimX = 0, aimY = 0, overLink = false;
  const onFace = (x: number, y: number) => ((x - vw / 2) / (W * .24)) ** 2 + ((y - scene.offsetTop - H * .42) / (H * .4)) ** 2 < 1;
  const startSwat = (time: number) => { swatAt = time; near = 0; };
  function watchPointer(time: number, dt: number) {
    if (swatAt >= 0) { if (time - swatAt > SWAT) { swatAt = -1; rested = time + REST; } return; }
    near = cur < TOP && aware && !overLink && tries < TRIES && time > rested && onFace(px, py) ? near + dt : 0;
    if (near > 550) { tries++; startSwat(time); }
  }
  /** The swatting paw at this moment: fingertip x and y in pixels of the scene, size, turn. The last value is how far he leans in. */
  function swat(p: number, time: number) {
    const t = swatAt < 0 ? -1 : (time - swatAt) / SWAT; if (t < 0 || t >= 1) return null;
    if (t < .4) { aimX = px; aimY = py; } // he commits, and by then it is too late
    const rise = out(span(t, .14, .42)), sweep = ease(span(t, .36, .6)), drop = Math.max(ease(span(t, .66, 1)), span(p, TOP, .03));
    const side = aimX < vw / 2 ? -1 : 1, size = upright ? .7 : .72, below = vh - scene.offsetTop + W * .16;
    const x = aimX - (vw - W) / 2 + side * W * mix(.1, -.07, sweep), y = aimY - scene.offsetTop + H * (.13 - .05 * Math.sin(Math.PI * sweep));
    return [x, mix(mix(below, y, rise), below, drop), size, 90 - side * mix(8, 34, sweep), Math.sin(Math.PI * span(t, 0, .9)) * (1 - span(p, TOP, .03))];
  }

  function drawScene(p: number, time: number) {
    const out_ = p >= T.inside + .005; scene.style.visibility = out_ ? 'hidden' : 'visible'; if (out_) { if (gaze) gaze.canvas.style.visibility = 'hidden'; for (const e of [bear, open, glass, headset, paw]) e.style.visibility = 'hidden'; return; }
    const hit = Math.sin(Math.PI * span(p, T.worn - .004, T.worn + .02)), slam = Math.sin(Math.PI * span(p, .075, .125));
    const push = span(p, T.push, T.inside), s = Math.exp(Math.log(zoom) * push ** 1.7) * (1 + .018 * hit);
    // The visor's middle travels to the middle of the screen during the push.
    const fy = scene.offsetTop + H * .3765, dy = (vh / 2 - fy) * ease(push), calm = 1 - span(p, .25, T.push);
    const breathe = Math.sin(time / 1500) * .0022 * (1 - span(p, .02, .06));
    const swipe = p < T.swipe ? swat(p, time) : null, lean = swipe ? swipe[4] * .022 : 0;
    scene.style.transform = `translate(${mx * 12 * calm + slam * 9 * Math.sin(p * 1900)}px, ${dy + slam * 6 * Math.cos(p * 1500)}px) scale(${s + breathe + lean})`;

    const [tx, ty, size, turn] = track(PAW, p), arc = Math.sin(Math.PI * ease(span(p, T.lift, T.worn))) * .05;
    const pawOn = p > T.swipe && p < T.gone; paw.style.visibility = pawOn || swipe ? 'visible' : 'hidden';
    if (swipe) paw.style.transform = `translate(${swipe[0] - .06 * W}px, ${swipe[1] - W * .225}px) rotate(${swipe[3]}deg) scale(${swipe[2]})`;
    if (pawOn) paw.style.transform = `translate(${(tx + inward(p) - .06) * W}px, ${(ty - arc) * H - W * .225}px) rotate(${turn}deg) scale(${size})`;

    const [hx, hy, hs, hr] = track(SET, p), landed = p >= T.worn;
    headset.style.visibility = p > .105 && !landed ? 'visible' : 'hidden';
    headset.style.transform = `translate(${(hx + inward(p) - .5) * W}px, ${(hy - .3796 - arc) * H}px) rotate(${hr}deg) scale(${hs})`;
    // He looks ahead again before the headset reaches his face, so it lands in the right place.
    const heed = 1 - ease(span(p, T.grab, T.lift + .04)), face = (scene.offsetTop + H * .42) / vh * 2 - 1;
    const turned = !landed && !!gaze?.turn(clamp(mx * 1.25, -1, 1) * heed, clamp((my - face) * 1.1, -1, 1) * heed * watching);
    if (gaze) gaze.canvas.style.visibility = turned ? 'visible' : 'hidden';
    bear.style.visibility = landed || turned ? 'hidden' : 'visible'; open.style.visibility = 'visible'; open.style.opacity = landed ? '1' : '.001'; // kept ready, so the switch has no hitch
    show(glass, landed ? 1 - ease(span(p, T.boot, T.push + .035)) : .003);

    // The claws take the name with them.
    const front = (vw - W) / 2 + (tx + .05) * W, cut = p < T.swipe ? 0 : clamp(1 - (front - wordRect.l) / wordRect.w);
    word.style.visibility = cut >= 1 || p > T.across ? 'hidden' : 'visible';
    word.style.transform = `translate(${mx * 16}px, ${my * 8}px)`;
    word.style.clipPath = cut > 0 ? `polygon(0 0, ${100 - cut * 100 + 3}% 0, ${100 - cut * 100 - 3}% 100%, 0 100%)` : 'none';
  }

  const WALL = { wide: [[-.345, 0, .31, 24], [0, 0, .36, 0], [.325, -.1, .27, -24], [.325, .1, .27, -24]], tall: [[0, -.36, .7, 0], [0, .07, .7, 0], [-.235, .45, .45, 8], [.235, .45, .45, -8]] };
  function drawWorld(p: number) {
    const on = p > T.boot; world.style.visibility = 'visible'; world.style.opacity = on ? '1' : '.001';
    world.style.transform = `translate(${mx * -14}px, ${my * -10}px) scale(${1.14 - .1 * span(p, T.boot, T.end)})`;
    // Each place fades in over the one before it, just as its first chapter arrives. Scrolling makes the ride sway a little.
    const at = (p - T.inside) / step, ride = `translate(${Math.sin(p * 95) * .35}%, ${Math.sin(p * 210) * .22}%) rotate(${Math.sin(p * 70) * .18}deg)`;
    const seen = places.map(el => +el.dataset.from! === 0 ? 1 : ease(span(at, +el.dataset.from! - .3, +el.dataset.from! + .12)));
    places.forEach((el, k) => { const covered = seen[k + 1] === 1; el.style.opacity = `${Math.max(seen[k], .001)}`; el.style.visibility = covered ? 'hidden' : 'visible'; el.style.transform = ride; });
    chapters.forEach((ch, i) => {
      const [win, cap] = [...ch.children] as HTMLElement[];
      const a = T.inside + i * step, first = i === 0, final = i === chapters.length - 1;
      const t = (p - a) / step, visible = on && (first ? p > T.boot : t > -.34) && (final || t < 1.12);
      ch.style.visibility = visible ? 'visible' : 'hidden'; if (!visible) { cap.style.visibility = 'hidden'; return; }
      const come = first ? out(span(p, T.boot, T.inside)) : out(span(t, -.34, .22)), go = final ? 0 : span(t, .74, 1.12) ** 2;
      const side = ch.dataset.side === 'right' ? 1 : ch.dataset.side === 'left' ? -1 : 0, centre = ch.dataset.side === 'centre';
      const x = upright ? 0 : side * vw * .155 + (centre ? vw * .125 : 0), z = mix(-2400, 0, come) + clamp(t, 0, 1) * 60 + go * 1250;
      const slide = go * side * vw * .3 + (centre ? go * vw * .3 : 0), turn = (upright ? 5 : 13) * -(side || (centre ? .6 : 0));
      win.style.transform = final ? `translateZ(${z}px) rotateX(${my * -2}deg) rotateY(${mx * 3}deg)` : `translate(-50%, -50%) translate3d(${x + slide}px, 0, ${z}px) rotateY(${turn * mix(2.4, 1, come) + mx * 3}deg) rotateX(${my * -2}deg)`;
      win.style.opacity = `${Math.min(first ? 1 : span(come, .05, .5), 1 - span(go, .25, .8))}`;
      if (final) ([...win.children] as HTMLElement[]).forEach((im, k) => { const [wx, wy, ww, wr] = WALL[upright ? 'tall' : 'wide'][k], iw = upright ? Math.min(ww * vw, ww * vh * .47) : Math.min(ww * vw, ww * vh * 1.65); im.style.setProperty('--iw', iw + 'px'); im.style.transform = `translate(${wx * iw / ww}px, ${wy * iw / ww * (upright ? 1.1 : 1)}px) translateY(-50%) rotateY(${wr}deg)`; });
      const c = Math.min(span(t, .02, .2), final ? 1 : 1 - span(t, .72, .86)); show(cap, c);
      cap.style.translate = `0 ${(1 - ease(span(t, .02, .2))) * 28}px`;
    });
  }

  const target = () => clamp(-film.getBoundingClientRect().top / (film.offsetHeight - vh));
  function frame(time: number) {
    const dt = Math.min(100, time - before), beat = dt * .06; before = time;
    const goal = target(); cur += (goal - cur) * (1 - .86 ** beat); if (Math.abs(goal - cur) < .00002) cur = goal;
    mx += (gx - mx) * (1 - .94 ** beat); my += (gy - my) * (1 - .94 ** beat);
    watching += (aware - watching) * (1 - .94 ** beat);
    const idle = cur === last && Math.abs(aware - watching) < .002 && Math.abs(gx - mx) < .002 && Math.abs(gy - my) < .002;
    watchPointer(time, dt);
    if (!idle || cur < .06) {
      drawScene(cur, time); drawWorld(cur);
      show(intro, 1 - span(cur, .025, .065)); show(puton, Math.min(span(cur, .285, .31), 1 - span(cur, .365, .385)));
    }
    last = cur; request = requestAnimationFrame(frame);
  }
  const point = (e: PointerEvent) => { gx = e.clientX / vw * 2 - 1; gy = e.clientY / vh * 2 - 1; aware = 1; px = e.clientX; py = e.clientY; overLink = e.target instanceof Element && !!e.target.closest('a, button, summary, input'); };
  const leave = () => { gx = gy = aware = 0; };
  // Without a mouse, a tap on the bear does the same.
  const tap = (e: MouseEvent) => {
    if ((e as PointerEvent).pointerType === 'mouse' || cur >= TOP || swatAt >= 0 || !onFace(e.clientX, e.clientY) || (e.target as Element).closest('a, button, summary, input')) return;
    px = e.clientX; py = e.clientY; startSwat(performance.now());
  };
  stage.addEventListener('click', tap);
  addEventListener('resize', measure);
  if (mouse) { addEventListener('pointermove', point, { passive: true }); document.documentElement.addEventListener('pointerleave', leave); }
  root.querySelectorAll<HTMLImageElement>('.osd-stage img').forEach(i => { i.decode().catch(() => {}); });
  measure(); cur = target(); request = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(request); stage.removeEventListener('click', tap); removeEventListener('resize', measure); removeEventListener('pointermove', point); document.documentElement.removeEventListener('pointerleave', leave); gaze?.stop(); };
}
