// 每件作品的验收记录（我复核后填写）。
window.REPORTS = {
  '01': { play: '01-shield-bounce/play.html',
    blurb: "Drag to aim, release to fling Captain America's shield. Bank it off walls, slice through rows of training robots and catch it on the rebound in five trick-shot missions.",
    done: '5 关全做完：Straight Shot 一盾两杀 → Bank Shot 借侧墙绕过横墙 → Moving Wall 掐移动墙时机 → Back Door 能量盾机器人要从背后打 → Final Exam 组合。瞄准虚线预测第一次反弹，盾牌平飞旋转、撞墙火花、穿透机器人、按反弹上限弧线飞回手里；每关星级卡带俯视路线回放，终局 5 张路线图并排；Out of Shields 失败卡 + Retry。',
    tested: '390×844、400×580、1440×900 都用真实拖动打通 5 关 → Play Again → 故意失败 → Retry，零报错，节点数不增长。我复核了瞄准、飞行、终局和主角近景截图：游戏画面清楚，终局路线图很好看。',
    untested: '声音未试听；真机触摸、iOS 音频解锁、真机帧率未测。',
    issues: '【已收紧难度】第 3、4 关各加 1 个机器人，第 4 关护盾机器人会左右转，第 5 关三星标准 3→2 盾；三星要求每盾都多杀（模拟里能多杀的出手角度只占 2–13%），机器人用最优解仍能三星。主角近景仍偏人偶（脸方块感），游戏视角下不明显；每关加了反弹次数上限（设计卡没有）。' },
  '04': { play: '04-smash-path/play.html',
    blurb: 'Tap a building and Hulk leaps in to smash it. Hit the right side and it falls into a bridge; hit the wrong one and the path is gone.',
    done: '5 关全做完：选对方向 → 先清障再搭桥（顺序）→ 钢架砸不动要绕 → 屋顶按时间塌必须快 → 组合加踩过即塌。点箭头 Hulk 从那一侧起跳砸楼，楼朝那个方向倒成桥，会连带撞倒、碰钢架整栋粉碎；能走到旗子就自动走过去，死局就 PATH BROKEN；命中定格、震屏、碎块粉尘、慢起倾再加速倒下；终局 5 张俯视路线图；失败分 PATH BROKEN / HULK FELL，Retry 完全重置。',
    tested: '390×844 真实点击打通 5 关全三星（63 秒）、Play Again、故意砸错、屋顶塌落失败、Retry；400×580 和 1440×900 打了第 1 关和失败重试；零报错。我复核了首屏、砸楼和终局截图。',
    untested: '声音未试听；真机触摸和性能未测。',
    issues: '【已修】砸楼瞬间镜头拉远到侧面 3/4 俯视，能看清楼倒向空洞、落成桥（390×844 已重跑全流程，我复核了倒一半和落地两张截图）；倒楼时构图偏下、远景剪影是灰色方块；1440 俯视结算偏远；第 4 关屋顶塌落节奏可能偏紧。' },
  '02': { play: '02-hammer-call/play.html',
    blurb: 'Throw Mjolnir through a line of Frost Giants, then hold to call it back for a second hit on the way home. Plan both legs, charge the thunder, and save the Bifrost in five missions.',
    done: '5 关全做完：Bridge Line 直线 → Ice Pillars 冰柱挡锤 → Thunder Shields 冰盾只有雷电能破 → Wary Giants 巨人会躲召回线 → Frost Giant King（Boss 6 血）。拖动瞄准扔锤，落地后按住左右滑动对准召回线再松手，去程回程都能砸；命中 4 次满雷，下一锤落点劈雷；碎冰、卡帧、震屏；每关俯视展示锤路线，终局 5 张路线图；Out of Hammers + Retry。',
    tested: '390×844 真实触摸：首次操作 → 故意失败 → Retry → 打通 5 关（13/15 星）→ Play Again，零报错；400×580 和 1440×900 测了首次操作、失败和 Retry。我复核了召回预览、雷电劈下和胜利卡截图。',
    untested: '声音未试听；真机触摸和性能未测；最后两处小改（过关俯视镜头、清掉残留 toast）之后没在 390 截图确认。',
    issues: '"按住滑动对准召回线"真机上是否一看就懂要试；第 4 关闪避没做数值测试；第 2 关给 4 锤、Boss 关 5 锤（设计卡 3 锤）。' },
  '05': { play: '05-tiny-big/play.html',
    blurb: 'Drag to move, tap to switch between ant-size and giant: wade through puddles when big, push books into ramps and blocks onto toy tracks, then shrink to slip under doors and beds to recover five quantum chips.',
    done: '5 关全做完：厨房（变大趟水洼→变小钻门缝→再变大够罐顶）→ 书房（变大跨电线、推倒书搭坡、变小爬坡钻笔记本下）→ 浴室（变大趟水、变小躲 6 处滴水）→ 儿童房（变大推积木挡玩具车、变小横穿跑道钻床底）→ 客厅组合。小号会被水淹、被水滴砸；大号 20 倍能推物但钻不了缝，太挤时不让变大；每关 3 命加检查点；胜利有俯视足迹路线、星级和 5 张路线图，失败 Retry 重开当前关。',
    tested: '390×844、400×580、1440×900 都用真实触摸/键盘打通 5 关 15/15 星 → Play Again → 故意掉水 3 次失败 → Retry，零报错。我复核了头盔特写、书房开场和变大镜头（正常画质）。',
    untested: '声音未试听；真机触摸和性能未测；弱机自动降级（关景深/MSAA）没在真机触发过。',
    issues: '【12-16 新增指引】当前目标处有金色光柱和光圈，屏幕上显示目标名和距离，隔墙可见；目标在画面外时贴边显示箭头；每关按步骤链只提示当前一步（如 Grow to wade the puddle），需要换大小时按钮跳动；约 8 秒没进展会铺一串光点指路。390×844 用真实触摸重新打通 5 关，每一步指引都对，失败、Retry、Play Again 都干净，零报错；400×580（第 1、2 关）和 1440（第 1 关）也补测通过，零报错。头盔仍偏圆、头相对肩小；没有可骑的蚂蚁；1440 失败画面结局相机有时卡在柜子间；桌面 HUD 字偏小。' },
  '03': {
    play: '03-repulsor-rescue/play.html',
    progress: { proto: 'done', round: 'done', viewport: 'doing', audio: 'todo', device: 'todo' },
    blurb: 'Fly Iron Man through a city in crisis: catch citizens as they fall, carry them to the green pad, and blast falling debris out of the sky with your repulsor.',
    done: '5 关全做完：广场学先救谁 → 窄巷绕招牌、抱 1 人先送还是攒 2 人 → 塔吊连锁要在打掉落物和接人之间取舍 → 夜关只靠胸前探照灯找人 → 终章 5 人 75 秒倒计时；市民先预警（HELP! 气泡、光圈、挥手）再坠落，一次最多抱 2 人；掉 3 人失败；每关星级，终局 CITY SAVED 显示救下人数和各关星级。',
    tested: '390×844 用真实触摸打通 5 关（16/20）、故意失败、Retry、Play Again，零报错；400×580 和 1440×900 跑了第 1 关加第 5 关和失败。我复核了第 3 关接住、第 4 关夜间预警、终局三张截图。',
    untested: '声音未试听；真机触摸和点炮命中范围未测；性能只在软件渲染下测过（约 5fps）。',
    issues: '【12-15 已修】镜头构图：转向市民时 HELP! 气泡压到 HUD 下方（三个尺寸都在顶部 23–25% 以下），桌面镜头拉远，英雄占屏 1440 为 20.8%、400×580 为 19.3%（390 仍约 25%）。复测 400×580 第 4 关、1440 第 1 关通过；390 第 4 关只拍到预警图，高负载下没跑完整关。剩下：夜关偏暗；钢铁侠头盔偏圆。'
  },
  '08': {
    play: '08-neon-rain/play.html',
    progress: { proto: 'done', round: 'done', viewport: 'doing', audio: 'todo', device: 'todo' },
    blurb: 'Weave through rainy neon traffic: drag to change lanes, graze cars to charge nitro, hold to boost across 5 night tracks.',
    done: '5 条赛道全做完：Downtown 学擦车 → 路口红灯放横向车流，冲还是穿缝 → 高架弯道开氮气会外甩 → 隧道擦车翻倍但有锥桶封道 → 午夜组合；城市、高架、隧道三套场景；撞 3 次 WRECKED、超时 TIME UP；每关结算有路线小地图（标出擦车和撞车点），终局 CITY CONQUERED 显示 5 张路线图、总星数、总用时和里程。湿路面实时倒影，质感图阶段的 3 处意见都已改。',
    tested: '390×844 用真实拖动、氮气按钮和键盘打通 5 关（15/15 星），故意撞车、Retry、Play Again 后状态都干净，零报错；400×580 打了第 1 关胜利和第 2 关失败重试；1440 跑了行驶和失败重试。我复核了第 2 关路口车流和终局两张截图。',
    untested: '声音未试听；真机触屏和帧率未测（湿路面倒影加全屏着色器，GPU 压力最大）；星级门槛收紧后没重跑 5 关。',
    issues: '测试机器人 5 关全拿 3 星，难度可能偏低；没有对手赛车，比的是计时和星级；1440 下车和 HUD 偏小；后窗头枕剪影不明显。'
  },
  '07': {
    play: '07-desk-gp/play.html',
    progress: { proto: 'done', round: 'done', viewport: 'doing', audio: 'todo', device: 'todo' },
    blurb: 'Toy cars race across a giant desk, kitchen counter, bed and bathtub rim. Jump off book ramps, scatter erasers, and grab a top-3 finish on all five tracks.',
    done: '5 条赛道各 2 圈，每条有一个路线选择：书桌（窄尺子桥捷径 vs 书坡飞跃）→ 厨房台面（打滑内线 vs 干净外线）→ 床（软被子 vs 硬杂志路）→ 浴缸边（内侧无护栏，掉下去扣时间）→ 整个家组合；3 辆 AI 对手，难度逐关增加；橡皮、方糖等道具能撞飞；每关结果有排名和你的行车路线小地图，第 4 名失败、Retry；杯赛结局有积分领奖台和 5 张路线图。手机卡顿时自动降画质。',
    tested: '390×844 和 400×580 都用真实拖动从第 1 关打到杯赛结局，包括故意第 4 名失败、Retry、Play Again，零报错，切关后节点数不增长；1440 只跑了第 1 关。我复核了浴缸关比赛和杯赛结局两张截图。',
    untested: '声音未试听；真机性能和自动降画质未测；1440 和底部提示的最后改动没重新截图；AI 难度只用完美走线测过（每关都第 1）。',
    issues: '浴缸关一片白，赛道边界不清楚，转向手势提示会叠在车上；对手紧跟时会挡住镜头；结局标题压在车上；急弯处铅笔护栏会交叉；难度要真人校准。'
  },
  '10': {
    play: '10-canyon-jump/play.html',
    progress: { proto: 'done', round: 'done', viewport: 'doing', audio: 'todo', device: 'todo' },
    blurb: 'Floor it off red-rock ramps, level your truck mid-air over the abyss, and nail a Perfect landing for a boost. One crooked landing and the canyon swallows you.',
    done: '5 条赛道：First Leap 学空中摆平 → Back to Back 必须 Perfect 拿加速才飞得过大断崖，否则走木桥绕路 → Needle Bridge 空中横向瞄准窄石桥 → Crosswind 选上风跳台 → Grand Canyon 捷径 vs 绕路组合；空中上下拖调俯仰，右侧有俯仰仪表，落地分 Perfect/Good/Rough/Crash；掉进峡谷扣命，3 条命；每关结算显示每次落地评级，终局汇总，失败 Wrecked 加 Retry。断崖深度、小石子、玻璃反射、沙路风纹在质感图阶段的意见都已改。',
    tested: '390×844 和 400×580 都用真实拖动打通 5 关到汇总、Play Again，并故意在第 2 关不拿加速连掉 3 次到 Wrecked、Retry 回干净状态，零报错；还单独验证了不调俯仰会翻车、第 4 关选下风会掉下去；1440 跑了第 1 关。我复核了起跑追尾和第一跳空中两张截图：断崖现在一眼能看出深度。',
    untested: '声音未试听；真机触屏和空中俯仰灵敏度未测；性能只在软件渲染下跑过（带低画质参数）。',
    issues: 'par 时间按机器人满分路线定的，可能偏紧；第 4 关第二个风口落地判定偏宽松；深渊底部偏褐色不够黑；1440 下 HUD 偏小。'
  },
  '06': {
    play: '06-hairpin-drift/play.html',
    progress: { proto: 'done', round: 'done', viewport: 'doing', audio: 'todo', device: 'todo' },
    blurb: 'Hold to drift through autumn mountain hairpins, drag to tighten your line, and release on the exit for a blue-spark boost. The longer the drift, the bigger the boost.',
    done: '松手自动沿路跑，按住漂移、拖动调内外线，漂得越久蓄力越高（蓝/橙/金三档），出弯松手加速，弯中松手会撞墙；5 关：教学 → S 弯换向连成大加速 → 落叶堆蓄力翻倍但外推 → 浓雾看箭头提前漂 → 下坡靠漂移降速；过关卡有漂移轨迹图和漂移占比，终局列 5 关时间和星级；超时 TIME\'S UP 加 Retry。轮胎烟、刹车痕、火花、扬起落叶都有；质感图阶段的 4 处意见都已改。',
    tested: '390×844 用真实按住和拖动打通 5 关（全 3 星），第 2 关真用了换向，Play Again、故意撞墙到超时、Retry 都干净，节点数不增长，零报错；400×580 打了失败、Retry 和第 1 关；1440 只截到漂移画面，没跑完一关。我复核了落叶关漂移和终局两张截图。',
    untested: '声音未试听；真机手感和帧率未测；1440 没跑完一关；烟雾在 60fps 下的密度没看到。',
    issues: '转向是辅助的，拖动只在漂移时起作用；换向只在第 2 关能用；雾不算浓；第 3 关两条直道间有一块生硬的土台；竖屏下车稍大（20–25%）。'
  },
  '09': {
    play: '09-ice-lake-rally/play.html',
    progress: { proto: 'done', round: 'done', viewport: 'done', audio: 'todo', device: 'todo' },
    blurb: 'Race a studded rally hatch across a frozen lake: hold and drag to steer, slide through every gate, and pick the fast slippery ice or the grippy slow snow to beat the clock.',
    done: '按住油门、左右拖转向，冰面会侧滑、雪道抓地但限速；撞雪堆会压扁溅雪；5 关：冰线 vs 雪道 → 9 门 S 线 → 薄冰捷径（慢了会落水）vs 雪地绕行 → 暴风雪跟亮灯门杆加侧风 → 组合；漏门或超时失败；每关卡片有冰面行车轨迹图，终局 ICE CHAMPION 显示 5 张轨迹图。车尾、天空、雪堆按质感图意见改过。',
    tested: '390×844 用真实触摸从故意漏门失败、Retry 打通 5 关到终局、Play Again，零报错；400×580 和 1440 都跑了首次操作、失败、Retry、第 1 关通关。我复核了新的追尾图和终局两张截图。',
    untested: '声音未试听；真机转向手感和帧率未测；最后一次只删测试变量的构建没重跑。',
    issues: '冰面抓地比质感图阶段调高了（原参数 S 线过不去）；薄冰高速下基本不裂，老手会一直走捷径；追尾视角后窗仍偏平；星级按机器人用时估的。'
  }
};
