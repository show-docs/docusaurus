---
id: scalar-demo
sidebar_position: 6
title: Scalar 示例
description: 'frontmatter 写 scalar: true（spec 地址由 oas3: 给），整页换成一个 iframe，框里用 Scalar 渲染 API 文档。'
# 命中 theme-scalar 那一层：整页换成一个 iframe，Scalar 跑在 theme-component-page 那条通用框内
# 路由 /__component-frame 上。/openapi-scalar.yaml 由仓库根的 static/ 在构建时复制到站点根，不依赖外网。
scalar: true
oas3: /openapi-scalar.yaml
---

# Scalar 示例

下面这些正文在渲染后的页面上**看不到**：theme-scalar 在自己的 `loadContent()` 里把组件
（`@theme/ScalarView`）与那一条规则（键 `scalar`、`render: 'iframe'`）交给 theme-component-page，
命中时这一页的整个 `DocItem` 换成它那个通用框，
所以也没有文档外壳、不会再有导图。这一段是给读仓库源文件的人看的。

- 取的是 `static/openapi-scalar.yaml`（构建产物里的 `/openapi-scalar.yaml`）：frontmatter 的
  `oas3:` 给的就是这个地址，只给这一页用，
  Stoplight 与 Redoc 的示例页各取自己那份，三页不共用同一份输入。
- **形状与 `theme-redoc` 一对一**：这一页放的是一个 `<iframe class="component-frame"
src="/__component-frame/">`。那条地址是 theme-component-page 自己注册的一条插件路由，**三条 API 层
  共用同一条**，构建产物里只有一份 `build/__component-frame/index.html`；框里渲染哪个组件由握手时
  送进来的登记名（`scalar`）决定，那份数据（命中的键值与整份 frontmatter）也在握手那一份里送 ——
  地址里不带本页的任何信息。跨 iframe 那两格（地址栏里 `#` 那一段、站点的亮暗模式）
  走 `packages/theme-component-page/lib/` 那份共享约定，与上面两条层同一份实现。
- **差在框内那一页里**：`@scalar/api-reference` 是 Vue 3 的组件，本层用它的非 Vue 宿主入口
  `createApiReference(元素, 配置)` 把它挂进一格 `<div>`，因此不必直接引 `vue`，也不必装 React 包装层。
- **样式表是静态的，所以要在构建期摘出来**：Scalar 的样式是发布好的静态
  `@scalar/api-reference/style.css`，webpack 默认把它并进全站那一份 css，每一页都下载 —— 这一格与
  theme-redoc 相反（那张表是运行期注入的，只存在于框内那份文档），与 theme-stoplight 同处境。所以
  本层在 `configureWebpack` 里把它摘成独立产物（与 theme-stoplight 共用的一份构建期工具
  `@show-docs/docusaurus-theme-component-page/lib/isolate-renderer-css.ts`），只由框内那份文档挂一条
  `<link>`。厂商那份规则出厂就带 `.scalar-app` 作用域，实测对上站点没有改写 —— 作用域管的是
  「打不到站点」，管不了「每页都下载」，摘出来才是后者那一格。实测口径（站点那一份 113,116 字节、
  独立那一份 290,697 字节，1.87.0）记在 `packages/theme-scalar/docs/internals.md` 的「样式」一节。
- **点进接口后的地址也能分享**：能发给别人的是**这一页自己的**地址
  —— `/theme-scalar/docs/scalar-demo#tag/orders/POST/orders`。注意 `#` 后面**没有前导斜杠**，那是 Scalar 自己的
  路由写法；与 redoc 的 `#/orders/createorder`、stoplight 的 `#/operations/createOrder` 都不一样，
  多写一个斜段是**静默失灵**（停在概览、控制台不报错）。hash 段不参与取文件，`pnpm serve` 回
  **HTTP 200**；每条接口在产物里**没有自己的 html**。
- **亮暗模式跟站点那个开关走，不跟操作系统走**：Scalar 的判据是 `<body>` 上互斥的两个类名
  （`dark-mode` / `light-mode`），不是属性，所以本层交给共享层的是 `onMode` 回调而不是属性名；
  外层读站点的当前模式送进框内。它自己那颗亮暗开关用配置 `hideDarkModeToggle` 收掉，不必像
  redoc 那样写 CSS。
- **没给文档地址时框里摆一句说明**：这一页写了 `scalar: true` 却没写 `oas3:` / `aas3:` 时，命中的还是
  这一层、框照挂，只是框里是本层那句「这一页没给 Scalar 要渲染的文档」，Scalar 自己不挂。这一格
  有个夹具页：[Scalar 没给文档地址](/theme-scalar/docs/scalar-no-spec)。
- **站点的文档侧栏在这一页照常摆着**（与 redoc、stoplight 那两层一样，本层不动站点那侧的版式）。
  要留意的是 Scalar 那套 API 左栏有一个**框宽**门槛：实测 1024 CSS px，够就展开、不够就收成一颗
  「打开菜单」抽屉。侧栏占 300px，所以窗口要 ≥1324 宽这一屏才是两种导航都在的样子；1280 宽时
  框只有 980，只剩站点那一列。取舍与量法记在 `packages/theme-scalar/docs/internals.md` 的「宽度」一节；
  要连 navbar 与侧栏一起不要，用 `iframe:` 那一层。
- 组件只在浏览器端渲染（SSR 阶段返回 `null`），要看结果得 `pnpm build && pnpm serve`。

同一页同时写几把键时，赢的是**站点那份 `rules` 清单里排前面的那一条**（本站的顺序见
`docusaurus.config.mjs`：`scalar` → `redoc` → `stoplight` → `iframe`），与各包在 `plugins` 里的声明
先后无关。本站 scalar 排在最前，所以 `scalar:` 与 `redoc:` 同写时这一层赢。

只写 spec 地址（`oas3:` / `aas3:`）时，机制层还会按触发键合成组规则，页面上是一排渲染器
标签页；这一页显式写 `scalar: true` 是为了把页面固定在 Scalar，本站 `rules` 把 `scalar` 排在
那些触发规则之前。标签页版本见
[多个渲染器切换示例](/theme-component-page/docs/renderer-switch-demo)。
