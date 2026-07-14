# Q留意

> 留意新鲜，更留意你。

![Q留意产品界面](frontend/public/figma-assets/q-liuyi/cover-splash.png)

Q留意是一个面向高密度社交消息场景的 AI 产品概念原型。它尝试从群聊与单聊中识别真正重要、与用户相关且具有时效性的信息，并通过摘要、定位、问答和轻量提醒帮助用户减少信息遗漏。

- [当前正式版在线体验](https://cheese-and-love.fun/qliuyi/)
- [Stable v1.0 在线体验](https://cheese-and-love.fun/qliuyi/stable/)
- [GitHub Pages v2.0 体验](https://celena-xu.github.io/QQagent-Qliuyi/)
- [在线播放 v1.0 演示视频](https://celena-xu.github.io/QQagent-Qliuyi/demo-video.html)
- [产品概览](docs/product-overview.md)
- [参赛说明文档 PDF](docs/q-liuyi-product-spec-zh-CN.pdf)
- [v1.0 原始演示视频](https://github.com/Celena-Xu/QQagent-Qliuyi/releases/tag/v1.0)
- [v2.0 答辩 PPT](https://github.com/Celena-Xu/QQagent-Qliuyi/releases/tag/v2.0)

## 版本

- **v2.0 正式版**：当前 `main` 分支与 GitHub Pages 部署版本。
- **v1.0 Stable 旧版**：保留在 [`stable/1.0`](https://github.com/Celena-Xu/QQagent-Qliuyi/tree/stable/1.0) 分支和 `v1.0` 标签中。

## 核心能力

- **Q留意雷达**：汇总不同会话中的重要未读信息，帮助用户决定先看什么。
- **群聊重点时间线**：以优先级点位和 Summary Block 定位群聊关键片段。
- **聊天记录问答**：基于当前会话证据回答问题；证据不足时保持静默。
- **特别留意**：按照用户关注的人、主题与时效条件筛选提醒。
- **个性化反馈**：根据用户对摘要的反馈调整后续内容优先级。
- **动态与隐私设置**：探索主动建议、权限说明和可控的个性化边界。

## 技术栈

- 前端：React 19、Vite 7、Tailwind CSS 4
- 后端：Node.js、Express
- 模型适配：Ark/Doubao、DeepSeek、MiniMax、Hermes Agent
- 演示数据：本地结构化聊天记录与场景配置

## 本地运行

环境要求：Node.js 20 或更高版本。

启动后端：

```bash
cd backend
npm ci
cp .env.example .env
npm run dev
```

根据需要在 `backend/.env` 中配置一个模型服务。请勿提交真实 API Key。

启动前端：

```bash
cd frontend
npm ci
npm run dev
```

打开 `http://localhost:5173`。前端默认请求 `http://localhost:8787`，也可以通过 `VITE_API_BASE_URL` 修改。

## 项目结构

```text
.
├── backend/             # Express API 与模型适配
├── docs/                # 产品说明和展示材料
└── frontend/
    ├── public/          # 产品界面与演示资源
    └── src/
        ├── components/  # 页面和交互组件
        ├── data/        # 演示聊天数据
        └── engine/      # 摘要、提醒、问答和偏好逻辑
```

## 作品材料

仓库内包含适合 GitHub Pages 在线播放的 v1.0 历史演示视频，以及适合在线阅读的产品概览与参赛说明文档。原始 v1.0 高清视频通过 [v1.0 Release](https://github.com/Celena-Xu/QQagent-Qliuyi/releases/tag/v1.0) 提供，答辩 PPT 通过 [v2.0 Release](https://github.com/Celena-Xu/QQagent-Qliuyi/releases/tag/v2.0) 提供。

参赛材料记录的是作品提交时的产品设想，其中涉及的模型、成本和隐私方案不构成对当前在线 Demo 或未来正式服务的承诺。

## 声明

本项目是用于作品展示的概念原型，并非腾讯或 QQ 官方产品。QQ 名称、商标及相关界面元素的权利归其权利人所有。仓库中的界面和聊天内容仅用于功能演示，不代表真实服务或官方承诺。
