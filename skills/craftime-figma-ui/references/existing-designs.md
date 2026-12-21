# Craftime 现成设计入口

用户于 2026-10-12 确认 [Craftime UI](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=122-56) 是最新设计稿总入口。下表是同日只读实测的页面目录，帮助定位；不是全部业务画板已核对或验收的声明。

历史页面只作参考。使用目录时区分正式组件定义、已确认的业务约束和旧稿中的具体做法。按需查看对应端的布局、间距、导航、弹层、正常态、空态、加载和异常反馈。复用时记录实际来源及适用范围，具体布局与交互按[页面设计与创新](design-decisions.md#页面设计与创新)自主判断。目录中的页面链接不代表已经核对过其全部状态。

通常只有用户明确要求查找现有 UI 页面时，才使用以下业务目录。普通 Web 页面设计不得自动浏览此目录或其中业务页。移动端限定例外：2026-10-27 用户要求移动端任务先读同模块移动稿与移动端间距规范，可在该模块 Mobile 范围内定位最新节点及截图，不扩展到无关模块或 Web；详见 [移动端独立设计](design-decisions.md)。获准查找后，按指定范围选择业务页，再读取对应 Web / App / H5 分区、实际节点和截图；目录可能变化，实时稿优先。不得只按编号、名称或日期判断正式稿。

| 页面 | 节点 |
| --- | --- |
| 00 封面 | [0:1](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=0-1) |
| 01 登录与注册 | [122:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=122-56) |
| 02 探索与搜索 | [156:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=156-56) |
| 03 社区与帖子 | [194:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=194-56) |
| 04 发布与日志 | [278:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=278-56) |
| 05 手工工坊 | [363:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=363-56) |
| 06 Meetup 活动 | [375:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=375-56) |
| 07 官方活动 | [408:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=408-56) |
| 08 品牌大使 | [430:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=430-56) |
| 09 消息与通知 | [451:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=451-56) |
| 10 个人主页与收藏 | [501:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=501-56) |
| 11 个人资料与设置 | [134:8094](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=134-8094) |
| 12 积分与签到 | [548:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=548-56) |
| 13 通用页面与导航 | [557:56](https://www.figma.com/design/h2Yu0Mg9J23KCatfp4uBgh/Craftime-UI?node-id=557-56) |

“13 通用页面与导航”的历史目录读取只见 App / H5 分区，不能据此当作 Web 固定区域来源。用户后续于 2026-10-12 指定的最新 Web 来源是 [Craftime 1.1.4 / 1336:144831](https://www.figma.com/design/RFpf6Kksqu6SFsnjxjIn5l/Craftime-1.1.4?node-id=1336-144831)：导航 `1336:145424`，完整顶部 `1336:144845`。制作完整页面时默认原样加入这两个指定节点，不另行搜索业务页寻找导航或顶部。

固定区域保护与复用顺序以 [设计工作流](../SKILL.md) 为准。该文件中的页面级资产不必先转成组件才能复用；不要为复用而修改来源稿。


