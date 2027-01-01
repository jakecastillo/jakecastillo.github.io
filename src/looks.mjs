// Every topic has a look of its own. Only data, so that the text page gets its colours from here, too.
// Every setting: ground, stage colour and radius, build size [width, height, centre], camera turn and tilt, light, lamp, side of the words, board and text colour
export const WHITE = "#fffdf8",
  CREAM = "#f8f1e3",
  // "sh" is how dark a shadow is. On dark ground it has to be stronger to be seen.
  LOOK = {
    hero: {
      sh: 0.42,
      g: "#2440e0",
      f: "#3350ef",
      R: 8.4,
      y: 0.62,
      p: 0.3,
      l: ["#fff1da", 2.6, 0.62],
      tall: 0.62,
    },
    cube: {
      sh: 0.42,
      g: "#2440e0",
      f: "#3350ef",
      R: 8.4,
      y: 0.7,
      p: 0.3,
      l: ["#fff1da", 2.6, 0.62],
    },
    // The four floors of the cube, one for each kind of work.
    floors: {
      sh: 0.42,
      g: "#2440e0",
      f: "#3350ef",
      R: 8.4,
      y: 0.6,
      p: 0.24,
      l: ["#fff1da", 2.6, 0.62],
    },
    tools: {
      g: "#f2ece0",
      f: "#e4dac4",
      R: 14,
      y: 0.5,
      p: 0.3,
      l: ["#fff4e4", 2.4, 0.62],
    },
    cloud: {
      g: "#ffbf2b",
      f: "#ffd057",
      R: 9.4,
      // Almost from the front, so that the shape of the cloud is clear and the springs below it can be seen.
      y: 0.2,
      p: 0.15,
      l: ["#fff4e4", 2.6, 0.62],
      close: 1.03,
    },
    laptop: {
      g: "#f6a9c4",
      f: "#fbc3d6",
      R: 9,
      // From the side where the data goes in, and from high enough to see the keys.
      y: -0.4,
      p: 0.36,
      l: ["#fff0dc", 2.5, 0.62],
      right: true,
    },
    lock: {
      sh: 0.42,
      g: "#0e4d40",
      f: "#166152",
      R: 9,
      y: 0.42,
      p: 0.2,
      l: ["#ffe6bd", 1.9, 0.46],
      k: ["#6df0b2", 0, 0, 2, 3],
      // One base for several repositories. The padlocks are tall, so they stand beside the words and not below them.
      wide: true,
      aside: 0.2,
      steep: 0.7,
      // Planks and closed entries. The warm light adds the red they lack.
      bars: "#00543f",
    },
    gate: {
      g: "#c9b8ff",
      f: "#dbd0ff",
      R: 11,
      // So far from the side that there is light between the posts of the gate.
      y: 0.5,
      p: 0.24,
      l: ["#fff4e4", 2.4, 0.6],
      k: ["#6df0b2", 26, -1, 2.4, 0],
      // The belt runs across the whole screen, below the words. An upright screen sees it from the corner.
      steep: 0.98,
      wide: true,
      aside: 0.09,
      close: 0.96,
    },
    // The floor is the sea.
    lighthouse: {
      g: "#ef7a63",
      f: "#62bfd8",
      R: 9.8,
      y: 0.36,
      p: 0.18,
      l: ["#fff4e4", 2.5, 0.62],
      // The tower stands far back and the applications far in front: seen from above that takes more height than the build needs.
      close: 1.07,
    },
    stairs: {
      g: "#8ccbeb",
      f: "#a9dcf5",
      R: 11,
      y: -0.16,
      p: 0.13,
      l: ["#fff4e4", 2.5, 0.62],
      // It climbs across the whole screen, from below the words to the other side. An upright screen sees it more from the front, so it is larger there.
      steep: -0.86,
      wide: true,
    },
    bridge: {
      g: "#b2e695",
      f: "#c7eeb0",
      R: 10.4,
      y: 0.22,
      p: 0.3,
      l: ["#fff4e4", 2.5, 0.62],
      wide: true,
      aside: 0.07,
    },
    camera: {
      g: "#ff7a45",
      f: "#ff925f",
      R: 8.6,
      // From the side of the button, and from high enough to see who stands on it.
      y: -0.36,
      p: 0.24,
      l: ["#ffe2b8", 2.6, 0.6],
      // The flash, where it meets them: near the camera itself it would only light that.
      k: ["#fff6e0", 0, -0.4, 2.9, 6.6],
      right: true,
      near: 1.05,
    },
    arcade: {
      sh: 0.55,
      g: "#1d1544",
      f: "#2a1f60",
      R: 8,
      // From above, so that nobody on the desk stands before the line where the notes are met, and nearly from the front, so that its lanes are easy to read.
      y: -0.22,
      p: 0.3,
      l: ["#b9c2ff", 1.3, 0.36],
      // Without a colour of its own, so that the lamps are as warm a yellow as everywhere.
      k: ["#d8cdea", 19, 0, 6.4, 4],
    },
    car: {
      g: "#69d3c6",
      f: "#8cdfd5",
      R: 10,
      // On the road, seen from the side. An upright screen sees it coming.
      y: 0.3,
      p: 0.12,
      steep: 1.1,
      high: 0.3,
      l: ["#fff4e4", 2.5, 0.62],
      wide: true,
      close: 1.06,
    },
    table: {
      sh: 0.42,
      g: "#2440e0",
      f: "#3350ef",
      R: 8.8,
      y: 0.2,
      p: 0.36,
      l: ["#ffc890", 2.7, 0.5],
    },
  };
// Which of them a section has, by its data attributes: a name of its own, for the cube its tone, or else the name of its build.
export const lookOf = ({ b, n, tone }) =>
  n || (tone && b === "cube" ? tone : b);
