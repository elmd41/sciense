export type RewardType = 'ammo' | 'shield' | 'overdrive'

export interface KnowledgeChoice {
  id: string
  label: string
  tag?: string
}

export interface KnowledgeWave {
  id: string
  topic: string
  prompt: string
  correctId: string
  reward: RewardType
  rewardValue: number
  supplement: string
  explanation: string
  choices: KnowledgeChoice[]
  stageTag?: string
  priority?: number
}

export interface BossStage {
  id: string
  bossName: string
  bossTitle: string
  accent: string
  maxHp: number
  intro: string
  openingTaunts: string[]
  desperationTaunts: string[]
  desperationThreshold?: number
  waves: KnowledgeWave[]
}

export const bossStages: BossStage[] = [
  {
    id: 'gear-sentinel',
    bossName: '猎隼',
    bossTitle: '高速截击机',
    accent: '#61f3ff',
    maxHp: 150,
    intro: '猎隼已经切入封锁轨道，先拆掉它的锁定火力。',
    openingTaunts: [
      '馆藏机体，也想追上我？先别被我甩出航道。',
      '想拦我？先抓稳你的机翼，别连尾焰都看不清。',
      '这片航道归速度说了算。追得上我，再谈胜负。',
    ],
    desperationTaunts: [
      '可恶……那就全功率锁死你，谁都别想撤退！',
      '你把我逼到这一步了？很好，整片空域一起封死！',
      '还敢贴上来？那就吃满锁定，看看谁先失速！',
    ],
    waves: [
      {
        id: 'saturn-ring',
        topic: '星环识别',
        prompt: '哪颗星球拥有最醒目的行星环？',
        correctId: 'saturn',
        reward: 'ammo',
        rewardValue: 22,
        supplement: '答对。土星的行星环最醒目，主炮弹仓已经补满。',
        explanation: '火星和金星都很亮，但真正拥有巨大可见行星环的是土星。',
        choices: [
          { id: 'saturn', label: '土星', tag: '弹药+' },
          { id: 'mars', label: '火星', tag: '干扰' },
          { id: 'venus', label: '金星', tag: '干扰' },
        ],
      },
      {
        id: 'light-wave',
        topic: '光波传播',
        prompt: '光在真空中传播主要依靠什么？',
        correctId: 'electromagnetic',
        reward: 'overdrive',
        rewardValue: 4400,
        supplement: '答对。光本身就是电磁波，光波炮进入过载状态。',
        explanation: '光不依赖空气和水蒸气，在真空里也能稳定传播。',
        choices: [
          { id: 'electromagnetic', label: '电磁波', tag: '过载' },
          { id: 'air', label: '空气振动', tag: '卡壳' },
          { id: 'steam', label: '水蒸气', tag: '卡壳' },
        ],
      },
      {
        id: 'solar-panel',
        topic: '太阳能板',
        prompt: '空间站太阳能板最需要哪种资源？',
        correctId: 'sunlight',
        reward: 'shield',
        rewardValue: 1,
        supplement: '答对。太阳能板依靠阳光发电，护盾补给已经到位。',
        explanation: '太阳能板直接把光能变成电能，不依赖土壤和氧气。',
        choices: [
          { id: 'sunlight', label: '阳光', tag: '护盾+' },
          { id: 'soil', label: '土壤', tag: '掉盾' },
          { id: 'oxygen', label: '氧气', tag: '掉盾' },
        ],
      },
    ],
  },
  {
    id: 'forge-lord',
    bossName: '重锤',
    bossTitle: '熔炉压制舰',
    accent: '#ffc16b',
    maxHp: 260,
    intro: '重锤正在展开高热压制，抓住安全列线再反打。',
    openingTaunts: [
      '这条航道归我压制，你那点机动撑不了多久。',
      '别在我面前晃来晃去，熔炉火线会把你烤成残骸。',
      '安全列线？那是给强者走的，你最好别站错。',
    ],
    desperationTaunts: [
      '还敢逼近？很好，我现在就把安全线全部碾碎。',
      '够了，我不装了。这一轮开始，整片航道一起塌下来！',
      '以为躲得开？我把所有退路都压成铁板！',
    ],
    waves: [
      {
        id: 'ceramic-heat',
        topic: '耐热材料',
        prompt: '哪类材料通常更耐高温？',
        correctId: 'ceramic',
        reward: 'shield',
        rewardValue: 1,
        supplement: '答对。陶瓷耐高温能力强，护盾层被重新加固。',
        explanation: '塑料和泡沫更容易软化或燃烧，陶瓷更适合高温环境。',
        choices: [
          { id: 'ceramic', label: '陶瓷', tag: '护盾+' },
          { id: 'foam', label: '泡沫', tag: '掉盾' },
          { id: 'plastic', label: '塑料', tag: '掉盾' },
        ],
      },
      {
        id: 'copper-current',
        topic: '导电能力',
        prompt: '哪种材料常被用来导电？',
        correctId: 'copper',
        reward: 'ammo',
        rewardValue: 24,
        supplement: '答对。铜导电性能优良，武器回路已经充能。',
        explanation: '橡胶和玻璃更偏绝缘材料，铜才是常见导体。',
        choices: [
          { id: 'copper', label: '铜', tag: '弹药+' },
          { id: 'rubber', label: '橡胶', tag: '卡壳' },
          { id: 'glass', label: '玻璃', tag: '卡壳' },
        ],
      },
      {
        id: 'maglev',
        topic: '磁悬浮',
        prompt: '磁悬浮列车主要依靠什么原理？',
        correctId: 'magnetic',
        reward: 'overdrive',
        rewardValue: 4600,
        supplement: '答对。磁力平衡让车体悬浮，光波炮过载延长。',
        explanation: '磁悬浮不是靠风力或水压托举，关键是磁场作用。',
        choices: [
          { id: 'magnetic', label: '磁力平衡', tag: '过载' },
          { id: 'wind', label: '风力托举', tag: '干扰' },
          { id: 'water', label: '水压支撑', tag: '干扰' },
        ],
      },
    ],
  },
  {
    id: 'terminal-titan',
    bossName: '中枢',
    bossTitle: '终端控制体',
    accent: '#9bfec9',
    maxHp: 420,
    intro: '中枢已经接管战场网络，最后三轮知识补给会决定胜负。',
    openingTaunts: [
      '战场已接入终端控制。你的闪避，我会逐帧计算。',
      '终端接管完成。你接下来每一步，都在我的推演里。',
      '别急着自信，我已经把你的行动轨迹写进模型了。',
    ],
    desperationTaunts: [
      '容错结束。中枢切入终局协议，清场开始。',
      '推演到此为止，接下来由终局协议直接执行。',
      '很好，样本足够了。现在开始，用你的轨迹完成清场。',
    ],
    waves: [
      {
        id: 'sensor',
        topic: '机器人感知',
        prompt: '机器人感知环境最常用什么装置？',
        correctId: 'sensor',
        reward: 'ammo',
        rewardValue: 28,
        supplement: '答对。机器人依靠传感器感知环境，火力模块同步增强。',
        explanation: '树叶和羽毛不是标准感知装置，传感器才是机器人眼睛。',
        choices: [
          { id: 'sensor', label: '传感器', tag: '弹药+' },
          { id: 'leaf', label: '树叶', tag: '干扰' },
          { id: 'feather', label: '羽毛', tag: '干扰' },
        ],
      },
      {
        id: 'beidou',
        topic: '卫星定位',
        prompt: '卫星定位主要依靠什么信息？',
        correctId: 'signal',
        reward: 'shield',
        rewardValue: 1,
        supplement: '答对。接收多颗卫星信号才能定位，护盾航迹已修复。',
        explanation: '定位不是看影子或云层颜色，而是计算卫星信号差异。',
        choices: [
          { id: 'signal', label: '卫星信号', tag: '护盾+' },
          { id: 'shadow', label: '地面影子', tag: '掉盾' },
          { id: 'cloud', label: '云层颜色', tag: '掉盾' },
        ],
      },
      {
        id: 'ai-learning',
        topic: 'AI 学习',
        prompt: 'AI 学习能力提升最依赖什么？',
        correctId: 'data',
        reward: 'overdrive',
        rewardValue: 5200,
        supplement: '答对。AI 依赖大量数据样本训练，终极光波已经满载。',
        explanation: 'AI 不是靠魔法指令和随机猜测成长，核心是高质量数据。',
        choices: [
          { id: 'data', label: '数据样本', tag: '过载' },
          { id: 'magic', label: '魔法指令', tag: '失真' },
          { id: 'guess', label: '随机猜测', tag: '失真' },
        ],
      },
    ],
  },
]

