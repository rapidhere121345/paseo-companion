# Paseo 桌宠 · Paseo Companion

[English](README.md) · 简体中文

Paseo 桌宠是 [Paseo](https://paseo.sh) 的 AI 编程助手状态插件。鲸鱼娘、Claude 娘或 Gemini 娘会随当前对话切换表情。你可以看出 Agent 是否正在工作、需要审批或刚刚完成回复。

![Paseo 桌宠在桌面端的空闲、运行、审批和完成表情，以及输入框波纹](assets/media/chat-footer-zh-CN.png)

## 平台支持范围

| 功能 | 桌面端和网页端（含手机浏览器） | iOS 和 Android 原生 App |
| --- | --- | --- |
| 默认位置 | 输入框右侧，可切换至对话末尾 | 对话末尾右侧，随消息滚动 |
| 默认大小 | 大，桌面 110 px，窄屏网页 83 px | 大，手机 78 pt |
| 输入框特效 | 波纹（默认）、飘雪、关闭 | 无 |
| 三个角色、四档大小、实时预览 | 支持 | 支持 |
| 状态表情、眨眼、轻点互动、完成欢呼 | 支持 | 支持 |

桌面和网页端通过识别当前对话的输入框来定位角色。布局不兼容时，角色会回到对话末尾。附件占用空间时，角色可能缩小。

## 如何安装和设置

主机与客户端均需 Paseo 0.21.0 或更高版本。无需额外账号、API 密钥或外部工具。在运行 Agent 的主机上从 GitHub 安装插件。

```bash
paseo plugin add git:rapidhere121345/paseo-companion
```

开发时也可以从本地仓库安装。

```bash
paseo plugin install /path/to/paseo-companion
```

打开 **设置 → 插件 → Paseo 桌宠**。每台设备单独保存偏好。

![Paseo 桌宠中文设置页，展示三个角色、实时预览、四档大小和特效选择](assets/media/settings-screen-zh-CN.png)

- 选择鲸鱼娘、Claude 娘或 Gemini 娘，在实时预览中切换空闲、运行、审批和完成表情。预览不会向 Agent 发消息。
- 大小可选小、中、大、特大。桌面端和网页端的「恢复默认外观」会恢复大号和波纹。原生 App 仅重置大小。
- 桌面端和网页端可关闭「紧凑布局」将角色移出输入框。波纹颜色会随 Agent 状态变化。
- 关闭动画或开启系统减弱动态效果后，眨眼和装饰动画会暂停，点击仍能切换表情。完成欢呼有独立开关。

## 表情如何反映对话状态？

每个对话独立显示其 Agent 的状态。等待权限确认和未读错误优先于思考表情。运行、等待、初始化或执行后台工作时，角色进入思考状态。空闲时角色自然眨眼，离线时保持静止。角色没有上下起伏动画。

轻点角色会触发约 1.1 秒的互动，每累计六次有效点击，角色会欢呼一次。前台任务正常完成时，匹配当前对话的角色会欢呼两秒。需要审批、出错、取消任务或应用处于后台时，不会触发完成欢呼。

## 数据访问

插件使用 Paseo 已缓存的主机连接状态和 Agent 状态。桌面端与网页端会测量输入框、响应输入事件，不读取输入文字。主机通过现有 Paseo 连接发送完成事件 ID、时间和 Agent ID，客户端仅对匹配的会话显示欢呼。

插件不读取提示词、回复、工具输出或工作区文件，不请求外部服务，也不调用模型。

## 开发与授权

运行 `npm run typecheck` 和 `npm test` 检查代码。需要重新生成角色素材时运行 `npm run generate:assets`。

源码使用 [MIT 许可](LICENSE)。鲸鱼娘来自 [Sutera-Diffusus/dsh-whale-musume](https://github.com/Sutera-Diffusus/dsh-whale-musume)，采用 MIT 许可。Claude 娘和 Gemini 娘来自 [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet)，相关素材及预览采用 CC BY-NC-SA 4.0，仅限非商业用途，需署名并以相同方式共享。完整归属和衍生作品说明见 [第三方声明](THIRD_PARTY_NOTICES.md)。
