# NemoClaw 中文站

NVIDIA [NemoClaw](https://github.com/NVIDIA/NemoClaw) 的非官方中文文档与落地页，
跟随上游 **v0.1.0**（2026-12-04 发布）。

线上地址：<https://nemoclaw.ndjp.net>

## 技术栈

- **Nimbus**（`@cloudflare/nimbus-docs` 0.20.x）—— 基于 Astro 的文档框架，站点文件归仓库所有
- **Astro 7** + Tailwind CSS v4
- **pnpm** 作为包管理器（锁定 `pnpm-lock.yaml`）
- 静态输出，任何静态托管都能部署

## 本地开发

```bash
pnpm install
pnpm dev
```

打开终端里打印的地址。修改 `src/` 下的文件会热更新。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 本地开发服务器 |
| `pnpm build` | 生产构建，输出到 `dist/` |
| `pnpm preview` | 预览构建结果 |
| `pnpm typecheck` | `astro check` 类型检查 |
| `pnpm lint:docs` | 校验 frontmatter 与内部链接 |

## 目录结构

```text
src/
├── content/docs/          # 文档页面（Markdown / MDX）
│   ├── index.mdx          # 落地页（mode: custom）
│   ├── overview.mdx       # 概览
│   ├── quickstart.mdx     # 快速开始
│   └── ...
├── components/
│   ├── landing/           # 落地页区块组件
│   └── ui/                # Nimbus 脚手架自带的 UI 组件
├── layouts/               # BaseLayout / DocsLayout
├── pages/                 # 路由、OG 图、llms.txt
└── styles/globals.css     # 设计令牌与品牌色
```

内容路由与侧边栏在 `astro.config.ts` 中配置；站点标题、描述、GitHub 链接也在这里。

## 内容来源

中文内容依据上游公开资料整理：

- 上游仓库 README 与 `v0.1.0` 发布说明
- 官方文档 <https://docs.nvidia.com/nemoclaw/latest/>
- CLI 命令参考与平台矩阵

术语保留英文原词（如 sandbox、blueprint、onboard），便于与 CLI 输出对照。

## 部署

推送到 `main` 后由 `.github/workflows/deploy.yml` 构建并发布到 GitHub Pages。
自定义域名来自 `public/CNAME`（构建时复制到 `dist/`）。

## 许可

站点内容以 Apache License 2.0 发布；NemoClaw 及其文档版权归 NVIDIA 所有。
