# 0039 — Reproducible Webpack smoke host (S55)

Approved 2026-12-18 for testing and CI. [Plan](../plans/0039-webpack-smoke.md)

The temporary production-mode React host installed a floating Webpack 5. On 5.114.0 the stock reader, #107 and a plain React button all failed to mount locally. Both reader builds passed with 5.113.0. CI did not report the resolved version.

Pin only the temporary Webpack host to exactly 5.113.0 and print its resolved version before building. Keep production dependencies, lockfiles, CI workflow, host configuration, timeout, assertions and negative controls unchanged. No public API edits.

- [ ] AC1 — #107 and #108 use the identical smoke script and independently run CI on their new heads.
- [ ] AC2 — Verify the packed host mounts and handles the intentionally failed PDF chunk. Confirm the complete pack suite and original three CI checks on each head. Revisit the pin separately when upstream is fixed.
