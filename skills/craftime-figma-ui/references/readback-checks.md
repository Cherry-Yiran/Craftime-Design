# 节点读回检查

MCP 工具 `craftime_check_design({readback})` 与脚本 `scripts/check-design-readback.mjs` 使用相同逻辑。工具不访问 Figma、不修改设计，也不识别截图内容。它核对调用者提供的实际读回与已人工复核的截图记录；不得伪造这些证据。颜色继续单独运行 `check-color-semantics.mjs`。

[设计决策](design-decisions.md) 需要另外结合实际来源、截图及交付清单核对。按所选表面检查颜色和绑定，不要求整页白底另有灰色画布。布局取舍、移动端独立布局、视觉密度、图标语义辨识与全部目标同步完成情况，不由结构化检查器自动判断。沿用现有交付记录，不伪造额外字段来宣称自动验收通过。

调用前，用 Figma 工具读取本次目标与相关实时定义。保存完整读回，以下格式是整理证据的契约。模拟测试数据只能验证检查器，不能用于验收真实页面。

```json
{
  "scope": {
    "targetFileKey": "actual-file", "targetNodeId": "actual-node", "readAt": "ISO date",
    "categories": {
      "texts": {"inScope": true},
      "icons": {"inScope": false, "reason": "本次未新增或修改图标"},
      "instances": {"inScope": false, "reason": "本次范围无组件复用"},
      "protectedRegions": {"inScope": false, "reason": "仅编辑独立素材，不含固定区域"}
    }
  },
  "texts": [{
    "id": "actual-node", "platform": "web", "language": "latin", "migration": "current",
    "semanticRole": "contentBody", "usage": {"kind": "content", "purpose": "用户帖子正文，不是功能按钮"},
    "evidence": {"fileKey": "actual-file", "nodeId": "actual-node", "readAt": "ISO date"},
    "screenshot": {"reference": "实际截图路径或资源", "reviewed": true},
    "actual": {"type": "TEXT", "styleId": "actual-style", "fontFamily": "Open Sans", "fontWeight": 400, "fontSize": 16, "lineHeight": {"unit": "PIXELS", "value": 24}, "letterSpacing": {"unit": "PIXELS", "value": 0}},
    "expected": {"role": "Body/Default", "styleId": "actual-style", "source": {"fileKey": "source-file", "nodeId": "style-or-definition-id", "readAt": "ISO date"}, "fontFamily": "Open Sans", "fontWeight": 400, "fontSize": 16, "lineHeight": {"unit": "PIXELS", "value": 24}, "letterSpacing": {"unit": "PIXELS", "value": 0}}
  }]
}
```

- 每项均需 `id`、`evidence` 和经人工复核的 `screenshot`。缺少证据返回“待验证”；已知值不符返回“有偏差”，即使同时缺少别的证据也保留偏差。
- `texts`：实时 expected 属性与实际属性逐项比较，不能把旧资产索引当作实时定义。每个混合文字样式段单独成记录，`id` 保持节点 ID，另记 segment 范围；`mixed: true` 不能作为已完成分段。历史稿使用 `migration: historical` 并记录 `historicalSource`，不自动迁移字体。中文使用 Figma 实际具体字体与对应定义比较，不能把浏览器 system-ui 写成 Figma 字体。
- `icons`：提供 `officialSource`（MingCute 官网）、`iconName`、`assetRevision`。actual 记录 `finalWidth/finalHeight` 及 `paths`，每条包含 `type: VECTOR`、`editable`、`vectorPathsCount`、真实 `strokes`、最终尺寸下的 `effectiveStrokeWeightPx`、`strokeVariableId` 和 `strokeVariableName`。常规起点为 1.67px。按场景调整时提供 `expected.strokeWidthPx` 和 `expected.strokeWidthReason`，并用 `expected.strokeVariableName` 指定局部变量名，或显式填 `null` 记录局部原生 Stroke。局部原生 Stroke 的实际变量名称和 ID 均填 `null`。填充轮廓需按真实 Stroke 核对。来源和保形需另外核对原图与最终截图；本工具不自动做图像比对。
- 图标的每条可见描边提交 `actual.paths[].openEndpointCaps`，从 Figma 矢量网络逐个读回开放端点的有效值，优先采用端点的局部覆盖。只含闭合轮廓的描边明确提交 `[]`，未知端点用 `null` 表示。开放端点只接受 `ROUND`，缺失证据为待验证。实心圆点没有开放描边端点。紧凑消息操作用 `usage.kind: "compactMessageAction"`，未另指定时按 1.2px 检查。
- `instances`：actual / expected 含 `mainComponentKey`、`sourceFileKey`、`platform`、`state`；actual 还需 `type: INSTANCE`、`mainComponentId`，expected 需实时 `source`。跨文件使用 key 核对身份，导入后的本地 ID 不必等于来源 ID。变体内容覆盖仍需现场检查。
- `protectedRegions`：`region` 为 `navigation/header`，来源使用指定精确文件与节点；`before/after` 均提供 `structure/layout/style/text/bindings/reactions/ancestorEffects` 的递归快照。快照覆盖后代、变量解析与受影响父级，不只截取根节点。beforeScreenshot 与 screenshot 都需真实截图与复核。数组顺序保留，对象键顺序无关；不同快照表示偏差，不以最终截图替代基线。
- 例外保持单独记录，用户授权来源必须可追溯；不要篡改 expected 值让不符项通过。完整新页面设置 `scope.fullPage: true` 并覆盖 navigation 和 header；既有局部修改也须核对可能受父级或共享定义影响的固定区域。排除项不是通过项。

输出仅为所提供记录的检查结果。范围完整性、来源真实性、视觉判断和 Present 交互仍由实际检查负责。

## 控件图文前景色

范围包含同时有主文案和配套图标的控件时，将 `scope.categories.controlForegrounds.inScope` 设为 `true`，按控件、状态分别记录。范围内无此类控件时显式排除并提供理由。兼容旧调用的省略行为不代表已覆盖此项。只把同一操作的配套图标配对，独立操作、徽标和装饰按各自语义核对。

```json
{
  "id": "控件节点 ID",
  "state": "default",
  "evidence": {"fileKey": "实际文件", "nodeId": "控件节点 ID", "readAt": "ISO date"},
  "screenshot": {"reference": "实际截图", "reviewed": true},
  "actual": {
    "label": {"nodeId": "文字节点 ID", "hex": "#0C1014", "opacity": 1},
    "iconPaints": [{"nodeId": "箭头矢量节点 ID", "hex": "#0C1014", "opacity": 1}]
  }
}
```

使用当前模式、当前变体与覆盖值解析后的实色 HEX。有效不透明度包含可见填充／描边、节点及影响该节点的父级不透明度，以 0–1 记录。将所有可见的图标前景填充或描边逐条录入，无法解析时标为待验证。检查器按文字值比较每条前景的 HEX 和有效不透明度。变量名称相同、截图看似接近都不能替代实际读回。

## 语义字重检查 · 2026-11-02

check-design-readback.mjs已接入check-typography.mjs，同一个craftime_check_design入口执行。对当前Web文字必须提供semanticRole和usage.kind/purpose；支持角色见[规则](typography-roles.json)。它先验证用途与600/400/700分工，再保留原有actual/expected样式对照。旧的Body/Caption400即使actual与expected完全一致，作为tab/control仍判有偏差；缺少语义记录为待验证。不能把按钮伪装为smallTag/content；检查器能发现kind冲突，真实用途仍需现场读取与截图确认。

真实fontWeight与fontName.variationSettings.wght不一致时报偏差，不靠style字符串推断粗细。混合字重必须分段。历史字体/平台的排除不是通过；保留historicalSource等原证据要求。本检查不会自动访问Figma，也不会拦截所有写入；设计流程须实际调用它。用户已有较粗昵称、正文强调和明确例外保留，不为套默认反向改回400。

## 组件使用

有适用按钮或选择控件时，设置 `scope.categories.componentUsage.inScope=true` 并提交同名数组中的真实记录。其他类别沿用原契约。历史记录未声明此项时保持原检查范围，不能据此宣称已查按钮。图文同色与变量绑定继续分别核对。

- 每项有既有的 id、evidence、screenshot，以及 platform（web、app 或 h5）、module（发帖为 posting）、purpose（具体结果）、rule、state、actual。操作按钮还需 groupId，用画板、当前可见操作区与同时呈现的状态组合标识。同组列全主次操作。不同画板、弹窗和互斥状态分组。
- 根据[选用规则](component-usage.md)先判断场景，再从[机器规则](component-usage.json)取对应 ID。优先使用精确的 posting 场景。general 只适用于相符的通用组件，勿用通用规则跳过发帖特例。实际样式不能作为选择规则的依据。
- actual 只填真实读回，取对应 styles 所列属性。surface 是外层背景，fill 是控件底，text 为文字，mark 为独立勾，track 和 thumb 为开关轨道与滑块，border 是描边。填写最终可见的 #RRGGBB。仅 App 工具标签的混合底和边允许单通道 1 级舍入误差。另核对原始透明度、背景及绑定。
- 缺依据、平台不匹配或状态未知报告待验证。规则外的明确例外单列原始依据和人工核对结果。不得把不适用的记录改名以获得通过。自动检查不判断操作结果是否属实，不代替截图、交互或可访问性验收。

## 嵌套圆角

按[嵌套圆角](nested-corners.md)逐个判断共享转角。在 `scope.categories.nestedCorners` 声明 `inScope: true` 并提交同名数组。无相关改动时可声明排除及原因。历史数据未声明此类别时，原检查范围保持不变，不能据此宣称已检查圆角。

每条沿用 `id`（子节点）、`evidence` 和已复核的 `screenshot`。加上 `outerId`（父轮廓节点）、`corner`（topLeft / topRight / bottomLeft / bottomRight）、`relationship` 与 `actual.innerRadius`（有效内圆角，单位 px）。示意片段需补真实节点及证据后提交。

```json
{
  "outerId":"parent", "id":"child", "corner":"topLeft", "relationship":"continuous",
  "actual":{"outerRadius":16,"innerRadius":8,"basis":"padding","strokeWidth":1,"gapX":7,"gapY":7}
}
```

- `continuous` 表示连续轮廓。`basis=padding` 的 gapX、gapY 为所选角两边的净留白，另加外描边实际占位 strokeWidth。`basis=outerEdge` 已包含描边，直接填测得的外缘距离，仍记录描边但不重复相加。相邻两边测量方向均朝内。中等内缩需在 `reason` 说明为何保持连续。实测偏移用屏幕坐标，向右、向下为正。
- `independent`、`avatar` 和两边内缩均达到外圆角的记录需提供 `reason`、`expected.innerRadius` 及 `expected.source`（fileKey、nodeId、readAt）。`capsule` 需给出 `reason` 和 `actual.height`，按半高验算。独立形态不用补造父子间距。
- 不能可靠归类或量取时报告待验证。检查器不推断视觉关联，也不代读图片。
