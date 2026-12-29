// A local ride names a folder under rides/. A link opens a separate site.
const PARK = {
  version: '0.1.0',
  stages: { raw: '原素材库', process: '过程库', work: '最终作品库' },
  facilities: [
    {
      id: 'haunted-house', name: '鬼屋', subtitle: '个人网站', tone: 'lavender',
      x: 50, y: 32, url: 'https://quinnmeleon.github.io/'
    },
    {
      id: 'gesture-fossil', name: '动作化石', subtitle: '过山车', tone: 'rose',
      x: 24, y: 46, accepts: ['video'],
      hint: '先「压成石头」，再打开「化石成片」。在这里可以导出改过的平面影片。'
    },
    {
      id: 'life-world', name: '人工生命世界', subtitle: '野地', tone: 'mint',
      x: 78, y: 45, url: 'https://quinnmeleon.github.io/life/'
    },
    {
      id: 'time-mold', name: '时间霉菌', subtitle: '蘑菇花圃', tone: 'apricot',
      x: 25, y: 69, accepts: ['video', 'image'],
      hint: '在画面上种几处霉，等它长开。可以存图，也可以录一段变化。'
    },
    {
      id: 'other-senses', name: '异种感官相机', subtitle: '复眼观景台', tone: 'mint',
      x: 77, y: 65, accepts: ['video'],
      hint: '点一种感官试试，再加第二种。拍照或录影后按「存」，结果会出现于下方。'
    },
    {
      id: 'breath-brush', name: '呼吸画笔', subtitle: '风画亭', tone: 'lavender',
      x: 90, y: 75, accepts: ['image', 'audio'],
      hint: '在画布按住片刻再拖，线会聚过来。也可以按空格吹气，或用自己的音频引导线条。'
    }
  ],
  satellites: [
    { name: '活体画笔', url: 'https://quinnmeleon.github.io/tools/living-brush/' },
    { name: '微观考古', url: 'https://quinnmeleon.github.io/tools/micro-archaeology/' },
    { name: '失控材料', url: 'https://quinnmeleon.github.io/tools/unruly-matter/' },
    { name: '虫子', url: 'https://quinnmeleon.github.io/tools/worm/' }
  ],
  history: [
    { date: '2026-12-29', title: '游乐场搬进工具目录', text: '园区通过 GitHub Pages 开放。试玩用的像素小灯在浏览器里画出来，再带去化石和霉菌。' },
    { date: '2026-12-29', title: '画出园区，搭起素材池', text: '三座素材库共用同一个池子。四个设施能把结果交回池里。鬼屋通往个人网站，野地通往人工生命世界。' },
    { date: '2026-12-29', title: '第一条游玩路线', text: '把一段影片压成化石，导回平面影片，再送进蘑菇花圃，让原来的时间在局部重新生长。' }
  ]
};
