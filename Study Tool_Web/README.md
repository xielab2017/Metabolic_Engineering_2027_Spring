# FluxLab Companion · Study Tool_Web V1.0.0

代谢工程课程的八周双语学习工具，供合成生物学专业三年级学生预习、课堂实验和复习使用。English and Chinese share the same figures, simulation parameters and learning record.

[在线学习 · Open the study tool](https://xielab2017.github.io/Metabolic_Engineering_2027_Spring/Study%20Tool_Web/) · [习题实验室 · Exercise lab](https://xielab2017.github.io/Metabolic_Engineering_2027_Spring/Study%20Tool_Web/lab.html)

## 从哪里开始 · Getting started

| 用途 | 学生可以做什么 | In the tool |
| --- | --- | --- |
| 课前预习 | 每周选一章，先看教材原图，再打开中英文对应小节。 | Choose a chapter, inspect the source figure and open its linked reading. |
| 课堂探索 | 进入 40 分钟聚焦课堂，预测结果、读图、比较两组工况，再把带单位的结果和判断存入作业。 | Predict, read a figure, compare runs and save your evidence to the workbench. |
| 复习与自测 | 从原题定位相关知识，查阅选段，完成指定操作后复测。 | Open a recommended passage from question feedback, then return to the original question. |

学习进度和作业草稿保存在当前浏览器。换设备或切换线上与本机地址前，可在页面底部导出进度 JSON，再到新环境导入。Use the progress export and import controls to move your work between browsers or site addresses.

## 本机使用 · Run locally

下载或克隆完整课程仓库，在仓库根目录运行以下命令。使用 Node.js 22 或更高版本即可启动。From the repository root, run this command with Node.js 22 or later.

```sh
node "Study Tool_Web/local/serve.mjs"
```

在浏览器打开 [本机网页 · Local study tool](http://127.0.0.1:8765/Study%20Tool_Web/)。如需选择其他端口，可在命令末尾加 `--port 8875`。Keep the server running while you study. Press Ctrl+C in its terminal to stop it.

GitHub Pages 在线版根据题号、作答状态和活动类型匹配教材。本机模式还可以让 Ollama 从有来源的候选选段中选择补充阅读。如果本机 Ollama 已安装 `qwen2.5:0.5b`，启动器会自动选用。也可用环境变量 `FLUXLAB_TUTOR_MODEL` 指定本机已有模型。

On GitHub Pages the study guide matches progress to textbook passages in the browser. The local Node server can additionally use an installed Ollama model to select a companion reading. The model receives course context and learning-state categories. Written answers and assignment drafts stay in the browser.

课程原件位于仓库的 [英文阅读](../reading/en) 和 [中文教材](../reading/zh) 目录。教材适用课程仓库的使用说明；代码许可证见 [LICENSE](../LICENSE)，第三方库保留其随附许可。
