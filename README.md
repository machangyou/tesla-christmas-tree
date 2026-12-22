# 圣诞奇境 · Christmas Wonderland

免费的 3D 互动圣诞树网页，专为特斯拉车机浏览器准备。打开即进入圣诞树场景，**没有 5 分钟倒计时、没有登录、没有付费墙**。

可部署到 GitHub Pages，方便在车上打开：

`https://machangyou.github.io/tesla-christmas-tree/`

## 功能

- 居中缓慢旋转的 3D 圣诞树：松枝层次、飘雪、星空、树顶星光、灯串、金属彩球、锥形挂饰、丝带礼盒
- 树体三种形态：`实体树` / `方块树` / `纯粒子`
- 礼盒三种模式：`贴树` / `常驻` / `仅爆散`
- 六套配色：`暖金` / `赛博` / `极光` / `糖果` / `幻彩` / `璀璨`
- 六种背景 + 本机上传图片：`默认` / `深空` / `极光` / `暖夜` / `雪夜` / `酒红`
- 互动形态：`聚合` / `爆散` / `照片` / `比心`
- 内置节日样片相册，也可上传本机照片做成拍立得
- Web Audio 合成圣诞旋律（铃儿响叮当 / 平安夜），无需外部音频文件
- 祝福语、玩法指南、隐藏界面、全屏
- 拖动旋转、双指缩放
- 可选摄像头手控：握拳聚合、张掌爆散、比心/剪刀手进入比心、手掌移动旋转。车机没有摄像头时会提示失败，屏幕按钮仍可完成全部操作

## 本地运行

```bash
npm install
npm run dev
```

浏览器打开提示的本地地址即可。生产构建：

```bash
npm run build
npm run preview
```

## 部署到 GitHub Pages

1. 把本仓库推送到 `https://github.com/machangyou/tesla-christmas-tree`
2. 打开仓库 **Settings → Pages**
3. Source 选择 **GitHub Actions**
4. 合并到 `main` 后，工作流 `.github/workflows/deploy.yml` 会自动构建并发布

`vite.config.ts` 已设置 `base: './'`，适配项目页路径。

## 车机使用建议

1. 车辆挂入 **P 档** 后再打开中控浏览器
2. 输入上方 GitHub Pages 地址，或你自己的静态托管地址
3. 如需沉浸氛围，点 **隐藏界面**，右上角 `✦` 可恢复
4. 摄像头需要 HTTPS 和用户授权；特斯拉部分车机浏览器可能无法调用舱内摄像头，此时用右下角按钮即可

## 技术栈

React 18 + TypeScript + Vite + Three.js。音乐由 Web Audio API 实时合成，照片与背景图都在本地处理，不上传服务器。
