# Test Automation Coding Rules (Sociala E2E)

This document defines the baseline coding standards for Playwright автотесты in this repository.

## 1) Architecture & Project Structure

1. **Spec files contain tests only**
   - `tests/*.spec.ts` should contain scenario orchestration, assertions, and minimal local glue.
   - No heavy helper logic, no raw integration plumbing.

2. **Page Object Pattern is required**
   - UI selectors + low-level UI actions live in `pages/**`.
   - Test scenarios should interact with UI via POM methods, not direct `page.locator(...)` (except temporary diagnostics).

3. **Shared business steps go to shared steps**
   - Reusable scenario fragments (create channel/post, deposit, donate, etc.) must be centralized in `tests/shared-steps.ts`.
   - If a flow is reused in 2+ tests, extract it.

4. **External/system helpers live in utils**
   - DB/SSH/Mailpit/API wrappers belong to `utils/**`.
   - Specs must call high-level helper APIs.

---

## 2) Test Style Conventions

5. **Use clear business-oriented test titles**
   - Test names should read like user scenarios, not implementation details.

6. **Arrange / Act / Assert clarity**
   - Keep code grouped logically: preconditions, action, validation.

7. **Use role-based multi-user orchestration consistently**
   - Use `MultiUser` and `mu.as('Role', 'step description', ...)` for role transitions.

8. **Soft assertions for grouped UI checks**
   - Use `expect.soft` when collecting multiple UI verifications in one step is valuable.

---

## 3) Selectors & Stability Rules

9. **Selector priority**
   1) `data-testid`
   2) role/name selectors
   3) robust semantic text selectors
   4) CSS/XPath fallback only when unavoidable

10. **No duplicated selector logic in specs**
    - Add or extend selectors in POM classes, then reuse from tests.

11. **Prefer explicit waits over blind sleeps**
    - Use `toBeVisible/toBeEnabled/toHaveURL/waitForResponse`.
    - `waitForTimeout` only as narrow fallback in known unstable areas.

12. **Avoid broad `networkidle` dependence**
    - Prefer waiting for specific UI states or known API responses.

---

## 4) Reusability & Responsibility Boundaries

13. **One source of truth per repeated flow**
    - Repeated behavior should have one implementation (SharedSteps/POM/helper).

14. **Specs should not embed transport/protocol details**
    - Example: Mailpit extraction should use `MailpitService` methods, not raw endpoint parsing inside tests.

15. **Helper methods should be cohesive**
    - UI helper => POM
    - Business flow helper => SharedSteps
    - Integration helper => utils

---

## 5) Data, Environment, and Storage

16. **Environment correctness is mandatory**
    - Tests rely on `.env` and must be environment-aware.

17. **Storage states must match ENVIRONMENT**
    - If storage origins mismatch current env, regenerate states automatically.

18. **Generate unique test data**
    - Use random suffixes for channel names, nicknames, emails to avoid collisions.

19. **Local `.env` safety**
    - Use local guard (`scripts/local-env-guard.sh`) to prevent accidental `.env` commits after local modifications.

---

## 6) CI, Reporting, and Debuggability

20. **Every failure must be diagnosable**
    - Preserve screenshots, traces, and error context artifacts.

21. **Notifications must be readable and actionable**
    - CI failure messages should include env, branch, commit, build link, and failed test names when available.

22. **Long E2E scenarios require step logs**
    - Use explicit step prefixes (e.g., `[referrals] ...`) for quick log triage.

---

## 7) PR Review Checklist (Quick)

- [ ] Spec contains scenario logic only (no bulky helpers)
- [ ] New/changed selectors are in POM
- [ ] Reused flow extracted to SharedSteps/utils
- [ ] No unnecessary `waitForTimeout`
- [ ] Assertions validate business result, not only clicks
- [ ] Artifacts/logging are sufficient for debugging
- [ ] Env/storage handling is safe and deterministic

---

## 8) Do / Don’t Summary

### Do
- Use SharedSteps for common flows
- Keep selectors centralized in POM
- Use explicit state-based waits
- Write business-readable test names

### Don’t
- Don’t duplicate complex logic across specs
- Don’t hide flaky behavior with large generic timeouts
- Don’t put raw API parsing in test scenarios
- Don’t rely on unstable selectors if testid/role exists
