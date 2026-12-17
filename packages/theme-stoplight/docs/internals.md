# theme-stoplight 维护者文档

这份写的是**改这个包之前要知道的事**：内部组成、构建期那一步怎么做的、各处实测到的数字与取值、
哪些做法试过不行。使用者要看的（怎么触发、能分享的地址长什么样、有哪些局限）在
[`README.md`](../README.md)，这里不重复。

## 组成

| 文件                                 | 编译吗              | 职责                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.mts`                      | ✅ `src/` → `dist/` | 入口：`loadContent()` 交回**一份组件与一条规则**（`{ id: 'stoplight', component: '@theme/StoplightView', group: 'api', label: 'Stoplight', triggers: ['oas3'] }` 与 `{ key: 'stoplight', match: 'boolean', component: 'stoplight', render: 'iframe' }`）、层目录与本包的 webpack 差异两格（把 Elements 那份 css 拆成独立产物 + 补浏览器 bundle 缺的 Node 侧依赖） |
| `theme/StoplightView/index.tsx`      | ❌ 站点编译         | **框内**那一格里 Elements 那一份：挑地址、把亮暗写成 `data-theme`、按需取渲染接线（`LazyView`）、报回 `#` 段；「这一页归谁」不在这里判                                                                                                                                                                                                                            |
| `components/stoplight-spec.ts`       | ❌ 站点编译         | `oas3:` / `aas3:` 两把键的读法与先后（只本层认识它们），以及两把都写时那句开发期说明                                                                                                                                                                                                                                                                              |
| `components/stoplight-ui.tsx`        | ❌ 站点编译         | 浏览器端渲染 `API`（只收地址那一种入参），外面套 `HashRouter`；`LocationMirror` 把路由变化报给外层；那条 `<link>` 挂 Elements 的样式表                                                                                                                                                                                                                            |
| `components/stoplight-color-mode.ts` | ❌ 站点编译         | 就亮暗那一格：框内那份文档 `<html>` 上代表亮暗的那条属性名，加上写它的那一句。单独一份是为了让框内那一格拿得到它却碰不到 Elements（见「首屏不下载渲染器」）                                                                                                                                                                                                       |
| `components/stoplight-ui.css`        | ❌ 站点编译         | 生效在框内那一页：给 `.stoplight-root` 定高、把站点主题加在 Elements 子树上的几处默认样式还原、收掉署名与那颗发送按钮、滚动条配色沿用站点                                                                                                                                                                                                                         |
| `tsconfig.build.json`                | ——                  | 构建项目：只有 `src/`，所以产物出口是 `dist/index.mjs`                                                                                                                                                                                                                                                                                                            |

「编译吗」那一列的判据是谁编译 —— 站点的 Docusaurus 会编译 `theme/` 与 `components/`，
本包就不编译第二遍；口径的产地在
[plugin-compile-source 的维护者文档](../../plugin-compile-source/docs/internals.md) 的
「这一族构建包的编译口径」。

**外层那一格与跨 iframe 的那一套都不在本包**：套壳、那条通用框内路由、四条消息的形状、来源校验、
两侧的监听全在 `@show-docs/docusaurus-theme-component-page`（`components/component-frame.tsx` 与
`lib/frame-*.ts(x)`，口径见
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md)）。本包交出的只有那份组件与
那条规则。为什么两侧各推一次消息、为什么框内 → 外层不听 `hashchange`，那份理由记在机制层的文档，
不在这里抄第二遍。

卸载 `@show-docs/docusaurus-theme-iframe` 对本层没有影响：本包不依赖它，那条同源框由机制层自己给出。

## 两份文档各放什么

|                   | 外层：站点的文档页（`/theme-stoplight/docs/stoplight-demo`）                 | 框内：那条通用框内页面（`/__component-frame/`）                      |
| ----------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 本层放的东西      | 一个 `<iframe class="component-frame" title="页面标题">`（机制层的通用套壳） | `StoplightUI`，即 `.stoplight-root` 那一格                           |
| 那一格渲染什么    | 只有框，没有正文外壳                                                         | 按 `init` 消息里的登记名（`stoplight`）选出的 `@theme/StoplightView` |
| Elements 的运行时 | 不加载，一行都没有                                                           | 全在这里                                                             |
| 样式表            | 站点的产物 CSS（不含 Elements 那份）                                         | 站点的产物 CSS + **一条 `<link>` 指向 Elements 那份**                |
| 亮暗模式          | 站点的 `<html data-theme>`，开关在这                                         | 自己 `<html>` 上的 `data-theme`，值由外层送来                        |
| 要渲染哪份文档    | 不决定：那一页的 frontmatter 整份送进框内                                    | 由 `components/stoplight-spec.ts` 从 frontmatter 里挑                |

## 为什么是 iframe，不是构建期圈定（prefixwrap）

Elements 直接渲染在文档页里时，样式得靠构建期逐条圈进 `.stoplight-root`
（`configurePostCss()` + `postcss-prefixwrap`）。圈定能收的只有「一条规则打到哪些元素」这一层，
收不到的有几处：`body` 与 `:root` 上那批变量、它自己的路由（换一条接口就改整份文档的地址）、
`@stoplight/mosaic` 往 localStorage 写的那份存档、它按整份文档用的 `document.querySelector`。

换成 iframe 之后，DOM、路由、localStorage 那三样由浏览器给的文档边界负责：框里那份文档整份就是
给 Elements 的（那一份文档由机制层的 `theme/ComponentFramePage` 提供，没有 navbar、没有 footer、
没有正文容器），站点的文档页一行都碰不到。**唯独样式表不是** —— 见「样式」一节，那一格要靠构建期处理，
圈定那条路本来也到不了它（它不在文档页里了）。

## 框内那一页是哪一条路由

`/__component-frame/` 是 `theme-component-page` 用 `actions.addRoute()` 注册的一条插件路由
（`exact: true`，组件 `@theme/ComponentFramePage`），**三条 `render: 'iframe'` 的层共用这一条**：
本包不注册路由，也没有只属于自己的那份框内页面。
框里渲染哪一个组件由外层那条 `init` 消息里的**登记名**决定。

地址里**不带查询参数**：要渲染哪份文档写在送进去的那份 frontmatter 里，所以这个 `src` 只跟站点走，
服务端与客户端算出完全一样的字符串（尾斜杠跟着 `siteConfig.trailingSlash`）。产物里真的有一份
`build/__component-frame/index.html`（2,215 字节，里面只有那句「正在从这一页的文档里取数据…」），
所以 `pnpm serve` 对它回 200 —— 但它单独打开时收不到 `init`，也就不会去下载 Elements。

## 样式：那份静态样式表怎么只出现在框内那一页

### 全站只有一份 css，iframe 拦不住它

Docusaurus 把每一个 css 导入都并进同一个 `styles` chunk（`splitChunks.styles` 那条
`type: 'css/mini-extract'` 加 `enforce: true`，为的就是不让多份 css 的加载顺序变成不确定的）。
所以 `import '@stoplight/elements/styles.min.css'` **一定**落进全站那一份，产物里每一条页面都
`<link>` 它 —— 实测改造前 `build/theme-stoplight/docs/stoplight-demo/index.html`、那条旧的框内页面
与主页上 `<link>` 的是同一个文件名。iframe 隔的是 DOM、脚本、localStorage 和路由，
静态 CSS 在构建期就写进 html 了，它隔不了。

那张表里有一批不带 `.sl-` 的全局规则（`html`、`body`、`*`、`:root`、`a`、`h1`–`h6`…）。要说清这一格
威胁的不是「框里的样式打到框里的内容」—— 那有文档边界管着，不成问题 —— 而是**外层每一条页面**都
`<link>` 同一份文件，站点的壳跟着一起被它改。所以这一处非在构建期动手不可，iframe 那份边界替不了它。

### 改法：别让这个文件进打包

`configureWebpack()` 里给这一条路径加一条 `asset/resource` 规则 —— 文件原样发出去成为一个独立产物，
`import` 拿到的是它的**地址**（一个字符串），由框内那份文档自己挂一条 `<link>`
（`components/stoplight-ui.tsx`）。这一格与 `theme-scalar` 用**同一份实现**（`theme-redoc` 没有这一格：
它那张表是运行期注入的，构建产物里根本没有它）：
`@show-docs/docusaurus-theme-component-page/lib/isolate-renderer-css.ts`（为什么非在构建期动手、两条规则
同时命中要怎么躲、`?url` 为什么用不了，都记在那份文件头）。本包只交两格：文件正则与探测用的假路径。

假路径那一条不是装饰，它是这条防线的**自检**：官方哪天把带 css-loader 的那条规则换成别的形状（`test`
不再是正则、或规则搬进 `oneOf`），探针就一条都命中不了。这种失配若是静默的 —— 产物里少了独立那份
css、样式漏回全站，要等 e2e 才红，而红的症状是「外层文档里不该有 `.sl-`」这种间接话 —— 就抓不住根因，
所以 `isolateRendererCss()` 零命中当场抛（连 `module` 都没有也算零命中），报错点就在配置期，
与本仓其余配置期那几条判据同一口径。

> 两个坑，都是这一轮踩过或核过的：
>
> - **资源规则要 `push` 到末尾，不能 `unshift` 到最前**。webpack 5 里 `rules[0]` 那条 `...`
>   是占位符（项目内所有规则都排在它**之后**），它自己不去匹配文件 —— 插到最前面，资源规则就
>   被它挡在门外，而且一声不响：产物里只是少了独立那份 css。
> - **改了 `configureWebpack()` 要 `pnpm clear` 再 `pnpm build`**：webpack 的持久化缓存不认配置
>   函数的改动。
>
> 还有一条**不是**坑：`asset/resource` 接走文件之后，`<link href={…}>` 那一格要写成
> `String(namespace)` 或 `require()`，**不能**用默认导入 —— Docusaurus 给 `.css` 配的 `css-loader`
> 开着 `esModule: false`，那块「模块」没有真正的 default，默认导入能过构建、产物里却是 `undefined`
> （实测告警 `export 'default' … was not found`，`<link href={undefined}>` 什么也不加载）。

`styles.min.css` 里没有 `url()`、没有 `@import`、没有 data URI（实测各 0 处），所以不经 css-loader
也不丢东西 —— 这是这一格能这么拆的前提，Elements 升版若引入 `url()`，得改回 css-loader 那一路。

实测产物（`pnpm build` 之后）：

| 产物                                     | 字节    | 内容                                                                                     |
| ---------------------------------------- | ------- | ---------------------------------------------------------------------------------------- |
| `build/assets/css/styles.<hash>.css`     | 113,707 | 站点那一份：`.sl-` 只剩 3 处（全是本包 `stoplight-ui.css` 自己写的那几条）、`Inter` 0 处 |
| `build/assets/css/styles.min.<hash>.css` | 291,430 | Elements 那一份：只由框内那份文档 `<link>`                                               |

## 首屏不下载渲染器

`theme/StoplightView/index.tsx` 交给 `LazyView` 的也是模块级那一句
`loadView: () => import('../../components/stoplight-ui.tsx')`，
本包的 CSS（含那条被 `asset/resource` 单独发出去的 Elements 样式表）因此不是入口的静态依赖。

反例记在这里：`API` 与 `COLOR_MODE_ATTRIBUTE` 不许写在同一份文件上 —— 框内那一格只需要后者，一句
静态 import 就够 webpack 把这一份模块连同它的静态 `require` 一起并进入口 chunk（1.82 MB 的 Elements
主体落在同一个 chunk 里，`import()` 拿到的只是同一个 chunk 里的另一个模块）。常量与写它的
`applyStoplightColorMode()` 因此单独住在 `components/stoplight-color-mode.ts`，那份文件不碰 Elements。

实测（`pnpm build` 之后用 Playwright 在本地静态服务上量整页的传输字节 —— 外层与框内两份文档合起来算，
响应头的 `content-length` 累加，视口 1440×720）：

- 文档页起来之后先落 **694 KB**（13 份文件，里面没有 Elements）
- 框里那句「正在装载 Elements…」之后按需再下 **2,096 KB**（3 份：`assets/js/3502.*.js` 1,811 KB
  加那条指向 Elements 样式表的 `<link>` 285 KB，再加一块小 chunk）
- 单独打开 `/__component-frame/`（没有外层，于是收不到 `init`，一直停在占位那一格）只要 **588 KB**，
  **一份渲染器都不下载** —— 那条路由自己的 chunk 17 KB，里面没有 `sl-elements`

这一格对三条层都成立，共同口径（含「取到之前只摆 `pending` 那句话、没有 `Suspense` 兜底」）记在
机制层的 [`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md)「首屏不下载渲染器」一节。

## 浏览器 bundle 要补的那几格 Node 侧依赖

这一格服务的是**框内那份文档**（Elements 整个跑在那一份文档里，站点的文档页只嵌一个框，不加载它），补的还是同一批东西。三种形状：

**① `require('url')` / `require('buffer')`** —— `@stoplight/json-schema-ref-parser` 里
`require('url')`、`@stoplight/yaml-ast-parser` 里 `require('buffer')`。webpack 5 起不再自动补
Node 核心模块，站点构建会直接 `Module not found`。客户端那一遍在 `resolve.fallback` 里配上
`url` / `buffer` 两个 polyfill 包（本包 `dependencies`），服务端原样返回：SSG 跑在 Node 里，
那两个模块本来就有。补的是真 polyfill 不是 `false`：这两个都走在「按 URL 取 spec」那条路上，
置空会在运行时抛。（`theme-redoc` 那边给 `worker_threads` 选 `false` 不矛盾 —— 那一支在本仓这条
路径上根本执行不到，细节见它的维护者文档。）

**② 裸的全局 `process`** —— `@stoplight/json-schema-ref-parser` 的 `lib/util/url.js` 与
`lib/resolvers/http.js` 里写的不是 `require('process')`，而是直接取 `process.browser` /
`process.cwd()` / `process.platform`。`resolve.fallback` 只按**模块 id**筛，管不到自由变量，
所以浏览器里求值这个 chunk 就 `ReferenceError: process is not defined`（构建期不报，
只有页面打开时看得到）。补法是 `ProvidePlugin`：把 `process` 这个标识符在每个模块作用域里换成
对 `process/browser` 的 require，同一份路径也进 `resolve.fallback`。插件构造函数取自
`configureWebpack` 第三个参数的 `utils.currentBundler.instance`（官方就是用它自己的
`DefinePlugin`，这样不必把 `webpack` 声明成本包依赖）。

> 那份 shim 只给 `process.env` / `nextTick` / `cwd()`（返回 `/`），**没有** `process.browser`
> —— 取到 `undefined`，那几个分支走非浏览器一侧。示例页用的是站点根绝对路径 `/openapi-stoplight.yaml`，
> 所以结果一样；要嵌相对路径的 spec，得再把它显式设成 `true`。

**③ `@stoplight/elements` 的类型** —— 它 `exports` 里只写 `require` / `import`，没写 `types`，按
exports 解析的 TypeScript 因此拿不到它包里那份 `index.d.ts`（TS7016）。补法在**依赖那一侧**：
`patches/@stoplight__elements@9.0.29.patch` 只往 `.` 那格里加 `"types": "./index.d.ts"` 一行
（落点与删除条件见 `pnpm-workspace.yaml` 的 `patchedDependencies`）。整个仓库没有
`compilerOptions.paths`，也不许再为类型加一份。
`types` 不是 webpack 也不是 Node 的条件名，产物仍取 `index.mjs`，运行时一字不变。

代价：这一格修的是**本仓的解析**，不是那个包发出去的清单。站点从 npm 装
`@show-docs/docusaurus-theme-stoplight`，自己跑 `tsc`（`moduleResolution` 认 exports 的那几种）时
同样会撞 TS7016，得自己补 —— 本层不替站点写 `paths`，也不发一份 `declare module` 的 ambient
替身（那份只会把真实类型换成手抄的形状）。上游补上 `types` 就两头都没这件事。

## 亮暗模式：配色跟站点的开关走，靠的是两条属性正好同名

`@stoplight/elements` 那套配色（底下是 `@stoplight/mosaic`）自己也有亮暗：判据是它存在
localStorage 里那份 `mosaic-theme` 存档，并把 `data-theme` 写到 `<html>` 上，暗色那些变量与规则
本来就挂在 `[data-theme=dark]` 打头的选择器上。站点那个开关写的也是
`<html data-theme="light|dark">` —— **同名**，所以本层不需要像 `theme-redoc` 那样写一个
styled-components 的中间件去改它暗色表的生效条件，只要把「站点当前那一格」搬到框内那份文档的
`<html>` 上就够了。

搬的办法就是机制层那条 `mode` 消息：外层读 `useColorMode()` 送进来，框内 `useFrameMode` 收到就调
本层的 `applyStoplightColorMode()`（属性名 `stoplight-color-mode.ts` 的 `COLOR_MODE_ATTRIBUTE = 'data-theme'`）
写到自己 `<html>` 上。属性名是本层选的：Elements 认这一条，写上去它的暗色表就地生效，没有第二份
样式要维护。为什么这条同名属性不会和那份加载时写死的 `data-theme` 打架 —— 那一份只在文档加载那一刻由
内联脚本按当时的 localStorage 写一次，之后没人维护，而本层的写发生在它之后。

**实测过它会不会跟 mosaic 自己那一份打架**：mosaic 的 `useThemeStore` 会按那份存档写同一条属性，
而存档的默认值是 `light`。把 `mosaic-theme` 手工写成 `dark`、站点切成暗色、再把框内那份文档重新
渲染一遍，结论是站点这一头赢 —— 本层的写发生在它之后，而且这一页没有任何东西去调它那个开关。
判据就是那两句「Elements 那一格也收到站点送进来的暗色」与「暗色不是 Elements 自己那份存档选的」：
切成暗色后 `<html data-theme>` 是 `dark`，`localStorage['mosaic-theme']` 里仍然是 `light`。

框内那份文档 `<html>` 上的信号，实测两格取值：亮色是 `--canvas-l: 100%` /
`--color-text-primary: #0081cc` / 底色 `transparent`，暗色翻成 `8%` / `#66c7ff` / `rgb(27,27,29)`。
用例「亮暗模式跟站点走，不跟操作系统走」先用 `emulateMedia({ colorScheme: 'dark' })` 打开这一页
（要在加载前定下来），钉两份文档都还是亮色；再把站点切成暗色，钉框里翻过去了**而且那份文档没有
重新加载**（判据是它自己的 `performance.timeOrigin` —— 重新加载也能翻对颜色，但会把 Elements 的
展开状态和滚动位置一起冲掉）；最后把站点自己那几处样式在暗色下也按值量一遍。

Elements 这一版没有给用户看的亮暗切换按钮（`theme-redoc` 那边有，收掉了），所以这一格不需要处理。

那条 `mode` 不塞进 iframe 的 `src`：那个地址全站共用一条，服务端与客户端要算出同一个字符串（理由见
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md) 的「四个方向各走一条路」一节），
而它会跟着开关变。

## 高度：两侧都要定高，这一点与 theme-redoc 相反

**外层**：框的尺寸、正文容器让位与站点页脚这三条，凡 `render: 'iframe'` 的规则共用同一份
`theme-component-page` 的 `components/component-frame.css`
（`.component-frame` 定高 `calc(100vh - var(--ifm-navbar-height))` + `.container:has(iframe)` 去内边距
与最大宽度 + `.main-wrapper:has(.component-frame) + .footer` 收页脚），本包**不**重复写那三条。
iframe 是一个「尺寸由外面决定」的元素，不给它定高，框就只有一点高、里面那份文档的滚动条也没地方长。

页脚那一格的理由：框已经占满 navbar 以下那一屏，页脚留在下面只会被推出可视区，显式收掉与
「整页交给 Elements」的观感一致。站点配上 `themeConfig.footer` 之后实测到那是**这一族共有的**问题 ——
`theme-redoc`、`theme-scalar` 与 `theme-iframe` 自己那三条页，页脚留在框下面多出一条 238px 的空白（那一页因此
能滚 238px，滚到的只有页脚），所以那条规则在上面那份共用的 `component-frame.css` 里，认
`.component-frame`；本包不写只属于自己的外层规则，也不许再放第二份页脚声明。判据是共用的那一句
「这一页没有站点的页脚」（每条命中页各钉一次），反面一句「这一页有站点的页脚」钉在 markmap
那一页上 —— 缺了反面那句，站点没装配页脚时正面试跑会假绿。

**框内**（`stoplight-ui.css`）：`.stoplight-root` **也**定高，取 `100vh`。这一点与
`theme-redoc` 正好相反，原因是两个渲染器的滚动模型不一样：Elements 自带内层滚动（左栏与右侧正文
各是一条滚动容器），给它套一格固定高度不会凭空多出一层抢滚动的容器；Redoc 按「整份文档跟着滚动」
排版，同样的写法会把它的左栏关进一层会自己滚的容器里（那条实测记在它的维护者文档）。
这里的一屏就是**框**那一格的大小，框内那份文档没有 navbar，`--ifm-navbar-height` 在这一页没有
对应的栏，不该从高度里扣掉。

判据两句，各在一份文档上量：外层「框占满 navbar 以下那一屏」（上沿差、下沿差各留 1px 容差），
框内「框里那一屏不留下自己的滚动条」（`.stoplight-root` 上沿贴着那份文档的顶、下沿贴着它的底，
实测两边都是 0px，且那份文档的 `scrollHeight` 等于 `innerHeight` —— 660px，即外层那一格的大小）。

顺带一处：命中的是**文档页**，所以站点的 docs 侧栏仍然在那一列里（实测框的左偏移 300px，就是
侧栏那一列的宽度）。要把整屏连侧栏一起给渲染器，那不在本层。

## 收掉的两处 Elements 自己的东西

两条都在 `components/stoplight-ui.css`（生效在框内那份文档），都是 `display: none`，所以元素仍留在
DOM 里 —— e2e 那两句按可见性判、不按数量判：

- **左栏底部那条「Powered by Stoplight」** ——
  `.sl-elements-api > div a:last-child[href^='https://stoplight.io']`。认的是它**是什么**
  （那一栏最后一条指向 stoplight.io 的链接），不是它包里的类名。口径与 `theme-redoc` 收 Redocly
  署名那一条相同。
- **「Try it」面板里那颗发送按钮** —— `.SendButtonHolder > div > button:first-of-type`。这一格
  没有可核对的语义标识，只能按 DOM 里的位置认（那一格的最后一颗），哪天 Elements 换了这里的结构
  就收不住，用例「「Try it」面板里那颗发送按钮不出现」会直接红，不会静默失效。另外它只在接口页
  上存在（实测概览那一格 `.SendButtonHolder` 数量为 0，接口页是 1 个、里面那颗是隐藏的），
  所以那句挂在点开接口之后的那一步。

「Export / Download」那一格不用 CSS 收：`API` 的 `hideExport` 是真读的配置（本层在
`components/stoplight-ui.tsx` 的 `shared` 常量里设成 `true`），
本仓的示例文档是站点自己那份 `static/openapi-stoplight.yaml`，导出一份再存回本地没有意义。

## 路由：框内那份文档钉成 hash

Elements 的 `API` 外面套着它自己的 `withRouter`，那个高阶组件按 `useInRouterContext()` 决定
要不要自建一个路由。本层在它外面套一层 `HashRouter`，它就不自建，于是「框里换一条接口」只是
这一份文档里的一次 hash 变化，整份文档不重新加载，而外层那条能分享的地址也不会有人替它请求
一个产物里不存在的 html。

- `react-router-dom` 必须与 `@stoplight/elements-core` 内部用的是**同一个模块实例**，否则那句
  `useInRouterContext()` 读不到这里的 context，它还是会自己再造一个路由；那时框里的地址照样变，
  但本层收不到，外层地址栏就不跟着换。版本线由本包 `package.json` 里那一条
  `"react-router-dom": "^6.30.6"` 钉住，它要和 `elements-core` 自己声明的那一条落在同一份产物上
  （pnpm 的扁平安装在这里帮了忙，但它不是保证 —— 判据就是那句「Elements 的详情面板换成那条接口，
  外层地址也跟着换」）。
- `options` 里那一条 `router: 'hash'` **不**决定用哪种路由（外面那层 `HashRouter` 才是），它喂
  的是 Elements 的 `RouterTypeContext`：章节标题那颗锚点链接按这一格决定要不要把 `#id` 接在当前
  路径后面（`hash` 那一支会，见它包里的 `LinkHeading`）。
- **不传 `basePath`**：命中 `outerRouter` 那一支时它会被拿去做「从当前路径里剥掉前缀」那一步，
  而这一份文档没有前缀可剥，传了只会让侧栏认不出当前那条接口。

有一条教训一直成立：**渲染器认不出当前地址时一个字都不报**，而是把它自己那份
404 摆在正文区 —— 左栏、搜索框、样式全在，页面看着完全正常，中间写着找不到内容。这一页
`#/operations/createOrder` 那一段是 `operationId` **原样**（大小写不变），与 Redoc 那段全小写的
形状不同，抄错就成了那种「看着正常其实空了」的失败。

## 深链：Stoplight 这一层实测到的形状

能发给别人的是**外层**那条地址：`/theme-stoplight/docs/stoplight-demo#/operations/createOrder`。hash 段不参与取文件，
浏览器请求的还是这一页自己的那份 html，产物里有它，所以 `pnpm serve` 回 **HTTP 200**。四个方向
各走哪条路、为什么框内 → 外层不听 `hashchange`、为什么外层写地址用 `replaceState`，记在
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md) 的「四个方向各走一条路」一节；
这里只留这一层实测到的形状：

- **整页直达一条深链时，正文区第一颗 `h1` 是那条接口的 summary，不是文档标题**：Elements 从地址
  指的那一格往下铺（实测 `/theme-stoplight/docs/stoplight-demo#/operations/createOrder` 那份文档里 `h1` 就是
  「新建订单」），而先打开这一页再点下去时 `h1` 是「Stoplight 演示 API」。左栏那条 API 标题
  （一颗 `h4`）两种入口都在、且只有一颗，所以「框里真取到了那份 yaml」这一句量的是它，
  不是跟着入口形状变的 `h1`。

## 状态：已接入站点，浏览器里那两份文档都真渲染

`docusaurus.config.mjs` 的 `plugins` 里装了本包与 `theme-component-page`（不装 `theme-iframe` 也
照常渲染）；同页把几个 API 渲染器的显式键同写时，标签页按站点 component-page 那一列 `rules`
的顺序排（本层那条 `stoplight` 排在 `scalar`、`redoc` 之后），不同组或整页接管的规则之间才按
那一列先判；`iframe:` 那一把排在 `stoplight` 之后，也不参与 API 标签页。站点根的 `package.json` 声明了
`"@show-docs/docusaurus-theme-stoplight": "workspace:^"`，本包把 theme-component-page 与
plugin-compile-source 声明在 `peerDependencies`（各写 `workspace:^`，那份版本契约）。
`pnpm build`、`pnpm verify:chain` 与 `pnpm test:e2e` 都绿，层栈里能看到
`packages/theme-stoplight/theme`（只剩 `StoplightView` 那一格）。

已实测到的（都在 `test/e2e/features/stoplight.feature` 那四条用例里）：

- 外层：`build/theme-stoplight/docs/stoplight-demo/index.html` 里是
  `<iframe class="component-frame" src="/__component-frame/" title="API 文档示例">`；这一页没有
  `<article>` 正文外壳、没有 `.stoplight-root`、没有 Elements 那张表的 `<link>`、控制台干净。
- 框内：左栏三条接口在，点「新建订单」后详情面板换过去，**外层地址栏那一段跟着换**
  （`#/operations/createOrder`）；那张表 2344 条规则在这里生效，`.stoplight-root` 定高占满整屏，
  那份文档自己不滚。
- 样式边界：站点那一份 css 里 `.sl-` 3 处（全是本包自己写的、带前缀那几条）、`Inter` 0 处；
  站点自己的那几处元素在 stoplight 页与主页上算出来的 computed style 相等（亮色、暗色各量一遍）。
- 亮暗：操作系统深色不影响这一页；切成站点暗色后框内 `<html data-theme>` 是 `dark` 而
  `mosaic-theme` 仍是 `light`；翻色时那份文档的 `timeOrigin` 没换数（没重载）。
- 收掉的两处看不见，同一栏里别的东西还在。
- 写了键却没给文档地址（`stoplight-no-spec` 那一页）：命中还是命中、框照挂，框里摆的是本层那句
  「这一页没给 Stoplight 要渲染的文档」，不是 Elements 那份找不到内容的正文。

顺带记三处不报错的形状：

- **服务端那一遍两份文档都不渲染东西**：外层那份 html 里只有 iframe 标签本身，框内那份只有那句
  「正在从这一页的文档里取数据…」（那一份数据要靠握手才送进来，SSR 那一遍根本没有），那条指向
  Elements 样式表的 `<link>` 也是客户端起来之后才挂上的。
- `pnpm build` 不冒 `[zustand persist middleware] … 'mosaic-theme' … does not contain a
'removeItem' method` 那一句：框内那份文档在收到数据之前不渲染任何渲染器，预渲染那一遍不会去求值
  Elements 模块树里 mosaic 那个 store。清过 webpack 持久缓存重新构建实测过（`pnpm clear && pnpm build`）：
  整场构建除 `theme-scalar` 那条被 `ignoreWarnings` 按住的之外**一句告警都不冒**。
  `mosaic-theme` 这个键在产物里只由 `@stoplight/elements` 与
  `@stoplight/mosaic` 两个包提到，Redoc 不碰它；本层不读也不写那份存档（「亮暗模式」一节量的是
  它没盖过站点送进来的值）。
- `@stoplight/elements` 进了懒加载 chunk（实测那块 `assets/js/3502.*.js`，1.8 MB 上下；主页那份
  html 里既没有它也没有 Redoc 与 Scalar 那两块，也就是没命中的页面不下载它）。框本身不含渲染器 ——
  渲染器全在框内那条路由里，而那条路由的静态图里没有它们。

> **改了 `configureWebpack()` 记得 `pnpm clear`**：本包的样式表拆分那一格就在里面，实测过缓存
> 不认配置改动的那次（详见「样式」一节那条引用）。

## 没实测到的

`Try it` 面板真发一次请求、`models` 那一类非接口页的渲染、以及相对路径的 spec（`process.browser`
那一格见「浏览器 bundle 要补的那几格 Node 侧依赖」末了那条注）都没试。
AsyncAPI 3 那一版也没试：`aas3:` 给一份 AsyncAPI 文档过来时 Elements 那边不认（见包 README 的
「写 frontmatter」一节），本层没有为它做过判据。

## 参考

- webpack 的 [Asset Modules](https://webpack.js.org/guides/asset-modules/)（`asset/resource`
  那一格，「样式」一节用的就是它）。
