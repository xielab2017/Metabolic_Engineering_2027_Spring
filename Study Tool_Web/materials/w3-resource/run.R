# W3: read a transparent resource ledger; all values are invented teaching data.
flag <- grep("^--file=", commandArgs(), value = TRUE)
this_dir <- dirname(normalizePath(sub("^--file=", "", flag), mustWork = TRUE))
source(file.path(dirname(this_dir), "common.R"))
set.seed(2027)
out <- get_output_dir("W3")
x <- read.csv(file.path(script_dir, "data.csv"))
stopifnot(all(c("condition", "ATP_supply", "ATP_demand", "NADPH_supply", "NADPH_demand") %in% names(x)))
if (anyNA(x) || any(as.matrix(x[, -1]) < 0)) stop("Missing or negative ledger inputs")
x$ATP_gap <- x$ATP_supply - x$ATP_demand
x$NADPH_gap <- x$NADPH_supply - x$NADPH_demand
write.csv(x, file.path(out, "resource-gaps.csv"), row.names = FALSE)
stopifnot(x$ATP_gap[x$condition == "candidate_B"] == -2, x$NADPH_gap[x$condition == "reference"] == -2)
draw <- function() {
  par(mar = c(7, 5, 4, 1))
  barplot(rbind(x$ATP_gap, x$NADPH_gap), beside = TRUE, names.arg = x$condition, las = 2, col = colours[1:2], ylab = "Supply minus demand (teaching units / time)", main = "W3 teaching simulation: improving one ledger can worsen another", ylim = c(-5, 3))
  abline(h = 0, lty = 2); legend("topright", c("ATP", "NADPH"), fill = colours[1:2], bty = "n")
}
svg_bars(file.path(out, "resource-ledger.svg"), rbind(x$ATP_gap, x$NADPH_gap), x$condition, c("ATP", "NADPH"), "W3 teaching simulation: resource trade-offs", "Supply minus demand (teaching units / time)")
pdf(file.path(out, "resource-ledger.pdf"), width = 9, height = 6); draw(); dev.off()
writeLines(c("Teaching simulation only. No condition is a named biochemical pathway or measured strain.", "Candidate_B removes the NADPH deficit but creates an ATP deficit.", "A balanced ledger is necessary within the assumed boundary, not proof of increased product flux.", "Propose an independent ATP/flux/phenotype measurement and a matched control before choosing an intervention."), file.path(out, "interpretation.txt"))
save_run_info(out, "W3 resource-ledger reading", "data.csv; arbitrary teaching resource units/time")
cat("W3 checks passed. Outputs:", out, "\n")
