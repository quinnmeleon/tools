// 目录里的工具，一行一个，排在前面的先出现。
// open：点开去哪里。放在这个库里的写文件夹名（后面带 /index.html），别处的写完整网址。
// en：英文名和英文说明。
// cover：封面图，放在 covers/ 里，横图最好。
const TOOLS = [
  { name: "怪东西游乐场", what: "带一样东西进来，喂给里面的怪东西，吐出来的还能接着喂下一只", en: ["Playground for Odd Things", "Bring something in and feed it to an odd creature. What it spits out can feed the next one."], open: "playground/index.html", cover: "covers/playground.png" },
  { name: "规则骰子", what: "给一张画掷一条规则，看它走到哪里：一种颜色搬家，或者同一个动作做上五百遍", en: ["Rule Dice", "Roll a rule for a picture and see where it ends up. One colour moves house, or one action repeats five hundred times."], open: "rule-dice/index.html", cover: "covers/rule-dice.jpg" },
  { name: "时间霉菌", what: "在视频、照片或摄像头画面上点一下，那里的时间就发霉，过去从里面长出来", en: ["Time Mold", "Click on a video, photo or camera view. Time goes mouldy there and the past grows out of it."], open: "time-mold/index.html", cover: "covers/time-mold.jpg" },
  { name: "动作化石", what: "把一段影片压成一块石头，往下挖是更早的画面，也能压成一张图", en: ["Gesture Fossil", "Press a film into a block of stone. Dig down and you reach earlier frames, or press it all into one image."], open: "gesture-fossil/index.html", cover: "covers/gesture-fossil.jpg" },
  { name: "呼吸画笔", what: "出声就画，哼得高线往上爬，放一张照片，线会沿着轮廓长，一段声音也能一笔画完，还能边录像边画", en: ["Breath Brush", "It draws whenever you make a sound. Hum higher and the line climbs. Add a photo and the lines follow its outlines. A whole sound can also become one stroke, or it can draw on a film as you shoot it."], open: "breath-brush/index.html", cover: "covers/breath-brush.jpg" },
  { name: "无法驯服的材料", what: "黏土记得旧形状，墨往上爬，锈会吃洞，泡里有眼睛", en: ["Unruly Matter", "Clay remembers its old shape, ink climbs, rust eats holes, and the foam has eyes."], open: "unruly-matter/index.html", cover: "covers/unruly-matter.jpg" },
  { name: "异种感官相机", what: "八种不是人的看法：里外颠倒、几千只各看各的眼、只看得见走了的", en: ["Other Senses", "Eight ways of seeing that aren’t human: a world turned inside out, thousands of eyes out of step, one that only sees what has left."], open: "other-senses/index.html", cover: "covers/other-senses.jpg" },
  { name: "微观考古", what: "圈照片的一块，从它的纹理里长出虫、贝壳和遗迹", en: ["Micro-Archaeology", "Circle a piece of a photo. Insects, shells and relics grow out of its texture."], open: "micro-archaeology/index.html", cover: "covers/micro-archaeology.jpg" },
  { name: "活体画笔", what: "放你自己的画进去，给它长刺，看它分裂、腐烂", en: ["Living Brush", "Put in a drawing of your own, give it spines, watch it divide and rot."], open: "living-brush/index.html", cover: "covers/living-brush.jpg" },
  { name: "人工生命世界", what: "改环境和规则，看生物一代代变样", en: ["Artificial Life", "Change the environment and the rules, and watch creatures evolve over generations."], open: "https://quinnmeleon.github.io/life/", cover: "covers/life.jpg" },
  { name: "桌面上的虫", what: "拖它、点它，双击进它肚子里的世界", en: ["Desktop Bug", "Drag it, click it, double-click to enter the world in its belly."], open: "worm/index.html", cover: "covers/worm.jpg" },
];
