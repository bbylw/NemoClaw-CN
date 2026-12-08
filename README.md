<!-- SPDX-FileCopyrightText: Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved. -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# NemoClaw

> 本文是 [NVIDIA/NemoClaw 仓库 `v1` 分支 README](https://github.com/NVIDIA/NemoClaw/blob/v1/README.md) 的中文翻译（非官方）。如有出入，以英文原文为准。

> [!NOTE]
> 使用 Agent Configs，用 YAML 描述一次智能体部署，再通过 CLI 预览并应用。
> [了解 Agent Configs](https://docs.nvidia.com/nemoclaw/v1/overview)，或[跟着 v0.1.0 首次部署教程动手](https://docs.nvidia.com/nemoclaw/v1/get-started)。
> 如果你在用 [NemoClaw v0](https://github.com/NVIDIA/NemoClaw/tree/v0)，请[在独立部署中评估 NemoClaw Agent Configs](https://docs.nvidia.com/nemoclaw/v1/migration)，不要改动原有环境。

## NemoClaw Agent Configs

用一份 YAML 文件配置并部署沙箱化的 AI 智能体。
选择智能体、模型、工具与网络访问，然后通过 CLI 或 Rust SDK 预览并应用部署变更。

[安装 v0.1.0 CLI](https://docs.nvidia.com/nemoclaw/v1/install)，再跟着[首次部署教程](https://docs.nvidia.com/nemoclaw/v1/get-started)确认 OpenClaw 能正常回复。

Windows ARM64 没有原生安装包，请[在 WSL2 中从源码引导](https://docs.nvidia.com/nemoclaw/v1/from-source)。

<a href="https://docs.nvidia.com/nemoclaw/v1/get-started#gh-light-mode-only">
  <picture>
    <source media="(max-width: 700px)" srcset="https://raw.githubusercontent.com/NVIDIA/NemoClaw/v1/docs/assets/deployment-workflow-mobile-light.svg">
    <img src="https://raw.githubusercontent.com/NVIDIA/NemoClaw/v1/docs/assets/deployment-workflow-light.svg" alt="定义、计划并应用一次 NemoClaw 部署。打开发布部署教程。">
  </picture>
</a>
<a href="https://docs.nvidia.com/nemoclaw/v1/get-started#gh-dark-mode-only">
  <picture>
    <source media="(max-width: 700px)" srcset="https://raw.githubusercontent.com/NVIDIA/NemoClaw/v1/docs/assets/deployment-workflow-mobile.svg">
    <img src="https://raw.githubusercontent.com/NVIDIA/NemoClaw/v1/docs/assets/deployment-workflow.svg" alt="定义、计划并应用一次 NemoClaw 部署。打开发布部署教程。">
  </picture>
</a>

### 可以做什么

用 NemoClaw Agent Configs 配置和运维沙箱化的智能体：

| 目标 | 做法 |
|---|---|
| 运行沙箱化的智能体 | 在 NVIDIA OpenShell 沙箱中部署 OpenClaw 或 Hermes，并通过其[原生接口](https://docs.nvidia.com/nemoclaw/v1/interfaces)连接。 |
| 连接模型 | 使用托管端点，或运行受管的 vLLM、Ollama、llama.cpp 服务，详见[推理配置](https://docs.nvidia.com/nemoclaw/v1/inference)。 |
| 添加技能与工具 | 加载[技能目录](https://docs.nvidia.com/nemoclaw/v1/agents#skills-on-a-mounted-volume)，并连接 [MCP 服务器](https://docs.nvidia.com/nemoclaw/v1/agents#additional-agent-integrations)。 |
| 设置访问权限 | 声明[网络策略](https://docs.nvidia.com/nemoclaw/v1/sandbox-network)，并让 [API 凭据](https://docs.nvidia.com/nemoclaw/v1/agents#key-authenticated-apis)经 OpenShell 转发。 |
| 持久化文件 | 需要在沙箱被替换后依然保留的文件，放到[挂载存储](https://docs.nvidia.com/nemoclaw/v1/state#keeping-agent-files-on-mounted-volumes)。仅保留文件并不会恢复对话。 |

### Agent Configs 带来了什么变化

NemoClaw Agent Configs 用"期望状态"的工作流取代了过去分散的生命周期命令。
一份 YAML 文件即可描述整个部署，因此你可以在变更影响运行中的智能体之前先审阅。
`nemoclaw plan` 预览变更，`nemoclaw apply` 应用变更。

| 新工作流 | 做法 |
|---|---|
| 改一个设置，再用同一份 YAML 重新部署 | 修改文件中的设置，例如[服务暴露](https://docs.nvidia.com/nemoclaw/v1/interfaces#exposing-a-service-through-the-gateway)的 `targetPort`，然后预览、应用；若 apply 失败再重试。这个改动会就地更新运行中的沙箱；[其他变更](https://docs.nvidia.com/nemoclaw/v1/usage#choosing-the-change-path)（例如调整沙箱的 CPU 或内存上限）则会替换沙箱。 |
| 在现有沙箱里重启已停止的智能体 | 当 `nemoclaw plan` 报告 `agent runtime is not running` 时，对同一份 YAML 执行 apply，即可让智能体在其沙箱中重新启动，文件得以保留。重新 apply 无法修复"能运行但不作答"的智能体，参见[替换不可用的运行时](https://docs.nvidia.com/nemoclaw/v1/usage#replacing-workloads-after-an-unusable-runtime)。 |
| 重试被中断的部署 | 排除原因后，用原来的 bundle、YAML 与状态目录再次 apply。请先阅读[中断操作的恢复](https://docs.nvidia.com/nemoclaw/v1/usage#recovering-an-interrupted-operation)：智能体启动失败后，重试会在新沙箱中创建智能体，并删除旧沙箱中的文件。 |
| 同时部署多个不同的智能体 | 在一份 YAML 中声明多个智能体，各自拥有独立的沙箱、网络策略与模型选择，参见[多沙箱示例](https://github.com/NVIDIA/NemoClaw/blob/v1/examples/features/multiple-sandboxes.yaml)。 |
| 在 Kubernetes 或 OpenShift 上以 Pod 形式部署智能体 | 在现有集群上把每个智能体的沙箱作为 Pod 运行，所用镜像与 Docker、Podman 一致。查看[集群前提条件](https://docs.nvidia.com/nemoclaw/v1/kubernetes#preparing-for-either-gateway)、[OpenShift 上的差异](https://docs.nvidia.com/nemoclaw/v1/openshift#what-differs-on-openshift)与[平台限制](https://docs.nvidia.com/nemoclaw/v1/limits#platforms-models-and-placement)。 |

支持范围取决于所选的智能体、镜像、模型与平台。
选择配置之前，请先查看[当前限制](https://docs.nvidia.com/nemoclaw/v1/limits)。
[不在范围内](https://docs.nvidia.com/nemoclaw/v1/out-of-scope)说明了 Agent Configs 有意留给其他组件的能力。

### 观察一次部署

[![观看 NemoClaw 以详细输出执行 plan、apply 与 destroy](https://raw.githubusercontent.com/NVIDIA/NemoClaw/v1/docs/assets/terminal-lifecycle-verbose.png)](https://raw.githubusercontent.com/NVIDIA/NemoClaw/v1/docs/assets/terminal-lifecycle-verbose.mp4)

这段 43 秒的[生命周期录屏](https://raw.githubusercontent.com/NVIDIA/NemoClaw/v1/docs/assets/terminal-lifecycle-verbose.mp4)演示了带 `--verbose` 的 plan、apply 与 destroy。镜像已缓存，plan 审阅的停顿也被缩短。录屏不会发起推理请求。

## 从这里开始

- [理解 NemoClaw](https://docs.nvidia.com/nemoclaw/v1/overview)。
- [开始使用 NemoClaw Agent Configs](https://docs.nvidia.com/nemoclaw/v1/get-started)。
- [通过 onboarding 编写部署 YAML](https://docs.nvidia.com/nemoclaw/v1/onboard)。
- 浏览[随仓库发布的示例](https://github.com/NVIDIA/NemoClaw/blob/v1/examples/README.md)，了解聚焦的智能体配置、部署特性与平台配置。
- 浏览[社区配方](#社区配方)，这些用例把智能体配置与技能、服务及其他工具组合起来。
- [从源码构建 NemoClaw](https://docs.nvidia.com/nemoclaw/v1/build)，用于自定义修订版本或仅构建的目标。
- 在 Apple 芯片 Mac 或 WSL2 中[从源码构建并引导](https://docs.nvidia.com/nemoclaw/v1/from-source)。
- [配置与运维一次部署](https://docs.nvidia.com/nemoclaw/v1/usage)。
- [使用 SDK](https://docs.nvidia.com/nemoclaw/v1/sdk)。
- [浏览全部文档](https://docs.nvidia.com/nemoclaw/v1/index)。

### 社区配方

[NVIDIA/nemoclaw-community](https://github.com/NVIDIA/nemoclaw-community) 收录了带部署 YAML、技能、配套服务与安装步骤的用例配方。
可以先从这些 Agent Configs 配方看起：

- [NV Tech Assistant](https://github.com/NVIDIA/nemoclaw-community/tree/main/examples/recipes/nvidia/nv-tech-assistant-agent-configs) 运行 OpenClaw，并借助技能从被允许的来源回答 NVIDIA 技术问题。
- [Deep Research Worker](https://github.com/NVIDIA/nemoclaw-community/tree/main/examples/recipes/community/deep-research-worker/agent-configs) 通过一个委派研究任务的技能，让 OpenClaw 连接独立的 DeepAgents worker。

每个配方都会说明所需的 NemoClaw 版本、凭据与限制。

## 路线图

[GitHub 里程碑](https://github.com/NVIDIA/NemoClaw/milestones)跟踪计划中的工作，包括 [GTC DC 2026](https://github.com/NVIDIA/NemoClaw/milestone/12)、[面向 Agent Configs 的 NemoClaw v0 计划特性](https://github.com/NVIDIA/NemoClaw/milestone/14)，以及 [GTC SJC 2027](https://github.com/NVIDIA/NemoClaw/milestone/13)。
仅被列入里程碑并不代表承诺了交付时间。
当前支持范围请查看 [NemoClaw v0 任务对照](https://docs.nvidia.com/nemoclaw/v1/migration)与[当前限制](https://docs.nvidia.com/nemoclaw/v1/limits)。

## 参与贡献

每次贡献都要遵循[提交签名说明](https://github.com/NVIDIA/NemoClaw/blob/v1/CONTRIBUTING.md#signing-your-work)。
阅读[被接受的范围](https://github.com/NVIDIA/NemoClaw/blob/v1/internal-docs/design/scope.md)，并遵循 [AGENTS.md](https://github.com/NVIDIA/NemoClaw/blob/v1/AGENTS.md) 中的仓库工作流与必需检查。
说明性文字请遵循 [WRITING.md](https://github.com/NVIDIA/NemoClaw/blob/v1/WRITING.md)，文档改动请参考[文档贡献指南](https://github.com/NVIDIA/NemoClaw/blob/v1/internal-docs/contributing/documentation.md)。
潜在漏洞请通过 [SECURITY.md](https://github.com/NVIDIA/NemoClaw/blob/v1/SECURITY.md) 中的私有渠道报告。

## 许可

NemoClaw 原创代码使用 [Apache-2.0](https://github.com/NVIDIA/NemoClaw/blob/v1/LICENSE)。

仓库包含以下 vendored crate：

- `tf-provider` 使用 [Apache-2.0](https://github.com/NVIDIA/NemoClaw/blob/v1/crates/vendor/tf-provider/LICENSE)。其[来源说明](https://github.com/NVIDIA/NemoClaw/blob/v1/crates/vendor/tf-provider/NOTICE.md)标明了上游修订版本与 NemoClaw 的改动。
- `openshell-sdk` 使用 [Apache-2.0](https://github.com/NVIDIA/NemoClaw/blob/v1/crates/vendor/openshell-sdk/LICENSE)。其[来源说明](https://github.com/NVIDIA/NemoClaw/blob/v1/crates/vendor/openshell-sdk/NOTICE.md)记录了上游修订版本与清单变更。该 SDK 还包含[第三方许可与声明](https://github.com/NVIDIA/NemoClaw/blob/v1/crates/vendor/openshell-sdk/THIRD-PARTY-NOTICES)。
