// The name of an icon's symbol in the page, for the build and for the scene.
export const idOf = (name) =>
  "i-" +
  name
    .toLowerCase()
    .replaceAll("#", "sharp")
    .replaceAll("+", "p")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
