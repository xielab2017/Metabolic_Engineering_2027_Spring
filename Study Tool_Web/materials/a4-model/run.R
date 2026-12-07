# A4: exact vertex enumeration for an explicitly hypothetical two-variable model.
script_flag <- grep("^--file=", commandArgs(), value = TRUE)
if (length(script_flag) != 1L) stop("Use Rscript run.R --out NEW_DIRECTORY")
this_dir <- dirname(normalizePath(sub("^--file=", "", script_flag), mustWork = TRUE))
source(file.path(dirname(this_dir), "common.R"))
set.seed(2027)
out <- get_output_dir("A4")
constraints <- read.csv(file.path(script_dir, "constraints.csv"), check.names = FALSE)
scenarios <- read.csv(file.path(script_dir, "scenarios.csv"))
if (!identical(names(constraints), c("constraint", "b", "p", "bound"))) stop("Unexpected constraint schema")
if (any(!is.finite(as.matrix(constraints[, c("b", "p", "bound")])))) stop("Non-finite constraint")
if (any(scenarios$substrate_cap <= 0)) stop("Positive caps required")
# Nonnegative b,p are represented explicitly as -b <= 0 and -p <= 0.
vertices <- function(A, rhs, tol = 1e-9) {
  A <- rbind(A, c(-1, 0), c(0, -1)); rhs <- c(rhs, 0, 0)
  pairs <- combn(seq_len(nrow(A)), 2)
  points <- matrix(numeric(0), ncol = 2)
  for (i in seq_len(ncol(pairs))) {
    rows <- pairs[, i]; B <- A[rows, , drop = FALSE]
    if (abs(det(B)) < tol) next
    x <- as.vector(solve(B, rhs[rows]))
    if (all(A %*% x <= rhs + tol)) points <- rbind(points, x)
  }
  if (!nrow(points)) stop("No feasible vertex")
  points[abs(points) < tol] <- 0
  points <- unique(round(points, 10))
  mid <- colMeans(points)
  points <- points[order(atan2(points[, 2] - mid[2], points[, 1] - mid[1])), , drop = FALSE]
  colnames(points) <- c("b", "p")
  points
}
A <- as.matrix(constraints[, c("b", "p")])
all_vertices <- list(); result <- list()
for (i in seq_len(nrow(scenarios))) {
  rhs <- constraints$bound; rhs[constraints$constraint == "substrate"] <- scenarios$substrate_cap[i]
  v <- vertices(A, rhs)
  id <- scenarios$scenario[i]
  all_vertices[[id]] <- v
  for (objective in c("biomass", "product", "sum")) {
    coefficients <- switch(objective, biomass = c(1, 0), product = c(0, 1), sum = c(1, 1))
    scores <- as.vector(v %*% coefficients)
    best <- which(abs(scores - max(scores)) < 1e-8)
    for (j in best) result[[length(result) + 1L]] <- data.frame(scenario = id, objective = objective, b = v[j, 1], p = v[j, 2], objective_value = scores[j], optimal_vertex_count = length(best), units = "scaled flux units")
  }
}
results <- do.call(rbind, result)
write.csv(results, file.path(out, "results.csv"), row.names = FALSE)
vtable <- do.call(rbind, lapply(names(all_vertices), function(id) data.frame(scenario = id, all_vertices[[id]])))
write.csv(vtable, file.path(out, "vertices.csv"), row.names = FALSE)
expected <- read.csv(file.path(script_dir, "expected-results.csv"))
for (i in seq_len(nrow(expected))) {
  found <- subset(results, scenario == expected$scenario[i] & objective == expected$objective[i])
  if (!nrow(found) || any(abs(found$objective_value - expected$objective_value[i]) > 1e-8)) stop("Expected-result check failed")
}
baseline <- subset(results, scenario == "baseline" & objective == "product")
restricted <- subset(results, scenario == "restricted" & objective == "product")
stopifnot(nrow(all_vertices$baseline) == 5L, abs(baseline$p - 9) < 1e-8, abs(restricted$p - 8) < 1e-8)
plot_model <- function() {
  plot(0, 0, type = "n", xlim = c(0, 8), ylim = c(0, 10), xlab = "Biomass-associated drain b (scaled flux units)", ylab = "Product drain p (scaled flux units)", main = "A4: hypothetical model, not measured strain performance")
  grid(col = "#e5e8ee")
  for (i in seq_along(all_vertices)) {
    v <- all_vertices[[i]]
    polygon(v, border = colours[i], col = adjustcolor(colours[i], alpha.f = 0.12), lwd = 2)
    points(v, pch = 16, col = colours[i])
  }
  points(c(0, 0), c(9, 8), pch = c(17, 15), col = colours[1:2], cex = 1.6)
  legend("topright", c("Baseline: b+p <= 10", "Restriction: b+p <= 8"), col = colours[1:2], lty = 1, lwd = 2, bty = "n")
}
svg_polygon(file.path(out, "model.svg"), all_vertices)
pdf(file.path(out, "model.pdf"), width = 8.2, height = 6); plot_model(); dev.off()
writeLines(c("A4 checks passed.", "Baseline product maximum: b=0, p=9.", "Restricted substrate cap=8: b=0, p=8.", "Product-only optimum allows zero biomass; it is not evidence of a viable production process.", "For the combined objective, report the optimal face, not a unique biological prediction."), file.path(out, "interpretation.txt"))
save_run_info(out, "A4 resource polygon", c("model.json (browser contract)", "constraints.csv", "scenarios.csv", "expected-results.csv"))
cat("A4 checks passed. Outputs:", out, "\n")
