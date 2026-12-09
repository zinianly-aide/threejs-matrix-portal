# Three.js Matrix Portal · V8
独立年会抽奖演示：660 格照片矩阵开门、星光头像文字、球体/立方体/圆柱体、呼吸飞散、实时 FPS、1–5 人翻牌揭晓。

- 文字设置：最多 12 组、自动排版、楷体等系统字体、密度/驻留/律动、JSON 导入导出。
- 抽奖控制台：选择奖项即时更新舞台标题和 3D 奖品卡；奖品副标题可选；实际抽取人数同步；揭晓期间锁定本轮奖项。
- 公开版使用 12 张生成式演示头像、2000 个虚拟工号；没有真实员工名单。照片导入仅在浏览器处理，刷新恢复演示图。中奖记录仅当前页面会话，不用于正式抽奖。
- 奖项与文字配置保存在当前浏览器；不同设备不自动同步。
- 静态站点，Three.js 本地化，无后端/CDN 运行依赖。

## 运行
```sh
python3 -m http.server 8797
```

访问首页；T 打开文字配置，O 打开抽奖控制台，F 显示 FPS，H 切换纯净模式。手机端使用页面按钮。
参数：`?operator=1&text=1`、`?textconfig=1&text=1`、`?clean=1&fps=1`。

## Tests
```sh
node lottery/tests/reveal-smoke.cjs
node lottery/tests/lottery-flow-smoke.cjs
```

Three.js distributed under MIT; see vendor/LICENSE. Demo portraits are from a generated sample collage (photos/manifest.json).

## V13: HD display, fair portrait rotation and synchronized split-flap reveal
- Default adaptive HD, 900p–1440p pixel budget, MSAA requested; native HD mode available. Low-density portraits and subtle curved sphere, no flying cards.
- Import up to 2000 images locally, four-page texture atlas, randomized fair rotation and approximate exposure coverage. Photos remain in the browser session.
- Last three digits shown immediately; remaining digits lock right-to-left during countdown. Cached preview portraits cycle every 160 ms and switch to the selected winner at the final digit.
- Single or five-person demo: `?revealDemo=1` / `?revealDemo=5`. Operator: `?operator=1`. Native HD: `?quality=high&fps=1`. 2000-index simulation: `?demo=2000` (12 synthetic portrait assets repeated).
- This is a public demo with a simulated pool, not the Windows desktop lottery backend. No real employee data or credentials are included. Formal backend integration and 120Hz acceptance remain pending.
