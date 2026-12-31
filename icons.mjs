// The icons of the page, taken from three libraries when it is built: simple-icons (CC0) for logos, devicon (MIT) for the logos missing there, Phosphor (MIT) for everything that has no logo.
// They become one sheet of symbols in the page. The scene draws the same symbols on the blocks.
import { readFileSync } from "node:fs";
import * as simple from "simple-icons";
import { idOf } from "./src/iconid.mjs";

const file = (path) => new URL(`node_modules/${path}`, import.meta.url),
  logos = new Map(
    Object.values(simple)
      .filter((l) => l?.slug)
      .map((l) => [l.slug, l]),
  );
// Which picture stands for which tool: s = simple-icons, d = devicon, p = Phosphor.
const TOOLS = {
  AWS: "d:amazonwebservices/amazonwebservices-plain",
  Terraform: "s:terraform",
  Docker: "s:docker",
  Kubernetes: "s:kubernetes",
  "GitHub Actions": "s:githubactions",
  Helm: "s:helm",
  Serverless: "s:serverless",
  Vercel: "s:vercel",
  "Cloud Networking": "p:network",
  "Event-driven Architecture": "p:broadcast",
  "Content Delivery": "p:globe-hemisphere-west",
  "Infrastructure Testing": "p:flask",
  Runbooks: "p:book-open-text",
  "Multi-agent Systems": "p:robot",
  "LLM Integration": "p:brain",
  "Anthropic / Claude": "s:claude",
  OpenAI: "p:open-ai-logo",
  "Vercel AI SDK": "p:sparkle",
  Pydantic: "s:pydantic",
  "LLM Evaluation": "p:exam",
  TypeScript: "s:typescript",
  JavaScript: "s:javascript",
  Python: "s:python",
  Go: "s:go",
  "C#": "d:csharp/csharp-plain",
  Rust: "s:rust",
  "C / C++": "s:cplusplus",
  SQL: "p:table",
  React: "s:react",
  "Next.js": "s:nextdotjs",
  ".NET": "s:dotnet",
  "Auth.js": "p:key",
  FastAPI: "s:fastapi",
  "Tailwind CSS": "s:tailwindcss",
  "shadcn/ui": "s:shadcnui",
  MUI: "s:mui",
  Zod: "s:zod",
  Motion: "p:person-simple-run",
  "Three.js": "s:threedotjs",
  "Node.js": "s:nodedotjs",
  Fastify: "s:fastify",
  PostgreSQL: "s:postgresql",
  Redis: "s:redis",
  Prisma: "s:prisma",
  Supabase: "s:supabase",
  Drizzle: "s:drizzle",
  "Data Modeling": "p:tree-structure",
  SQLite: "s:sqlite",
  "Architecture Design": "p:compass-tool",
  "Decision Records": "p:signpost",
  "CI/CD": "p:infinity",
  Observability: "p:eye",
  Vitest: "s:vitest",
  Playwright: "d:playwright/playwright-plain",
  "Accessibility Testing": "p:person-arms-spread",
  Prometheus: "s:prometheus",
  Grafana: "s:grafana",
  DevSecOps: "p:shield-check",
  "Identity & Access": "p:fingerprint",
  "Policy-as-Code": "p:gavel",
  "IaC Security": "p:file-lock",
  "SAST / Secret Scanning": "p:magnifying-glass",
  "Supply-Chain Security": "p:package",
  GRC: "p:scales",
};
// Icons that stand next to words. The page asks for them with {icon:name}.
const WORDS = {
  github: "s:github",
  linkedin: "p:linkedin-logo",
  // On blocks a plain tick reads better than one in a box.
  check: "b:check",
  // Filled it could be anything soft.
  cloud: "b:cloud",
  "pencil-simple": "b:pencil-simple",
  x: "b:x",
  "radio-button": "b:radio-button",
};
function draw(source) {
  const [, kind, name] = source.match(/^(.):(.+)$/);
  if (kind === "s") {
    const l = logos.get(name);
    if (!l) throw new Error(`simple-icons has no ${name}`);
    return { box: "0 0 24 24", d: l.path };
  }
  const svg = readFileSync(
      kind === "d"
        ? file(`devicon/icons/${name}.svg`)
        : kind === "b"
          ? file(`@phosphor-icons/core/assets/bold/${name}-bold.svg`)
          : file(`@phosphor-icons/core/assets/fill/${name}-fill.svg`),
      "utf8",
    ),
    box = svg.match(/viewBox="([^"]+)"/)[1],
    d = [...svg.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]).join(" ");
  if (!d) throw new Error(`${name} has no shape`);
  return { box, d };
}
const used = new Map();
// An icon for the page. The words next to it say what it is, so it is silent for screen readers.
export function icon(name) {
  const source = TOOLS[name] ?? WORDS[name] ?? `p:${name}`;
  used.set(idOf(name), draw(source));
  return `<svg class="icon" aria-hidden="true"><use href="#${idOf(name)}"/></svg>`;
}
// All symbols that were asked for, once.
export const sheet = () =>
  `<svg id="icons" width="0" height="0" aria-hidden="true">${[...used]
    .map(
      ([id, { box, d }]) =>
        `<symbol id="${id}" viewBox="${box}"><path d="${d}"/></symbol>`,
    )
    .join("")}</svg>`;
