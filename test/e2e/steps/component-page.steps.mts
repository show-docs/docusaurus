import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

import {
  componentFrameDoc,
  componentFrameUrl,
  watchPageErrors,
} from '../helpers.mts';

const { Given, When, Then } = createBdd();

/**
## 这一层换掉的是整个 `DocItem`，不是正文那一格

清单里那一条指向站点自己的 `@theme/ComponentPageDemo`（`src/theme/` 那一份），
它把配置里的 `props`、命中的那把键写下的值、这一页的 `frontMatter` 三样都摆回页面上 ——
所以这里量的不是「页面上多了什么块」，而是**组件收到的入参对不对**：
`props` 少传、`value` 取错键、`frontMatter` 没交进去，症状都在这三句里红。

`component` 写成 `@theme/X` 而不是包里的某个组件，为的就是这一格归站点：
换掉 `src/theme/ComponentPageDemo` 不必动配置。
*/
Given('我打开组件接管示例页', async ({ page }) => {
  watchPageErrors(page);
  await page.goto('/theme-component-page/docs/component-page-demo');
});

/** `h1` 只有组件那一句：本页 markdown 的标题随 `DocItem` 一起没了。 */
Then('这一页摆出组件从配置里拿到的标题', async ({ page }) => {
  await expect(
    page.locator('h1'),
    '配置里 `props.label` 那个标题没出现：清单里那条的 `props` 没送进组件',
  ).toHaveText('组件接管了这一页');
});

/**
组件把收到的 `value`（命中的那把键写下的值）与 `frontMatter.title` 列在一条提示里。
`frontMatter` 交没交进去、`value` 是不是命中那条的 `true`，都在这一段文本上。
*/
Then('它把命中的键值与这一页的标题都送进组件', async ({ page }) => {
  // 官方 `Admonition` 那一格的稳定类名是 `theme-admonition`（`admonition_*` 那一份是 CSS module
  // 的散列名，会随产物改名）。
  const received = page.locator('.theme-admonition');
  await expect(received, '组件没摆出它收到的入参').toHaveCount(1);
  await expect(received).toContainText('true');
  await expect(received).toContainText('组件整页示例');
});

/**
正文那一格整个没了：`DocItem` 被换成组件之后，本页 markdown 不再渲染。
这里不写「`h1` 一个都不剩」（`iframe` 那族那句就是这么判的）—— 这一层的组件自己就摆了一颗 `h1`。
*/
Then('这一页没有本页 markdown 的正文', async ({ page }) => {
  await expect(
    page.locator('.markdown'),
    '本页 markdown 的正文还在页面上',
  ).toHaveCount(0);
});

/** 另一头：没写那把键的页照常是文档页，这一层等于透明。 */
Then('这一页的文档正文外壳还在', async ({ page }) => {
  await expect(
    page.locator('article'),
    '普通文档页的正文外壳没了：这一层落空时不该动任何东西',
  ).toHaveCount(1);
});

/**
`/__component-frame/` 是这一层自己注册的那条**框内路由**：`render: 'iframe'` 的规则都在它里面渲染。
正常用法里它只被外层那个 `<iframe>` 加载、数据由握手送进来；直接打开它就没有外层，
于是这一页应该停在「还没拿到数据」那一格。这条钉三件事：那条路由在产物里真的可达
（`pnpm serve` 回 200，不是 404）、没数据时摆的是说明而不是空白或报错、
以及它**不是文档页** —— 它连站点的导航栏都不套（口径见
`packages/theme-component-page/theme/ComponentFramePage/index.tsx` 开头那段）。
*/
Given('我直接打开通用框内那条路由', async ({ page }) => {
  watchPageErrors(page);
  const response = await page.goto(componentFrameUrl);

  expect(
    response?.status(),
    '框内那条路由直接打开不是 200：产物里没有那份 html，或路由没注册上',
  ).toBe(200);
});

Then('框里摆的是还没拿到数据那一格', async ({ page }) => {
  await expect(
    page.locator('.container'),
    '没有外层送数据时框内那一页没摆「正在取数据」那一格',
  ).toContainText('正在从这一页的文档里取数据');
});

// 框内那条地址不给站点的外壳：没有导航栏、没有页脚，整屏都是渲染器的
// （iframe 里再套一层导航栏既占高度又是重复的壳）。
Then('这一页没有站点的导航栏', async ({ page }) => {
  await expect(page.locator('.navbar')).toHaveCount(0);
});

/**
## 组规则那一格：页面只写 spec 地址，标签页的成员由装上的包自己声明

示例页的 frontmatter 只有 `oas3:`（不写任何渲染器键）。`oas3` 不是哪个包交回的显式规则 ——
三条 API 层在各自组件登记里写 `group: 'api'` / `label` / `triggers`，component-page 按每把
触发键合成默认规则，成员按**登记名**排（`redoc` < `scalar` < `stoplight`），第一条就是默认值。
所以这里量两件事：标签栏的成员与顺序、以及每切一次标签，框里真的换成那个渲染器（不是只换按钮
的高亮）。
*/
const variantLabels = ['Redoc', 'Scalar', 'Stoplight'] as const;
type VariantLabel = (typeof variantLabels)[number];

const frameRoots: Record<VariantLabel, string> = {
  Redoc: '.redoc-root',
  Scalar: '.scalar-app.scalar-api-reference',
  Stoplight: '.stoplight-root',
};

const variantLabelOf = (word: string): VariantLabel => {
  const found = variantLabels.find((candidate) => candidate === word);

  if (!found) {
    throw new Error(
      `句子里的渲染器名「${word}」不在组规则那三个成员（${variantLabels.join('、')}）里`,
    );
  }

  return found;
};

const variantTabs = (page: Page) =>
  page.locator('.component-variants-tabs [role="tab"]');

Given('我打开多个渲染器切换示例页', async ({ page }) => {
  watchPageErrors(page);
  await page.goto('/theme-component-page/docs/renderer-switch-demo');
});

Given('我打开 AsyncAPI 的渲染器切换示例页', async ({ page }) => {
  watchPageErrors(page);
  await page.goto('/theme-component-page/docs/renderer-switch-asyncapi-demo');
});

Then('渲染器标签页按登记名排成 Redoc、Scalar、Stoplight', async ({ page }) => {
  await expect(
    variantTabs(page),
    '标签栏的成员或顺序与组件登记里的 group 不一致',
  ).toHaveText([...variantLabels]);
});

Then('渲染器标签页按登记名排成 Redoc、Scalar', async ({ page }) => {
  await expect(
    variantTabs(page),
    'AsyncAPI 页的标签栏里混进了只接 OpenAPI 的成员，或成员顺序不对',
  ).toHaveText(['Redoc', 'Scalar']);
});

Then('默认选中的标签页与框里的渲染器都是 Redoc', async ({ page }) => {
  await expect(
    variantTabs(page).filter({ hasText: 'Redoc' }),
    '默认不是成员里的第一条（登记名排在最前的那个）',
  ).toHaveAttribute('aria-selected', 'true');
  await expect(
    componentFrameDoc(page).locator(frameRoots.Redoc),
    '框里没有长出默认渲染器（Redoc）的根格',
  ).toHaveCount(1);
});

When(/^我点渲染器标签页 (Redoc|Scalar|Stoplight)$/, async ({ page }, word) => {
  await variantTabs(page)
    .filter({ hasText: variantLabelOf(word) })
    .click();
});

Then(
  /^选中的标签页与框里的渲染器都换成 (Redoc|Scalar|Stoplight)$/,
  async ({ page }, word) => {
    const label = variantLabelOf(word);
    await expect(
      variantTabs(page).filter({ hasText: label }),
      `点了「${label}」之后标签页没有选中`,
    ).toHaveAttribute('aria-selected', 'true');
    await expect(
      componentFrameDoc(page).locator(frameRoots[label]),
      `框里没有换成「${label}」：换标签只换了按钮，iframe 还停在原来那个渲染器上`,
    ).toHaveCount(1);
  },
);

/**
外层地址里那一段 `#`：三个渲染器各记一份（`component-variants.tsx` 的 `savedHashes`）。
这里只动外层地址，再走一遍切标签的路径 —— 框里那一边认不认这段是各渲染器自己的事，
这一段量的是「切走再切回来，原来那条接口还在」。
*/
const REDOC_HASH = '#/orders/createorder';

Given('我在外层地址里写上 Redoc 的深链', async ({ page }) => {
  await page.locator('html').evaluate((el, hash) => {
    el.ownerDocument.defaultView?.history.replaceState(null, '', hash);
  }, REDOC_HASH);
  await expect(page).toHaveURL(/#\/orders\/createorder$/);
});

/** 外层这一份文档当前的 `#` 段（不用 `page.evaluate`：那个隔离函数里拿不到 `window`）。 */
const outerHash = async (page: Page): Promise<string> =>
  page.locator('html').evaluate((el) => el.ownerDocument.location.hash);

Then('外层地址里的深链被清空', async ({ page }) => {
  await expect
    .poll(
      async () => outerHash(page),
      '切到还没记过深链的渲染器时，外层地址里不该留着上一个渲染器的 `#`',
    )
    .toBe('');
});

Then('外层地址里又回到 Redoc 的那段深链', async ({ page }) => {
  await expect
    .poll(
      async () => outerHash(page),
      '切回 Redoc 时没有把上一次那段深链写回去',
    )
    .toBe(REDOC_HASH);
});
