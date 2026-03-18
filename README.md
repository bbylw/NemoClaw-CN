# NVIDIA NemoClaw：OpenShell 的 OpenClaw 插件

<!-- start-badges -->
[![License](https://img.shields.io/badge/License-Apache_2.0-blue)](https://github.com/NVIDIA/NemoClaw/blob/main/LICENSE)
[![Security Policy](https://img.shields.io/badge/Security-Report%20a%20Vulnerability-red)](https://github.com/NVIDIA/NemoClaw/blob/main/SECURITY.md)
[![Project Status](https://img.shields.io/badge/status-alpha-orange)](https://github.com/NVIDIA/NemoClaw/blob/main/docs/about/release-notes.md)
<!-- end-badges -->

NVIDIA NemoClaw 是一个开源技术栈，用于安全地运行 [OpenClaw](https://openclaw.ai) 常驻助手。它安装了 [NVIDIA OpenShell](https://github.com/NVIDIA/OpenShell) 运行时（属于 [NVIDIA Agent Toolkit](https://docs.nvidia.com/nemo/agent-toolkit/latest) 的一部分），这是一个用于运行自主代理的安全环境，推理通过 [NVIDIA 云](https://build.nvidia.com) 进行路由。

> **Alpha 阶段软件**
> 
> NemoClaw 处于早期阶段。可能会有一些不完善的地方。我们正在朝着生产就绪的沙箱编排方向发展，但起点是让您的环境正常运行。
> 随着设计的迭代，接口、API 和行为可能会在没有通知的情况下发生变化。
> 本项目共享的目的是收集反馈并实现早期实验，但
> 它尚未被视为生产就绪。
> 在项目发展过程中，我们欢迎社区提出问题和讨论。

---

## 快速开始

按照以下步骤开始使用 NemoClaw 和您的第一个沙箱化 OpenClaw 代理。

> [!NOTE]
> NemoClaw 目前需要全新安装 OpenClaw。

<!-- start-quickstart-guide -->

### 先决条件

在开始之前检查先决条件，确保您拥有运行 NemoClaw 所需的软件和硬件。

#### 硬件

| 资源 | 最低配置 | 推荐配置 |
|----------|----------------|------------------|
| CPU | 4 vCPU | 4+ vCPU |
| 内存 | 8 GB | 16 GB |
| 磁盘 | 20 GB 可用空间 | 40 GB 可用空间 |

沙箱镜像大小约为 2.4 GB（压缩后）。在镜像推送过程中，Docker 守护进程、k3s 和 OpenShell 网关与导出管道并行运行，导出管道会在内存中缓冲解压后的层。在内存少于 8 GB 的机器上，这种组合使用可能会触发 OOM killer。如果您无法增加内存，配置至少 8 GB 的交换空间可以作为变通方案，但会降低性能。

#### 软件

| 依赖项 | 版本 |
|------------|----------------------------------|
| Linux | Ubuntu 22.04 LTS 或更高版本 |
| Node.js | 20 或更高版本 |
| npm | 10 或更高版本 |
| Docker | 已安装并运行 |
| [OpenShell](https://github.com/NVIDIA/OpenShell) | 已安装 |

### 安装 NemoClaw 并载入 OpenClaw 代理

下载并运行安装脚本。
如果尚未安装 Node.js，脚本会安装它，然后运行引导式载入向导，创建沙箱、配置推理并应用安全策略。

```console
$ curl -fsSL https://nvidia.com/nemoclaw.sh | bash
```

安装完成后，会显示运行环境的摘要：

```
──────────────────────────────────────────────────
沙箱      my-assistant (Landlock + seccomp + netns)
模型        nvidia/nemotron-3-super-120b-a12b (NVIDIA Cloud API)
──────────────────────────────────────────────────
运行:         nemoclaw my-assistant connect
状态:      nemoclaw my-assistant status
日志:        nemoclaw my-assistant logs --follow
──────────────────────────────────────────────────

[INFO]  === 安装完成 ===
```

### 与代理聊天

连接到沙箱，然后通过 TUI 或 CLI 与代理聊天。

```console
$ nemoclaw my-assistant connect
```

#### OpenClaw TUI

OpenClaw TUI 打开一个交互式聊天界面。输入消息并按 Enter 键发送给代理：

```console
sandbox@my-assistant:~$ openclaw tui
```

向代理发送一条测试消息，并验证您是否收到回复。

#### OpenClaw CLI

使用 OpenClaw CLI 发送单条消息并打印回复：

```console
sandbox@my-assistant:~$ openclaw agent --agent main --local -m "hello" --session-id test
```

<!-- end-quickstart-guide -->

---

## 工作原理

NemoClaw 安装 NVIDIA OpenShell 运行时和 Nemotron 模型，然后使用版本化的蓝图创建一个沙箱化环境，其中每个网络请求、文件访问和推理调用都由声明式策略管理。`nemoclaw` CLI 编排整个技术栈：OpenShell 网关、沙箱、推理提供者和网络策略。

| 组件 | 角色 |
|------------------|-------------------------------------------------------------------------------------------|
| **插件** | 用于启动、连接、查看状态和日志的 TypeScript CLI 命令。 |
| **蓝图** | 编排沙箱创建、策略和推理设置的版本化 Python 制品。 |
| **沙箱** | 运行 OpenClaw 的隔离 OpenShell 容器，具有策略强制的出站网络和文件系统访问控制。 |
| **推理** | NVIDIA 云模型调用，通过 OpenShell 网关路由，对代理透明。 |

蓝图生命周期遵循四个阶段：解析制品、验证其摘要、规划资源，并通过 OpenShell CLI 应用。

当出现问题时，错误可能来自 NemoClaw 或底层的 OpenShell 层。运行 `nemoclaw <名称> status` 检查 NemoClaw 级别的健康状况，运行 `openshell sandbox list` 检查底层沙箱状态。

---

## 推理

来自代理的推理请求永远不会直接离开沙箱。OpenShell 拦截每个调用并将其路由到 NVIDIA 云提供者。

| 提供者 | 模型 | 用例 |
|--------------|--------------------------------------|-------------------------------------------------|
| NVIDIA 云 | `nvidia/nemotron-3-super-120b-a12b` | 生产环境。需要 NVIDIA API 密钥。 |

从 [build.nvidia.com](https://build.nvidia.com) 获取 API 密钥。`nemoclaw onboard` 命令会在设置过程中提示输入此密钥。

---

## 保护层

沙箱以严格的基线策略开始，控制网络出站和文件系统访问：

| 层 | 保护内容 | 应用时机 |
|------------|-----------------------------------------------------|-----------------------------|
| 网络 | 阻止未经授权的出站连接。 | 运行时可热重载。 |
| 文件系统 | 防止在 `/sandbox` 和 `/tmp` 之外进行读/写操作。 | 沙箱创建时锁定。 |
| 进程 | 阻止权限提升和危险的系统调用。 | 沙箱创建时锁定。 |
| 推理 | 将模型 API 调用重定向到受控制的后端。 | 运行时可热重载。 |

当代理尝试访问未列出的主机时，OpenShell 会阻止该请求并在 TUI 中显示，等待操作员批准。

---

## 关键命令

### 主机命令 (`nemoclaw`)

在主机上运行这些命令以设置、连接和管理沙箱。

| 命令 | 描述 |
|--------------------------------------|--------------------------------------------------------|
| `nemoclaw onboard` | 交互式设置向导：网关、提供者、沙箱。 |
| `nemoclaw deploy <instance>` (**实验性**) | 通过 Brev 部署到远程 GPU 实例。 |
| `nemoclaw <名称> connect` | 在沙箱内打开交互式 shell。 |
| `openshell term` | 启动 OpenShell TUI 用于监控和批准。 |
| `nemoclaw start` / `stop` / `status` | 管理辅助服务（Telegram 桥接、隧道）。 |

### 插件命令 (`openclaw nemoclaw`)

在 OpenClaw CLI 中运行这些命令。这些命令正在积极开发中，可能并非所有功能都已可用。

| 命令 | 描述 |
|--------------------------------------------|----------------------------------------------------------|
| `openclaw nemoclaw launch [--profile ...]` | 在 OpenShell 沙箱中引导启动 OpenClaw。 |
| `openclaw nemoclaw status` | 显示沙箱健康状况、蓝图状态和推理信息。 |
| `openclaw nemoclaw logs [-f]` | 流式传输蓝图执行和沙箱日志。 |

查看完整的 [CLI 参考](https://docs.nvidia.com/nemoclaw/latest/reference/commands.md) 了解所有命令、标志和选项。

> **已知限制：**
> - `openclaw nemoclaw` 插件命令正在积极开发中。请使用 `nemoclaw` 主机 CLI 作为主要接口。
> - 在某些平台上，设置可能需要手动变通。如果遇到阻碍，请提交 issue。

---

## 了解更多

有关 NemoClaw 的更多信息，请参阅文档。

- [概述](https://docs.nvidia.com/nemoclaw/latest/about/overview.html)：NemoClaw 的功能及其整体架构
- [工作原理](https://docs.nvidia.com/nemoclaw/latest/about/how-it-works.html)：插件、蓝图和沙箱生命周期
- [架构](https://docs.nvidia.com/nemoclaw/latest/reference/architecture.html)：插件结构、蓝图生命周期和沙箱环境
- [推理配置文件](https://docs.nvidia.com/nemoclaw/latest/reference/inference-profiles.html)：NVIDIA 云推理配置
- [网络策略](https://docs.nvidia.com/nemoclaw/latest/reference/network-policies.html)：出站控制和策略自定义
- [CLI 命令](https://docs.nvidia.com/nemoclaw/latest/reference/commands.html)：完整的命令参考

## 许可证

本项目采用 [Apache License 2.0](LICENSE) 许可证。
