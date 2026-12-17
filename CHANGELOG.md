# 更新日志

本项目遵循 Keep a Changelog 格式，并使用语义化版本。

## [2.0.0]

### 破坏性变更（迁移至 Atoll 3.0）

- 将宿主目标从 FISH-Dock 2.x 迁移至 Atoll 3.0.0+（不兼容旧版 FISH-Dock 2.x）。
- npm 包名变更为 `atoll-plugin-rayburst`，符合 Atoll 3.0 `plugin_thirdparty.rs` 第三方插件命名与短名检索规则。
- 发行归档扩展名变更为 `rayburst.atoll-plugin`，源码包变更为 `rayburst-atoll-plugin-source.zip`。
- 浏览器页面调用从 `window.FishDock` 迁移至 `window.Atoll`，并移除 `page.html` 中对 `sdk/browser/bridge.js` 的重复 `<script>` 引用，避免与宿主自动注入的 `/_atoll_bridge.js` 发生不可重定义属性冲突。
- 同步 Atoll 3.0 官方 `sdk/node/plugin.mjs`（2 MiB 协议帧上限）与 `sdk/browser/bridge.js`（`atoll:*` 消息协议与 `window.Atoll.theme`）。

### 变更与新增

- 内置下载内核从 Aria2 Next 3.1.1 升级至 3.1.5（修复开放尾部 `Content-Range` 单连接退化、忽略 Range 服务端重启进度停滞及 `aria2.probe` 单字节响应误报文件大小问题），同步固定验证二进制与对应源码 SHA-256。
- 接入 `Atoll.theme.follow(true)` 与 `:root[data-dock-glass="1"]` 样式，支持 Atoll 3.0 液态玻璃主题联动并保留减弱透明、不支持 `backdrop-filter` 及高对比度降级。
- 补充真实 Atoll 3.0 浏览器桥（`atoll:ready`、`atoll:theme`、`atoll:call`/`atoll:result`）集成测试与打包契约断言。

## [1.1.0]

- 安装包内置 Windows x64 Aria2 Next 3.1.1；新安装无需启动 Rayburst、手填 RPC 或单独配置 Node.js。
- 内核按需启动，使用插件自己的回环 RPC 端口和会话；停用插件或切回外接模式时停止。
- 保留 1.0.x 已配置的外接模式、RPC 端口与加密凭据，不迁移或改动 Rayburst 桌面端任务。
- GitHub 和 npm 包均包含校验过的内核与第三方许可；GitHub Release 提供对应源码。
- 修复 Dock 沙箱内「开始下载」「保存设置」按钮无法提交的问题。

## [1.0.2] - 2026-11-19

### 修复

- 将 `package.json` 纳入清单资源，修复宿主 npm 安装通道以「npm 包包含未声明的文件」拒绝整包的问题；`.fish-plugin` 与 npm 包的文件集合现在都等于「声明资源 + plugin.json」。
- 补充 npm 包形状断言，钉住 `package.json` 的声明与 SHA-256。

### 验证边界

- 自动化测试不替代真实 FISH-Dock WebView 与 Rayburst 联调。

## [1.0.1] - 2026-11-13

### 变更

- 将 npm 包名修正为 `fish-dock-plugin-rayburst`，符合宿主第三方插件命名规则。
- 按当前 FISH-Dock 开发者指南显式声明无需自启动，并对齐页面主题、语义色和高对比度显示。
- 操作期间仅标记当前按钮，修复设置打开时的焦点；任务重绘时保留焦点，移除确认支持 Escape 取消。
- 自动刷新失败时提示列表可能过期；保存并测试连接后立即应用刷新间隔。
- 增加清单行为与键盘操作回归测试。
- 移除 npm `private` 标记，补齐 `files`、`os` 与发布元数据，包可直接发布并被宿主商店发现。
- 仓库地址、徽章、下载 URL 与发布校验断言统一到 `says693/fish-dock-plugin-rayburst`。
- Node 运行时要求对齐 FISH-Dock 2.3.x 宿主，改为 Node.js 24；CI 与 Release 同步。

### 验证边界

- 自动化测试不替代真实 FISH-Dock WebView 与 Rayburst 联调。

## [1.0.0] - 2026-11-13

### 新增

- 在 FISH-Dock 中批量添加 HTTP、HTTPS、FTP、SFTP、磁力、ED2K 与迅雷链接。
- 展示全局速度、任务统计、进度、连接数、ETA 和错误信息。
- 支持状态/文本筛选、暂停、恢复、全部暂停/恢复及移除任务。
- RPC 密钥通过宿主加密凭据接口保存，页面不回显。
- 提供 Windows 资源管理器定位文件功能。

### 安全

- 移除任务需要二次确认，后端不接受删除磁盘文件参数。
- RPC 仅连接 `127.0.0.1`，不继承系统代理。
- 页面无远程脚本、字体、图片或遥测。
- 任务快照限制在 850,000 字节以内，遵守宿主 1 MiB 单行协议上限。

### 验证

- 22 项自动化测试通过。
- 独立校验 ZIP 文件集合、路径安全和所有资源 SHA-256。
- Windows CI 与标签触发的 GitHub Release 工作流。

### 已知边界

- 尚未执行真实 Windows Rayburst 与 FISH-Dock 图形界面联调。
- 本地 `.torrent` 文件选择器未实现；需要选择种子文件时在 Rayburst 内完成。
