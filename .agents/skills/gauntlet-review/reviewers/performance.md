# Performance

Does the change create consequential resource costs or responsiveness problems
under realistic use?

Follow affected hot paths, queries, allocation, rendering updates, I/O and tool
orchestration. Consider realistic input sizes, frame frequency, repeated work,
concurrency and worst cases supported by the intended use. Koota `set` notifies
unconditionally; redundant writes can drive subscribed React renders every frame.
Review costly dispatch/retry loops for bounded work and reuse of accepted,
unaffected evidence.

Production runs as Fable-generated JS in a browser, not the CLR. Use applicable
runtime evidence rather than assuming CLR optimizations help. Shared scratch state
is not justified by unmeasured allocation claims. Preserve enabled automatic
refactor rules unless a concrete correctness regression is established.

Report demonstrated or well-supported consequential regressions. Distinguish
measurement from inference; identify missing evidence without declaring a
hypothesis proven. Do not impose a universal budget, prescribe a new benchmark
tool, or request speculative micro-optimizations.
