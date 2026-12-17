/**
别的主题包把「组件 + 默认规则」交给本层的那一格，以及全站那一张最终表的算法。

## 为什么要有这一格

站点自己在配置里写一列已经能用；「装了那个包就自动生效」还差一步 —— 本层得知道
**装着的哪些插件各自交出了哪些组件与哪几条默认规则**。这一步不新造一套插件加载，走官方已有的
那条路：贡献方在自己的 `loadContent()` 里交回 `{ componentPage }`，官方把所有插件的 content
收进 `allContent`，本层在 `allContentLoaded` 里读 —— 那是唯一「所有 content 都已到齐」的点。

**约定只有一条**：content 是对象、身上有 `componentPage` 这一格，就算那个插件贡献了东西；
没有这一格本层一眼都不看。形状仍走 `./config.mts` 那一条校验，报错里的列名带上「谁交的」
（`componentPage（@x 交出的）.rules[0]`）。旧的 `componentPages` 那一格还认得，但只用来红一次，
把迁移的话说清楚（见 {@link legacyContributionError}）。

**来源 = 所有被装载的插件**：`allContent` 的形状是「插件名 → id → content」，preset 展开出来的、
相对路径入口的、配置里直接写函数的都在里面；同一个包装了两次（不同 `id`）就是两份 content。
问的是「这个插件实例被装载了吗」，所以没有「名字拼不出来所以发现不到」那一类缺口。

## 这一格的边界

只有被装载的插件能交：装在依赖里、没注册进 `plugins` / `themes` 的包不会出现。面也不再限于
主题 —— 任何插件的 content 都看，兜底只剩站点那条 `enabled: false`。

**在这一格里面「注册了」和「被装载了」是同一件事**：`allContent` 只有一个来源 —— 官方对每个真的
被装载的实例跑一次 `loadContent()`。清单上有名字但构造函数返回 `null` 自行禁用的那个包不会出现在
这里。（解析器包 `registered-plugins.mts` 那套判的是「注册」，是给下游消费者选用的工具；**本层配置期
不做任何注册 / 单实例检查**，也就判不到「装载」这一层。）
于是「某个包注册了却什么都没交」只有两种成因，各有一档信号：它本来就不交（合法，本层一眼都不看）；
或它交的那一把键站点没提过 —— 站点**引用过**这把键时 `buildRuleTable()` 当场红，纯靠默认规则时
缺席是合法配置（装了不等于要用它的整页接管），症状是那些页静默退回官方渲染，本仓库由
`tools/scripts/verify-chain.mts` 从两份生成模块把每一条键名钉回来。

**先后不在这张表里读插件声明顺序**：`allContent` 的键序恰好等于站点 `plugins` 的声明顺序，
但那条顺序由官方的聚合实现给，不是它对外的承诺。最终表只看两件站点作者写得出来的东西：站点自己
那一列的顺序，和剩下那些默认规则**按键名的固定字符串顺序**。同一站点多装一个包、把两项调个位，
都不该改变两页之间的先后。
*/

import type { AllContent } from '@docusaurus/types';

import type {
  ComponentPageContent,
  ComponentPageVariant,
} from '../types/component-page.ts';

import { normalizeContribution } from './config.mts';
import type {
  NormalizedComponent,
  NormalizedContribution,
  NormalizedRule,
  SiteRuleItem,
} from './config.mts';

/**
报错与提示里怎么称呼站点自己那一列。它同时是归属表里「这个登记名/这把键站点此过」的那个记号，
下面两张表就拿它判「覆写」还是「两个包抢同一格」。
*/
const SITE_COLUMN = '站点配置';

/** 某个插件交出的那两格，已经按同一条校验走过。 */
export type ContributedColumn = NormalizedContribution & {
  /** 谁交出的：插件名（同一个包装了两次时带上 `id`），进报错文案与提示。 */
  from: string;
};

/** 组规则里的一个成员：页面那一侧只需要 `id` / `label`，框内那一侧还要按说明符 import。 */
type TableVariant = ComponentPageVariant & { specifier: string };

/** 最终表里的一条：一条补明缺省的规则，加上它那个组件真正落在哪份模块上。 */
export type TableEntry = NormalizedRule & {
  /** 写进生成模块那条 `import` 的说明符，来自登记表里同名的那一条。 */
  specifier: string;
  /**
  组规则才有：那一组的每个成员连同说明符。页面那一份只铺 `id` / `label`，框内那一份按
  这里的说明符逐个 `import` —— 切换时每个渲染器的代码都只在框里那份文档里。
  */
  variantSpecifiers?: readonly TableVariant[];
};

/** 表里一条默认规则的来源。`group` 那一种由组件登记自动合成，不是哪个包交出的规则。 */
type DefaultRule = {
  rule: NormalizedRule;
  /** 交出的那一方（提示里点名用）；组规则用「组「…」」这种说法。 */
  froms: string[];
  /** 组规则才有：成员连同说明符。 */
  variants?: readonly TableVariant[];
};

/** 合起来的那份表，与「发生过覆写／关掉」的那些提示。 */
export type RuleTable = {
  /** 要铺进生成模块的那一列：站点的排前面，剩下的默认规则按键名排在后面。 */
  entries: TableEntry[];
  /** 站点把哪几条盖在／关在了某个包交出的那条上面：本层不静默改别人的生效情况。 */
  notices: string[];
};

/** content 上那一格；不是对象、或没有这一格时交回 `undefined`（= 这个插件不贡献）。 */
function contributionOf(content: unknown): unknown {
  if (typeof content !== 'object' || content === null) {
    return undefined;
  }

  const { componentPage } = content as Partial<ComponentPageContent>;

  return componentPage;
}

/**
旧的那一格（`componentPages`：一列「键 → 组件」的条目）只用来红一次。

上一版把整页交给组件的那一族贡献写的就是这一格，形状与现在这两格完全不同。让它安静地不生效
是最坏的那种升级：站点照常构建，框、导图、关系图从每一页上消失，看不出跟这次升级有关系。
*/
function legacyContributionError(from: string): void {
  throw new Error(
    `theme-component-page：${from} 的 loadContent() 交回的是旧的那一格 \`componentPages\`（一列 \`{ key, component, match, props }\`）。` +
      '这一版改成两格：`componentPage: { components: [{ id, component }], rules: [{ key, component, match?, source?, render?, props? }] }`，' +
      '其中 `rules[].component` 引用的是 `components[].id`（不再是模块说明符）。请把 ' +
      `${from} 升到适配这一版的写法。`,
  );
}

/**
把 `allContent` 里那些 `{ componentPage }` 逐条校验好。

报错与提示里的「谁交的」取插件名；同一个名字装了两次（不同 `id`）时把 `id` 也带上，
两列撞登记名那条红才分得出是哪两份 content。`default` 是官方缺省 `id`，不带它。
*/
export function collectContributions(
  allContent: AllContent,
): ContributedColumn[] {
  const contributed: ContributedColumn[] = [];

  for (const [name, byId] of Object.entries(allContent)) {
    for (const [id, content] of Object.entries(byId)) {
      if (
        typeof content === 'object' &&
        content !== null &&
        'componentPages' in content
      ) {
        legacyContributionError(
          id === 'default' ? name : `${name}（id: ${id}）`,
        );
      }

      const declared = contributionOf(content);

      if (declared === undefined) {
        continue;
      }

      const from = id === 'default' ? name : `${name}（id: ${id}）`;

      contributed.push({
        from,
        ...normalizeContribution(declared, `componentPage（${from} 交出的）`),
      });
    }
  }

  return contributed;
}

/** 全站登记表里的一个值：说明符、谁交的，以及它可选的那组可切换渲染器身份。 */
type RegisteredComponent = {
  specifier: string;
  from: string;
  group?: string;
  label?: string;
  triggers?: readonly string[];
};

/** 全站那张登记表：登记名 → 说明符、出处与可选的组身份。重名当场红，列出撞的两方。 */
function componentRegistry(
  site: readonly NormalizedComponent[],
  contributed: readonly ContributedColumn[],
): Map<string, RegisteredComponent> {
  const registry = new Map<string, RegisteredComponent>();

  const declare = (
    { id, specifier, group, label, triggers }: NormalizedComponent,
    from: string,
  ): void => {
    const owner = registry.get(id);

    if (owner !== undefined) {
      throw new Error(
        `theme-component-page 的组件登记名「${id}」被 ${owner.from} 和 ${from} 各交出一条；一个登记名只能指向一个组件。要两份都留着，给其中一条换一个 id（建议带上包名，如 \`包名/组件名\`）`,
      );
    }

    registry.set(id, {
      specifier,
      from,
      ...(group !== undefined && { group, label, triggers }),
    });
  };

  for (const component of site) {
    declare(component, SITE_COLUMN);
  }

  for (const { from, components } of contributed) {
    for (const component of components) {
      declare(component, from);
    }
  }

  return registry;
}

/**
各包交出的那些默认规则：键 → 规则与交出它的那些人。

两族抢同一把 frontmatter 键没有合理的默认答案，所以默认红；唯一的豁免是站点已经替这件事作主 ——
把自己那一列里**写过这把键**的那几种（一条完整规则、或 `enabled: false`）传进来（见
{@link buildRuleTable} 里的 `taken`）。站点接手就是把两边的产物都换成站点那一条、关掉就是两边
都不生效，两种都让「抢赢抢输」没有后果，红只会让站点没法用一句配置按住两个包。`froms` 因此记全：
提示要把每一家都点出来。

站点那一列里单写一个字符串（引用）不算接手：引用说的是「就用包交的那条」，两家各有一条时这句话
没有答案，仍然红。
*/
function defaultRules(
  contributed: readonly ContributedColumn[],
  taken: ReadonlySet<string>,
): Map<string, DefaultRule> {
  const defaults = new Map<string, DefaultRule>();

  for (const { from, rules } of contributed) {
    for (const rule of rules) {
      const owner = defaults.get(rule.key);

      if (owner !== undefined) {
        if (taken.has(rule.key)) {
          owner.froms.push(from);
          continue;
        }

        throw new Error(
          `theme-component-page 的键「${rule.key}」被 ${owner.froms[0]} 和 ${from} 各交出一条默认规则；同一把键只能有一个包接管。要么给其中一条换一把键，要么由站点接手这一把：在站点配置里写一条完整规则（\`{ key: '${rule.key}', component: '…' }\`）或把它关掉（\`{ key: '${rule.key}', enabled: false }\`）`,
        );
      }

      defaults.set(rule.key, { rule, froms: [from] });
    }
  }

  return defaults;
}

/** 键名的固定字符串顺序（不跟 locale、枚举序或装载序）。 */
function compareText(left: string, right: string): number {
  // 三项结果都由两次数值比较给出，没有分支：`left` 与 `right` 相等时两边都是 0。
  return Number(left > right) - Number(left < right);
}

/** 组规则成员按登记名的固定字符串顺序排，第一条就是默认渲染器。 */
function compareById(left: { id: string }, right: { id: string }): number {
  return compareText(left.id, right.id);
}

/**
由组件登记里的 `group` 自动合成的那几条默认规则：**每把触发键一条**，成员按**登记名**排序。

这一格是「免配置切换」的全部：装了三个都写 `group: 'api'` 的渲染器包，页面只要写 `oas3:`
或 `aas3:`（具体哪几把由各包的 `triggers` 声明），本层就合成一把同名规则（判法 `value`、
只读 frontmatter），命中后由页面那一侧渲染标签页。站点配置里不必列一遍成员，也不必额外写
一个开关键。

每个成员只进它声明了的那把触发键的那一组标签页：例如 Stoplight 只接 `oas3`，AsyncAPI 页
（`aas3:`）的标签页里就没有它。某个触发键下只有一个成员时不出现标签页，直接渲染它。

固定按登记名排序（不跟插件声明、`allContent` 枚举或异步完成顺序漂），第一条就是默认渲染器；
触发键本身也按固定字符串顺序合成。站点把某把触发键写成完整规则或关掉（`taken`）时，那一把
不再合成 —— 它已经由站点作主，和包交出的默认规则被站点接手时同一口径；组里其余触发键照常。
*/
function addGroupRules(
  registry: Map<string, RegisteredComponent>,
  taken: ReadonlySet<string>,
  defaults: Map<string, DefaultRule>,
): void {
  type GroupMember = {
    id: string;
    label: string;
    specifier: string;
    triggers: readonly string[];
  };

  /** 配置期把 `group` / `label` / `triggers` 当一组校验，有 `group` 就必有另两格；这里只做类型收窄。 */
  type GroupedComponent = RegisteredComponent & {
    group: string;
    label: string;
    triggers: readonly string[];
  };

  const groups = new Map<string, GroupMember[]>();

  for (const [id, component] of registry) {
    if (component.group === undefined) {
      continue;
    }

    const grouped = component as GroupedComponent;
    const members = groups.get(grouped.group) ?? [];

    members.push({
      id,
      label: grouped.label,
      specifier: grouped.specifier,
      triggers: grouped.triggers,
    });
    groups.set(grouped.group, members);
  }

  for (const [group, members] of groups) {
    /** 这把触发键 → 声明接这把键的成员（同一成员只记一次，成员自己的列出配置期已去重）。 */
    const byTrigger = new Map<string, Map<string, GroupMember>>();

    for (const member of members) {
      for (const trigger of member.triggers) {
        const triggerMembers = byTrigger.get(trigger) ?? new Map();

        triggerMembers.set(member.id, member);
        byTrigger.set(trigger, triggerMembers);
      }
    }

    for (const trigger of byTrigger.keys().toArray().toSorted(compareText)) {
      if (taken.has(trigger)) {
        continue;
      }

      const owner = defaults.get(trigger);

      if (owner !== undefined) {
        throw new Error(
          `theme-component-page 的触发键「${trigger}」（组「${group}」）和 ${owner.froms.join(
            ' 和 ',
          )} 抢同一把键；同一把键只能触发一组渲染器。给其中一组换一把触发键，或让站点显式接管这把键（写一条完整规则或 \`enabled: false\`）。`,
        );
      }

      const sorted = byTrigger
        .get(trigger)!
        .values()
        .toArray()
        .toSorted(compareById);
      const variants = sorted.map(({ id, label, specifier }) => ({
        id,
        label,
        specifier,
      }));
      const first = sorted[0]!;

      defaults.set(trigger, {
        rule: {
          key: trigger,
          component: first.id,
          id: first.id,
          match: 'value',
          source: 'frontMatter',
          render: 'iframe',
          props: undefined,
          variants: variants.map(({ id, label }) => ({ id, label })),
        },
        froms: [`组「${group}」`],
        variants,
      });
    }
  }
}

/**
按 `id` 取那条登记，并把「查不到」说成一句能改的话。

组件包与规则可以出自同一个人，也可以不同：站点的规则引用某个包登记的组件是正常用法，
所以这一跳只在**全站**范围内查，报错点名到「这条规则是谁写的」。
*/
function specifierOf(
  rule: NormalizedRule,
  ruleFrom: string,
  registry: Map<string, RegisteredComponent>,
  variants?: readonly TableVariant[],
): TableEntry {
  const component = registry.get(rule.id);

  if (component === undefined) {
    throw new Error(
      `theme-component-page 的键「${rule.key}」那条规则（${ruleFrom}）引用了组件登记名「${rule.id}」，但全站没有这一条登记：` +
        '规则的 `component` 那一格写的是 `components[].id`，不是模块说明符。要么让某个包（或站点自己的 `components`）登记它，要么改成已有的那一个。',
    );
  }

  return {
    ...rule,
    specifier: component.specifier,
    // 规则指向的组件登记在某个可切换渲染器组里时，把组身份与标签带进产物：浏览器侧据此把
    // 同一组里同时命中的多把显式渲染器键合成一组标签页（顺序按规则表）。
    ...(component.group !== undefined && {
      group: component.group,
      label: component.label,
    }),
    ...(variants !== undefined && { variantSpecifiers: variants }),
  };
}

/**
按键名的固定字符串顺序排（UTF-16 码元序，不跟 locale 漂）。

只有「在前 / 在后」两档：能进这一次比较的两把键都来自那张按键名聚合的默认规则表，同名早在
`defaultRules` 那一步就红了，到这儿不存在相等的情况。
*/
function byKey(a: { key: string }, b: { key: string }): number {
  return a.key < b.key ? -1 : 1;
}

/**
站点那一列与各包交出的那些默认规则怎么合成一张表。

1. 先把两张归属表立起来（组件登记名、默认规则的键）—— 重名与抢键都在这一步红，唯一豁免是
   站点自己那一列已经接过这把键（见 {@link defaultRules}）；
2. 按站点那一列的顺序展开：引用取那条默认规则、完整规则整条替换、`enabled: false` 让这一把键
   谁交来都不生效。处理过的键不再追加默认规则；
3. 剩下那些没被站点提过的默认规则，按**键名的固定字符串顺序**接在后面；
4. 每条规则的 `component` 都要查到登记，查不到就红。

站点那一列里写的完整规则**不继承**默认规则里的 `match` / `source` / `render` / `props`：
「只改一格」的写法看着像调一下，实际把另几格换成了缺省值，所以覆写就是整条重写（要留原来的
判法就把它抄全）。提示只在真的压过某个包那一条时才打 —— 站点自己新写一把键是它自己的事。
*/
export function buildRuleTable(
  site: {
    components: readonly NormalizedComponent[];
    rules: readonly SiteRuleItem[];
  },
  contributed: readonly ContributedColumn[],
): RuleTable {
  const registry = componentRegistry(site.components, contributed);
  /**
  站点那一列里自己写过的那几把键（完整规则或关掉）：抢键的红对这几把豁免。
  只有引用（字符串）不算 —— 引用是把决定权交回包，两家抢时没有答案。
  */
  const taken = new Set<string>();

  for (const item of site.rules) {
    if (item.kind === 'disabled') {
      taken.add(item.key);
    } else if (item.kind === 'rule') {
      taken.add(item.rule.key);
    }
  }

  const defaults = defaultRules(contributed, taken);

  // 组件登记里声明了 `group` 的那几组，按成员各自声明的 `triggers` 每把键合成一条默认规则。
  // 页面写 `oas3:` / `aas3:` 就靠这些规则命中 —— 站点配置里不必列成员，也不必写开关键（「免配置」那一格）。
  addGroupRules(registry, taken, defaults);

  const notices: string[] = [];
  const entries: TableEntry[] = [];
  /** 这把键已经在站点那一列里处理过（引用、覆写、禁用都算），不再追加默认规则。 */
  const handled = new Set<string>();

  for (const item of site.rules) {
    if (item.kind === 'disabled') {
      const owner = defaults.get(item.key);

      if (owner !== undefined) {
        notices.push(
          `theme-component-page：键「${item.key}」在站点配置里被关掉了（\`enabled: false\`），${owner.froms.join(' 和 ')} 交出的那条默认规则不生效。`,
        );
      }

      handled.add(item.key);
      continue;
    }

    if (item.kind === 'reference') {
      const owner = defaults.get(item.key);

      if (owner === undefined) {
        throw new Error(
          `theme-component-page 的站点配置里引用了键「${item.key}」，但没有任何装着的包交出这条默认规则；装那个包、换成一条真有的键，或者把它写成完整规则（\`{ key: '${item.key}', component: '…' }\`）`,
        );
      }

      entries.push(
        specifierOf(
          owner.rule,
          owner.froms.join(' 和 '),
          registry,
          owner.variants,
        ),
      );
      handled.add(item.key);
      continue;
    }

    const owner = defaults.get(item.rule.key);

    if (owner !== undefined) {
      notices.push(
        `theme-component-page：键「${item.rule.key}」本来由 ${owner.froms.join(' 和 ')} 交出，站点配置里也写了这一把，用站点那一条（完整覆写不继承那条默认规则的 \`match\` / \`source\` / \`render\` / \`props\`）。`,
      );
    }

    entries.push(specifierOf(item.rule, SITE_COLUMN, registry));
    handled.add(item.rule.key);
  }

  const untouched = defaults
    .values()
    .filter(({ rule }) => !handled.has(rule.key))
    .toArray()
    .toSorted((a, b) => byKey(a.rule, b.rule));

  for (const { rule, froms, variants } of untouched) {
    entries.push(specifierOf(rule, froms.join(' 和 '), registry, variants));
  }

  return { entries, notices };
}
