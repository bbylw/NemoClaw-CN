import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import nimbus, {
  defineConfig as defineNimbusConfig,
} from "@cloudflare/nimbus-docs";
import { tableScroll } from "@cloudflare/nimbus-docs/markdown";

const nimbusConfig = defineNimbusConfig({
  site: "https://nemoclaw.ndjp.net",
  title: "NemoClaw 中文文档",
  description:
    "NVIDIA NemoClaw 中文站：在 NVIDIA OpenShell 沙箱中安全运行 OpenClaw、Hermes 与 LangChain Deep Agents，托管推理、声明式网络策略、开箱即用的生命周期管理。",
  locale: "zh",
  github: "https://github.com/bbylw/NemoClaw-CN",
  socialImageAlt: "NVIDIA NemoClaw 中文文档",
  sidebar: {
    items: [
      {
        label: "开始使用",
        items: ["overview", "quickstart", "agents", "platforms"],
      },
      {
        label: "核心概念",
        items: ["how-it-works", "security"],
      },
      {
        label: "操作指南",
        items: ["inference", "network-policy", "sandboxes", "cli"],
      },
      {
        label: "参考",
        items: ["troubleshooting", "release-notes", "community"],
      },
    ],
  },
});

export default defineConfig({
  output: "static",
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
