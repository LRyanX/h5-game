# 雾谷引流 · Mistwater Works

一款竖屏 3D 水道解谜。点峡谷里的闸门，选定出口后开闸放水。水只流向更低的入口。后两段需要同时灌溉两片苗圃。拖动峡谷或点「侧视」可查看水道的高差和前后关系。

## 运行

需要 Node.js 22.19+。游戏使用本地模块，运行时无需访问 CDN。

```sh
npm ci
npm run build
python3 -m http.server 8080 --directory dist
```

打开 `http://localhost:8080/`。进度、结局与静音选择保存在当前浏览器。配乐、环境声和事件音效由 Web Audio 合成，首次交互后开启。

## 第三方素材

| 文件 | 作者及来源 | 许可 | 用途 |
| --- | --- | --- | --- |
| `assets/rock-largec.glb` | Kenney [Nature Kit](https://kenney.nl/assets/nature-kit)，[GLB 镜像](https://github.com/Hidencod/tge-assets/blob/main/packs/nature-kit/rock-largec.glb) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 峡谷岩石及泄口 |
| `assets/tree-pinedefaulta.glb` | Kenney [Nature Kit](https://kenney.nl/assets/nature-kit)，[GLB 镜像](https://github.com/Hidencod/tge-assets/blob/main/packs/nature-kit/tree-pinedefaulta.glb) | CC0 1.0 | 苗圃和蓄水池旁的松树 |
| `vendor/` | three.js r180 与 GLTFLoader，Three.js Authors | [MIT](vendor/LICENSE) | WebGL 场景渲染和模型加载 |
