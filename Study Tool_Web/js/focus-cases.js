// Inputs refer to the even-numbered chapter's existing teaching model.
// Evidence choices refer to the preceding chapter's original Word figure.
const copy = (zh, en) => ({zh, en});

export const focusCases = [
  {
    title:copy('追踪一罐糖的去向','Trace sugar through a batch'), baseline:1, changed:4,
    setting:copy('池量固定为 10 个量单位，等量流入、流出从每秒 1 个量单位调至 4 个。','Keep 10 units in the pool and increase matched inflow and outflow from 1 to 4 units per second.'),
    ask:copy('一批旧物料被置换的特征时间会怎样变？','What happens to the characteristic time for replacing the old material?'),
    a:copy('每秒 1 个量单位','1 amount unit/s'), b:copy('每秒 4 个量单位','4 amount units/s'), answer:0,
    claims:[copy('葡萄糖可以经不同支路通向产品前体。','Glucose can reach product precursors along different branches.'),copy('箭头越粗，实测碳通量越大。','Thicker arrows identify larger measured carbon fluxes.')], supported:0,
    exit:copy('同样的池量能否证明碳流相同？引用周转时间，给出还能区分两批的一个测量。','Can equal pool amounts establish equal carbon flow? Cite the turnover times and name a measurement that would distinguish two batches.')
  },
  {
    title:copy('审查一次增产提案','Audit a proposal to increase output'),baseline:.25,changed:.70,
    setting:copy('在 K 固定为 0.12 的分配模型中，将通路蛋白分配比例由 0.25 提到 0.70。','At K = 0.12, raise the fraction of protein allocated to the pathway from 0.25 to 0.70.'),
    ask:copy('模型的归一化产出会怎样变？','How will normalized model output change?'),
    a:copy('分配比例 0.25','Allocation 0.25'), b:copy('分配比例 0.70','Allocation 0.70'), answer:0,
    claims:[copy('图中两个产率代表两株菌的产物浓度。','The two yields show product concentrations in different strains.'),copy('同一份产物可按不同的已消耗原料计算产率。','The same product amount gives different yields depending on which consumed feeds are included.')], supported:1,
    exit:copy('如何判断增加表达是否值得？报告归一化产出的变化，并说明生产批次比较时还需统一哪个分母。','Is the higher expression allocation worthwhile? Report the change in normalized output and the denominator you would match between batches.')
  },
  {
    title:copy('定位辅因子短缺','Diagnose a cofactor shortfall'),baseline:.40,changed:.65,
    setting:copy('保持消耗为 0.55 mM/h，将再生速率从 0.40 调至 0.65 mM/h。','Keep consumption at 0.55 mM/h and raise regeneration from 0.40 to 0.65 mM/h.'),
    ask:copy('短时净变化率会怎样变？','How will the initial net rate of change respond?'),
    a:copy('再生 0.40 mM/h','Regeneration 0.40 mM/h'),b:copy('再生 0.65 mM/h','Regeneration 0.65 mM/h'),answer:2,
    claims:[copy('第一步容量增加后，控制系数可向第二步转移。','As first-step capacity increases, control can shift toward step two.'),copy('只要两步稳态通量相等，它们的控制系数就相等。','Equal steady fluxes imply equal control coefficients.')],supported:0,
    exit:copy('引用两次净变化率，解释短时短缺是否解除。要判断它能维持多久，还缺什么读数？','Cite both net rates to decide whether the initial shortfall is relieved. Which measurement would tell you how long this can last?')
  },
  {
    title:copy('判断反馈还能记住多久','Estimate the memory of a feedback signal'),baseline:.30,changed:0,
    setting:copy('从生长期切换到停止生长，保持成熟报告蛋白的降解常数为 0.020 h⁻¹。','Switch from growth to growth arrest, holding degradation of mature reporter protein at 0.020 h⁻¹.'),
    ask:copy('原有成熟报告蛋白的半衰期会怎样变？','How will the half-life of the pre-existing mature reporter change?'),
    a:copy('比生长速率 0.30 h⁻¹','Growth rate 0.30 h⁻¹'),b:copy('比生长速率 0 h⁻¹','Growth rate 0 h⁻¹'),answer:2,
    claims:[copy('两个罐的收罐滴度不同，必然说明净生成量不同。','Different harvest titers prove different net amounts of product formed.'),copy('在相同时刻，总质量与体积共同决定滴度。','At the same time point, product mass and volume together determine titer.')],supported:1,
    exit:copy('把报告蛋白半衰期与产品滴度分开解释。写出判断策略切换效果时必须另测的一项数据。','Interpret reporter half-life and product titer separately. Name an additional measurement needed to judge switching performance.')
  },
  {
    title:copy('比较底盘与无细胞边界','Compare host and cell-free process boundaries'),baseline:.50,changed:1,
    setting:copy('保持总酶量与底物条件相同，致密相中每单位酶的相对活性由 0.50 恢复为 1。','Hold total enzyme and substrate conditions fixed. Restore relative activity per enzyme in the dense phase from 0.50 to 1.'),
    ask:copy('全体系相对于均相对照的速率会怎样变？','How will the whole-system rate relative to its homogeneous control change?'),
    a:copy('致密相相对活性 0.50','Dense-phase activity 0.50'),b:copy('致密相相对活性 1.00','Dense-phase activity 1.00'),answer:2,
    claims:[copy('同一供氧上限下，比耗氧速率会改变可支持的生物量。','With the same oxygen supply ceiling, specific oxygen demand affects the supported biomass.'),copy('图中可支持的最大生物量直接给出了产品滴度。','Maximum supported biomass in this figure directly gives product titer.')],supported:0,
    exit:copy('结合供氧图与全体系速率，为两条路线各写出一个需要匹配的比较条件。','Using the oxygen figure and the whole-system rates, specify one comparison condition to match for each route.')
  },
  {
    title:copy('审计一项模型承诺','Audit a model-based production claim'),baseline:95,changed:80,
    setting:copy('保持资源预算相同，将最低生物量通量从最优值的 95% 放宽至 80%。','Keep resource budgets fixed and relax the minimum biomass flux from 95% to 80% of optimum.'),
    ask:copy('可行产品通量的上限会怎样变？','How will the feasible upper bound on product flux change?'),
    a:copy('生物量门槛 95%','Biomass floor 95%'),b:copy('生物量门槛 80%','Biomass floor 80%'),answer:2,
    claims:[copy('只要进出口闭合，所有内部池都一定闭合。','Balanced inlet and outlet fluxes guarantee every internal pool is balanced.'),copy('查看逐池残差，能发现两个方向相反的内部失衡。','Pool-wise residuals can reveal two internal imbalances of opposite sign.')],supported:1,
    exit:copy('记录新旧可行区间。有人把上限写成实际产量，你需要核对什么约束或实测证据？','Record both feasible intervals. Someone reports the upper bound as actual production. What constraint or measurement would you check?')
  },
  {
    title:copy('决定先复核哪项预测','Choose a prediction for validation'),baseline:0,changed:1,
    setting:copy('使用同一组三个候选，将优先级从按预测均值改成按“均值减一次不确定度”。','Keep the same three candidates. Replace ranking by predicted mean with ranking by mean minus one uncertainty estimate.'),
    ask:copy('切换评分规则后，最高分候选会是谁？','Which candidate or candidates will lead after changing the rule?'),
    a:copy('按预测均值','Rank by mean'),b:copy('扣除一次不确定度','Subtract one uncertainty estimate'),answer:1,
    choices:[copy('C 仍然领先','C still leads'),copy('A 与 B 并列','A and B tie'),copy('只有 B 领先','B alone leads')],
    claims:[copy('RNA、蛋白与净通量的变化可以不同步。','RNA, protein and net flux can change independently.'),copy('只要蛋白丰度翻倍，净通量必然翻倍。','A doubling of protein abundance guarantees doubled net flux.')],supported:0,
    exit:copy('结合排名与组学图，为候选写出一项可用于排序的证据和一项仍需独立验证的主张。','Use the ranking and the omics figure to identify one piece of prioritization evidence and one claim that still requires independent validation.')
  },
  {
    title:copy('核算能交付多少产品','Calculate the amount available for delivery'),baseline:92,changed:75,
    setting:copy('保持起始 40 kg 及前两段回收率相同，只将末段回收率从 92% 调至 75%。','Keep the initial 40 kg and the first two recovery rates fixed. Change final-stage recovery from 92% to 75%.'),
    ask:copy('可交付的目标物质量会怎样变？','How will the mass of target material available for delivery change?'),
    a:copy('末段回收率 92%','Final recovery 92%'),b:copy('末段回收率 75%','Final recovery 75%'), answer:0,
    claims:[copy('各阶段通过率都以最初的 96 个设计为分母。','All stage pass rates use the initial 96 designs as their denominator.'),copy('每一级通过率都以上一级留下的项目为分母。','Each stage pass rate uses the items surviving the previous stage as its denominator.')],supported:1,
    exit:copy('报告交付质量的变化，写出标注为“可交付”之前仍要核查的一项成品规格。','Report the change in delivery mass. Name a finished-product specification you would check before promising delivery.')
  }
];
