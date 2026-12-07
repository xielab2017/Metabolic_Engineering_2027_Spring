# FluxLab Companion · R 教学材料 / R teaching materials

三组练习均使用 **base R**，不安装扩展包、不请求网络。数据与模型明确为教学模拟，不代表真实菌株或实验测量。All datasets/models are explicitly hypothetical teaching resources; they are not biological measurements.

在配套材料目录的上一级运行，或将下面路径替换成实际路径：Run from the directory containing `materials`, or use absolute paths:

```sh
Rscript materials/a4-model/run.R --out fluxlab-output/A4-run01
Rscript materials/w3-resource/run.R --out fluxlab-output/W3-run01
Rscript materials/w7-evidence/run.R --out fluxlab-output/W7-run01
```

输出目录必须为空；程序不会覆盖已有结果。The output directory must be empty. Existing results are never overwritten. Each run exports CSV, editable SVG, PDF, interpretation notes and R session information. Seed is 2027; the supplied datasets are deterministic, so no stochastic sampling is performed.

## A4 · 模型基线与一次扰动 / Baseline and one perturbation

出处：英文 Ch12 §2 与 worked clinic、EN12-Q02。`model.json` 是网页模型的参数契约，`constraints.csv` 和 `scenarios.csv` 是 R 的可读输入；构建检查核对二者一致。Source: English Ch12 §2 and the worked clinic. JSON and CSV describe the same hypothetical polygon.

约束 / Constraints: `b+p ≤ 10`, `2b+p ≤ 14`, `b+2p ≤ 18`, `b,p ≥ 0`. The intervention restricts only the first budget to 8. Product maximization gives `p=9` at baseline and `p=8` after restriction. Biomass and combined objectives are also reported; tied optimal vertices are retained. The variables are scaled drains, not measured growth rates or titers. The product-only optimum allows `b=0`; it is not evidence of a viable production process.

学生需提交：脚本、图、一页模型边界与局限说明，以及一条可证伪预测。Submit the runnable script, figure, one page explaining assumptions/limits and one falsifiable prediction.

## W3 · 辅因子账本 / Resource ledger

`data.csv` 给出五种抽象条件的 ATP 与 NADPH 供需。单位是任意教学资源量/时间，不映射具体生化反应计量。比较差额，说明某项资源改善为何不保证另一项也改善。These synthetic conditions illustrate resource trade-offs, not named pathway stoichiometries. Propose a discriminating experiment and matched control.

## W7 · 证据层级 / Evidence layers

`data.csv` 包含模拟 RNA、蛋白与代谢物丰度，不含通量。计算倍数与 log2 比值，列出至少两种机制及独立验证测量。Synthetic abundance values contain no flux measurements, uncertainty estimates or causal evidence. No significance test is justified by this dataset.

## 文件与版本 / Files and versions

输入保留不变；每次运行记录命令、数据说明与 `sessionInfo()`。当前验算环境见实际运行输出；使用其他 R 版本时可先核对 `expected-results.csv`。The scripts validate expected model results and key data ratios during every run.
