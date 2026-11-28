import './redoc-ui.css';

// 「把框里那段 `#` 报出去」那一格在 component-page 的共享源码里（`createLocationMirror`），
// 各层只交自己路由包里的 `useLocation`。渲染要用的那份文档地址与那句报地址，由本包
// `theme/RedocView` 给，形状就是下面那份本地 `RedocUIProps`。
import { createLocationMirror } from '@show-docs/docusaurus-theme-component-page/lib/location-mirror.tsx';
import { RedocStandalone } from 'redoc';

import { HashRouter, useLocation } from 'react-router';

/** 本层渲染接线要的两格：那份文档的地址，加上「框内换了接口，报给外层」那一句。 */
export type RedocUIProps = {
  /** 选中了哪条接口，报给框外那一份文档。 */
  onRouteChange: (hash: string) => void;
  /** 要渲染的那份 OpenAPI 文档的地址（由 `theme/RedocView` 从这一页的 frontmatter 里挑出来）。 */
  url: string;
};

// 包着 Redoc 的那层壳。`redoc-ui.css` 收掉的三处、e2e 那几条判据都认这个类名；
// 它**不再**参与样式圈定（那件事现在由 iframe 的文档边界负责，见 `redoc-color-mode.ts`）。
const REDOC_ROOT_CLASS = 'redoc-root';

// 本层的 `useLocation` 来自 `react-router`（Redoc 内部那条线）；镜像本身是共享的那一份。
const LocationMirror = createLocationMirror(useLocation);

// `disableTelemetry`：`redoc` 的依赖里挂着 `@redocly/redoc-opentelemetry`，默认会把文档标题
// 之类的用量报出去。本仓的示例页全在本地（`/openapi-redoc.yaml`），也不该往第三方发东西。
//
// `hideDownloadButtons`：Redoc 把「Download OpenAPI description」那一格排在正文最前面，链接指向
// 它取 spec 用的那个地址 —— 本层没传 `downloadUrls`，`redoc@3.0.1` 自己从 `specUrl` 推出这一条
// （改之前实测框内正文第一格就是 `data-testid="panel-download-openapi-description"`）。那条地址是
// 站点 `static/` 里的那份 yaml，直接给出去只是让人绕开这一页去抓原始文件。
//
// `sortRequiredPropsFirst`：先把必填项排出来。厂商默认 `false`，按 `properties` 的书写顺序摆；
// Scalar 那边默认 `orderRequiredPropertiesFirst: true`，同一份文档在两层里因此会摆出两种顺序。
// 厂商那一格的做法（`redoc.js` 的 `Fue`）是：有 `required` 表的 schema，把表里点到的必填项按
// `required` 自己的顺序提前，其余项跟在后头；没有 `required` 表的 schema 顺序不变。取 `true`
// 与另一条 API 层对齐。
//
// `options` 里**没有** `scrollYOffset`：Redoc 渲染时调用那个函数，把返回值写成容器上的
// `--navbar-height` 与 `--navbar-stack-height`，左栏高度、sticky 停靠位、滚过去的
// `scroll-margin-top` 全从这两条取值；不给就按 0 算（`redoc` 里那一格是
// `Math.max(fn?.() ?? 0, 0)`）。本组件只跑在框内那份文档上，那份文档没有 navbar，
// 量出来本来也是 0，于是连量都省了。高度链的口径在包 `docs/internals.md` 的「高度」一节。
const options = {
  disableTelemetry: true,
  hideDownloadButtons: true,
  sortRequiredPropsFirst: true,
} as const;

export function RedocUI(props: RedocUIProps) {
  // 服务端那一遍不在这里挡：渲染到这一格的只有框内那份文档，而它在那一份数据送达之前显示的是
  // 自己那句占位（SSR 那一遍根本没有那份数据，握手只在浏览器里跑），渲染器在没有 DOM 的地方
  // 一跑就炸那种事因此不会发生。
  //
  // 外面这一层 `HashRouter` 是本层的路由口径，理由见包 `docs/internals.md` 的「路由」一节：
  // `RedocStandalone` 自己不带 `router` 选项，只在**没有外层路由**时补一个按路径的
  // `BrowserRouter`。地址改成 `#/…` 之后有两处对上：框内换成另一条接口不重新加载整份文档；
  // 外层那条能分享的地址（`/redoc-demo#/orders/createorder`）里 hash 不参与取文件，托管侧回 200
  // —— 两边怎么对齐记在 component-page 的 `docs/iframe-protocol.md`。`basePath` 也不用传：
  // hash 里只剩 `/orders/…`，默认的 `/` 就对。
  //
  // `react-router` 必须与 `redoc` 内部用的是**同一个模块实例**，否则那句 `useInRouterContext()`
  // 读不到这里的 context，它还是会自己造一个按路径的路由。
  //
  // 亮暗不再经过 `StyleSheetManager`：3.1.0 起 Redoc 内部自己套了一层，会把外面的
  // `stylisPlugins` 顶掉。现在把站点送来的模式写成它自己认的 `<html>` 类名（`redoc-color-mode.ts`），
  // 口径记在包 `docs/internals.md` 的「亮暗模式」一节。
  return (
    <div className={REDOC_ROOT_CLASS}>
      <HashRouter>
        <LocationMirror onRouteChange={props.onRouteChange} />
        <RedocStandalone options={options} specUrl={props.url} />
      </HashRouter>
    </div>
  );
}
