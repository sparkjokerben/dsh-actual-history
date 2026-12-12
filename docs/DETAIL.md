# 模型实际历史 / Actual model history

纯客户端插件：在会话头部加一个按会话生效的切换，让原生 Chat / Trajectory 视图在默认转录与模型实际看到的历史之间切换。

- **默认（关）**：DSH 完整转录，显示会话日志里所有可见消息。
- **开启**：只显示模型当前实际可见的历史；被压缩（compaction）或其他 surface 替换覆盖的消息不再出现。

切换只影响当前会话的显示。每个会话独立保存，状态写在浏览器 `localStorage`（键 `dsh.actual-history.<sessionId>`，`1` 表示开启，缺失表示关闭），刷新或重新打开会话后仍保持。它不写会话日志、不改变模型上下文，也不影响导出与审计数据。

## 职责边界

本插件只做两件事：

1. 持久化每个会话的模式；
2. 调用共享服务声明这个会话的语义：

```js
ctx.gooftokenUi.history.setActualHistory(sessionId, enabled, { reveal: true })
```

`reveal` 只在用户点击开启时传入：如果当前已加载窗口只有压缩后的尾部，共享服务会向本地会话日志翻页，直到当前 surface 的边界区间完整加载，再把被压缩的历史收起。刷新后恢复模式不触发翻页。

surface 折叠、隐藏哪些原生事件、压缩卡片锚点、旧卡片折叠、轮次导轨过滤、与其它插件独占认领的冲突处理，全部由 `@gooftoken/dsh-gooftoken-ui` 负责。本插件不读取会话事件，也不注册 Conversation Definition。

## 切换位置

会话头部工具区里的 **实际历史 / Actual history** 按钮（与 Chat / Trajectory 切换同一区域）。悬停提示会显示共享服务当前隐藏了多少条已加载消息。

## 限制

- **只处理已加载窗口**：更早、尚未加载的消息不会被请求；滚动加载出来后由共享服务重新计算。
- **其他插件独占认领的事件**：保持可见，本插件不争抢。
- **请求行与旧提示词**：请求头、被替换的历史系统提示词节点、替换型记录仍保留；原生提示词检查链依赖它们的上下文。
- **压缩卡片**：手动与自动压缩都由共享服务重锚到 surface 槽位，标题统一为“上下文已压缩”；rewind 自己的紧凑卡片优先级更高，仍由它渲染。
- **两个视图**：Chat 与 Trajectory 都应用同样的过滤；切换是纯显示状态。
- **依赖共享 UI 插件**：历史适配由 `@gooftoken/dsh-gooftoken-ui` 提供；它未安装或未启用时，插件不注册切换按钮，而是在页面底部提示缺失并给出安装命令。运行中关闭提供者会立即显示提示，重新启用后提示消失并恢复按钮，无需刷新页面。

## English

The Web half requires the shared history adapter from `@gooftoken/dsh-gooftoken-ui`; when that plugin is missing or disabled, it shows a one-line reminder with the install command instead of registering the toggle. The session-header toggle switches the native Chat and Trajectory views between the default transcript and the history the model actually sees. The choice is per session and persisted in `localStorage`; it never writes the session log or changes the model context. This plugin only persists the mode and calls `gooftokenUi.history.setActualHistory(sessionId, enabled)`. The shared `@gooftoken/dsh-gooftoken-ui` service owns the native adaptation: folding `surfaceOp`, claiming shadowed rows and emptied turn chrome, keeping the prompt-inspection chain and host question replies, building and folding compaction cards, probing foreign exclusive claims, and filtering the Chat turn rail. A replacement cut by the loaded window head is still resolved, so a paged transcript switches immediately without loading the whole history.
