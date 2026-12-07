# W7: synthetic abundance ratios are not flux measurements.
flag <- grep("^--file=", commandArgs(), value = TRUE)
this_dir <- dirname(normalizePath(sub("^--file=", "", flag), mustWork = TRUE))
source(file.path(dirname(this_dir), "common.R"))
set.seed(2027)
out <- get_output_dir("W7")
x <- read.csv(file.path(script_dir, "data.csv"))
if (anyNA(x) || any(x$reference <= 0) || any(x$candidate <= 0)) stop("Positive complete abundance values required")
x$fold_change <- x$candidate / x$reference
x$log2_fold_change <- log2(x$fold_change)
write.csv(x, file.path(out, "abundance-ratios.csv"), row.names = FALSE)
stopifnot(x$fold_change[x$feature == "RNA_A"] == 2, x$fold_change[x$feature == "Protein_A"] == 1)
draw <- function() {
  par(mar = c(7, 5, 4, 1))
  cols <- colours[match(x$layer, c("RNA", "protein", "metabolite"))]
  barplot(x$log2_fold_change, names.arg = x$feature, las = 2, col = cols, ylab = "log2(candidate / reference)", main = "W7 teaching simulation: abundance is not flux", ylim = c(-1.2, 1.8))
  abline(h = 0, lty = 2); legend("topleft", c("RNA", "protein", "metabolite"), fill = colours[1:3], bty = "n")
}
svg_bars(file.path(out, "abundance.svg"), matrix(x$log2_fold_change, nrow = 1), x$feature, "Abundance ratio", "W7 teaching simulation: abundance is not flux", "log2(candidate / reference)", colours[3])
pdf(file.path(out, "abundance.pdf"), width = 9, height = 6); draw(); dev.off()
writeLines(c("All values are deterministic teaching simulations, not biological observations.", "RNA_A increases twofold while Protein_A is unchanged.", "A metabolite pool increase can reflect supply, consumption, compartment or measurement changes.", "No flux measurement, replicate uncertainty or causal validation is provided. Do not infer a flux increase or statistical significance.", "Propose at least two competing mechanisms and an independent discriminating measurement."), file.path(out, "interpretation.txt"))
save_run_info(out, "W7 evidence reading", "data.csv; arbitrary normalized abundance units, no measured flux")
cat("W7 checks passed. Outputs:", out, "\n")
