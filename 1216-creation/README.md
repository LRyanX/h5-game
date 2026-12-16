# 1216 创造 · 第十五期内容共创

10 款英文 3D H5 小游戏，每款 5 关。双击本目录的 [gallery.html](gallery.html) 打开展示页，点作品卡片即可试玩。也可以直接双击某款的 `play.html`。Three.js 已打进页面，单款入口可以离线运行。

| 作品 | 开始怎么玩 |
| --- | --- |
| [01 Shield Bounce](01-shield-bounce/play.html) | 拖动瞄准，松手投盾，借墙壁反弹清掉训练机器人。 |
| [02 Hammer Call](02-hammer-call/play.html) | 点地面投锤，锤子落下后长按召回，利用去程和回程击中敌人。 |
| [03 Repulsor Rescue](03-repulsor-rescue/play.html) | 拖动飞行，轻点发射掌心炮，接住市民并送往安全屋顶。 |
| [04 Smash Path](04-smash-path/play.html) | 点击目标跳砸，让建筑朝合适方向倒下，借新路径到达终点。 |
| [05 Tiny Big](05-tiny-big/play.html) | 拖动移动，点体型按钮切换大小，穿窄缝或推动障碍。 |
| [06 Hairpin Drift](06-hairpin-drift/play.html) | 滑动选择线路，按住并拖动漂移，充能后点 BOOST。 |
| [07 Desk GP](07-desk-gp/play.html) | 左右拖动转向，利用自动油门在微缩赛道上争取名次。 |
| [08 Neon Rain](08-neon-rain/play.html) | 左右拖动换道，贴车超越获取氮气，按住 NITRO 加速。 |
| [09 Ice Lake Rally](09-ice-lake-rally/play.html) | 提前拖动转向并穿过旗门，按住 DRIFT，点 BOOST 加速。 |
| [10 Canyon Jump](10-canyon-jump/play.html) | 拖动转向，起跳后继续拖动调整姿态，尽量四轮着地。 |

Hairpin Drift、Neon Rain 和 Ice Lake Rally 是交接时的改版中版本。详见[交接说明](交接说明.md)。[workbench.html](workbench.html) 提供原有设计卡和验收记录。

## 从源码构建

每款的 `src/main.js` 是入口，`src/shell.html` 是页面模板，共享模块在 `kit/kit.js`。在本目录运行以下命令。

```sh
npm ci --prefix tools
node tools/build.mjs
```

只重建指定作品时附上编号，例如 `node tools/build.mjs 06 08`。输出到各作品的 `play.html`。在本目录启动 `python3 -m http.server 8770` 后，可从 [本地作品展示页](http://localhost:8770/gallery.html) 试玩。

构建内嵌的 Three.js 授权见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
