# Independent arithmetic checks for two source-specific teaching examples.
# Ch5: do not confuse a linear model's baseline with a different elasticity example.
S0 <- 10; k1 <- 1; k2 <- 1
X <- k1 * S0 / (k1 + k2)
J <- k1 * k2 * S0 / (k1 + k2)
C1 <- k2 / (k1 + k2); C2 <- k1 / (k1 + k2)
stopifnot(X == 5, J == 5, C1 == 0.5, C2 == 0.5)
epsilon1 <- -0.25; epsilon2 <- 0.5
local_C1 <- epsilon2 / (epsilon2 - epsilon1)
local_C2 <- -epsilon1 / (epsilon2 - epsilon1)
stopifnot(abs(local_C1 - 2 / 3) < 1e-12, abs(local_C2 - 1 / 3) < 1e-12)
# Ch10 Fig10.5: inside minus outside, inward transport, ideal activities.
R <- 8.31446261815324; T <- 298; F <- 96485.33212
delta_psi <- -0.150; delta_pH <- 1.0
slope <- R * T * log(10) / 1000
anion_offset <- -F * delta_psi / 1000
L <- seq(-1, 4, by = 1)
neutral <- slope * L
anion <- neutral + anion_offset
proton <- -slope * delta_pH + F * delta_psi / 1000
symport <- anion + proton
stopifnot(abs(neutral[L == 0]) < 1e-12, anion[L == 0] > 0, symport[L == 0] < 0, abs(symport[L == 1]) < 1e-12)
stopifnot(max(abs(symport - slope * (L - delta_pH))) < 1e-10)
cat("Ch5 source checks: linear baseline C1=C2=0.5; distinct elasticity example2/3,1/3.\n")
cat(sprintf("Ch10 source checks: RTln10=%.9f kJ/mol, anion electrical offset=%.9f kJ/mol.\n", slope, anion_offset))
print(data.frame(log10_ratio = L, neutral_kJ_mol = neutral, anion_kJ_mol = anion, proton_anion_kJ_mol = symport), row.names = FALSE)
cat("Hypothetical thermodynamic example. Stall is zero net driving force, not finite-rate capacity.\n")
