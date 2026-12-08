import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import nimbus, {
  defineConfig as defineNimbusConfig,
} from "@cloudflare/nimbus-docs";
import { tableScroll } from "@cloudflare/nimbus-docs/markdown";

const nimbusConfig = defineNimbusConfig({
  site: "https://nemoclaw.ndjp.net",
  title: "NemoClaw",
  description:
    "NVIDIA NemoClaw Agent Configs：用一份 YAML 在 NVIDIA OpenShell 沙箱中部署 OpenClaw、Hermes 等智能体，plan 预览、apply 应用，凭据与出站策略由网关统一管理。",
  locale: "zh",
  github: "https://github.com/bbylw/NemoClaw-CN",
  socialImageAlt: "NVIDIA NemoClaw 文档",
  sidebar: {
    items: [
      {
        label: "开始使用",
        items: ["overview", "install", "quickstart"],
      },
      {
        label: "智能体与推理",
        items: ["agent-configs", "agents", "inference", "state"],
      },
      {
        label: "构建与部署",
        items: ["kubernetes", "cli"],
      },
      {
        label: "安全",
        items: ["security", "network-policy"],
      },
      {
        label: "参考",
        items: ["limits", "troubleshooting", "release-notes", "community", "migration"],
      },
    ],
  },
});

export default defineConfig({
  output: "static",
  // Older pages from the v0 documentation set redirect to their v1 homes.
  redirects: {
    "/platforms": "/limits",
    "/how-it-works": "/agent-configs",
    "/sandboxes": "/state",
  },
  // Inline the CSS so a page still renders when a browser or CDN serves HTML
  // cached from an earlier deploy: hashed stylesheets are deleted on the next
  // build, and a missing stylesheet leaves the whole page unstyled.
  build: { inlineStylesheets: "always" },
  vite: {
    plugins: [tailwindcss()],
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "hover",
  },
  integrations: [
    nimbus(nimbusConfig, {
      rules: {
        "nimbus/frontmatter-shape": "error",
        "nimbus/internal-link": "error",
      },
      markdown: {
        hastPlugins: [tableScroll()],
        features: { headingAttributes: true },
      },
    }),
  ],
});
