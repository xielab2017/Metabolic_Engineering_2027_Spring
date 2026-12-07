# FluxLab Companion teaching scripts. Base R only; no network dependencies.
options(stringsAsFactors = FALSE)
args <- commandArgs(trailingOnly = TRUE)
script_flag <- grep("^--file=", commandArgs(), value = TRUE)
if (length(script_flag) != 1L) stop("Run this script with Rscript.")
script_path <- normalizePath(sub("^--file=", "", script_flag), mustWork = TRUE)
script_dir <- dirname(script_path)
material_root <- dirname(script_dir)
get_output_dir <- function(prefix) {
  pos <- match("--out", args)
  if (!is.na(pos) && pos == length(args)) stop("--out requires a directory.")
  out <- if (!is.na(pos)) args[pos + 1L] else file.path(getwd(), "fluxlab-output", paste0(prefix, "-", format(Sys.time(), "%Y%m%d-%H%M%S")))
  if (dir.exists(out) && length(list.files(out, all.files = TRUE, no.. = TRUE))) stop("Output directory is not empty; choose a new --out directory: ", out)
  dir.create(out, recursive = TRUE, showWarnings = FALSE)
  normalizePath(out, mustWork = TRUE)
}
save_run_info <- function(out, name, inputs) {
  writeLines(c(paste("Exercise:", name), "Data provenance: deterministic teaching simulation / hypothetical model; not measured biological data.", "Random seed: 2027 (no stochastic sampling is used).", paste("Command:", paste(commandArgs(), collapse = " ")), paste("Inputs:", paste(inputs, collapse = ", ")), capture.output(sessionInfo())), file.path(out, "run-info.txt"))
}
colours <- c("#11a68a", "#d79b36", "#4f8bbf", "#9866b0", "#ce6974")
xml_escape <- function(x) {
  x <- gsub("&", "&amp;", x, fixed = TRUE)
  x <- gsub("<", "&lt;", x, fixed = TRUE)
  gsub(">", "&gt;", x, fixed = TRUE)
}
# Base R's Cairo SVG device needs X11 libraries on some Macs. These small,
# deterministic SVG exports keep text/geometry editable without that dependency.
svg_document <- function(file, title, body, width = 900, height = 600) {
  writeLines(c(sprintf('<svg xmlns="http://www.w3.org/2000/svg" width="%s" height="%s" viewBox="0 0 %s %s" role="img">', width, height, width, height), paste0('<title>', xml_escape(title), '</title>'), '<rect width="100%" height="100%" fill="white"/>', '<g font-family="Arial, sans-serif" font-size="14" fill="#203044">', body, '</g></svg>'), file)
}
svg_polygon <- function(file, polygons) {
  X <- function(x) 90 + x / 8 * 700
  Y <- function(y) 500 - y / 10 * 400
  lines <- c('<text x="90" y="35" font-size="20">A4: hypothetical resource-allocation model</text>')
  for (x in 0:8) lines <- c(lines, sprintf('<path d="M %f 100 V 500" stroke="#e5e8ee"/><text x="%f" y="525" text-anchor="middle">%s</text>', X(x), X(x), x))
  for (y in seq(0, 10, 2)) lines <- c(lines, sprintf('<path d="M 90 %f H 790" stroke="#e5e8ee"/><text x="75" y="%f" text-anchor="end">%s</text>', Y(y), Y(y) + 5, y))
  for (i in seq_along(polygons)) {
    v <- polygons[[i]]; pts <- paste(sprintf('%.3f,%.3f', X(v[, 1]), Y(v[, 2])), collapse = ' ')
    lines <- c(lines, sprintf('<polygon points="%s" fill="%s" fill-opacity="0.12" stroke="%s" stroke-width="2"/>', pts, colours[i], colours[i]), sprintf('<text x="520" y="%s" fill="%s">%s: substrate cap %s</text>', 55 + i * 20, colours[i], names(polygons)[i], if (i == 1) 10 else 8))
  }
  lines <- c(lines, '<path d="M 90 100 V 500 H 790" fill="none" stroke="#203044"/>', '<text x="440" y="565" text-anchor="middle">Biomass-associated drain b (scaled flux units)</text>', '<text transform="translate(25 300) rotate(-90)" text-anchor="middle">Product drain p (scaled flux units)</text>')
  svg_document(file, 'A4 teaching model; not measured strain performance', lines)
}
svg_bars <- function(file, values, names, series, title, ylab, cols = colours) {
  values <- as.matrix(values)
  low <- min(0, values); high <- max(0, values)
  if (high == low) high <- low + 1
  margin <- 0.15 * (high - low); low <- low - margin; high <- high + margin
  Y <- function(y) 445 - (y - low) / (high - low) * 340
  n <- ncol(values); m <- nrow(values); step <- 690 / n; bw <- min(45, step * 0.75 / m)
  lines <- c(paste0('<text x="90" y="30" font-size="18">', xml_escape(title), '</text>'))
  for (y in pretty(c(low, high), n = 5)) if (y >= low && y <= high) lines <- c(lines, sprintf('<path d="M 90 %f H 810" stroke="#e5e8ee"/><text x="78" y="%f" text-anchor="end">%s</text>', Y(y), Y(y) + 5, format(y, digits = 3)))
  for (i in seq_len(n)) {
    cx <- 105 + (i - 0.5) * step
    for (j in seq_len(m)) {
      y <- values[j, i]; col <- cols[(j - 1) %% length(cols) + 1]
      lines <- c(lines, sprintf('<rect x="%.3f" y="%.3f" width="%.3f" height="%.3f" fill="%s"/>', cx + (j - (m + 1) / 2) * bw - bw / 2, min(Y(0), Y(y)), bw * 0.9, abs(Y(y) - Y(0)), col))
    }
    lines <- c(lines, sprintf('<text transform="translate(%.3f 470) rotate(35)" text-anchor="start">%s</text>', cx, xml_escape(names[i])))
  }
  for (j in seq_along(series)) lines <- c(lines, sprintf('<rect x="%s" y="55" width="13" height="13" fill="%s"/><text x="%s" y="67">%s</text>', 100 + (j - 1) * 180, cols[j], 120 + (j - 1) * 180, xml_escape(series[j])))
  lines <- c(lines, sprintf('<path d="M 90 %.3f H 810" stroke="#203044" stroke-dasharray="5 4"/>', Y(0)), paste0('<text transform="translate(24 285) rotate(-90)" text-anchor="middle">', xml_escape(ylab), '</text>'))
  svg_document(file, title, lines)
}
