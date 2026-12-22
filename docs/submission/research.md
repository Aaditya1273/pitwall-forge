# Research grounding

Pitwall's design follows four recent lines of work. All arXiv IDs below were checked against arXiv on 2026-12-21.

## Why: developers use agents but don't trust their output

The Stack Overflow 2025 Developer Survey (49k+ responses) found 84% of developers using or planning to use AI tools,
while **46% said they do not trust the accuracy of AI output** (up from 31%). 45% named debugging AI-generated code as
a major time sink.
Source: [Stack Overflow press release](https://stackoverflow.co/company/press/archive/stack-overflow-2025-developer-survey/).

Pitwall goes after one root cause of that distrust: agents act without the team's context (decisions, ownership,
concurrent work), and nobody can see afterwards what they relied on.

## Coordinate before the edit, not after the conflict

- **Muku, *Verifying Coordination in Parallel Coding Agents: NP-Bench and a Scheduling Planner*,
  [arXiv:2610.07261](https://arxiv.org/abs/2610.07261) (2026).** Shows that agents which each pass their own tests
  can still fail as a team (same-function rewrites, coding against a contract a teammate changed), and that reactive
  warnings arrive too late at agent speed. Planning from **declared scopes** up front lifted clean integration from
  1/9 to 9/9 scenarios. A cross-session memory cut the repeated-mistake rate from 1.00 to 0.00.
  → Pitwall's check-in declares scope (components, paths, contracts) *before* editing. `CONTRACT_YIELD` (BLUE)
  orders work on a shared contract by priority, and Pit Notes are the cross-session memory.

- **Nikolaev, *Claim Plane: Enforceable Change Intents and Dynamic Scope for Parallel Coding Agents*,
  [arXiv:2607.21909](https://arxiv.org/abs/2607.21909) (2026).** Treats concurrent change as a **pre-write admission**
  problem: workers declare a change intent with typed resources, and a **deterministic** control plane admits,
  serializes or fails closed. It argues for separating probabilistic planning from deterministic authority.
  → Pitwall's "intent" entity, leases, and deterministic rule engine (no LLM in the flag path) follow this split. The
  agent plans; Pitwall decides the flag. Pitwall is advisory rather than enforcing, because it lives in Jira rather
  than in the git host.

## Provenance you can audit

- **Wang et al., *From Agent Traces to Trust: A Survey of Evidence Tracing and Execution Provenance in LLM Agents*,
  [arXiv:2606.04990](https://arxiv.org/abs/2606.04990) (2026).** Argues that a correct final answer doesn't reveal
  which evidence supported it, and identifies gaps in end-to-end provenance chains.
  → Every Pitwall flag carries typed evidence (decision, issue, intent; source confluence / jira / teamwork-graph /
  pitwall). Every debrief posts a provenance comment on the Jira issue: actor and on whose behalf, plan, the full flag
  chain (🔴 → 🟡 → 🔵 …), decisions relied on, links and lessons.

## Lessons that accumulate instead of collapsing

- **Zhang et al., *Agentic Context Engineering: Evolving Contexts for Self-Improving Language Models* (ACE),
  [arXiv:2510.04618](https://arxiv.org/abs/2510.04618) (2025).** Treats context as an evolving playbook maintained by
  generation, reflection and curation. Structured, incremental updates avoid "brevity bias" and "context collapse".
  → Pit Notes are curated incrementally, never rewritten wholesale. A new lesson that is a near-duplicate (Jaccard ≥ 0.6)
  of an existing note in overlapping scope reinforces it (`helpfulCount++`) instead of adding a copy. Notes are served
  back ranked by scope overlap, helpfulness and recency, top 5. Curation is deterministic, with no LLM rewrite step.
