'use strict';
/* 园区的登记处。加一个设施、改名字和说明，都只改这个文件。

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
const STAGES = { raw: '原素材', process: '过程', work: '作品' };
const KINDS = { image: '图', video: '影片', audio: '声音', file: '文件' };
const FACILITIES = [
  { id: 'haunted-house', name: '鬼屋', place: 'Quinn 的个人网站', kind: 'door', url: 'https://quinnmeleon.github.io/zh/', look: 'house', wide: [216, 0], tall: [-48, 0] },
  { id: 'gesture-fossil', name: '动作化石', place: '过山车', kind: 'ride', url: '../gesture-fossil/', look: 'fossil', wide: [-134, 0], tall: [4, 214],
    eats: ['video'], spits: '压过的影片、拓印、切面、石头的图', mark: '化石', own: '#any, #try-strata, #cam, #buried',
    steps: [['#press', '压成石头'], ['#open-replay', '打开化石成片'], ['#replay summary', '翻开叠层设置'], ['#replay-ink', '勾上叠加线描'], ['#replay-export', '导出平面影片']],
    dares: ['只留动的那部分，别的都不要。', '叠法改成淡出，残影留长一点。', '把影像关掉，只剩线描。'] },
  { id: 'time-mold', name: '时间霉菌', place: '菌子洞', kind: 'ride', url: '../time-mold/', look: 'mold', wide: [-180, 94], tall: [0, 306],
    eats: ['video', 'image'], spits: '长了霉的图、只有霉的透明图、录像', mark: '霉', own: '#clips button, #cam',
    steps: [['#c', '在画面上点几处，种霉'], ['', '等它长开'], ['#save', '存图，或者录像']],
    dares: ['只种一处，种在最暗的地方，等它自己长满。', '用切的，把长好的霉切成两半再存。', '不许种在主角身上，只能种旁边。'] },
  { id: 'other-senses', name: '异种感官相机', place: '眼睛丛', kind: 'ride', url: '../other-senses/', look: 'senses', wide: [-234, 0], tall: [58, 0],
    eats: ['video'], spits: '照片、录像', mark: '异感', own: '#demo, #cam, #collection',
    steps: [['#senses', '点一种感官，再叠一种'], ['#shot', '拍照，或者点录影'], ['#save', '存图']],
    dares: ['挑名字最看不懂的那种感官。', '两种叠着用，拍它最不像原来的那一刻。'] },
  { id: 'breath-brush', name: '呼吸画笔', place: '两片肺', kind: 'ride', url: '../breath-brush/', look: 'breath', wide: [108, 0], tall: [-46, 430],
    eats: ['image', 'audio'], input: { image: '#file', audio: '#tune-file' }, spits: '线描、画的过程', mark: '吹',
    steps: [['#mic', '出声、放歌，或按住空格，它就画'], ['#save', '点存'], ['#png', '存图，或存视频']],
    dares: ['闭着眼画二十秒，睁眼就存。', '把底图拿走，只留线。'] },
  { id: 'living-brush', name: '活体画笔', place: '一团刺', kind: 'ride', url: '../living-brush/', look: 'brush', wide: [230, 94], tall: [48, 430],
    eats: ['image'], spits: '长过的画、过程视频', mark: '长', own: '#mix, #lib button',
    steps: [['[data-pen="4"]', '选一支笔，在画上拖'], ['#save', '等它长一会儿，存图']],
    dares: ['让它烂到认不出来再存。', '只在边上长，中间不许碰。'] },
  { id: 'micro-archaeology', name: '微观考古', place: '菊石', kind: 'ride', url: '../micro-archaeology/', look: 'shell', wide: [136, 94], tall: [-46, 512],
    eats: ['image'], spits: '从图里长出来的东西', mark: '挖',
    steps: [['#circle', '圈一小块，看里面长出什么'], ['#keep', '放进世界'], ['#photo', '存成一张图']],
    dares: ['圈你觉得最没东西的那一块。', '圈三块，只留最丑的那只。'] },
  { id: 'unruly-matter', name: '无法驯服的材料', place: '一坨泥', kind: 'ride', url: '../unruly-matter/', look: 'clay', wide: [136, 180], tall: [48, 512],
    eats: ['image'], spits: '揉坏了的图', mark: '揉',
    steps: [['#as', '选它变成哪种材料'], ['#c', '揉它、扯它'], ['#save', '点存图']],
    dares: ['从一个角开始扯，扯到对角。', '揉到只剩颜色。'] },
  { id: 'twin', name: '双头虫', place: '吃两份，吐一份', kind: 'home', look: 'twin', wide: [0, 180], tall: [0, 592],
    eats: ['image', 'video'], spits: '两份搅成的一张图或一段影片', mark: '搅' },
  { id: 'life-world', name: '人工生命世界', place: '罐子', kind: 'door', url: 'https://quinnmeleon.github.io/life/', look: 'jar', wide: [230, 180], tall: [-46, 676] },
  { id: 'lot', name: '空地', place: '留给以后的设施', kind: 'home', look: 'lot', wide: [-228, 180], tall: [48, 676] },
  { id: 'notes', name: '未完待续', place: '园区日志', kind: 'home', look: 'note', wide: [-134, 180], tall: [0, 750] }
];
const WORM = { name: '桌面上的虫', url: '../worm/' };
// 未完待续里的园区日志，新的写在最上面。只写真的做了的事。
const DIARY = [
  ['2026-12-30', '松了一口气', '洞顶都抬高了，不再顶着头。吃影片的住左边，吃图的住右边，两样都吃的双头虫在底下，中间通了小火车，还挂了彩旗，远处立起一座摩天轮。日志和空地单独待在左下角。颜色换成旧旧的绿、紫、粉。'],
  ['2026-12-30', '重新做了一座', '园区切开给人看：上面是地，下面是洞，中间是素材池。每个工具变成一只怪东西，拿着素材走近，吃得下的会张嘴。工具都直接用原来那一份，改了工具，这里跟着变。'],
  ['2026-12-30', '接通的路线', '影片 → 动作化石 → 平面影片 → 时间霉菌 → 图 → 呼吸画笔。活体画笔、微观考古、无法驯服的材料、异种感官相机也能收发了。'],
  ['2026-12-30', '多了双头虫', '同一份素材喂过两处以后，把两个结果给它，搅成第三样东西。'],
  ['2026-12-29', '第一版', '一张夜里的地图，三个库，四个工具能收发素材。']
];
const NEXT = ['人工生命世界还是一扇门，它长出来的生物进不了素材池。', '双头虫现在只吃图和影片，不吃声音。', '换设备要自己把整池带过去，还不会自动同步。'];
