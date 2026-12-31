'use strict';
/* 园区的登记处。加一个设施、改名字和说明，都只改这个文件。

   所有给人看的字都写成 T('中文', 'English')，见 lang.js。

   id      唯一编号，不要改（旧记录靠它找回来）
   name    名字              place  它在园区里是什么
   kind    ride = 在园区里打开，能收发素材；door = 一扇门，直接走过去；home = 园区自己的（双头虫、空地、本子）
   url     网页地址。和园区在同一个网站（quinnmeleon.github.io）才能收发素材
   eats    吃什么：image / video / audio        spits  吐什么：一句话
   input   {类型: 选择器}，这个工具里放文件的那个 <input type=file>。不写就用页面上第一个
   own     工具里自带示例、摄像头按钮的选择器。点了它们，来源会记成“设施里自己取的”
   steps   几步玩法：[要点的按钮, 说法]。带选择器的那步，按钮会亮一圈
   mark    结果名字后面加的一个字            dares  飞虫会出的题
   look    用哪只怪东西（creatures.js）      wide / tall  电脑上、手机上站在哪（像素，y=0 是地面，往下为正）
   吐出来的东西不用登记：工具里任何一次“下载”都会被园区接住。 */
const STAGES = { raw: T('原素材', 'Raw'), process: T('过程', 'In progress'), work: T('作品', 'Finished') };
const KINDS = { image: T('图', 'images'), video: T('影片', 'videos'), audio: T('声音', 'sound'), file: T('文件', 'files') };
const FACILITIES = [
  { id: 'haunted-house', name: T('鬼屋', 'Haunted House'), place: T('Quinn 的个人网站', 'Quinn\'s website'), kind: 'door', url: LANG === 'en' ? 'https://quinnmeleon.github.io/' : 'https://quinnmeleon.github.io/zh/', look: 'house', wide: [216, 0], tall: [-48, 0] },
  { id: 'gesture-fossil', name: T('动作化石', 'Gesture Fossil'), place: T('过山车', 'roller coaster'), kind: 'ride', url: '../gesture-fossil/', look: 'fossil', wide: [-134, 0], tall: [4, 214],
    eats: ['video'], spits: T('活过来的影片、压平的影片、石头的图、整段影片压成的一张图', 'living films, flat films, pictures of the stone, a whole film pressed into one image'), mark: T('化石', 'fossil'), own: '#any, #try-strata, #cam, #buried',
    steps: [['#press', T('压成石头', 'Press it into stone')], ['#c', T('按住拖动，挖开它', 'Hold and drag to dig in')], ['#alive', T('让它活起来', 'Bring it to life')], ['#save', T('点存', 'Press save')], ['[data-out="live"]', T('挑「活着的样子」，会吐影片', 'Pick “Awake” to get a video')]],
    dares: [T('只留动的那部分，别的都不要。', 'Keep only what moves. Drop the rest.'), T('只挖一个洞，一直挖到最早那一刻。', 'Dig one hole, all the way down to the first moment.'), T('斜着切开，再让它活起来。', 'Cut it on a slope, then wake it up.'), T('不要石头，把整段压成一张图。', 'Skip the stone. Press the whole film into one image.')] },
  { id: 'time-mold', name: T('时间霉菌', 'Time Mold'), place: T('菌子洞', 'mushroom cave'), kind: 'ride', url: '../time-mold/', look: 'mold', wide: [-180, 94], tall: [0, 306],
    eats: ['video', 'image'], spits: T('长了霉的图、只有霉的透明图、录像', 'mouldy pictures, mould on its own, recordings'), mark: T('霉', 'mold'), own: '#clips button, #cam',
    steps: [['#c', T('在画面上点几处，种霉', 'Tap a few spots to plant mould')], ['', T('等它长开', 'Let it spread')], ['#save', T('存图，或者录像', 'Save an image, or record')]],
    dares: [T('只种一处，种在最暗的地方，等它自己长满。', 'Plant one spot, the darkest one, and wait until it takes over.'), T('用切的，把长好的霉切成两半再存。', 'Use the cutter. Slice the grown mould in half, then save.'), T('不许种在主角身上，只能种旁边。', 'Never on the main subject. Only beside it.')] },
  { id: 'other-senses', name: T('异种感官相机', 'Other Senses'), place: T('眼睛丛', 'thicket of eyes'), kind: 'ride', url: '../other-senses/', look: 'senses', wide: [-234, 0], tall: [58, 0],
    eats: ['video', 'image'], spits: T('照片、录像', 'photos, recordings'), mark: T('异感', 'sensed'), own: '#demo, #cam, #collection',
    steps: [['#senses', T('点一种它，再叠一层', 'Pick a creature, then stack another')], ['#shot', T('拍照，或者点录影', 'Take a photo, or record')], ['#save', T('存图', 'Save the image')]],
    dares: [T('挑名字最看不懂的那种感官。', 'Pick the sense whose name makes the least sense.'), T('两种叠着用，拍它最不像原来的那一刻。', 'Stack two, and catch the moment it looks least like itself.')] },
  { id: 'breath-brush', name: T('呼吸画笔', 'Breath Brush'), place: T('两片肺', 'a pair of lungs'), kind: 'ride', url: '../breath-brush/', look: 'breath', wide: [108, 0], tall: [-46, 430],
    eats: ['image', 'audio', 'video'], input: { image: '#file', audio: '#tune-file', video: '#live-file' }, spits: T('线描、画的过程、一笔画完的声音、边放边画的录像', 'line drawings, the drawing as it happens, a sound in one stroke, films with lines growing on them'), mark: T('吹', 'breath'),
    steps: [['#mic', T('选一种声音，或按住空格，它就画', 'Pick a sound, or hold space, and it draws')], ['#save', T('点存图，或旁边的存视频', 'Press Save image, or Save video next to it')], ['#png', T('存这张图', 'Save this image')]],
    dares: [T('闭着眼画二十秒，睁眼就存。', 'Draw for twenty seconds with your eyes shut. Save as you open them.'), T('把底图拿走，只留线。', 'Take the picture away. Leave the lines.'), T('放一段有水声的录像，让水自己画。', 'Put in a film with the sound of water. Let the water draw.')] },
  { id: 'living-brush', name: T('活体画笔', 'Living Brush'), place: T('一团刺', 'ball of spines'), kind: 'ride', url: '../living-brush/', look: 'brush', wide: [230, 94], tall: [48, 430],
    eats: ['image'], spits: T('长过的画、过程视频', 'overgrown drawings, videos of the growing'), mark: T('长', 'grown'), own: '#mix, #lib button',
    steps: [['[data-pen="4"]', T('选一支笔，在画上拖', 'Pick a brush and drag across the picture')], ['#save', T('等它长一会儿，存图', 'Let it grow a while, then save')]],
    dares: [T('让它烂到认不出来再存。', 'Let it rot past recognition, then save.'), T('只在边上长，中间不许碰。', 'Only grow on the edges. The middle is off limits.')] },
  { id: 'micro-archaeology', name: T('微观考古', 'Micro-Archaeology'), place: T('菊石', 'ammonite'), kind: 'ride', url: '../micro-archaeology/', look: 'shell', wide: [136, 94], tall: [-46, 512],
    eats: ['image'], spits: T('从图里长出来的东西', 'whatever grows out of the picture'), mark: T('挖', 'dug'),
    steps: [['#circle', T('圈一小块，看里面长出什么', 'Circle a small patch and see what grows')], ['#keep', T('放进世界', 'Put it in the world')], ['#photo', T('存成一张图', 'Save it as an image')]],
    dares: [T('圈你觉得最没东西的那一块。', 'Circle the patch where you think there is nothing.'), T('圈三块，只留最丑的那只。', 'Circle three. Keep only the ugliest.')] },
  { id: 'unruly-matter', name: T('无法驯服的材料', 'Unruly Matter'), place: T('一坨泥', 'lump of clay'), kind: 'ride', url: '../unruly-matter/', look: 'clay', wide: [136, 180], tall: [48, 512],
    eats: ['image'], spits: T('揉坏了的图', 'a picture kneaded out of shape'), mark: T('揉', 'kneaded'),
    steps: [['#as', T('选它变成哪种材料', 'Choose what it turns into')], ['#c', T('揉它、扯它', 'Knead it, tear it')], ['#save', T('点存图', 'Press save image')]],
    dares: [T('从一个角开始扯，扯到对角。', 'Start tearing at one corner and don’t stop till the opposite one.'), T('揉到只剩颜色。', 'Knead until only colour is left.')] },
  { id: 'rule-dice', name: T('规则骰子', 'Rule Dice'), place: T('一颗长眼睛的骰子', 'a die with eyes'), kind: 'ride', url: '../rule-dice/', look: 'dice', wide: [136, 278], tall: [0, 596],
    eats: ['image'], spits: T('照规则走到后来的图、一路的样子、变化的影片', 'where the rule took it, every stage in a row, videos of the change'), mark: T('掷', 'rolled'),
    steps: [['#dice', T('掷一条规则，或者自己挑', 'Roll a rule, or choose your own')], ['[data-to="again"]', T('换一种玩法，画会跟过去', 'Try the other way to play. The picture comes along')], ['#save', T('点存', 'Press save')]],
    dares: [T('掷到什么就是什么，不许改。', 'Whatever you roll, you keep.'), T('只让 1% 的颜色去搬，看先认不出的是哪里。', 'Let only 1% of the colour move. See what goes first.'), T('只用一个动作，做满五百一十二遍。', 'One action only, all five hundred and twelve times.')] },
  { id: 'twin', name: T('双头虫', 'Two-headed Worm'), place: T('吃两份，吐一份', 'eats two, spits one'), kind: 'home', look: 'twin', wide: [0, 180], tall: [0, 674],
    eats: ['image', 'video'], spits: T('两份搅成的一张图或一段影片', 'an image or video churned from two'), mark: T('搅', 'churned') },
  { id: 'life-world', name: T('人工生命世界', 'Artificial Life'), place: T('罐子', 'a jar'), kind: 'door', url: inLang('https://quinnmeleon.github.io/life/'), look: 'jar', wide: [230, 180], tall: [-46, 758] },
  { id: 'lot', name: T('空地', 'Empty Lot'), place: T('留给以后的设施', 'for rides to come'), kind: 'home', look: 'lot', wide: [-180, 278], tall: [48, 758] },
  { id: 'notes', name: T('未完待续', 'To be continued'), place: T('园区日志', 'park diary'), kind: 'home', look: 'note', wide: [-180, 180], tall: [0, 832] }
];
const WORM = { name: T('桌面上的虫', 'Desktop Worm'), url: inLang('../worm/') };
// 未完待续里的园区日志，新的写在最上面。只写真的做了的事。
const DIARY = [
  ['2026-12-31', T('肺边上多了一只眼睛', 'The lungs grew an eye'), T('呼吸画笔可以边录像边画了：开着相机，画面和声音一起录，声音推着线在景物上长。线可以描着边走，也可以直接画上去。录好的影片也能喂给它。', 'Breath Brush can now draw while filming. Picture and sound are recorded together, and the sound pushes lines across the scene. They can trace edges or wander freely. It eats finished films too.')],
  ['2026-12-31', T('来了一颗骰子', 'A die moved in'), T('新住进来一颗长眼睛的骰子，给一张画定一条规则，看它走到哪里：让一种颜色搬家，或者把同一个动作做上五百遍。动作化石多了「压成一张图」，把整段影片切成一张长条，或者叠成一张。呼吸画笔多了「一笔画完」，一段声音只画一条线。', 'A die with eyes has moved in. It gives a picture a rule and watches where it ends up: one colour moves house, or the same action is done five hundred times. Gesture Fossil can now press a whole film into one image, and Breath Brush can turn a sound into a single line.')],
  ['2026-12-30', T('松了一口气', 'Room to breathe'), T('洞顶都抬高了，不再顶着头。吃影片的住左边，吃图的住右边，两样都吃的双头虫在底下，中间通了小火车，还挂了彩旗，远处立起一座摩天轮。日志和空地单独待在左下角。颜色换成旧旧的绿、紫、粉。', 'Every cave got a higher ceiling. Video eaters live on the left, image eaters on the right, and the two-headed worm, who eats both, lives below. A little train runs between them, there is bunting, and a Ferris wheel in the distance. The diary and the empty lot keep to their own corner. The colours are now faded greens, purples and pinks. The park also speaks English.')],
  ['2026-12-30', T('重新做了一座', 'Built again'), T('园区切开给人看：上面是地，下面是洞，中间是素材池。每个工具变成一只怪东西，拿着素材走近，吃得下的会张嘴。工具都直接用原来那一份，改了工具，这里跟着变。', 'The park is cut open: ground on top, caves below, the pool in the middle. Each tool became a creature. Bring something close and the ones that can eat it open their mouths. The tools here are the originals, so when a tool changes, the park changes too.')],
  ['2026-12-30', T('接通的路线', 'Routes that connect'), T('影片 → 动作化石 → 平面影片 → 时间霉菌 → 图 → 呼吸画笔。活体画笔、微观考古、无法驯服的材料、异种感官相机也能收发了。', 'Video → Gesture Fossil → flat film → Time Mold → image → Breath Brush. Living Brush, Micro-Archaeology, Unruly Matter and Other Senses can take things in and give them back too.')],
  ['2026-12-30', T('多了双头虫', 'A two-headed worm moved in'), T('同一份素材喂过两处以后，把两个结果给它，搅成第三样东西。', 'Feed one thing to two places, then give it both results. It churns them into a third.')],
  ['2026-12-29', T('第一版', 'First version'), T('一张夜里的地图，三个库，四个工具能收发素材。', 'A map at night, three shelves, and four tools that could pass things along.')]
];
const NEXT = [T('人工生命世界还是一扇门，它长出来的生物进不了素材池。', 'Artificial Life is still only a door. What grows there cannot get into the pool.'), T('双头虫现在只吃图和影片，不吃声音。', 'The two-headed worm eats images and videos, but not sound yet.'), T('换设备要自己把整池带过去，还不会自动同步。', 'To change devices you carry the whole pool yourself. Nothing syncs on its own yet.')];
