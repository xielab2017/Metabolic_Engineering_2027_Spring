// One-based point numbers follow the order in the corresponding core reading.
const text = (zh, en) => ({zh, en});
export const chapterTasks = {
  1: {
    figureLabel: text("中央碳代谢与各产品前体的连接", "Central carbon metabolism and connections to product precursors"),
    points: {en: 1, zh: 3}, question: 'w1-c4', field: 'carbon',
    observe: text('从葡萄糖出发，指到一个产品前体。哪段箭头省略了中间反应？', 'Trace glucose to one product precursor. Which arrow compresses intermediate reactions?'),
    artifact: text('在产品碳流图上标出所选前体，给图中缺少实测通量的一条支路加上问号。', 'Mark your precursor on the product carbon map. Put a question mark on a branch whose flux has not been measured.'),
    skill: text('用观测结果决定下一轮设计', 'Use a test result to decide the next design')
  },
  2: {
    figureLabel: text("两个情境的前体池量与标记时间曲线", "Precursor pool sizes and labeling time courses in two conditions"),
    points: {en: 4, zh: 4}, question: 'w1-v4', field: 'resources',
    observe: text('先盖住 B 图，只看两个池的高度。再揭开 B 图，比较哪条线先降到一半。', 'Cover panel B and compare the pool heights. Uncover B and find which curve reaches half its starting value first.'),
    artifact: text('在资源账上选一项 ATP 或还原力需求，注明你掌握的是池量还是单位时间的变化，并标出缺少的读数。', 'Pick one ATP or reducing-power demand. Label the evidence as a pool size or a change per unit time and mark the missing measurement.'),
    skill: text('解释碳分流对能量和还原力账本的影响', 'Explain how changing a carbon branch affects the energy and redox ledger')
  },
  3: {
    figureLabel: text("同一批产品的两种原料计量口径", "Two feed accounting boundaries for the same product batch"),
    points: {en: 1, zh: 3}, question: 'w2q1', field: 'controls',
    observe: text('对齐两根柱的分子，再圈出第二个分母多计入的那种进料。', 'Align the numerators of the two bars and circle the extra feed in the second denominator.'),
    artifact: text('为原方案和改动后的方案各列一行已消耗的碳源，保留各自单位，再说明你要比较哪一个得率。', 'List the consumed carbon sources and their units for your baseline and proposed design. State which yield will be compared.'),
    skill: text('给双碳源案例选择并说明分母', 'Choose and justify the denominator for a case with two carbon sources')
  },
  4: {
    figureLabel: text("通路蛋白份额与相对产出", "Pathway protein allocation and relative output"),
    points: {en: 2, zh: 3}, question: 'w2core2', field: 'controls',
    observe: text('沿同一条曲线从峰左走到峰右。在哪一段增加蛋白份额时，产出开始下降？', 'Follow one curve from left to right across its peak. Where does output begin to fall as the protein fraction rises?'),
    artifact: text('为一项设计并排写下目标蛋白读数、产品形成速率和匹配的对照，说明哪种结果会让你放弃解释。', 'For one design, list a protein measurement, a product formation rate and a matched control. State what finding would overturn your explanation.'),
    skill: text('从表达量变化判断下一项测量', 'Choose a follow-up measurement after expression changes')
  },
  5: {
    figureLabel: text("两步稳态模型的通量与控制系数", "Flux and control coefficients in a two-step steady-state model"),
    points: {en: 2, zh: 2}, question: 'w3core1', field: 'hypotheses',
    observe: text('找到两个速率常数相等的位置，再把视线移到右侧。两步对通量的控制份额怎样改变？', 'Find the point where the rate constants are equal, then look to its right. How does the share of control change between the two steps?'),
    artifact: text('针对同一中间体积累现象列两个竞争解释，为每个解释写下同一观察量应往哪个方向变化。', 'List two explanations for the same accumulation event. For each, predict the direction of change in the same observable.'),
    skill: text('区分观测到的积累与瓶颈解释', 'Distinguish observed accumulation from an explanation of the bottleneck')
  },
  6: {
    figureLabel: text("氧化支路上的碳流与还原力", "Carbon and reducing equivalents along the oxidative branch"),
    points: {en: 1, zh: 1}, question: 'w3core3', field: 'resources',
    observe: text('沿氧化支路找出获得还原力的步骤，并指出哪一步的碳离开了这段通路。', 'Follow the oxidative branch. Find where it generates reducing power and where carbon leaves the pathway.'),
    artifact: text('用相同时间窗分别记录再生与消耗的速率，把它们同起始池量分栏填写。', 'Record regeneration and consumption rates over the same time window. Keep the initial pool size in a separate column.'),
    skill: text('区分提高起始存量与提高再生速率', 'Distinguish a larger initial pool from faster regeneration')
  },
  7: {
    figureLabel: text("生产期产品质量与浓度时间曲线", "Time courses of product mass and concentration in the production phase"),
    points: {en: 2, zh: 2}, question: 'w4q2', field: 'controlDiagram',
    observe: text('沿 30 h 的同一条竖线读总质量和浓度。要从一项读数换算到另一项，还要知道什么？', 'At 30 h, read total mass and concentration on the same vertical line. Which measurement connects the two?'),
    artifact: text('在静态对照和切换方案上标同一取样时刻，分别记工作体积、产品浓度和活性证据。', 'Mark matching sample times on the static control and switched process. Record volume, product concentration and evidence of cell activity.'),
    skill: text('判断停长后的催化活性证据', 'Decide what supports a claim of catalytic activity after growth stops')
  },
  8: {
    figureLabel: text("中间体供给与消耗的四种反馈连接", "Four feedback connections through intermediate supply or consumption"),
    points: {en: 1, zh: 2}, question: 'w4core1', field: 'controlDiagram',
    observe: text('假想中间体突然升高，沿一条返回箭头走一圈，判断下一步会放大还是纠正这次升高。', 'Imagine a sudden rise in the intermediate. Follow one return path and predict whether the next change amplifies or corrects the rise.'),
    artifact: text('在控制图上写出读到了什么、如何决定、怎样行动；用一条有方向的箭头把行动接回被测量。', 'Label what is sensed, what decision follows and what action is taken. Draw the directed path from that action back to the measured quantity.'),
    skill: text('认出闭环所需的反馈路径', 'Identify the feedback path required for a closed loop')
  },
  9: {
    figureLabel: text("三条耗氧需求线与同一设备供氧上限", "Three oxygen-demand curves and one equipment supply limit"),
    points: {en: 4, zh: 2}, question: 'w5core1', field: 'chassis',
    observe: text('在同一个生物量处比较需求线与供氧上限。哪条线先碰到设备边界？', 'At the same biomass, compare the demand lines with the oxygen supply limit. Which line reaches the equipment limit first?'),
    artifact: text('在主选和备选底盘旁各写一项设备硬约束，注明什么观测会推翻当前排序。', 'List an equipment constraint for each chassis on the shortlist. Name an observation that would reverse your current ranking.'),
    skill: text('用硬约束筛选候选底盘', 'Screen chassis candidates with a hard constraint')
  },
  10: {
    figureLabel: text("不同富集程度和相对酶活性下的整批速率", "Whole-batch rates across enrichment and relative enzyme activity"),
    points: {en: 2, zh: 4}, question: 'w5core2', field: 'chassis',
    observe: text('在相同的酶富集程度下，上下移动一个位置。图中哪一项条件可以改变整批产出的方向？', 'Keep enzyme enrichment fixed and move vertically on the plot. Which condition can change the direction of the whole-batch response?'),
    artifact: text('给无细胞备选路线画一个体系边界，标明哪些资源需要补充，选一个整批读数检验局部富集的意义。', 'Draw the boundary of a cell-free alternative, mark resources supplied from outside, and choose a whole-batch readout to evaluate local enrichment.'),
    skill: text('界定无细胞过程中的外部资源', 'Identify external inputs to a cell-free process')
  },
  11: {
    figureLabel: text("两个候选通量解的逐池残差", "Pool-by-pool residuals for two candidate flux solutions"),
    points: {en: 2, zh: 2}, question: 'w6core2', field: 'audit',
    observe: text('先看进出口相同的两列，再在池 A、B、C 中找出残差的符号相反的一对。', 'Start with the two columns that share exchange rates. Identify the pair of internal pools with residuals of opposite sign.'),
    artifact: text('把一次扰动后的逐池残差、单位和符号记入模型审计卡，并指出哪个池违背了稳态假设。', 'Record the signed residuals and their units after one perturbation. Identify which pool violates the steady-state assumption.'),
    skill: text('从逐池收支检查稳态可行性', 'Check steady-state feasibility with a balance for each pool')
  },
  12: {
    figureLabel: text("不同生物量门槛下的产品通量范围", "Product flux ranges at different biomass thresholds"),
    points: {en: 2, zh: 1}, question: 'w6core3', field: 'perturbation',
    observe: text('在 0.95 和 0.80 两个门槛处各读上下端点。哪一个端点移动了？', 'Read the upper and lower endpoints at thresholds of 0.95 and 0.80. Which endpoint moved?'),
    artifact: text('一栏写这次放宽的约束，另一栏写产品通量的上下限，最后注明独立检验预测所需的测量。', 'Record the relaxed constraint, both endpoints of the product flux range, and an independent measurement that could test the prediction.'),
    skill: text('区分改变模型目标与改变实际工况', 'Distinguish a changed model objective from a changed process condition')
  },
  13: {
    figureLabel: text("三个条件下的 RNA、蛋白与净通量", "RNA, protein and net flux in three conditions"),
    points: {en: 1, zh: 2}, question: 'w7q1', field: 'chain',
    observe: text('逐组比较同一种颜色的柱子。哪两组蛋白读数相同，净通量却不同？', 'Compare bars of the same color across groups. Which pair has the same protein abundance but different net flux?'),
    artifact: text('把 RNA、蛋白、净通量分三行，给每行注明测量方法或缺测，再写一句这些读数支持的主张。', 'List RNA, protein and net flux separately. Give the measurement method or mark a missing value, then write one claim supported by the available data.'),
    skill: text('判断哪些证据支持通量结论', 'Decide which evidence supports a flux claim')
  },
  14: {
    figureLabel: text("候选的预测均值、不确定度与惩罚后分数", "Predicted mean, uncertainty and penalized score for each candidate"),
    points: {en: 4, zh: 3}, question: 'w7core3', field: 'validation',
    observe: text('只看预测均值排一次序，再按图中的惩罚分数重排。哪项假设决定两个排序的差别？', 'Rank the candidates by predicted mean and then by the penalized score. Identify the assumption responsible for the difference.'),
    artifact: text('为一条 AI 候选写出预先约定的成功读数、独立验证批次，以及会使你拒绝它的结果。', 'Specify a success readout, an independent validation batch and a result that would make you reject one AI candidate.'),
    skill: text('设计独立检验，避免重复使用筛选数据', 'Design an independent check that avoids reusing screening data')
  },
  15: {
    figureLabel: text("从设计到测量的逐阶段有效样本数", "Expected valid samples from design through measurement"),
    points: {en: 1, zh: 1}, question: 'w8core2', field: 'stop',
    observe: text('沿 96 个设计依次前进。每过一道质控关口，下一项百分数的分母怎样变化？', 'Follow the 96 designs through the quality checks. What becomes the denominator for the next percentage after each step?'),
    artifact: text('为团队下一轮定义一条停止标准，写清使用哪个阶段的有效样本作为分母，以及身份缺失时如何记录。', 'Define a stopping rule for the next round. Specify which stage supplies the denominator and how you record samples with missing identities.'),
    skill: text('预先规定停止条件及相反证据', 'State a stopping rule and identify contrary evidence')
  },
  16: {
    figureLabel: text("三段回收中的目标产品质量", "Target product mass through three recovery stages"),
    points: {en: 2, zh: 3}, question: 'w8q2', field: 'recovery',
    observe: text('在折线相邻两点之间读出损失的目标产品质量。计算这一段的回收率时应选哪个入口量？', 'Read the loss of target mass between two adjacent points. Which inlet amount belongs in the denominator of that step’s recovery?'),
    artifact: text('为三条路线统一产品身份和纯度规格，逐段记录目标物剩余质量，再比较交付量。', 'Use one target identity and purity specification for all three routes. Record target mass remaining after each stage and compare deliverable quantities.'),
    skill: text('在同一目标物口径下计算串联回收', 'Calculate recovery through a series of stages for the same target')
  }
};
