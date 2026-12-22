---
name: rust-rewrite
description: "Rewrite or port an existing codebase or hot path to Rust from any language (Python, C, C++, Go, JS/TS, Java/Kotlin, C#) with an oracle-first workflow: profile to pick targets, freeze equivalence tests before porting, design the FFI boundary, then gate on differential tests and 1-thread vs N-thread release benchmarks. Use when the user asks to rewrite, port, migrate, or speed up code in Rust (PyO3/maturin, napi-rs, jni-rs, cxx, c2rust), or to review such a rewrite."
---

# Rust Rewrite

The original code is the **oracle**. A port is done when it matches the oracle on
outputs, errors and ordering, and beats it on the measured curve that motivated the
port. The compiler guarantees memory safety, not correct logic or speed, so both get
their own gate.

| Reference | Read it |
|---|---|
| [python-pyo3.md](references/python-pyo3.md) or [other-languages.md](references/other-languages.md) (C, C++, Go, JS/TS, Java/Kotlin, C#) | before step 3, for the source language |
| [verification.md](references/verification.md) | before step 2: equivalence, benchmarks, scaling checklist, agent guardrails |
| [fast-anything.md](references/fast-anything.md) | only when step 1 takes that path |

In the experiment loop, a `$design` session (`kind: experiment`) runs steps 1–3 and
writes the spec's `metric` block: `command` is the step-2 benchmark printing one number,
`guard` the differential harness, `forbidden` the frozen corpus and tests. Then
`$rsi-loop init --spec <path>` and `run` do steps 4–6 as experiments, and its PR is
step 7. On its own, follow steps 1–7 in order. Show each step's evidence (command and
output) before the next.

## 1. Decide whether to port, and what

- Profile first. Write down the hot fraction `p` and the Amdahl ceiling
  `1/((1−p)+p/s)`; reject the target if the ceiling is below the goal.
- Good: CPU-bound loops in the host language. Poor: code already in native libraries,
  I/O-bound code, tiny functions called per item (the boundary costs more than the gain).
- Scope: the hot path behind the existing API; or incremental, leaves first with a
  working binary at every step; a full rewrite only for a strong reason, since they run
  2–3× over estimate.
- A few hot pure functions in a supported host, with the `fast-anything` CLI on `PATH`,
  can take that path. It does not waive steps 2, 5 and 6.
- Write the reason as a number (p99, throughput at N threads, memory, a safety goal).
  The speed gate checks that number.

## 2. Freeze the gates before writing Rust

Build the golden corpus, the differential harness and the benchmark harness of
verification.md §1–2, and record the old implementation's numbers now. Keep the
original's known bugs unless the user decides otherwise. Make tests and corpus read-only
for whoever writes the port. If a gate looks wrong, stop and ask; never weaken it to
pass. Write down intentional deviations; every other difference is a bug.

## 3. Design the boundary and semantics

- Bridge: Python PyO3/maturin · Node napi-rs · JVM jni-rs · C bindgen/cbindgen · C++ cxx
  · mobile uniffi · any host a subprocess.
- Pass whole lists or buffers per call, zero-copy where possible.
- Release the host lock for work over about 1 ms, and pick one owner of parallelism:
  host threads or a rayon pool.
- Settle from the reference tables: string units, integer width and overflow, division
  and rounding, map order, regex dialect, error mapping, panic policy.
- Keep the old implementation selectable until the gates pass in production.

## 4. Port in small verified steps

One module or function at a time, differential tests after each, in CI. A literal
translation first and an idiomatic pass second is fine; both pass the same gates.
Follow verification.md §4 for warnings, `unwrap`, `unsafe`, error handling and
`target/`. Benchmark release builds only (`maturin develop` defaults to debug). A
separate reviewer, not the translator, gets the diff and the §4 checklist.

## 5. Verify equivalence

All must pass: corpus and property tests, fuzzing for parsers and decoders, error
parity, three identical repeated runs, API parity (signature, module path,
serialization, stubs). A panic that reaches the caller is a failure.

## 6. Measure, then optimise with numbers

Fill in the results table of verification.md §2, old against new. If N-thread throughput
is flat or below 1-thread, work through §3 in order. Give whoever optimises the table and
a concrete target ("8 threads ≥ 6× one thread at 1 KB"), and re-run steps 5 and 6 after
every optimisation.

## 7. Ship

Build for the whole platform matrix and announce the new toolchain requirement. Canary
first, fallback kept, rollback one switch. Run `cargo-audit`, `cargo-deny` and a licence
review.

## Final report

Reason and goal number · scope · gates and where they live · equivalence results ·
old-vs-new table · intentional deviations · every `unsafe` block with file:line and why
it is needed · remaining risks (unverified edge classes, platforms not built).
