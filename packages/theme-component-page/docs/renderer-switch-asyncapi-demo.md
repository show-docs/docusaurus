---
id: renderer-switch-asyncapi-demo
sidebar_position: 5
title: 多个渲染器切换示例（AsyncAPI）
description: 'frontmatter 只写 aas3:（不写任何渲染器键），标签页里只有声明接得住 AsyncAPI 的 Redoc / Scalar。'
# 这一页与 renderer-switch-demo 同一条机制，只是换了一把触发键：`aas3:` 摆 AsyncAPI 3。
# 三条 API 层都声明了 `group: 'api'`，但 `stoplight` 的 `triggers` 只有 `oas3`，所以这一页的
# 标签栏里没有它 —— 成员按各自声明的那把键筛，不是按组里装了几个包。
aas3: /asyncapi-scalar.yaml
---

# 多个渲染器切换示例（AsyncAPI）

下面这些正文在渲染后的页面上**看不到**：这一页只写了 `aas3:`，命中的是组触发规则，整个
`DocItem` 换成一个同源框，顶上是渲染器标签页。这一段留给读仓库源文件的人。

- **触发键决定成员**：`theme-redoc` / `theme-scalar` 的 `triggers` 都写了 `aas3`，所以这一页
  的标签页是 `Redoc` / `Scalar`；`theme-stoplight` 只接 `oas3`，只装它不会让这一页命中，装了也
  不进这排标签页。
- **默认仍是登记名最前的那一个**：`redoc` < `scalar`，第一条是默认渲染器。
- **同一份文档、同一套协议**：换标签只换框里的登记名与 iframe 的 `key`（见
  [`iframe-protocol.md`](./iframe-protocol.md)）。
