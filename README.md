# 代谢工程 Metabolic Engineering

深圳理工大学 · 合成生物学专业三年级 · 2027 春季  
Shenzhen University of Advanced Technology · Third-year Synthetic Biology · Spring 2027

授课 Liwei Xie · Xie Lab · 英文授课 · 1 学分 · 16 学时 · 8 次课  
Thursday periods 3–4 · proposed dates 25 February–15 April 2027, pending the university calendar

课程页面会按网络所在国家或地区自动选择中文或英文，也可以手动切换：  
**<https://xielab2017.github.io/Metabolic_Engineering_2027_Spring/>**

![A teaching illustration of a microbial cell factory feeding a collected product, with a bioreactor in the background.](assets/img/hero-cell-factory.jpg)

能合成，不等于能制造。这门课从产物倒推碳源、前体、能量和还原力，再进入通路设计、辅因子、动态调控、底盘、基因组尺度模型、多组学和 DBTL。人工智能可以参与检索、候选生成和代码解释；关键科学陈述要由人核对，并留下来源和取舍理由。

Being able to make a molecule is not the same as being able to manufacture it. The course works backward from a product to carbon, precursor, energy and reducing power, then moves through pathway design, cofactors, dynamic control, chassis choice, genome-scale models, multi-omics and DBTL. AI may help with search, candidates and code. A person still checks the scientific claims and keeps the source and the reason for each choice.

课堂不把矩阵推导当主线。TRY、物料守恒、辅因子收支、稳态 `S·v = 0` 和目标函数要会用。Matrix derivation is not the spine of class.

## 八周 Eight weeks

日期为拟排。每次第 3 节讲概念，第 4 节做案例。有测验的周使用 8–10 分钟，闭卷，不使用 AI。

| 周 | 日期 | 主题 | 这一周要留下的东西 |
| --- | --- | --- | --- |
| 1 | 2027-02-25 | From Metabolism to Cell Factories 从代谢网络到细胞工厂 | 一张碳流图，和一个可检验的限制。Ch 1–2 |
| 2 | 2027-03-04 | Pathway Design and Genetic Tools 代谢通路设计与基因工程工具 | 两到三项有依据的改造，并否决一项站不住的建议。番茄红素案例。Ch 3–4 |
| 3 | 2027-03-11 | Bottlenecks and Cofactor Engineering 瓶颈诊断与辅因子工程 | 一张瓶颈诊断表，写明资源代价。Ch 5–6 |
| 4 | 2027-03-18 | Dynamic Control and Bioprocess Design 动态调控与生长—生产解耦 | 一张带静态对照的 Sense–Decide–Act。团队定题。Ch 7–8 |
| 5 | 2027-03-25 | Chassis Selection and Cell-Free Systems 底盘选择与无细胞生物制造 | 主选底盘、备选底盘，以及一条能推翻选择的实验。Ch 9–10 |
| 6 | 2027-04-01 | Metabolic Models and Virtual Cell Factories 代谢模型与虚拟细胞工厂 | 基线与一次扰动的模型输出，以及模型为何不是实验。Ch 11–12 |
| 7 | 2027-04-08 | Multi-Omics and AI-Driven Strain Design 多组学与 AI 驱动的菌株设计 | 至少三条 AI 输出的审计。丰度不是通量。Ch 13–14 |
| 8 | 2027-04-15 | AI Agents, DBTL and the Cell Factory Challenge AI 智能体、DBTL 与细胞工厂挑战 | 在同一产品和边界下比较人工、模型、AI 辅助三条路线。Ch 15–16 |

底盘比较的是大肠杆菌 *Escherichia coli*、酿酒酵母 *Saccharomyces cerevisiae* 和谷氨酸棒杆菌 *Corynebacterium glutamicum*。

## 作业与考核 Work and assessment

成绩由五次个人作业、五次随堂测验和一次团队设计组成。各部分比例以开课时公布的大纲为准。作业可以在独立思考之后使用 AI。不许编造参考文献、模型输出或实验数据。测验题目和参考答案不放在公开仓库里。

The grade has three parts: five individual assignments, five in-class quizzes and one team design. Percentages follow the syllabus issued when the course opens. Quiz items and answer keys are not in the public repository.

| 作业 | 时间 | 做什么 |
| --- | --- | --- |
| A1 | 第 1 周发布，第 2 周交 | 乳酸、赖氨酸或番茄红素的碳流图。标前体、ATP / NAD(P)H 和一条竞争支路，做一次简单产率比较。1 页图，150–250 字，加 AI 核查记录。 |
| A2 | 第 2 周发布，第 3 周交 | 在给定通路上提出 2–3 项改造。写收益、副作用和对照。先交自己的方案，再指出至少一项不合理的 AI 建议。 |
| A3 | 第 3 周发布，第 5 周交 | 辅因子、动态控制、生长解耦、底盘或无细胞中至少两种策略。说明为何适合该产品，并给出测量和对照。约 2 页。 |
| A4 | 第 5 周发布，第 7 周交 | 用教师提供的简化模型和 R 模板，比较基线与一个扰动。交可运行脚本、图和一页局限说明。 |
| A5 | 第 6 周发布，第 8 周交 | 文献 → 通路 → 靶点 → 证据 → 验证。审计至少 3 条 AI 输出。1 张工作流加 2 页审计表。 |
| 团队 | 第 4 周定题，第 8 周汇报 | 建议 3–4 人。同一产品、同一边界，比较人工、模型和 AI 辅助路线。4–6 页，汇报 5–8 分钟。 |

测验在第 2、3、4、6、7 周。主题依次是：通量与生产指标；工具与瓶颈；辅因子和生长—生产权衡；动态控制与底盘；FBA，以及如何处理没有证据的 AI 断言。

## 阅读 Reading

英文 16 章是课程讲义，可以在 [`reading/en`](reading/en) 下载。中文阅读使用正版教材，本仓库不提供全文：

王智文，陈涛，赵学明 主编。《代谢工程与合成生物学》（第 2 版）。北京：高等教育出版社，2023。ISBN 978-7-04-059940-4。

| 周 | 英文讲义 | 中文教材小节 |
| --- | --- | --- |
| 1 | [Ch 1 From Metabolism to Cell Factories](reading/en/Chapter_01_Reading_Material_Equations_Revised.docx) · [Ch 2 Carbon, Energy and Electron Flow](reading/en/Chapter_02_Reading_Material_Equations_Revised.docx) | 第 1 章 §1.1–1.3；第 2 章 §2.2、§2.3.3 |
| 2 | [Ch 3 Stoichiometry and Production Metrics](reading/en/Chapter_03_Reading_Material_Equations_Revised.docx) · [Ch 4 Controllable Genetic Designs](reading/en/Chapter_04_Reading_Material_Equations_Revised.docx) | 第 9 章 §9.1、§9.3；第 10 章 §10.3.1、§10.3.3 |
| 3 | [Ch 5 Metabolic Bottlenecks](reading/en/Chapter_05_Reading_Material_Equations_Revised.docx) · [Ch 6 Cofactor and Resource Engineering](reading/en/Chapter_06_Reading_Material_Equations_Revised.docx) | 第 3 章 §3.1、§3.3；第 6 章 §6.4.1；第 8 章 §8.3 |
| 4 | [Ch 7 Two-Stage Bioprocesses](reading/en/Chapter_07_Reading_Material_Equations_Revised.docx) · [Ch 8 Dynamic Control and Biosensors](reading/en/Chapter_08_Reading_Material_Equations_Revised.docx) | 第 10 章 §10.3.4；第 2 章 §2.3 |
| 5 | [Ch 9 Chassis Selection](reading/en/Chapter_09_Reading_Material_Equations_Revised.docx) · [Ch 10 Cell-Free and Compartmentalization](reading/en/Chapter_10_Reading_Material_Equations_Revised.docx) | 第 9 章 §9.3.4–9.3.5；第 12 章 §12.2–12.4 |
| 6 | [Ch 11 From Maps to Models](reading/en/Chapter_11_Reading_Material_Equations_Revised.docx) · [Ch 12 FBA and Genome-Scale Models](reading/en/Chapter_12_Reading_Material_Equations_Revised.docx) | 第 4 章 §4.2–4.3、§4.6；第 3 章 §3.2.2 |
| 7 | [Ch 13 Multi-Omics](reading/en/Chapter_13_Reading_Material_Equations_Revised.docx) · [Ch 14 AI for Metabolic Engineering](reading/en/Chapter_14_Reading_Material_Equations_Revised.docx) | §5.6、§6.4、§7.5、§8.3，读应用与案例 |
| 8 | [Ch 15 AI Agents and DBTL](reading/en/Chapter_15_Reading_Material_Equations_Revised.docx) · [Ch 16 Cell Factory Challenge](reading/en/Chapter_16_Reading_Material_Equations_Revised.docx) | 第 1 章作整合；第 11–13 章作前沿拓展 |

更细的中文小节列表见 [reading/zh/GUIDE.md](reading/zh/GUIDE.md)。

## 图 Figures

这些图是为课程画的教学图。照片风格的画面不是实验记录，示意图也省略了辅因子计量和大部分反应。

![Carbon splits between a biomass pool and a product pool.](assets/img/cofactor-flow.jpg)

碳流在生物量和产物之间分流。金色表示能量，紫色表示还原力。Carbon splits between biomass and product. Gold is energy. Violet is reducing power.

![Carbon map for lactate, lycopene and lysine.](assets/img/carbon-flow.svg)

![Titer, rate and yield.](assets/img/try-metrics.svg)

体积相同、产量更高、糖耗更多，并不能直接判断哪一株产率更高。Same volume, a higher titer and more sugar consumed do not by themselves say which strain has the higher yield.

![Sense, decide, act.](assets/img/sense-decide-act.svg)

![Omics layers. Abundance is not flux.](assets/img/omics-ladder.svg)

![Design, build, test, learn, with a person at the center.](assets/img/dbtl-cycle.svg)

![Tomatoes, lycopene pigment and a pink culture flask.](assets/img/lycopene-case.jpg)

第 2 周的番茄红素案例。摇瓶不是某一次培养的记录。The week-2 lycopene case. The flask is not a record of a particular culture.

![Three microbes: a rod, a budding yeast and a second rod.](assets/img/chassis-microbes.jpg)

写生从左到右是杆菌、出芽酵母和另一类杆菌，用来提示第 5 周要比较的三类底盘，不是分类鉴定图。

![A laboratory bench with automation, a bioreactor and a design sketch.](assets/img/dbtl-laboratory.jpg)

## 语言 Language

页面第一次打开时，如果这台浏览器没有保存过选择，会向公开的地区查询服务请求国家或地区代码。中国、香港、澳门和台湾的网络显示中文，其他地区显示英文。右上角可以改，选择会保存在本地浏览器里。地址不会写入本仓库。

On a first visit, if this browser has no saved choice, the page asks a public country service for a country code. Networks in mainland China, Hong Kong, Macao and Taiwan see Chinese. Everywhere else sees English. The switch in the header overrides that and is stored only in the browser.

## 许可 License

网站代码沿用仓库中的 [MIT License](LICENSE)。`reading/en` 里的讲义是课程材料，不因网站代码的 MIT 许可而可以当作教材再版。高等教育出版社教材的全文不在本仓库中。

The website code remains under the [MIT License](LICENSE). The notes in `reading/en` are course materials; that license does not make them a book you can republish. The Higher Education Press textbook is not redistributed here.
