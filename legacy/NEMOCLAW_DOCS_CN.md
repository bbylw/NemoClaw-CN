# NVIDIA NemoClaw 开发者指南

> NVIDIA NemoClaw 是 NVIDIA OpenShell 的 OpenClaw 插件，它在沙盒环境中运行 OpenClaw，并使用 NVIDIA 云推理（如通过 build.nvidia.com 提供的 Nemotron 3 Super 120B）。沙盒执行严格的网络策略和操作员控制的出口批准。

---

## 目录

1. [关于 NemoClaw](#关于-nemoclaw)
   - [概述](#概述)
   - [工作原理](#工作原理)
   - [发布说明](#发布说明)
2. [快速开始](#快速开始)
3. [推理](#推理)
   - [运行时切换推理模型](#运行时切换推理模型)
4. [网络策略](#网络策略)
   - [批准或拒绝网络请求](#批准或拒绝网络请求)
   - [自定义网络策略](#自定义网络策略)
5. [部署](#部署)
   - [部署到远程 GPU 实例](#部署到远程-gpu-实例)
   - [设置 Telegram 桥接](#设置-telegram-桥接)
6. [监控](#监控)
   - [监控沙盒活动](#监控沙盒活动)
7. [参考](#参考)
   - [架构](#架构)
   - [命令](#命令)
   - [推理配置文件](#推理配置文件)
   - [网络策略](#网络策略参考)
8. [资源](#资源)
   - [许可证](#许可证)

---

## 关于 NemoClaw

### 概述

NemoClaw 是 [OpenClaw](https://openclaw.ai) 针对 [NVIDIA OpenShell](https://github.com/NVIDIA/OpenShell) 的插件。它将 OpenClaw 移入沙盒环境，其中每个网络请求、文件访问和推理调用都受声明式策略管理。

#### 核心能力

| 能力 | 描述 |
|------|------|
| **沙盒化 OpenClaw** | 创建一个预配置 OpenClaw 的 OpenShell 沙盒，从首次启动起就应用严格的文件系统和网络策略 |
| **路由推理** | 配置 OpenShell 推理路由，使代理流量通过 build.nvidia.com 流向云端托管的 Nemotron 3 Super 120B |
| **生命周期管理** | 处理蓝图版本控制、摘要验证和沙盒设置 |

#### 挑战

像 OpenClaw 这样的自主 AI 代理可以进行任意网络请求、访问主机文件系统并调用任何推理端点。如果没有防护措施，这会造成安全、成本和合规风险，且随着代理无人值守运行而加剧。

#### 优势

| 优势 | 描述 |
|------|------|
| **沙盒化执行** | 每个代理都在 OpenShell 沙盒内运行，具有 Landlock、seccomp 和网络命名空间隔离。默认不授予任何访问权限 |
| **NVIDIA 云推理** | 代理流量通过 build.nvidia.com 路由到云端托管的 Nemotron 3 Super 120B，对代理透明 |
| **声明式网络策略** | 出口规则在 YAML 中定义。未知主机被阻止并显示给操作员审批 |
| **单一 CLI** | `nemoclaw` 命令编排整个堆栈：网关、沙盒、推理提供商和网络策略 |
| **蓝图生命周期** | 版本化蓝图处理沙盒创建、摘要验证和可重现设置 |

#### 用例

| 用例 | 描述 |
|------|------|
| **全天候助手** | 运行具有受控网络访问和操作员批准出口的 OpenClaw 助手 |
| **沙盒化测试** | 在锁定环境中测试代理行为，然后再授予更广泛的权限 |
| **远程 GPU 部署** | 将沙盒化代理部署到远程 GPU 实例以进行持久运行 |

---

### 工作原理

NemoClaw 结合了轻量级 CLI 插件和版本化蓝图，将 OpenClaw 移入受控沙盒。

#### 整体架构

`nemoclaw` CLI 是设置和管理沙盒化 OpenClaw 代理的主要入口点。它将繁重的工作委托给版本化蓝图，这是一个 Python 构件，通过 OpenShell CLI 编排沙盒创建、策略应用和推理提供商设置。

#### 设计原则

1. **薄插件，版本化蓝图**
   - 插件保持小巧稳定。编排逻辑存在于蓝图中，并按照自己的发布节奏演进

2. **尊重 CLI 边界**
   - `nemoclaw` CLI 是主要接口。插件命令在 `openclaw nemoclaw` 下可用，但不会覆盖内置的 OpenClaw 命令

3. **供应链安全**
   - 蓝图构件是不可变的、版本化的，并在执行前进行摘要验证

4. **新安装的 OpenShell 原生**
   - 对于没有现有 OpenClaw 安装的用户，NemoClaw 推荐直接使用 `openshell sandbox create` 而不是强制插件驱动的引导

5. **可重现设置**
   - 再次运行 setup 会从相同的蓝图和策略定义重新创建沙盒

#### 插件和蓝图

NemoClaw 分为两部分：

- **插件** 是一个 TypeScript 包，为 `openclaw nemoclaw` 提供支持命令。它与 OpenClaw 网关一起进程内运行，处理用户-facing CLI 交互
- **蓝图** 是版本化的 Python 构件，包含创建沙盒、应用策略和配置推理的所有逻辑。插件解析、验证并作为子进程执行蓝图

这种分离使插件保持小巧稳定，同时允许蓝图按照自己的发布节奏演进。

#### 沙盒创建

运行 `nemoclaw onboard` 时，NemoClaw 创建一个 OpenShell 沙盒，在隔离容器中运行 OpenClaw。蓝图通过 OpenShell CLI 编排此过程：

1. 插件下载蓝图构件，检查版本兼容性，并验证摘要
2. 蓝图确定要创建或更新的 OpenShell 资源，如网关、推理提供商、沙盒和网络策略
3. 蓝图调用 OpenShell CLI 命令创建沙盒并配置每个资源

沙盒启动后，代理在其中运行，所有网络、文件系统和推理控制都已就位。

#### 推理路由

来自代理的推理请求永远不会直接离开沙盒。OpenShell 拦截每个推理调用并将其路由到配置的提供商。NemoClaw 将推理路由到 NVIDIA 云，具体是通过 build.nvidia.com 的 Nemotron 3 Super 120B。您可以在不重启沙盒的情况下在运行时切换模型。

#### 网络和文件系统策略

沙盒以 `openclaw-sandbox.yaml` 中定义的严格基线策略启动。此策略控制代理可以到达的网络端点和访问的文件系统路径。

- **网络方面**：仅允许策略中列出的端点。当代理尝试访问未列出的主机时，OpenShell 阻止请求并在 TUI 中显示给操作员审批
- **文件系统方面**：代理可以写入 `/sandbox` 和 `/tmp`。所有其他系统路径为只读

批准的端点在当前会话期间持久存在，但不会保存到基线策略文件中。

---

### 发布说明

NVIDIA NemoClaw 处于积极开发中，遵循频繁发布节奏。请直接使用以下 GitHub 资源：

| 资源 | 描述 |
|------|------|
| [Releases](https://github.com/NVIDIA/NemoClaw/releases) | 版本化发布说明和可下载构件 |
| [Release comparison](https://github.com/NVIDIA/NemoClaw/compare) | 任意两个标签或分支之间的差异 |
| [Merged pull requests](https://github.com/NVIDIA/NemoClaw/pulls?q=is%3Apr+is%3Amerged) | 带有审查讨论的单独更改 |
| [Commit history](https://github.com/NVIDIA/NemoClaw/commits/main) | `main` 分支上的完整提交日志 |

---

## 快速开始

按照以下步骤开始使用 NemoClaw 和您的第一个沙盒化 OpenClaw 代理。

> **注意**：NemoClaw 目前需要全新安装的 OpenClaw。

### 先决条件

在开始之前检查先决条件，确保您拥有运行 NemoClaw 所需的软件和硬件。

#### 硬件

| 资源 | 最低要求 | 推荐配置 |
|------|----------|----------|
| CPU | 4 vCPU | 4+ vCPU |
| 内存 | 8 GB | 16 GB |
| 磁盘 | 20 GB 可用 | 40 GB 可用 |

沙盒镜像压缩后约 2.4 GB。在镜像推送期间，Docker 守护进程、k3s 和 OpenShell 网关与导出管道一起运行，后者在内存中缓冲解压层。在内存小于 8 GB 的机器上，这种组合使用可能触发 OOM killer。如果无法添加内存，配置至少 8 GB 的交换空间可以解决此问题，但性能会降低。

#### 软件

| 依赖项 | 版本要求 |
|--------|----------|
| Linux | Ubuntu 22.04 LTS 或更高版本 |
| Node.js | 20 或更高版本 |
| npm | 10 或更高版本 |
| Docker | 已安装并运行 |
| OpenShell | 已安装 |

### 安装 NemoClaw 并引导 OpenClaw 代理

下载并运行安装程序脚本。该脚本会在未安装 Node.js 时安装它，然后运行引导向导来创建沙盒、配置推理并应用安全策略。

```bash
$ curl -fsSL https://nvidia.com/nemoclaw.sh | bash
```

安装完成后，摘要会确认运行环境：

```
──────────────────────────────────────────────────
Sandbox my-assistant (Landlock + seccomp + netns)
Model nvidia/nemotron-3-super-120b-a12b (NVIDIA Cloud API)
──────────────────────────────────────────────────
Run: nemoclaw my-assistant connect
Status: nemoclaw my-assistant status
Logs: nemoclaw my-assistant logs --follow
──────────────────────────────────────────────────
[INFO] === Installation complete ===
```

### 与代理聊天

连接到沙盒，然后通过 TUI 或 CLI 与代理聊天。

```bash
$ nemoclaw my-assistant connect
```

#### OpenClaw TUI

OpenClaw TUI 打开一个交互式聊天界面。输入消息并按 Enter 发送给代理：

```bash
sandbox@my-assistant:~$ openclaw tui
```

向代理发送测试消息并验证您是否收到响应。

#### OpenClaw CLI

使用 OpenClaw CLI 发送单条消息并打印响应：

```bash
sandbox@my-assistant:~$ openclaw agent --agent main --local -m "hello" --session-id test
```

### 后续步骤

- [切换推理提供商](#运行时切换推理模型) 使用不同的模型或端点
- [批准或拒绝网络请求](#批准或拒绝网络请求) 当代理尝试访问外部主机时
- [自定义网络策略](#自定义网络策略) 预批准受信任的域
- [部署到远程 GPU 实例](#部署到远程-gpu-实例) 进行持久运行
- [监控沙盒活动](#监控沙盒活动) 通过 OpenShell TUI

---

## 推理

### 运行时切换推理模型

在沙盒运行时更改活动推理模型。无需重启。

#### 先决条件

- 运行中的 NemoClaw 沙盒
- OpenShell CLI 在您的 `PATH` 上

#### 切换到不同的模型

将提供商设置为 `nvidia-nim` 并指定来自 build.nvidia.com 的模型：

```bash
$ openshell inference set --provider nvidia-nim --model nvidia/nemotron-3-super-120b-a12b
```

这需要 `NVIDIA_API_KEY` 环境变量。`nemoclaw onboard` 命令在首次运行时将此密钥存储在 `~/.nemoclaw/credentials.json` 中。

#### 验证活动模型

运行状态命令确认更改：

```bash
$ openclaw nemoclaw status
```

添加 `--json` 标志获取机器可读输出：

```bash
$ openclaw nemoclaw status --json
```

输出包括活动提供商、模型和端点。

#### 可用模型

以下表格列出了向 `nvidia-nim` 提供商注册的模型。您可以在运行时切换到任何这些模型。

| 模型 ID | 标签 | 上下文窗口 | 最大输出 |
|---------|------|------------|----------|
| `nvidia/nemotron-3-super-120b-a12b` | Nemotron 3 Super 120B | 131,072 | 8,192 |
| `nvidia/llama-3.1-nemotron-ultra-253b-v1` | Nemotron Ultra 253B | 131,072 | 4,096 |
| `nvidia/llama-3.3-nemotron-super-49b-v1.5` | Nemotron Super 49B v1.5 | 131,072 | 4,096 |
| `nvidia/nemotron-3-nano-30b-a3b` | Nemotron 3 Nano 30B | 131,072 | 4,096 |

---

## 网络策略

### 批准或拒绝网络请求

审查和处置代理对沙盒策略中未列出的端点发出的网络请求。OpenShell 拦截这些请求并在 TUI 中显示给操作员审批。

#### 先决条件

- 运行中的 NemoClaw 沙盒
- OpenShell CLI 在您的 `PATH` 上

#### 打开 TUI

启动 OpenShell 终端 UI 监控沙盒活动：

```bash
$ openshell term
```

对于远程沙盒，传递实例名称：

```bash
$ ssh my-gpu-box 'cd /home/ubuntu/nemoclaw && . .env && openshell term'
```

TUI 显示沙盒状态、活动推理提供商和网络活动的实时反馈。

#### 触发被阻止的请求

当代理尝试访问基线策略中未列出的端点时，OpenShell 阻止连接并在 TUI 中显示请求。被阻止的请求包括以下详细信息：

- **主机和端口**：目的地信息
- **二进制文件**：发起请求的可执行文件
- **HTTP 方法和路径**：如果可用

#### 批准或拒绝请求

TUI 为每个被阻止的请求提供审批提示：

- **批准** 请求将端点添加到当前会话的运行策略中
- **拒绝** 请求保持端点被阻止

批准的端点在运行策略中保留直到沙盒停止。它们不会持久化到基线策略文件中。

#### 运行演练

要在引导会话中观察审批流程，运行演练脚本：

```bash
$ ./scripts/walkthrough.sh
```

此脚本打开一个分割的 tmux 会话，左侧是 TUI，右侧是代理。演练需要 tmux 和 `NVIDIA_API_KEY` 环境变量。

---

### 自定义网络策略

添加、删除或修改沙盒允许到达的端点。NemoClaw 支持静态策略更改（在重启间持久存在）和对运行沙盒的动态更新。

#### 先决条件

- 运行中的 NemoClaw 沙盒（用于动态更改），或 NemoClaw 源仓库（用于静态更改）
- OpenShell CLI 在您的 `PATH` 上

#### 静态更改

静态更改修改基线策略文件，在下一次沙盒创建后生效。

##### 编辑策略文件

打开 `nemoclaw-blueprint/policies/openclaw-sandbox.yaml` 并添加或修改端点条目。

`network` 部分中的每个条目定义一个端点组，包含以下字段：

- `endpoints`：沙盒可以到达的主机和端口对
- `binaries`：允许使用此端点的可执行文件
- `rules`：允许的 HTTP 方法和路径

##### 重新运行引导

通过重新运行引导向导应用更新的策略：

```bash
$ nemoclaw onboard
```

向导选择修改后的策略文件并将其应用到沙盒。

##### 验证策略

检查沙盒是否使用更新的策略运行：

```bash
$ openclaw nemoclaw status
```

#### 动态更改

动态更改对运行中的沙盒应用策略更新，无需重启。

##### 创建策略文件

创建一个 YAML 文件，包含要添加的端点。遵循与 `nemoclaw-blueprint/policies/openclaw-sandbox.yaml` 中基线策略相同的格式。

##### 应用策略

使用 OpenShell CLI 应用策略更新：

```bash
$ openshell policy set <policy-file>
```

更改立即生效。

##### 动态更改的范围

动态更改仅应用于当前会话。当沙盒停止时，运行策略重置为策略文件中定义的基线。要使更改永久，更新静态策略文件并重新运行设置。

---

## 部署

### 部署到远程 GPU 实例

通过 [Brev](https://brev.nvidia.com) 在远程 GPU 实例上运行 NemoClaw。deploy 命令配置 VM、安装依赖项并将您连接到运行中的沙盒。

#### 先决条件

- 已安装并认证的 [Brev CLI](https://brev.nvidia.com)
- 来自 build.nvidia.com 的 NVIDIA API 密钥
- 本地安装的 NemoClaw（按照快速开始安装步骤）

#### 部署实例

> **警告**：`nemoclaw deploy` 命令是实验性的，可能无法按预期工作。

创建 Brev 实例并运行 NemoClaw 设置：

```bash
$ nemoclaw deploy <instance-name>
```

将 `<instance-name>` 替换为您的远程实例名称，例如 `my-gpu-box`。

部署脚本在 VM 上执行以下步骤：

1. 安装 Docker 和 NVIDIA Container Toolkit（如果存在 GPU）
2. 安装 OpenShell CLI
3. 运行 nemoclaw 设置以创建网关、注册提供商并启动沙盒
4. 启动辅助服务，如 Telegram 桥接和 cloudflared 隧道

#### 连接到远程沙盒

部署完成后，deploy 命令在远程沙盒内打开交互式 shell。要在关闭会话后重新连接，再次运行 deploy 命令：

```bash
$ nemoclaw deploy <instance-name>
```

#### 监控远程沙盒

SSH 到实例并运行 OpenShell TUI 监控活动和批准网络请求：

```bash
$ ssh <instance-name> 'cd /home/ubuntu/nemoclaw && set -a && . .env && set +a && openshell term'
```

#### 验证推理

在远程沙盒内运行测试代理提示：

```bash
$ openclaw agent --agent main --local -m "Hello from the remote sandbox" --session-id test
```

#### GPU 配置

部署脚本使用 `NEMOCLAW_GPU` 环境变量选择 GPU 类型。默认值为 `a2-highgpu-1g:nvidia-tesla-a100:1`。在运行 `nemoclaw deploy` 之前设置此变量以使用不同的 GPU 配置：

```bash
$ export NEMOCLAW_GPU="a2-highgpu-1g:nvidia-tesla-a100:2"
$ nemoclaw deploy <instance-name>
```

---

### 设置 Telegram 桥接

在 Telegram 机器人和沙盒内运行的 OpenClaw 代理之间转发消息。Telegram 桥接是由 `nemoclaw start` 管理的辅助服务。

#### 先决条件

- 运行中的 NemoClaw 沙盒（本地或远程）
- 来自 [BotFather](https://t.me/BotFather) 的 Telegram 机器人令牌

#### 创建 Telegram 机器人

打开 Telegram 并向 [BotFather](https://t.me/BotFather) 发送 `/newbot`。按照提示创建机器人并接收机器人令牌。

#### 设置环境变量

将机器人令牌导出为环境变量：

```bash
$ export TELEGRAM_BOT_TOKEN=<your-bot-token>
```

#### 启动辅助服务

启动 Telegram 桥接和其他辅助服务：

```bash
$ nemoclaw start
```

`start` 命令启动以下服务：

- Telegram 桥接在 Telegram 和代理之间转发消息
- cloudflared 隧道提供对沙盒的外部访问

仅在设置了 `TELEGRAM_BOT_TOKEN` 环境变量时 Telegram 桥接才会启动。

#### 验证服务

检查 Telegram 桥接是否运行：

```bash
$ nemoclaw status
```

输出显示所有辅助服务的状态。

#### 发送消息

打开 Telegram，找到您的机器人，并发送消息。桥接将消息转发到沙盒内的 OpenClaw 代理并返回代理响应。

#### 按聊天 ID 限制访问

要限制哪些 Telegram 聊天可以与代理交互，将 `ALLOWED_CHAT_IDS` 环境变量设置为逗号分隔的 Telegram 聊天 ID 列表：

```bash
$ export ALLOWED_CHAT_IDS="123456789,987654321"
$ nemoclaw start
```

#### 停止服务

停止 Telegram 桥接和所有其他辅助服务：

```bash
$ nemoclaw stop
```

---

## 监控

### 监控沙盒活动和调试问题

使用 NemoClaw 状态、日志和 TUI 工具一起检查沙盒健康状况、跟踪代理行为并诊断问题。

#### 先决条件

- 运行中的 NemoClaw 沙盒
- OpenShell CLI 在您的 `PATH` 上

#### 检查沙盒健康状况

运行状态命令查看沙盒状态、蓝图运行信息和活动推理配置：

```bash
$ openclaw nemoclaw status
```

对于机器可读输出，添加 `--json` 标志：

```bash
$ openclaw nemoclaw status --json
```

输出中的关键字段包括：

- 沙盒状态，表明沙盒是运行、停止还是错误状态
- 蓝图运行 ID，最近蓝图执行的标识符
- 推理提供商，显示活动提供商、模型和端点

> 如果在沙盒内部运行 `openclaw nemoclaw status`，命令会检测到沙盒上下文并报告它。沙盒内部无法获取主机级的沙盒和推理详细信息。在主机上运行 `openshell sandbox status` 获取完整的主机端详细信息。

#### 查看蓝图和沙盒日志

流式传输来自蓝图运行器和沙盒的最新日志输出：

```bash
$ openclaw nemoclaw logs
```

实时跟踪日志输出：

```bash
$ openclaw nemoclaw logs -f
```

显示特定数量的日志行：

```bash
$ openclaw nemoclaw logs -n 100
```

查看特定蓝图运行的日志而不是最新的：

```bash
$ openclaw nemoclaw logs --run-id <id>
```

#### 在 TUI 中监控网络活动

打开 OpenShell 终端 UI 实时查看沙盒网络活动和出口请求：

```bash
$ openshell term
```

对于远程沙盒，SSH 到实例并在那里运行 `openshell term`。

TUI 显示以下信息：

- 来自沙盒的活动网络连接
- 等待操作员审批的被阻止出口请求
- 推理路由状态

#### 测试推理

运行测试推理请求验证提供商是否响应：

```bash
$ nemoclaw my-assistant connect
$ openclaw agent --agent main --local -m "Test inference" --session-id debug
```

如果请求失败，检查以下内容：

- 运行 `openclaw nemoclaw status` 确认活动提供商和端点
- 运行 `openclaw nemoclaw logs -f` 查看蓝图运行器的错误消息
- 验证主机可以到达推理端点

#### 常见问题

以下表格列出了常见问题及其解决步骤：

| 症状 | 解决方法 |
|------|----------|
| 沙盒显示为已停止 | 运行 `nemoclaw onboard` 重新创建沙盒 |
| 推理请求超时 | 验证提供商端点可到达。检查 `openclaw nemoclaw status` 获取活动端点 |
| 代理无法到达外部主机 | 使用 `openshell term` 打开 TUI 并批准被阻止的请求，或将端点添加到策略 |
| 蓝图运行失败 | 运行 `openclaw nemoclaw logs --run-id <id>` 查看失败运行的错误输出 |
| 引导期间出现 cgroup v2 错误 | 在 Ubuntu 24.04、DGX Spark 或 WSL2 上，Docker 需要在 `/etc/docker/daemon.json` 中配置 `"default-cgroupns-mode": "host"`。运行 `nemoclaw setup-spark` 应用此修复，然后重试 `nemoclaw onboard` |
| 沙盒内状态显示"未运行" | 这是预期的。状态命令无法从沙盒内部查询主机级状态。在主机上运行 `openshell sandbox status` |

---

## 参考

### 架构

NemoClaw 有两个主要组件：与 OpenClaw CLI 集成的 TypeScript 插件，以及编排 OpenShell 资源的 Python 蓝图。

#### NemoClaw 插件

插件是一个轻量的 TypeScript 包，在 `openclaw nemoclaw` 下注册命令。它与 OpenClaw 网关一起进程内运行，处理用户-facing CLI 交互。

```
nemoclaw/
├── src/
│   ├── index.ts          # 插件入口 — 注册所有命令
│   ├── cli.ts            # Commander.js 子命令接线
│   ├── commands/
│   │   ├── launch.ts     # 全新安装到 OpenShell
│   │   ├── connect.ts    # 沙盒内交互式 shell
│   │   ├── status.ts     # 蓝图运行状态 + 沙盒健康状况
│   │   ├── logs.ts       # 流式传输蓝图和沙盒日志
│   │   └── slash.ts      # /nemoclaw 聊天命令处理程序
│   └── blueprint/
│       ├── resolve.ts    # 版本解析，缓存管理
│       ├── fetch.ts      # 从 OCI 注册表下载蓝图
│       ├── verify.ts     # 摘要验证，兼容性检查
│       ├── exec.ts       # 蓝图运行器子进程执行
│       └── state.ts      # 持久状态（运行 ID）
├── openclaw.plugin.json  # 插件清单
└── package.json          # 在 openclaw.extensions 下声明的命令
```

#### NemoClaw 蓝图

蓝图是版本化的 Python 构件，有自己的发布流。插件解析、验证并作为子进程执行蓝图。蓝图驱动与 OpenShell CLI 的所有交互。

```
nemoclaw-blueprint/
├── blueprint.yaml        # 清单 — 版本、配置文件、兼容性
├── orchestrator/
│   └── runner.py         # CLI 运行器 — plan / apply / status
└── policies/
    └── openclaw-sandbox.yaml  # 严格的基线网络 + 文件系统策略
```

#### 蓝图生命周期

1. **解析**：插件定位蓝图构件并根据 `blueprint.yaml` 中的 `min_openshell_version` 和 `min_openclaw_version` 约束检查版本
2. **验证**：插件根据预期值检查构件摘要
3. **计划**：运行器确定要创建或更新的 OpenShell 资源，如网关、提供商、沙盒、推理路由和策略
4. **应用**：运行器通过调用 `openshell` CLI 命令执行计划
5. **状态**：运行器报告当前状态

#### 沙盒环境

沙盒运行 `ghcr.io/nvidia/openshell-community/sandboxes/openclaw` 容器镜像。在沙盒内部：

- OpenClaw 运行预安装的 NemoClaw 插件
- 推理调用通过 OpenShell 路由到配置的提供商
- 网络出口受 `openclaw-sandbox.yaml` 中的基线策略限制
- 文件系统访问限制在 `/sandbox` 和 `/tmp` 用于读写访问，系统路径为只读

#### 推理路由

来自代理的推理请求永远不会直接离开沙盒。OpenShell 拦截它们并路由到配置的提供商：

```
Agent (sandbox) ──▶ OpenShell gateway ──▶ NVIDIA cloud (build.nvidia.com)
```

---

### 命令

NemoClaw 提供两个命令接口。插件命令在 OpenClaw CLI 下的 `openclaw nemoclaw` 命名空间下运行。独立的 `nemoclaw` 二进制文件处理主机端设置、部署和服务管理。运行 `npm install -g nemoclaw` 时都会安装。

#### 插件命令

##### `openclaw nemoclaw launch`

在 OpenShell 沙盒内引导 OpenClaw。如果 NemoClaw 检测到现有主机安装，`launch` 会停止，除非传递 `--force`。

```bash
$ openclaw nemoclaw launch [--force] [--profile <profile>]
```

- `--force`：跳过人体工程学警告并强制插件驱动的引导。没有此标志，NemoClaw 推荐对新安装直接使用 `openshell sandbox create`
- `--profile <profile>`：要使用的蓝图配置文件。默认：`default`

##### `nemoclaw <name> connect`

在 OpenClaw 沙盒内打开交互式 shell。在启动后使用此命令连接并通过 TUI 或 CLI 与代理聊天。

```bash
$ nemoclaw my-assistant connect
```

##### `openclaw nemoclaw status`

显示沙盒健康状况、蓝图运行状态和推理配置。

```bash
$ openclaw nemoclaw status [--json]
```

- `--json`：输出为 JSON 供程序化使用

> 当在活动的 OpenShell 沙盒内运行 `status` 时，像 `openshell sandbox status` 这样的主机级命令不可用。状态命令会检测此并报告沙盒上下文而不是显示假阴性。在主机上运行 `openshell sandbox status` 获取完整详细信息。

##### `openclaw nemoclaw logs`

流式传输蓝图执行和沙盒日志。

```bash
$ openclaw nemoclaw logs [-f] [-n <count>] [--run-id <id>]
```

- `-f, --follow`：跟踪日志输出，类似于 `tail -f`
- `-n, --lines <count>`：显示的行数。默认：`50`
- `--run-id <id>`：显示特定蓝图运行的日志而不是最新的

##### `/nemoclaw` 斜杠命令

`/nemoclaw` 斜杠命令在 OpenClaw 聊天界面内可用于快速操作：

| 子命令 | 描述 |
|--------|------|
| `/nemoclaw status` | 显示沙盒和推理状态 |

#### 独立主机命令

`nemoclaw` 二进制文件处理在 OpenClaw 插件上下文之外运行的主机端操作。

##### `nemoclaw onboard`

运行交互式设置向导。该向导创建 OpenShell 网关、注册推理提供商、构建沙盒镜像并创建沙盒。对新安装或在策略或配置更改后重新创建沙盒使用此命令。

```bash
$ nemoclaw onboard
```

首次运行会提示输入 NVIDIA API 密钥并将其存储到 `~/.nemoclaw/credentials.json`。

引导向导在创建网关之前运行预检检查。在具有 cgroup v2 的系统上（如 Ubuntu 24.04 和 DGX Spark），预检验证 Docker 是否在 `/etc/docker/daemon.json` 中配置了 `"default-cgroupns-mode": "host"`。如果缺少此设置，`nemoclaw onboard` 会退出并显示错误，指导您运行 `nemoclaw setup-spark` 应用修复。

默认情况下，引导菜单仅显示 NVIDIA 云推理选项。要启用实验性本地推理选项（NIM、vLLM、Ollama），在运行引导之前设置 `NEMOCLAW_EXPERIMENTAL` 环境变量：

```bash
$ NEMOCLAW_EXPERIMENTAL=1 nemoclaw onboard
```

##### `nemoclaw list`

列出所有注册的沙盒及其模型、提供商和策略预设。

```bash
$ nemoclaw list
```

##### `nemoclaw deploy`

> **警告**：`nemoclaw deploy` 命令是实验性的，可能无法按预期工作。

通过 [Brev](https://brev.nvidia.com) 部署 NemoClaw 到远程 GPU 实例。部署脚本在 VM 上安装 Docker、NVIDIA Container Toolkit（如果存在 GPU）和 OpenShell，然后运行 nemoclaw 设置并连接到沙盒。

```bash
$ nemoclaw deploy <instance-name>
```

##### `nemoclaw <name> connect`

按名称连接到沙盒。

```bash
$ nemoclaw my-assistant connect
```

##### `nemoclaw <name> status`

显示沙盒状态、健康状况和推理配置。

```bash
$ nemoclaw my-assistant status
```

##### `nemoclaw <name> logs`

查看沙盒日志。使用 `--follow` 实时流式传输输出。

```bash
$ nemoclaw my-assistant logs [--follow]
```

##### `nemoclaw <name> destroy`

停止 NIM 容器并删除沙盒。这从注册表中删除沙盒。

```bash
$ nemoclaw my-assistant destroy
```

##### `nemoclaw <name> policy-add`

向沙盒添加策略预设。预设用额外的端点扩展基线网络策略。

```bash
$ nemoclaw my-assistant policy-add
```

##### `nemoclaw <name> policy-list`

列出可用的策略预设并显示哪些已应用到沙盒。

```bash
$ nemoclaw my-assistant policy-list
```

##### `openshell term`

打开 OpenShell TUI 监控沙盒活动并批准网络出口请求。在沙盒运行的主机上运行此命令。

```bash
$ openshell term
```

对于远程 Brev 实例，SSH 到实例并在那里运行 `openshell term`，或使用端口转发到网关。

##### `nemoclaw start`

启动辅助服务，如 Telegram 桥接和 cloudflared 隧道。

```bash
$ nemoclaw start
```

需要 `TELEGRAM_BOT_TOKEN` 用于 Telegram 桥接。

##### `nemoclaw stop`

停止所有辅助服务。

```bash
$ nemoclaw stop
```

##### `nemoclaw status`

显示沙盒列表和辅助服务状态。

```bash
$ nemoclaw status
```

##### `nemoclaw setup-spark`

在 DGX Spark 上设置 NemoClaw。此命令应用 Ubuntu 24.04 所需的 cgroup v2 和 Docker 修复。在 Spark 主机上使用 `sudo` 运行。

```bash
$ sudo nemoclaw setup-spark
```

---

### 推理配置文件

NemoClaw 附带在 `blueprint.yaml` 中定义的推理配置文件。配置文件配置 OpenShell 推理提供商和模型路由。沙盒内的代理使用任何活动的模型。推理请求通过 OpenShell 网关透明地路由。

#### 配置文件摘要

| 配置文件 | 提供商 | 模型 | 端点 | 用例 |
|----------|--------|------|------|------|
| `default` | NVIDIA 云 | `nvidia/nemotron-3-super-120b-a12b` | `integrate.api.nvidia.com` | 生产。需要 NVIDIA API 密钥 |

#### 可用模型

`nvidia-nim` 提供商从 build.nvidia.com 注册以下模型：

| 模型 ID | 标签 | 上下文窗口 | 最大输出 |
|---------|------|------------|----------|
| `nvidia/nemotron-3-super-120b-a12b` | Nemotron 3 Super 120B | 131,072 | 8,192 |
| `nvidia/llama-3.1-nemotron-ultra-253b-v1` | Nemotron Ultra 253B | 131,072 | 4,096 |
| `nvidia/llama-3.3-nemotron-super-49b-v1.5` | Nemotron Super 49B v1.5 | 131,072 | 4,096 |
| `nvidia/nemotron-3-nano-30b-a3b` | Nemotron 3 Nano 30B | 131,072 | 4,096 |

默认配置文件使用 Nemotron 3 Super 120B。您可以在运行时切换到目录中的任何模型。

#### default – NVIDIA 云

默认配置文件将推理路由到 NVIDIA 托管的 API 通过 build.nvidia.com。

- **提供商类型**：`nvidia`
- **端点**：`https://integrate.api.nvidia.com/v1`
- **模型**：`nvidia/nemotron-3-super-120b-a12b`
- **凭证**：`NVIDIA_API_KEY` 环境变量

从 build.nvidia.com 获取 API 密钥。`nemoclaw onboard` 命令会提示输入此密钥并将其存储在 `~/.nemoclaw/credentials.json` 中。

```bash
$ openshell inference set --provider nvidia-nim --model nvidia/nemotron-3-super-120b-a12b
```

#### 运行时切换模型

沙盒运行后，使用 OpenShell CLI 切换模型：

```bash
$ openshell inference set --provider nvidia-nim --model <model-name>
```

更改立即生效。无需沙盒重启。

---

### 网络策略参考

NemoClaw 以严格默认的網絡策略運行。沙盒只能到達明確允許的端點。任何未列出目的地的請求都被 OpenShell 攔截，操作員會通過 TUI 實時提示批准或拒絕。

#### 基线策略

基线策略定义在 `nemoclaw-blueprint/policies/openclaw-sandbox.yaml` 中。

##### 文件系统

| 路径 | 访问 |
|------|------|
| `/sandbox`, `/tmp`, `/dev/null` | 读写 |
| `/usr`, `/lib`, `/proc`, `/dev/urandom`, `/app`, `/etc`, `/var/log` | 只读 |

沙盒进程作为专用的 `sandbox` 用户和组运行。Landlock LSM 强制执行在尽力基础上应用。

##### 网络策略

默认允许以下端点组：

| 策略 | 端点 | 二进制文件 | 规则 |
|------|------|------------|------|
| `claude_code` | `api.anthropic.com:443`, `statsig.anthropic.com:443`, `sentry.io:443` | `/usr/local/bin/claude` | 所有方法 |
| `nvidia` | `integrate.api.nvidia.com:443`, `inference-api.nvidia.com:443` | `/usr/local/bin/claude`, `/usr/local/bin/openclaw` | 所有方法 |
| `github` | `github.com:443` | `/usr/bin/gh`, `/usr/bin/git` | 所有方法，所有路径 |
| `github_rest_api` | `api.github.com:443` | `/usr/bin/gh` | GET, POST, PATCH, PUT, DELETE |
| `clawhub` | `clawhub.com:443` | `/usr/local/bin/openclaw` | GET, POST |
| `openclaw_api` | `openclaw.ai:443` | `/usr/local/bin/openclaw` | GET, POST |
| `openclaw_docs` | `docs.openclaw.ai:443` | `/usr/local/bin/openclaw` | 仅 GET |
| `npm_registry` | `registry.npmjs.org:443` | `/usr/local/bin/openclaw`, `/usr/local/bin/npm` | 仅 GET |
| `telegram` | `api.telegram.org:443` | 任何二进制文件 | GET, POST on `/bot*/**` |

所有端点使用 TLS 终止并在端口 443 强制执行。

##### 推理

基线策略仅允许 `local` 推理路由。外部推理提供商通过 OpenShell 网关到达，而不是直接沙盒出口。

#### 操作员审批流程

当代理尝试访问策略中未列出的端点时，OpenShell 拦截请求并在 TUI 中显示给操作员审查：

1. 代理向未列出的主机发出网络请求
2. OpenShell 阻止连接并记录尝试
3. TUI 命令 `openshell term` 显示被阻止的请求，包括主机、端口和请求二进制文件
4. 操作员批准或拒绝请求
5. 如果批准，端点添加到当前会话的运行策略中

要尝试此功能，运行演练：

```bash
$ ./scripts/walkthrough.sh
```

这会打开一个分割的 tmux 会话，左侧是 TUI，右侧是代理。

#### 修改策略

##### 静态更改

编辑 `nemoclaw-blueprint/policies/openclaw-sandbox.yaml` 并重新运行引导向导：

```bash
$ nemoclaw onboard
```

##### 动态更改

对运行中的沙盒应用策略更新，无需重启：

```bash
$ openshell policy set <policy-file>
```

---

## 资源

### 许可证

NemoClaw 根据 NVIDIA 的许可条款发布。有关详细信息，请参阅 [GitHub 仓库](https://github.com/NVIDIA/NemoClaw/blob/main/LICENSE)。

---

## 相关链接

- [NemoClaw GitHub 仓库](https://github.com/NVIDIA/NemoClaw)
- [OpenShell GitHub 仓库](https://github.com/NVIDIA/OpenShell)
- [OpenClaw](https://openclaw.ai)
- [build.nvidia.com](https://build.nvidia.com)
- [Brev](https://brev.nvidia.com)

---

*Copyright © 2025-2026, NVIDIA Corporation. 保留所有权利。*
