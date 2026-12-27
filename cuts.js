// Positions are integer ticks on the story section. Intro and credits stay fixed.
// A shot owns each commit from its first index up to the following shot.
const CinemaCuts = (() => {
  const LEAD = 0.07,
    BODY = 0.84,
    TICKS = 10000,
    GAP = 300,
    MAX = 12;
  const scenes = ["orbit", "files", "city"],
    motions = ["still", "push", "pull", "drift"],
    transitions = ["cut", "fade", "wipe"];
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const time = (tick) => LEAD + (BODY * tick) / TICKS;
  const validate = (input, count, files) => {
    if (
      !Array.isArray(input) ||
      input.length < 1 ||
      input.length > MAX ||
      !Number.isInteger(count) ||
      count < 1
    )
      throw Error("Invalid shot list.");
    let last = -1,
      prev = -GAP;
    return input.map((row, i) => {
      const { from, tick, scene, motion, enter } = row || {};
      if (
        !Number.isInteger(from) ||
        from <= last ||
        from >= count ||
        !Number.isInteger(tick) ||
        tick - prev < GAP ||
        tick > TICKS - GAP ||
        (!i && (tick !== 0 || from !== 0)) ||
        !scenes.includes(scene) ||
        (scene === "files" && !files) ||
        !motions.includes(motion) ||
        !transitions.includes(enter)
      )
        throw Error("Invalid shot " + (i + 1) + ".");
      last = from;
      prev = tick;
      return { from, tick, scene, motion, enter };
    });
  };
  function initial(count, files) {
    const shots = [
      { from: 0, tick: 0, scene: "orbit", motion: "push", enter: "cut" },
    ];
    if (count >= 5) {
      if (files)
        shots.push({
          from: Math.floor(count * 0.36),
          tick: 3600,
          scene: "files",
          motion: "drift",
          enter: "fade",
        });
      shots.push({
        from: Math.floor(count * (files ? 0.7 : 0.56)),
        tick: files ? 7000 : 5600,
        scene: "city",
        motion: "pull",
        enter: "wipe",
      });
    }
    return shots;
  }
  function span(shots, id, count) {
    const shot = shots[id],
      next = shots[id + 1];
    return {
      first: shot.from,
      stop: next?.from ?? count,
      left: shot.tick,
      right: next?.tick ?? TICKS,
    };
  }
  function locate(shots, progress, count) {
    const tick = clamp(((progress - LEAD) / BODY) * TICKS, 0, TICKS);
    const shot = shots.findLastIndex((s) => s.tick <= tick + 1e-8);
    const { first, stop, left, right } = span(shots, shot, count);
    const local = clamp((tick - left) / (right - left), 0, 1);
    const index = Math.min(
      stop - 1,
      first + Math.floor(local * (stop - first) + 1e-9),
    );
    return { index, shot, local };
  }
  function place(shots, index, count) {
    const id = shots.findLastIndex((s) => s.from <= index);
    const { first, stop, left, right } = span(shots, id, count);
    return time(left + ((index - first) * (right - left)) / (stop - first));
  }
  function position(shots, index, count) {
    return shots
      ? place(shots, index + 0.5, count)
      : LEAD + (BODY * (index + 0.5)) / count;
  }
  function retime(shots, base, count) {
    if (!shots || base <= LEAD || base >= LEAD + BODY) return base;
    return place(shots, ((base - LEAD) / BODY) * count, count);
  }
  function cues(cards, shots, count) {
    return shots
      ? cards.map((card) => ({
          ...card,
          start: retime(shots, card.start, count),
        }))
      : cards;
  }
  function split(shots, index, count) {
    if (
      shots.length >= MAX ||
      !Number.isInteger(index) ||
      index <= 0 ||
      index >= count ||
      shots.some((s) => s.from === index)
    )
      return null;
    const id = shots.findLastIndex((s) => s.from < index);
    const { left, right, first, stop } = span(shots, id, count);
    if (right - left < GAP * 2) return null;
    const tick = clamp(
      Math.round(left + ((right - left) * (index - first)) / (stop - first)),
      left + GAP,
      right - GAP,
    );
    const next = [...shots];
    next.splice(id + 1, 0, { ...shots[id], from: index, tick, enter: "cut" });
    return next;
  }
  function join(shots, id) {
    if (id <= 0 || id >= shots.length || !Number.isInteger(id)) return null;
    return shots.filter((_, i) => i !== id);
  }
  function limits(shots, id) {
    return {
      min: shots[id - 1].tick + GAP,
      max: (shots[id + 1]?.tick ?? TICKS) - GAP,
    };
  }
  function move(shots, id, tick) {
    if (
      !Number.isInteger(id) ||
      id < 1 ||
      id >= shots.length ||
      !Number.isFinite(tick)
    )
      return null;
    const { min, max } = limits(shots, id);
    return shots.map((s, i) =>
      i === id ? { ...s, tick: clamp(Math.round(tick), min, max) } : s,
    );
  }
  return {
    LEAD,
    BODY,
    TICKS,
    GAP,
    MAX,
    time,
    validate,
    initial,
    span,
    locate,
    position,
    retime,
    cues,
    split,
    join,
    limits,
    move,
  };
})();
if (typeof module !== "undefined") module.exports = CinemaCuts;
