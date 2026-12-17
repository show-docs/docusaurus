# theme-redoc 维护者文档

这份写的是**改这个包之前要知道的事**：内部组成、为什么换成一份独立文档、样式与亮暗那两格在
Redoc 这一层怎么做到的、各处实测到的数字与取值。使用者要看的（怎么触发、能分享的地址长什么样、
有哪些局限）在 [`README.md`](../README.md)，这里不重复。

源码注释里那些「理由见包 README『…』一节」的指针，凡落在这些章节上的，指向的都是这份文件。

## 组成

| 文件                             | 编译吗              | 职责                                                                                                                                                                                                                                                                                                       |
| -------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.mts`                  | ✅ `src/` → `dist/` | 入口：`loadContent()` 交回**一份组件与一条规则**（`{ id: 'redoc', component: '@theme/RedocView', group: 'api', label: 'Redoc', triggers: ['oas3', 'aas3'] }` 与 `{ key: 'redoc', match: 'boolean', component: 'redoc', render: 'iframe' }`）、层目录与本包的 webpack 差异（`worker_threads` 空模块，见下） |
| `theme/RedocView/index.tsx`      | ❌ 站点编译         | **框内**那一格里 Redoc 那一份：挑地址、把亮暗写成 Redoc 认的那对 `<html>` 类名、按需取渲染接线（`LazyView`）、报回 `#` 段；「这一页归谁」不在这里判                                                                                                                                                        |
| `components/redoc-spec.ts`       | ❌ 站点编译         | `oas3:` / `aas3:` 两把键的读法与先后（只本层认识它们），以及两把都写时那句开发期说明；不引 React、不引 DOM，所以 `theme/RedocView` 与单测引同一份                                                                                                                                                          |
| `components/redoc-ui.tsx`        | ❌ 站点编译         | 浏览器端渲染 `RedocStandalone`（只收地址那一种入参），外面套 `HashRouter`；`LocationMirror` 把路由变化报给外层                                                                                                                                                                                             |
| `components/redoc-color-mode.ts` | ❌ 站点编译         | 把外层送来的亮暗写成框内 `<html>` 上的 `light` / `dark` —— Redoc 3.1.0 自己认的那对类名（见「亮暗模式」一节）                                                                                                                                                                                              |
| `components/redoc-ui.css`        | ❌ 站点编译         | 生效在框内那一页：收掉 Redoc 自己的三处东西（它那颗亮暗切换按钮、左栏底部的 Redocly 署名、章节标题旁那一整格操作按钮）。高度为什么不写在这里，见「高度」一节                                                                                                                                               |
| `tsconfig.build.json`            | ——                  | 构建项目：只有 `src/`，所以产物出口是 `dist/index.mjs`                                                                                                                                                                                                                                                     |

「编译吗」那一列的判据是谁编译 —— 站点的 Docusaurus 会编译 `theme/` 与 `components/`，
本包就不编译第二遍；口径的产地在
[plugin-compile-source 的维护者文档](../../plugin-compile-source/docs/internals.md) 的
「这一族构建包的编译口径」。

**外层那一格与跨 iframe 的那一套都不在本包**：套壳、那条通用框内路由、地址怎么拼、四条消息的形状、
来源校验、两侧的监听全在 `@show-docs/docusaurus-theme-component-page`（`components/component-frame.tsx`
与 `lib/frame-*.ts(x)`，口径见
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md)）。本包交出的只有那份组件与
那条规则，以及「值送到框内之后落到哪条属性上」这一格。为什么两侧各推一次消息、为什么框内 → 外层不听
`hashchange`、为什么外层写地址用替换而不是新增，那几条理由记在机制层的文档，这里不抄第二遍
—— 只有**在 Redoc 这一层实测到的形状**留在下面「深链」一节。

卸载 `@show-docs/docusaurus-theme-iframe` 对本层没有影响：本包不依赖它，那条同源框由机制层自己给出。

## 两份文档各放什么

|                | 外层：站点的文档页（`/theme-redoc/docs/redoc-demo`）                         | 框内：那条通用框内页面（`/__component-frame/`）                |
| -------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 本层放的东西   | 一个 `<iframe class="component-frame" title="页面标题">`（机制层的通用套壳） | `RedocUI`，即 `.redoc-root` 那一格                             |
| 那一格渲染什么 | 只有框，没有正文外壳                                                         | 按 `init` 消息里的登记名（`redoc`）选出来的 `@theme/RedocView` |
| Redoc 的运行时 | 不加载，一行都没有                                                           | 全在这里                                                       |
| 样式表         | 站点的产物 CSS                                                               | 站点的产物 CSS + Redoc 运行期那张表                            |
| 亮暗模式       | 站点的 `<html data-theme>`，开关在这                                         | 自己 `<html>` 上的 `light` / `dark` 类名，值由外层送来         |
| 要渲染哪份文档 | 不决定：那一页的 frontmatter 整份送进框内                                    | 由 `components/redoc-spec.ts` 从 frontmatter 里挑              |

## 框内那一页是哪一条路由

`/__component-frame/` 是 `theme-component-page` 用 `actions.addRoute()` 注册的一条插件路由
（`exact: true`，组件 `@theme/ComponentFramePage`），**三条 `render: 'iframe'` 的层共用这一条**：
本包不注册路由，也没有属于自己的那份框内页面。
框里渲染哪一个组件由外层那条 `init` 消息里的**登记名**决定，那张表在配置期按 `render` 铺成
`@generated/theme-component-page/frame-registry`。

地址里**不带查询参数**：要渲染哪份文档写在送进去的那份 frontmatter 里，所以这个 `src` 只跟站点走，
服务端与客户端算出完全一样的字符串（尾斜杠跟着 `siteConfig.trailingSlash`，理由记在机制层的
`lib/frame-url.ts`）。产物里真的有一份 `build/__component-frame/index.html`（2,215 字节，里面只有
那句「正在从这一页的文档里取数据…」），所以 `pnpm serve` 对它回 200。

## 为什么要换一份文档

Redoc 与站点的文档页共处一份文档时，圈定能收的
只有「一条规则打到哪些元素」这一层，收不到的有两处：Redoc 那 2884 条 CSS 变量定义在
`<html>` 上（它的浮层要靠继承取值），`document.querySelector` 与 localStorage 也由它按
整份文档来用。

iframe 的边界是浏览器给的，不是靠枚举规则拼出来的：框里那份文档里的样式、变量、localStorage、
路由，站点的文档页一行都碰不到。**边界立起来之后，圈定就没有对象可圈了**：框内那份文档整份就是
给 Redoc 的（没有 navbar、没有 footer、没有正文容器），它那些裸标签与 `:root` 上的真属性打到的
都是它自己的元素，站点这一侧一行都收不到。所以本层没有那两条圈定规则，见「样式」一节。

## 首屏不下载渲染器

`redoc` 与 `styled-components` 只在框内那一格**真渲染时**才下载：`theme/RedocView/index.tsx`
交给 `LazyView` 的是模块级那一句 `() => import('../../components/redoc-ui.tsx')`。

实测（`pnpm build` 之后用 Playwright 在本地静态服务上量整页的传输字节 —— 外层与框内两份文档合起来算，
响应头的 `content-length` 累加，视口 1440×720）：

- 文档页起来之后先落 **693 KB**（13 份文件，里面没有 Redoc）
- 框里那句「正在装载 Redoc…」之后按需再下 **2,056 KB**（6 份，最大那块 `assets/js/1486.*.js` 2,053 KB）
- 单独打开 `/__component-frame/`（没有外层，于是收不到 `init`，一直停在占位那一格）只要 **588 KB**
  ：一个框内文档自带的那份站点 CSS 与主 chunk，**一份渲染器都不下载**

`redoc-ui.css` 随 `redoc-ui.tsx` 一起进按需那一路。本层不在首屏上带 Redoc（`redoc` 的入口在
Docusaurus 那条路由里本来就是异步的），这一格管的是**什么时候开始下**：框里真渲染时再下。

框里那一下会先空着：那条 `import()` 在 effect 里，不是 `React.lazy`，所以没有 `Suspense` 兜底
（`LazyView` 自己在取到之前只摆 `pending` 那句话）。共同口径记在机制层的
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md)「首屏不下载渲染器」一节。

## 同源，但每条消息仍然校验

框里那一页与外层同一个源，这套校验防的不是自己 —— 判据、`isTrustedMessage` 与「同源不是沙箱」那
两句都记在机制层的
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md)「那四条消息」一节，本层不抄第二遍。
本层只多这一格：要渲染的那份文档由 `components/redoc-spec.ts` 从 `oas3:` / `aas3:` 两把键里挑，
挑出来的地址交给机制层那条 `httpUrlOf` 判协议。

## 浏览器 bundle 要补的那一格 Node 侧依赖

`redoc` 发的是**打好的 ESM 包**（`bundles/redoc.js`），不是散着的源码，外面那层 webpack 仍要按
静态分析解析它里面的每一条 `require`。它有一支 Node 分支，先判 `typeof module !== 'undefined'`，
真的一侧去 `new (require('worker_threads').Worker)(…)`，假的一侧 `import('worker_threads')`。

浏览器里那个条件为假、跑不到，但**解析这一步照样红**：`Module not found: worker_threads`。
补法是客户端那一遍在 `resolve.fallback` 里给 `worker_threads: false`（空模块），服务端原样返回 ——
SSG 跑在 Node 里，那模块本来就有。现在这一格直接写在 `src/index.mts` 的 `configureWebpack()` 里。

> 这里选 `false` 而不是 polyfill，与 theme-stoplight 那边给 `url` / `buffer` 配**真** polyfill
> 并不矛盾：那两个是「按 URL 取 spec」这条路上真会执行到的代码，置空会在运行时抛；
> `worker_threads` 那支是给「离线把文档再算一遍」用的，本仓这条路径不碰它，补个 polyfill
> 只是把浏览器 bundle 撑大一圈。

> 同款坑：`configureWebpack()` **只返回自己新增的那一格**，不能改完整个 config 再返回去。
> 细节记在 [`theme-stoplight` 的维护者文档](../../theme-stoplight/docs/internals.md) 的「样式」一节与
> `packages/plugin-prev-layer-resolver` 的 README。改了它要 `pnpm clear` 再 `pnpm build`：
> webpack 的持久化缓存不认配置函数的改动。

## 样式：Redoc 那张运行期注入的表不外溢，靠的是文档边界

[`theme-stoplight`](../../theme-stoplight/docs/internals.md) 那一条层要在构建期动手，因为 Elements 的样式是
**磁盘上的静态文件**，会被并进全站那一份 css bundle，iframe 拦不住它。Redoc 不是：它的样式由
`styled-components` 在**运行期**往它自己那份文档的 `<head>` 里插一张
`<style data-styled-version>`，构建期产物里根本没有这份东西，站点那一份 css 里一条都没有。
所以渲染挪进框内那份文档之后，本层在样式这一格一行代码都不剩 —— 边界就是文档边界。

本层**不做运行期圈定**：`StyleSheetManager` 的 `stylisPlugins`（styled-components
编译每条规则时经过的中间件链）上那两条 —— 给裸标签选择器加 `:where(.redoc-root)` 前缀、把
`:root` 里那三条真属性（底色、字色、字体）挪进 `.redoc-root` —— 都不存在，也不许再长回来：
渲染在框内那份文档里之后，它们没有对象可圈——下面两句就是现状：

- 外层那份文档（站点的 `/theme-redoc/docs/redoc-demo`）里根本没有这张表 —— 实测 styled 表 0 张、`.redoc-root`
  0 个、Redoc 渲染出来的文字也不在这份文档里。Redoc 的运行时压根不在这页上加载。
- 框内那份文档整份就是给 Redoc 的：`theme/RedocView` 只往那一格里放 `.redoc-root`，那一份文档
  没有 navbar、没有 footer、没有正文容器。Redoc 那些裸 `button` 与 `:root` 上的真属性打到的
  都是它自己那一屏，「不外溢」在这份文档里不是一个需要防的事。

实测（框内那份文档，站点亮色）：那张表 469 条样式规则、裸 `button` 那条原样是
`button`（不再是 `:where(.redoc-root) button`）、`:root` 那组变量就落在那份文档的 `<html>` 上
（`--bg-color` 实测 `#ffffff`，切暗色后翻成 `#22242b`）。3.1.0 起底色那条真属性落在渲染器自己的
包裹节点 `.redoc` 上，`<html>` 自己的 `background-color` 是透明的。Redoc 自己那颗 `Copy`
按钮的边框仍是 `solid 1px` —— 本层不碰它的选择器。

运行期**不改**它的样式：3.1.0 起 Redoc 内部自己套了一层 `StyleSheetManager`，会把外面的
`stylisPlugins` 顶掉；暗色改为把站点模式写成它自己认的 `<html>` 类名，实现在
`components/redoc-color-mode.ts`，理由与实测记在下一节「亮暗模式」。

判据两句，都在 `test/e2e/features/redoc.feature` 第一条用例里：「外层文档里没有 Redoc 的
痕迹」（按 styled 表张数、`.redoc-root` 个数、有没有 Redoc 的文字三项钉）与「站点自己的那几处
样式不被 Redoc 改写」（同一批元素在 redoc 页与主页各算一遍 computed style 比相等，不抄站点该有
的值）。

Redoc 自己也不能把样式作用域化：`styled-components` 有一个把样式表插进 Shadow Root 的 `target`
选项，但 Redoc 上面那些 `createPortal` 与 9 处 `document.querySelector` 都按整份文档找元素，
上游从 2021 年起挂着同一个问题（Redocly/redoc#1548）。本层不需要这个能力 —— 需要的是
「换一个宿主文档」，那就是那条通用框内路由。

## 亮暗模式：配色跟站点的开关走，不跟操作系统走

Redoc 3.1.0 把亮暗类名写在渲染器自己的包裹节点上（`.redoc.light` / `.redoc.dark`），整套暗色
配色挂在 `.redoc.dark` 打头的规则上；变量由 `:where(:root:has(.redoc.dark))` 浮到 `<html>` 上
（实测切暗色后 `--bg-color` 从 `#ffffff` 翻成 `#22242b`）。驱动它的输入是 `<html>` 上的同名
类名 —— Redoc 自己那份内联脚本写的就是这两格，它另有一个 MutationObserver 盯着 `<html>` 的
class。

那整份令牌挂在一条 `createGlobalStyle` 上，Redoc 3.2.0 还给它配了一个 stylis 插件
（`redoc.js` 里的 `Iwe`），`styled-components` 读插件的 `name`，读到空串判不合法。生产构建若走
SWC 压缩器，默认会把 `var Pwe = [Nwe]` 内联成匿名函数、名字一起收掉，那一层当场抛 #15，
`:where(:root)` 上的令牌一行都不落地 —— 亮色下看着还正常（文字色回落到站点那一格），切暗色
整块不变，`frameModeSignal` 读到的两处都是空串。

修法是给压缩器补 `compress.keep_fnames`：名字留在那里即可，之后被 mangle 缩成短名也不影响
（判据只是非空）。只开这一项、**不要**连 `mangle.keepFnNames` 一起开 —— 后者连函数声明也不让
改名，而 rspack 会把同一条 chunk 里的模块拼进一个作用域，`@antv/x6-geometry` 等好几个模块
各自声明了顶层 `function create`，同名的一叠只剩最后一份，ERD 页的边一画就抛
`Cannot read properties of null (reading 'x')`。本仓站点在 `docusaurus.config.mjs` 里挂了一格
`keep-function-names` 做这件事；**消费方站点若也开了 `future.v4.fasterByDefault`（rspack + SWC
压缩），需要在自己的站点配置里补同样一格**（替换 `optimization.minimizer` 里那个
`SwcJsMinimizerRspackPlugin`，只改 `compress`）。具体写法与实测记在本仓那格配置的注释里。

站点也有一个开关，但形状不一样 —— Docusaurus 写的是 `<html data-theme="light|dark">`。框内那份
文档不挂站点的 `ColorModeProvider`，那条 `data-theme` 只是加载时内联脚本写死的一份、没人维护，
所以本层要单独把值送进去。

改法就一条：把外层送来的模式写成框内 `<html>` 上的 `light` / `dark`
（`components/redoc-color-mode.ts`），让 Redoc 自己那套规则照原样生效。三个理由：

- **喂厂商自己认的输入，不改它的选择器。** 3.1.0 起 Redoc 内部自己套了一层
  `StyleSheetManager`，会把外面的 `stylisPlugins` 顶掉；早先那套「把 `:root.dark` 改挂到
  本层属性上」的中间件因此接不上（而且 3.1.0 的暗色键已经换成 `.redoc.dark`）。写类名是它
  自己那份内联脚本用的同一条路。
- **那套暗色变量没有抄。** 抄一份进来就是养两份，Redoc 升版改了取值这边不会知道；本层只翻转
  它自己的开关，规则与取值都跟着厂商走。
- **驱动它的那个值只有一个来源。** 站点自己那个开关写的是 `<html data-theme>`，而这一页现在
  在**另一份文档**里；本层把外层读到的值写成 Redoc 认的类名，两格由同一次送达一起写，
  不会出现「属性说暗、类名说亮」这种分叉。

### 模式怎么跨过 iframe 的边界

navbar 那颗按钮点的是**外层**文档的 `<html data-theme>`，而配色在**框内**那份文档里，所以这一格
要跨文档送一个值。**送与收都住在机制层**：外层 `useFrameHandshake` 读站点 `useColorMode()` 的结果
推 `mode`，框内 `useFrameBridge` 收到先存进状态，再由本层的 `useFrameMode(applyRedocColorMode)`
落到这一份文档的 `<html>` 上（源码在 `@show-docs/docusaurus-theme-component-page/lib/`，口径见
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md)）。**四条消息的名字全站只有一套**
（`theme-component-page/ready|init|mode|hash`）：框里靠 `init` 带的登记名分谁，不按包命名空间各造一份。
为什么不用框内那条加载时写死的 `data-theme` ——
`theme-stoplight` 那边就用它，因为 Elements 的暗色表本来就挂在这条属性上，搬过去就地生效；
Redoc 认的是 `<html>` 上的 `light` / `dark` 类名（上面那一节），所以本层写的是那两个类名。
落地是这样的：

- 站点起得来的那一次：**两侧各推一次** —— 框里那份文档先向外层要一次（`ready`），
  外层装好自己的监听器也主动推一次；两条送的是同一份内容（这一页的 frontmatter + 当前模式 + `#` 段）。
  为什么要两条而不是一条，实测过程记在
  [`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md) 的「对齐是两侧各推一次的」一节。
- 之后外层点开关：那一次变化框里收不到（它只问一次 ready），由外层主动推。机制层那条 effect 的
  依赖带着模式，变了就重挂一次监听器并连带把新值送出去。
- 模式**不**塞进 iframe 的 `src`：那个地址全站共用一条，服务端与客户端要算出同一个字符串（同
  [`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md)「四个方向各走一条路」里 `src` 不带 query 与 hash 那一条的
  理由），而它会跟着开关变。

本层不套 `@theme/Layout/Provider` 那类框架接线，这种接法不许再长回来：它底下的那六个
provider 这一页一个都用不上，而 `ColorModeProvider` 依赖站点配置、还会往同一份同源
localStorage（站点的开关写的就是它，键名 `theme`）上写；只留一个「现在是亮还是暗」的值，
比维持两份文档的记录同步简单得多。框内 `<html>` 上那条 `data-theme` 因此只是加载时写死的
一份，本层不读它，所以也不会出现「颜色对、但两份文档各自记了一份模式」。

Redoc 左栏底部那颗它自己的切换按钮收掉了（`redoc-ui.css` 里
`.redoc-root [data-testid='color-mode-switcher'] { display: none }`）：配色改由外层的模式驱动之后，
它点下去只改 Redoc 自己那份内部状态（`<html>` 上那条类名优先），页面不会有任何反应 —— 一颗按了没反应的按钮，
还跟 navbar 上那颗重复。是 `display: none`，元素仍然在 DOM 里，所以 e2e 那句按可见性判、不按数量判。

判据是 `test/e2e/features/redoc.feature` 的第三条用例「亮暗模式跟站点走，不跟操作系统走」：
先用 `emulateMedia({ colorScheme: 'dark' })` 按系统深色打开这一页（这一格是给下一条当反向对照），
钉「系统深色、站点亮色」这一格里**外层与框内两份文档都是亮色**（框内看的是 `<html>` 上那条
`light` 类，也就是那条消息确实送到了）。再换一次系统偏好并重载，框内配色不动，才证明驱动它的
不是操作系统。再把站点切成暗色，钉框内的底色真的翻过去、**而且那份文档没有重新加载** ——
后一半判的是那份文档自己的起始时刻（`performance.timeOrigin`，每加载一份新文档就是另一个数，
换配色不动它）：重新加载也能翻对颜色，但会把 Redoc 的展开状态和滚动位置一起冲掉，所以要单独钉。
最后一句把站点自己那几处样式在**暗色下**也照「两个页面各算一遍 computed style
比相等」量一次（含 `<html>` 上的 `color-scheme`，实测与主页同值）。

## 收掉的四处 Redoc 自己的东西

其中**三处走 CSS**，全在 `components/redoc-ui.css`（生效在框内那份文档），全是 `display: none`
（元素仍留在 DOM 里，所以 e2e 那几句按可见性判、不按数量判）：

- **左栏底部那颗亮暗切换按钮** —— `[data-testid='color-mode-switcher']`。配色改由外层送进来的
  值写死之后，点它只改 Redoc 自己那份内部状态、页面不会有任何反应，还跟 navbar 上那颗重复
  （见「亮暗模式」一节）。
- **左栏底部那条「API docs by Redocly」署名** ——
  `.menu-content > div > span:has(a[href^='https://redocly.com/'])`。
- **每个章节标题右边那一整格操作按钮** —— `[data-testid='page-actions']`，里面是「Copy」加一个
  「More actions」下拉（Open in Claude / ChatGPT 两项在里面）。

认的都是**它是什么**（那条链接指向哪儿、这一格是哪个功能格），不是 styled-components 那个随机
类名（署名那一格的 `HUGFg` 换个版本就重排）。

署名只收自己那一格，不收整格：它与「收起侧栏」那颗按钮（`[data-component-name="Sidebar/SidebarActions"]`）
在同一个 flex 格里（实测那格 284×50、`justify-content: space-between`），整格收掉会把收起侧栏一起
带走。章节标题那一格则按需求整格收掉。代码块里那几颗「复制到剪贴板」不在这格里面，一行规则都碰不到它们。

**那一整格为什么还是 CSS 而不是配置：配置项确实存在，但 `redoc@3.0.1` 不读它。**

- 这一格在官方配置 schema 里有自己的位置：`@redocly/config@0.74.0`（redoc 那份 `options` 类型
  就是从它推出来的）里有 `navigation.actions.items`，枚举含 `copy`、`view`、`chatgpt`、`claude`
  这些，另有一条布尔 `navigation.actions.hide`；写进 `options` 连类型都过。
- 但装进浏览器的那份实现不认：整个 bundle 里 `navigation:{actions:{items: …}}` 只出现一次，是
  Redoc 自己内部一份写死的产品配置常量（喂「Connect to MCP」那颗按钮的），不是从传进来的
  `options` 读的。渲染这一格的开关是标题节点上的 `showPageActions`，而每个标题节点都是写死
  `showPageActions: true` 造出来的（概览、分组、每条接口、每种 GraphQL 类型都在内）；这一格往下
  唯一的分岔只是「这一节有没有 spec 地址」，没有第三条路能把它关掉。
- 两发实测都不认：`{ navigation: { actions: { hide: true } } }` 之后这一格照旧；判据是第二发
  `{ navigation: { actions: { items: ['claude'], hide: false } } }` —— 真读了配置，主按钮就该换成
  「Open in Claude」，实测仍是「Copy + More actions」，一项没变。
- 另一条看着像的配置 `codeSnippet.copy.hide` 管的是**代码块**里那几颗复制（正是这一层要留着的那些），
  而且同样接不上：它读的还是上面那份内部产品配置，实测传进去一处都没少。

判据在 `test/e2e/features/redoc.feature` 第一条用例里：「Redoc 那条署名不出现，同一格里的收起侧栏还在」
与「章节标题旁那一整格操作按钮不出现」，另加「Redoc 代码块里的复制按钮还在」—— 最后一句是给上一句当对照，
证明收掉的是那一格，不是所有叫「复制」的东西。

**第四处走的是配置，不是 CSS：正文最前面那一格「Download OpenAPI description」。**
`redoc-ui.tsx` 里 `options.hideDownloadButtons: true` 一条就够 —— 这一格在 `redoc@3.1.0` 里读得到：
选项归一化那一格写的是 `hideDownloadButtons: k1(t.hideDownloadButtons, !1)`，概览与页头那两处拼章节
时都按它分岔（`!a && i?.length && l.push(wCe(i))`）。本层没传 `downloadUrls`，而它自己会拿取 spec 的
那个地址补一条（`{url: new URL(specUrl, document.baseURI).href}`），于是关着的时候框内正文那一栏的
第一格就是 `[data-testid="panel-download-openapi-description"]`，里面一条链接指向
`/openapi-redoc.yaml`；关掉之后整格不生成，那一格的位置换成 `panel-servers`。判据因此按**数量**写，
不按可见性写，另配一句「正文第一格是 Servers」当对照，免得 testid 哪天改了名变成假绿。

AsyncAPI 那一版是同一个机制、另一个 testid：用默认配置渲染那份 AsyncAPI 文档，正文第一格是
`[data-testid="panel-download-asyncapi-description"]`，标题「Download AsyncAPI description」，
里面那条链接指向那份 `asyncapi.yaml`。所以判据里那一条用的是**前缀**（`[data-testid^="panel-download"]`），
两种文档类型都收得住。

## 属性顺序：必填在前

`redoc-ui.tsx` 的 `options.sortRequiredPropsFirst: true`。厂商默认 `false`，按 `properties` 的
书写顺序摆；开了之后，有 `required` 表的 schema 把表里点到的必填项按 `required` 自己的顺序提前，
其余项跟在后头（实现是 `redoc.js` 里那个 `Fue`，选项本身还认旧名 `requiredPropsFirst`）。两个
API 层摆同一份文档时顺序因此一致 —— Scalar 那边的默认值是 `orderRequiredPropertiesFirst: true`。

这份示例的 `OrderDraft` 特意留了一条可选的 `note` 夹在两个必填项中间：关着时顺序是
`item`、`note`、`quantity`，开着之后 `note` 被推到 `quantity` 后面。判据在
`test/e2e/features/redoc.feature` 第一条用例「Redoc 把必填属性排在可选属性前面」：按每个 schema
的父格分组，出现 `note` 的那一组里它必须是最后一个（`Order` 那份 allOf 合并出来的顺序也跟着变，
所以不钉某一个 schema 的完整序列）。

## 高度：外层给框定高，框内不给 Redoc 定高

两侧各有一条规则，方向相反，因为两份文档的排版模型不同。

**外层**：本包**没有**外层那份 CSS —— 框的尺寸、正文容器让位与页脚那三条由 `render: 'iframe'`
那一族共用，住在 `theme-component-page` 的 `components/component-frame.css`（`.component-frame` 定高
`calc(100vh - var(--ifm-navbar-height))` + `.container:has(iframe)` 去内边距与最大宽度 +
`.main-wrapper:has(.component-frame) + .footer` 收页脚）。那条 `<iframe>` 上**没有按层分的类名**：
它是全站共用的一个框，「这一格是哪一层赢的」由框里那个渲染根认（e2e 的那句判据按
`.redoc-root .menu-content` —— Redoc 左栏真正的内容节点 —— 在不在框内文档里量；`.redoc-root`
只是本层的壳，3.1.0 起渲染是异步落地的，壳先出现）。
为什么这里**要**给框定高，而框内那一份不给 Redoc 定高，见下面「框内」那段与
[`iframe-protocol.md` 的「尺寸与样式表」一节](../../theme-component-page/docs/iframe-protocol.md)。

**框内**（`redoc-ui.css`）：**不**给 `.redoc-root` 定高，也不开 `overflow: hidden`。Redoc 按
「整份文档跟着滚动」排版 —— 它的左栏是一条 sticky，高度写的是
`calc(100dvh - var(--navbar-stack-height))`，停靠位与正文里每个分节的 `scroll-margin-top` 都从
这条变量取值；给它外面再套一格固定高度就凭空造出一层滚动容器，点接口时 Redoc 滚的是那一格而不是
文档 —— 实测过：`scrollTop` 停在 502，左栏整条往上跑出可视区，上方只剩一片底色。（stoplight 那层
定高是对的，因为 Stoplight Elements 自带内层滚动，模型不一样。）

而 `--navbar-stack-height` 是 Redoc 自己在渲染时算的：它读 `options.scrollYOffset`
（类型上就是 `() => number`，「上面被占掉多高」），把返回值同时写成容器上的 `--navbar-height` 与
`--navbar-stack-height`；**不给这个函数就按 0 算**（`redoc` 里那一格写的是
`Math.max(fn?.() ?? 0, 0)`）。本层就不给：这一格只跑在框内那份文档上，那里根本没有 navbar，
算出来恒量到 0（实测那两条行内变量就是 `0px`），左栏于是正好铺满
框内那一份文档的整屏 —— 也就是外层那一格的高度。

判据两句，各在一份文档上量：外层「框占满 navbar 以下那一屏」（上沿差、下沿差各留 1px 容差），
框内「Redoc 左栏贴满那一份文档的一屏」（上沿贴着那份文档的顶、下沿贴着它的底，再加 `.redoc-root` 的
`scrollTop` 必须是 0 —— 它不该是滚动容器）。

顺带一处：命中的是**文档页**，所以站点的 docs 侧栏仍然在那一列里（实测框的左偏移 300px，就是
侧栏那一列的宽度）。要把整屏连侧栏一起给渲染器，那不在本层。

## 路由：框内那份文档钉成 hash

Redoc 3 是**支持 hash 路由**的，只是不在我们用的那个入口上。它有两扇门：

- `init()` / `hydrate()`（`redoc/bundles/redoc.standalone.js` 的出口）收 `InitOptions`，
  里面有 `router?: 'hash' | 'history'`，**默认就是 hash**；
- `RedocStandalone`（React 入口，本层用的这个）类型上**没有** `router` 这一格。它内部那个
  `withRouter` 是「外面已经有路由 context 就用外面的，没有才自己造一个」，而自己造的那个在
  浏览器里是 `BrowserRouter`（打好的包里写的是 `typeof window < 'u' ? BrowserRouter : MemoryRouter`）——
  所以直接用它就得到一份按路径的路由。

本层走的是**在外面套一层 `HashRouter`**：`react-router` 用的是 `redoc` 自己那份（同一个模块实例，
本包 `package.json` 里已经声明 `"react-router": "^7.18.4"`），这样它那句 `useInRouterContext()`
才认得到、不会再造一个 `BrowserRouter`。没选 `init()`：它绕开 React 树自己 `createRoot`，
拿不到站点那一层的 context，而且从 `bundles/*` 进来的文件里有动态 `require`，
webpack 在客户端和服务端两遍都报 `Critical dependency: the request of a dependency is an expression`。

换成 hash 之后 `basePath` 也不用传了：hash 段自己就是一份完整地址（`#/orders/createorder`），
与这一页挂在站点哪一处无关，`RedocStandalone` 默认的 `/` 就对。

有一条依然成立的教训：**Redoc 认不出当前地址时一个字都不报**，而是把**它自己那份
404** 摆在正文区 —— 左栏、搜索框、样式全在，页面看着完全正常，中间写着 `No page at this address`。
判据钉在 e2e 的那句「Redoc 自己的 404 没有出现」。

## 深链：Redoc 这一层实测到的形状

能发给别人的是**外层**那条地址：`/theme-redoc/docs/redoc-demo#/orders/createorder`。hash 段不参与取文件，浏览器
请求的还是这一页自己的那份 html，产物里有它，所以 `pnpm serve` 回 **HTTP 200**。四个方向各走
哪条路、为什么框内 → 外层不听 `hashchange`、为什么外层写地址用 `replaceState`，记在
[`iframe-protocol.md`](../../theme-component-page/docs/iframe-protocol.md) 的「四个方向各走一条路」与「对齐是两侧各推一次的」
两节；这里只留这一层实测到的那一条：

- **直达一条深链时 Redoc 的正文比「先打开再点下去」短**：它从地址指的那一格往下铺，标题清单少
  两条（只有 `列出订单`、`新建订单` 这两个 `h3`，API 标题与分组那两条不在）。那是 Redoc 自己的
  路由行为，不是本层丢了内容，所以 e2e 两条用例各钉各的清单，没有共用一句判据。

框内 → 外层那一条由 `redoc-ui.tsx` 里那个 `LocationMirror` 站在 `HashRouter` 里面用
`useLocation()` 报出去（机制层那份 `createLocationMirror()` 造的函数）；「刚挂载那一次不报」的理由见
iframe-protocol 的「四个方向各走一条路」一节。**那条框内路由不该当分享地址**：它全站共用一条，
单独打开时收不到 `init`，只会停在「正在从这一页的文档里取数据…」那一格。

## AsyncAPI 3：换一把 spec 键，同一份渲染路径

`aas3:` 与 `oas3:` 是同一组 spec 键（`oas3:` 摆 OpenAPI、`aas3:` 摆 AsyncAPI 3），本层拿到的都
只是一个地址，判据在厂商那边：Redoc 3 认文档里 `asyncapi:` 那一格（`redoc@3.3.0` 的 bundle 里有
`asyncapi.startsWith('3.')` 这一格，`SpecType` 枚举是 `'openapi' | 'asyncapi' | 'graphql'`）。
它们同时是本层组件登记里的 `triggers`：页面只写其中一把时，`theme-component-page` 会合成组规则
并摆出标签页（AsyncAPI 那一页里没有 Stoplight，它只接 `oas3`）。
所以本层**一行代码都不用改**：spec 键 → 送进框内的那份 frontmatter → 组件那份 `url` →
`RedocStandalone` 的 `specUrl`，这一条路与文档类型无关。

实测（`static/asyncapi-redoc.yaml` 那份 AsyncAPI 3.0.0 的文档，示例页
`packages/theme-redoc/docs/redoc-asyncapi-demo.md`，判据在 `test/e2e/features/asyncapi.feature`）：

- 框里那份文档真的按 AsyncAPI 摆出来：标题是那份文档的 `info.title`，左栏里是**通道**而不是
  标签分组，点通道进到详情，详情那一段也换过去了。
- **hash 的形状变了**：OpenAPI 那一版是 `#/orders/createorder`（标签 + 小写 `operationId`），
  AsyncAPI 那一版是 `#/channels/ordercreated`（通道 id），进到某条操作再往下一段
  `#/channels/ordercreated/operations/receiveordercreated`。**两种都带前导 `/`** —— 与
  Scalar 那边的 `#channel/ordercreated`（没有前导斜杠）不一样，别拿一边去推另一边。
- 收掉的那几处在这一版里照旧成立：正文最前面那一格下载仍然不生成（`hideDownloadButtons` 对
  AsyncAPI 一样生效，DOM 里 `[data-testid^="panel-download"]` 为 0，正文第一格是 `panel-servers`）；
  它那颗亮暗开关、Redocly 那条署名、章节标题旁那一整格操作按钮仍看不见。
- 亮暗那套不变：本层写的是 `<html>` 上的 `light` / `dark` 类名，与文档类型无关。

判据只钉「形状」不钉「哪一行」：通道名、操作名、标题都取自那份文档的原文，改了文档就要改用例。

没实测到的：GraphQL 那一种 `specType`。

## 框内那份文档的 `<html>` 上落了什么（实测）

Redoc 往那里写 2988 条 CSS 变量（3.1.0 实测），另有字色、字体几条真属性落在 `<html>` 上；
3.1.0 起底色那条落在它自己的包裹节点 `.redoc` 上（`<html>` 自己的 `background-color` 是透明的）。
那批变量与站点自己用到的 `var(…)` 实测零重名。

暗色变量由 `:where(:root:has(.redoc.dark))` 浮到这份文档的 `<html>` 上：实测暗色下 `--bg-color`
翻成 `#22242b`（亮色那一份是 `#ffffff`），`.redoc` 的底色也跟着从 `#ffffff` 翻成 `#22242b`。

## 状态：已接入站点，浏览器里那两份文档都真渲染

`docusaurus.config.mjs` 的 `plugins` 里装了本包与 `theme-component-page`（不装 `theme-iframe` 也
照常渲染）；同页把几个 API 渲染器的显式键同写时，标签页按站点 component-page 那一列 `rules`
的顺序排（本层那条 `redoc` 排在 `scalar` 之后、`stoplight` 之前），不同组或整页接管的规则之间
才按那一列先判。站点根的 `package.json` 声明了
`"@show-docs/docusaurus-theme-redoc": "workspace:^"`。
`pnpm build`、`pnpm verify:chain` 与 `pnpm test:e2e` 都绿，层栈里能看到
`packages/theme-redoc/theme`（只剩 `RedocView` 那一格）。

已实测到的（都在 `test/e2e/features/redoc.feature` 那四条用例里）：

- 外层：`build/theme-redoc/docs/redoc-demo/index.html` 里是
  `<iframe class="component-frame" src="/__component-frame/" title="Redoc 示例">`；
  这一页没有 `<article>` 正文外壳、styled 表 0 张、`.redoc-root` 0 个，`.container` 的内边距是 0，
  框的上沿贴着 navbar 下沿、下沿贴着视口（navbar 60px），站点的 docs 侧栏仍在（框左偏移 300px）。
- 框内：`.redoc-root` 那一格在、左栏三个接口点开就在导航里、点新建订单时详情换成它**并且外层地址栏
  那一段跟着换**（这一句同时钉住框内 → 外层那条 postMessage）；那张运行期样式表在框里（实测 469 条
  样式规则，本层不改写它的选择器：裸 `button` 还是 `button`、`:where(.redoc-root)` 前缀 0 条）；
  左栏占满框内那份文档的整屏、`.redoc-root` 不是滚动容器；
  它那颗自己的亮暗按钮、Redocly 那条署名、章节标题旁那一整格操作按钮都看不见（CSS 收的，元素还在
  DOM 里），而同一格里的「收起侧栏」与代码块里那几颗复制按钮都还在；正文最前面那一格下载在 DOM 里
  就归零（配置收的，同一句钉住正文第一格是 `panel-servers`）；全程没有运行期错误。
- 深链：整页加载 `/theme-redoc/docs/redoc-demo#/orders/createorder`，托管侧回 200，框里把那条接口摆出来
  （正文清单是直达那一份：`列出订单`、`新建订单`），上面那几步（换成 iframe、容器不留白、框占满
  navbar 以下那一屏）同样成立。
- 亮暗：操作系统按深色打开这一页，两份文档都还是亮色（框内那份 `<html>` 上是外层送进来的
  `light` 类）；站点切成暗色，框里那份文档的底色跟着
  翻过去**而且那份文档没重新加载**（它的起始时刻 `performance.timeOrigin` 还是切换前那一个数）；
  再拿同一批站点属性在暗色下把这一页与主页各量一遍，值相同。
- 写了键却没给文档地址（`redoc-no-spec` 那一页）：命中还是命中、框照挂，框里摆的是本层那句
  「这一页没给 Redoc 要渲染的文档」，不是 Redoc 那份 404。

顺带记两处不报错的形状：SSR 两遍都不渲染 —— 外层那份 html 里只有 iframe 标签本身，框内那份只有
占位那一句（组件只在浏览器里、拿到那一份数据之后才出东西）；`redoc` 进了懒加载 chunk
（实测那块 `assets/js/1486.*.js`，2.05 MB 上下；主页那份 html 里既没有它也没有 Elements 与 Scalar
那两块，也就是没命中的页面不下载它），框内那一页与本层那两个组件各自另成小 chunk。

清过缓存重新构建实测：整个构建一句告警都不冒。

没实测到的：GraphQL 那一种 `specType`（AsyncAPI 3 那一版见上面「AsyncAPI 3」一节）。

`RedocUI` 的入参只有 `url` 与 `onRouteChange` 两格（`type RedocUIProps`），是各层自己那份
`Props`：机制层只把本页那三份数据并成一个对象交给组件，不规定渲染器要多几格。「给内联文档」
那一支（`spec` 收解析好的对象或 YAML/JSON 文本）本层没有，也不许再长回来 —— frontmatter 取的
就是一个地址，框里只接**文档地址**这一种入参。

## 顺带记一条查证过的 Docusaurus 形状

真要接住一个产物里没有的路径时用得上：「地址找不到」有**两个**出口，而只有一个经过
`@theme/NotFound`（客户端路由一条都没匹配上时，`ComponentCreator('*')` 渲染它）。另一条是匹配到
文档那棵树的根、底下却没有这一页 —— 官方 `theme-classic` 的 `DocRoot` 拿不到当前文档元数据时
**直接**渲染 `NotFound/Content`，它源码注释写着「只渲染内容，免得套两层外壳」。
所以要覆写就覆写 `NotFound/Content`，覆写 `NotFound` 会漏掉后一个出口。
