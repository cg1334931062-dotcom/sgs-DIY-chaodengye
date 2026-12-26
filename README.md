# 潮灯夜

国风身份局卡牌游戏，打开网页就能玩。每局发一个身份，只有掌灯人公开，其他人是敌是友，要看他们帮谁、打谁。

**[▶ 在线试玩（单人）](https://cg1334931062-dotcom.github.io/chaodengye/)** · [提一个角色设计](https://github.com/cg1334931062-dotcom/chaodengye/issues/new?template=hero.yml) · [报告问题](https://github.com/cg1334931062-dotcom/chaodengye/issues/new?template=bug.yml) · [共创指南](CONTRIBUTING.md)

![首页](docs/img/home.webp)

## 现在有什么

- 多人联机已经做好：1～8 名真人同局，空位由电脑补齐
- 单人玩：其他座位都由电脑扮演
- 八人局和五人局，电脑和手机浏览器都能玩
- 37 名原创角色，每名都有自己的技能、立绘和来历
- 38 种牌，一副牌堆 167 张
- 一套完整的世界观：地图、十个地方、旧事，都在游戏首页的“世界故事”里

| 对局 | 全部角色 |
| --- | --- |
| ![对局画面](docs/img/game.webp) | ![全部角色](docs/img/heroes.webp) |

## 和朋友联机

联机版跑在单独的服务器上，这里不提供入口，上面的试玩网页只有单人。玩法是这样：

1. 在联机版首页点“和朋友联机”，写上名字，创建房间。
2. 把六位房间号或邀请链接发给朋友。
3. 房主点“开始”，没坐满的位置由电脑补上。

![等人的房间](docs/img/room.webp)

出牌限时 30 秒，响应 15 秒，选角色 45 秒。掉线 10 秒后由电脑接手，刷新或重连就能接回来。想架设自己的服务器，看[联机服务说明](https://github.com/cg1334931062-dotcom/chaodengye/blob/online/server/README.md)。

## 怎么算赢

| 身份 | 八人局 | 五人局 | 目标 |
| --- | --- | --- | --- |
| 掌灯人（公开） | 1 | 1 | 除掉所有熄灯客和独行者 |
| 护灯使 | 2 | 1 | 保护掌灯人，胜负与掌灯人相同 |
| 熄灯客 | 4 | 2 | 击倒掌灯人 |
| 独行者 | 1 | 1 | 先除掉其他所有人，最后击倒掌灯人 |

轮到你时，依次是开始、判定、摸牌、出牌、弃牌、结束六个阶段。完整规则和每张牌的说明，在游戏里的“玩法说明”和“全部牌面”。

## 一起做

不会写代码也能参与。

| 你想做的 | 从哪里开始 |
| --- | --- |
| 设计一名角色 | [填角色设计表](https://github.com/cg1334931062-dotcom/chaodengye/issues/new?template=hero.yml)，写清楚技能就行，不用写代码 |
| 报告问题 | [填问题表](https://github.com/cg1334931062-dotcom/chaodengye/issues/new?template=bug.yml)，附上截图和对局记录 |
| 提玩法、界面、故事建议 | [填建议表](https://github.com/cg1334931062-dotcom/chaodengye/issues/new?template=idea.yml) |
| 改代码、把角色写进游戏 | 看[共创指南](CONTRIBUTING.md)，里面有一个可以直接照抄的角色例子 |

## 在本地运行

没有依赖，也不用构建。需要 Python 3 或任何一种静态服务器：

```sh
git clone https://github.com/cg1334931062-dotcom/chaodengye.git
cd chaodengye
python3 -m http.server 8000
```

然后打开 <http://localhost:8000>。直接双击 `index.html` 也能玩，只是浏览器会拦住字体，字形和线上不一样。

改完跑测试（需要 Node.js）：

```sh
node test/rules.js        # 逐条核对规则和技能
node test/sim.js 300 8    # 电脑自己打 300 局八人局，查报错和牌数
```

联机的代码目前在 [`online` 分支](https://github.com/cg1334931062-dotcom/chaodengye/tree/online)，要先切过去，再启动带联机的版本：

```sh
git switch online
cd server && npm ci && node index.js    # 打开 http://127.0.0.1:8080
```

## 代码在哪

```mermaid
flowchart LR
  H["js/heroes.js<br>角色和技能"] --> E["js/engine.js<br>规则和普通档电脑"]
  T["js/think.js<br>困难档电脑"] <--> E
  E <--> U["js/ui.js<br>界面"]
  W["js/world.js<br>世界观和来历"] --> U
  A["js/art.js 和 art/<br>图片"] --> U
  S["js/sounds.js、js/audio.js<br>音效和音乐"] --> U
  V["js/speech.js、voice/<br>角色语音"] --> U
```

| 位置 | 内容 |
| --- | --- |
| `js/engine.js` | 规则、牌、身份，以及普通档电脑怎么打。不碰界面，可以单独在 Node 里跑 |
| `js/think.js` | 困难档电脑：出牌前先试打几遍，挑结果最好的。看不到的牌和身份随机补上，不偷看 |
| `js/why.js` | 电脑的决策依据：每个决定有哪些选择、各值多少、为什么选这个。写进对局记录，点“电脑思路”查看 |
| `js/heroes.js` | 所有角色和技能，写法见[技能怎么写](docs/技能钩子.md) |
| `js/ui.js`、`style.css` | 界面 |
| `js/net.js`、`js/online.js` | 联机：谁能看到什么、建房和重连的界面。在 `online` 分支 |
| `server/` | 联机服务，规则在服务器上跑。在 `online` 分支，见[说明](https://github.com/cg1334931062-dotcom/chaodengye/blob/online/server/README.md) |
| `js/world.js` | 世界观、地图和每名角色的来历 |
| `js/art.js`、`js/assets.js`、`art/` | 取图、裁切和图片。`assets.js` 由脚本生成，不要手改 |
| `js/audio.js`、`js/sounds.js` | 播放、混音，以及每种音效的合成配方，音效没有音频文件 |
| `music/` | 两首歌：主题曲《再借一年》（首页、世界故事），群像曲《同上灯楼》（选角色、角色介绍）。哪一页放哪首在 `js/ui.js` 的 `TUNE` |
| `js/speech.js`、`js/lines.js`、`voice/` | 角色语音：什么时候说哪句、台词表、录音文件。`lines.js` 由脚本生成，不要手改 |
| `sw.js` | 把图片、脚本这类文件存在浏览器里，再次打开不用重新下载 |
| `test/` | 规则、自对局、音效、语音、界面五种测试；`online` 分支另有联机房间和联机界面两种 |
| `tools/` | 出图、压缩和上线用的脚本，见[新角色接入流程](docs/新角色流程.md) |

## 使用和授权

| 部分 | 许可证 | 别人可以做什么 |
| --- | --- | --- |
| 代码：`js/`（下一行列出的内容除外）、`server/`、`test/`、`tools/`、`style.css` 等 | [MIT](LICENSE) | 随意使用、修改、商用，保留版权声明即可 |
| 内容：`art/`、`voice/`、`music/`、`docs/img/`、`js/world.js` 里的文字，以及角色的名字、称号、台词、技能名和说明 | [CC BY-NC-SA 4.0](LICENSE-CONTENT) | 署名后可以转载、改编，不得商用，改编后要用同样的许可证 |
| 字体：`font/` | SIL OFL 1.1 | 见 `font/` 里的协议 |

- 署名写“潮灯夜”，并附上本仓库的链接。想商用内容部分，请先[开一个 issue](https://github.com/cg1334931062-dotcom/chaodengye/issues/new?template=idea.yml) 问一声。
- 立绘、牌面和风景图由图像模型生成。角色语音由 AI 合成（小米 MiMo-V2.5-TTS）。两首歌由 AI 生成（HappyShrimp）。
- 字体裁自[霞鹜文楷](https://github.com/lxgw/LxgwWenKai)和[马善政楷书](https://github.com/googlefonts/mashanzheng)，均按 SIL OFL 1.1 使用。
