# 游戏音效文件说明

## ✅ 已下载音效列表

| 文件名 | 用途 | 大小 | 来源 |
|--------|------|------|------|
| `wingman-beam.mp3` | 激光僚机射击 | 120 KB | Poppop.ai - Sci-Fi explosion |
| `boss-defeat.mp3` | Boss被击败 | 159 KB | Poppop.ai - large explosion |
| `correct.mp3` | 答题正确 | 159 KB | Poppop.ai - boom explosion |
| `wrong.mp3` | 答题错误 | 80 KB | Poppop.ai - single explosion |
| `missile-launch.mp3` | 导弹发射 | 277 KB | SoundJay.com - Explosion 01 |
| `enemy-explode.mp3` | 敌人爆炸 | 80 KB | Poppop.ai - cartoon explosion |

## ⏳ 待下载

### 背景音乐 (bgm.mp3)
**状态**: 未选择

**推荐候选**（需要手动从Pixabay下载）:
1. [Retro Arcade Game Music](https://pixabay.com/music/upbeat-retro-arcade-game-music-509489/) - 复古街机风格
2. [Upbeat RPG Battle](https://pixabay.com/music/video-games-upbeat-rpg-battle-460971/) - 激昂战斗风格
3. [Fun Game - Upbeat Happy](https://pixabay.com/music/upbeat-fun-game-upbeat-happy-video-game-music-249646/) - 欢快风格
4. [8bit Video Game Music](https://pixabay.com/music/video-games-8bit-video-game-music-289970/) - 8位像素风格

**下载步骤**:
1. 点击上述链接进入Pixabay
2. 点击绿色"Download"按钮
3. 选择MP3格式下载
4. 重命名为 `bgm.mp3`
5. 放入此目录

## 📦 Electron打包说明

音效文件会自动包含在Electron打包中：

**打包流程**:
```
public/sounds/*.mp3
    ↓ Vite构建
dist/sounds/*.mp3
    ↓ Electron打包
resources/app.asar/dist/sounds/*.mp3
    ↓ 运行时访问
http://127.0.0.1:8787/sounds/*.mp3
```

**关键配置**:
- ✅ `package.json` 的 `files` 包含 `dist/**/*`
- ✅ 音频文件在 `public/sounds/` 目录
- ✅ Vite自动复制 `public` 到 `dist`
- ✅ Electron打包包含所有音效

## 🔧 音频技术规格

### 短音效 (AudioBuffer)
- **文件**: `wingman-beam`, `boss-defeat`, `correct`, `wrong`, `missile-launch`, `enemy-explode`
- **加载方式**: Web Audio API (AudioBuffer)
- **特点**: 零延迟播放，预加载到内存
- **并发限制**: 最小50ms间隔，防止音频堆叠

### 背景音乐 (HTML5 Audio)
- **文件**: `bgm.mp3`
- **加载方式**: HTML5 Audio元素
- **特点**: 流式播放，节省内存
- **控制**: 循环播放，独立音量控制

## 🎵 音量控制

游戏提供双音量控制系统：
- **BGM音量**: 0.0 - 1.0 (默认0.5)
- **SFX音量**: 0.0 - 1.0 (默认0.7)
- **对数缩放**: `gain = volume * volume`

## 📜 许可证信息

### Poppop.ai 音效 (5个)
- **文件**: `wingman-beam.mp3`, `boss-defeat.mp3`, `correct.mp3`, `wrong.mp3`, `enemy-explode.mp3`
- **许可**: 免费使用，无需署名
- **用途**: 个人和商业项目

### SoundJay.com 音效 (1个)
- **文件**: `missile-launch.mp3`
- **许可**: 允许免费使用，禁止转售
- **条款**: https://www.soundjay.com/tos.html

### Orange Free Sounds 音效 (未使用)
- **文件**: N/A
- **许可**: CC BY-NC 4.0 (非商业用途)

### Pixabay 音乐 (待下载)
- **文件**: `bgm.mp3` (待定)
- **许可**: Pixabay License
- **条款**: 免费用于个人和商业项目

---

**更新时间**: 2026-04-01  
**下载状态**: 6/7 完成 (缺少背景音乐)  
**准备打包**: ✅ 可以进行Electron打包测试