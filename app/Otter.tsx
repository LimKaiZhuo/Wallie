import { memo, useLayoutEffect, useRef, useState } from "react";

type Page = "Wallet" | "Activity" | "Plan";
type Pose =
  | "rest"
  | "left"
  | "right"
  | "center"
  | "up"
  | "farLeft"
  | "farRight"
  | "half"
  | "blink";

// A river otter holding a banknote above the water. Every edge falls on a 32px grid.
// The second half is mirrored, apart from the lighting and the eye highlights.
const body = [
  "................",
  "............####",
  ".........###llll",
  ".......##lllaaaa",
  "....###llaaaaaaa",
  "...#la#aaaaaaaaa",
  "..#laaaaaaaabaaa",
  "..#adbaaaaaaaaaa",
  "..#abaaaaaaaaaaa",
  "...#aaaaaaaaaaaa",
  "..#laaaaaaaaaaaa",
  "..#aaaaaaffaaaaa",
  ".#laaaafffffaaaa",
  ".#aaaafffffffaaa",
  ".#aaaaffffffffmm",
  ".#aaaafffffff###",
  ".#aaaappfffmm###",
  ".#baapppfmmmmn##",
  "..#baaffmmwmmmm#",
  "..#bbaffmmmwmmm#",
  "...#baffmmmm##mm",
  "....#baffmmmww##",
  ".....##bffffmmmf",
  ".....#ab........",
  "....#aaa........",
  "....#aa#........",
  "..tt##la........",
  ".tuu#lah........",
  "tuuu#ahh........",
  ".ttuu###........",
  "...ttuuu........",
  "......tttttttttt",
];
const ink: Record<string, string> = {
  "#": "#432c25",
  a: "#b9683b",
  l: "#df9256",
  b: "#884529",
  d: "#6a3a2c",
  f: "#f3bc7a",
  m: "#ffe2ad",
  w: "#fff0cf",
  p: "#ee8764",
  n: "#9d6447",
  t: "#047d72",
  u: "#65d7bc",
  h: "#cc804a",
};
function drawing(pose: Pose) {
  const grid = body.map((half) => {
    const side = [...half].map((k) => ink[k] || "");
    return side.concat(side.slice().reverse());
  });
  const put = (x: number, y: number, color: string) => {
    grid[y][x] = color;
  };
  const dark = "#271e20",
    muzzle = "#ffe7b9";
  // Muzzle, whiskers and paws are independent of the eyes.
  const mirror = (x: number, y: number, c: string) => {
    put(x, y, c);
    put(31 - x, y, c);
  };
  for (let x = 13; x <= 15; x++) mirror(x, 15, dark);
  for (let x = 13; x <= 15; x++) mirror(x, 16, dark);
  mirror(14, 17, dark);
  mirror(15, 17, dark);
  put(14, 15, "#865948");
  put(15, 15, "#865948");
  for (let i = 0; i < 3; i++) mirror(13 + i, 20, ink["#"]);
  mirror(15, 20, muzzle);
  mirror(12, 19, ink["#"]);
  mirror(14, 21, muzzle);
  for (let x = 0; x <= 4; x++) {
    mirror(x, 17, x === 4 ? ink.b : "#67402d");
    mirror(x, 20 - Math.floor((x + 1) / 3), "#67402d");
  }
  mirror(9, 18, ink.n);
  mirror(10, 19, ink.n);
  // Mint banknote with a dark frame, security marks and an oval medallion.
  const note = [
    "DDDDDDDDDDDDDDDD",
    "DGGLLLLLLLLLLGGD",
    "DGLMMMLDDLMMMLGD",
    "DMLGGLDDDDLGGLMD",
    "DMLGGLDDDDLGGLMD",
    "DGLMMMLDDLMMMLGD",
    "DGGLLLLLLLLLLGGD",
    "DDDDDDDDDDDDDDDD",
  ];
  const colors: Record<string, string> = {
    D: "#084a37",
    G: "#23875d",
    M: "#8ce69e",
    L: "#dcffc2",
  };
  note.forEach((line, j) =>
    [...line].forEach((cell, i) => put(8 + i, 23 + j, colors[cell])),
  );
  // Both paws curl over the short edges of the bill.
  for (const [j, line] of [
    "###",
    "lhh#",
    "ahha#",
    "aaha#",
    "baa#",
    "###",
  ].entries()) {
    [...line].forEach((cell, x) => mirror(x + 5, j + 25, ink[cell]));
  }
  for (let x = 10; x < 16; x++) mirror(x, 31, ink.t);
  // One moving eye occupies 4 by 5 cells. A single catchlight stays at upper left.
  const dx =
    pose === "farLeft"
      ? -2
      : pose === "farRight"
        ? 2
        : pose === "left"
          ? -1
          : pose === "right"
            ? 1
            : 0;
  const dy =
    pose === "center" || pose === "farLeft" || pose === "farRight"
      ? 1
      : pose === "up"
        ? -1
        : 0;
  const pixels =
    pose === "blink"
      ? ["....", "....", "####", "....", "...."]
      : pose === "half"
        ? ["....", ".##.", "####", ".##.", "...."]
        : [".##.", "#*##", "####", "####", ".##."];
  for (const start of [7, 21]) {
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 4; x++) {
        const px = pixels[y][x];
        if (px !== ".")
          put(start + x + dx, 10 + y + dy, px === "*" ? "#fffaf0" : dark);
      }
  }
  // Merge runs of a single color into one SVG path, with no interpolation.
  const layers = new Map<string, string>();
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32;) {
      const color = grid[y][x];
      let end = x + 1;
      while (end < 32 && grid[y][end] === color) end++;
      if (color)
        layers.set(
          color,
          (layers.get(color) || "") +
            "M" +
            x +
            " " +
            y +
            "h" +
            (end - x) +
            "v1H" +
            x +
            "Z",
        );
      x = end;
    }
  }
  return [...layers].map(([c, d]) => <path key={c} fill={c} d={d} />);
}
const frames = new Map<Pose, ReturnType<typeof drawing>>();
export function Face({ pose }: { pose: Pose }) {
  if (!frames.has(pose)) frames.set(pose, drawing(pose));
  return (
    <svg
      className="otter"
      xmlns="http://www.w3.org/2000/svg"
      width="32"
      height="32"
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-pose={pose}
    >
      {frames.get(pose)}
    </svg>
  );
}

export const Otter = memo(function Otter({
  page,
  covered,
}: {
  page: Page;
  covered: boolean;
}) {
  const [pose, setPose] = useState<Pose>("rest");
  const last = useRef(page);
  const idleTurn = useRef(0);
  useLayoutEffect(() => {
    const switching = last.current !== page;
    last.current = page;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let pending: number | undefined,
      mounted = true,
      away = false;
    const canMove = () =>
      mounted && !away && !document.hidden && !covered && !media.matches;
    function clear() {
      if (pending !== undefined) window.clearTimeout(pending);
      pending = undefined;
    }
    function later(ms: number, fn: () => void) {
      if (!canMove()) return;
      clear();
      pending = window.setTimeout(() => {
        pending = undefined;
        if (canMove()) fn();
      }, ms);
    }
    function idle() {
      setPose("rest");
      later(3600 + Math.floor(Math.random() * 2900), () => {
        if (++idleTurn.current % 3 === 2) {
          setPose(
            (["left", "up", "right"] as const)[Math.floor(Math.random() * 3)],
          );
          later(480, idle);
        } else {
          setPose("half");
          later(45, () => {
            setPose("blink");
            later(88, () => {
              setPose("half");
              later(46, idle);
            });
          });
        }
      });
    }
    function sync() {
      clear();
      setPose("rest");
      if (canMove()) idle();
    }
    function back() {
      away = false;
      sync();
    }
    function leave() {
      away = true;
      sync();
    }
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", back);
    if (media.addEventListener) media.addEventListener("change", sync);
    else media.addListener?.(sync);
    if (switching && canMove()) {
      if (page === "Activity") {
        setPose("center");
        later(655, idle);
      } else {
        const left = page === "Wallet",
          near = left ? "left" : "right";
        setPose(near);
        later(62, () => {
          setPose(left ? "farLeft" : "farRight");
          later(590, () => {
            setPose(near);
            later(68, idle);
          });
        });
      }
    } else sync();
    return () => {
      mounted = false;
      clear();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", back);
      if (media.removeEventListener) media.removeEventListener("change", sync);
      else media.removeListener?.(sync);
    };
  }, [page, covered]);
  return <Face pose={pose} />;
});
