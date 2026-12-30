"""Experiment-board data checks, run by loop-report's render.py before it writes.

validate(data) -> list of error strings (empty when the data renders right).
The common keys (title, progress, outcome files) are checked by render.py;
this covers what only the experiment board knows about.
"""
import json
import posixpath

DIRECTIONS = {"lower", "higher"}
TIERS = {"session", "deep", "max"}
STATUSES = {"pending", "running", "measured", "keep", "discard", "crash",
            "conflict", "interaction", "cancelled", "refuted"}
TERMINATED = {"budget_exhausted", "target_reached", "exhausted", "plateau", "paused"}
# These statuses come out of the independent verification, so the number
# and the order it was measured in must both be there.
MEASURED = {"keep", "discard", "conflict", "interaction"}


def _num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _overlap(a, b):
    """Same path, or one is a directory holding the other."""
    a, b = posixpath.normpath(a), posixpath.normpath(b)
    return "." in (a, b) or a == b or a.startswith(b + "/") or b.startswith(a + "/")


def _snake_case_keys(obj, where, errors):
    """The board's keys are camelCase (expectedDelta, dependsOn, ifConfirmed);
    a hypothesis file mirrored key-for-key (expected_delta, depends_on) would
    render blank rows without any error, so refuse it here."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            if "_" in k:
                errors.append("%s: key %r is snake_case — the board uses camelCase (see assets/reference.md)" % (where, k))
            _snake_case_keys(v, where + "." + k, errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _snake_case_keys(v, "%s[%d]" % (where, i), errors)


def validate(d):
    errors = []
    run = d.get("run")
    if not isinstance(run, dict):
        return ["missing top-level key: run (an object)"]
    _snake_case_keys(run, "run", errors)
    _snake_case_keys(d.get("hypotheses"), "hypotheses", errors)
    metric = run.get("metric") or {}
    if not metric.get("name"):
        errors.append("run.metric.name is required")
    if metric.get("direction") not in DIRECTIONS:
        errors.append("run.metric.direction must be one of " + ", ".join(sorted(DIRECTIONS)))
    if not _num(metric.get("baseline")):
        errors.append("run.metric.baseline must be a number (median of three baseline runs)")
    budget = run.get("budget") or {}
    if not isinstance(budget.get("done"), int) or isinstance(budget.get("done"), bool):
        errors.append("run.budget.done must be an integer")
    em = budget.get("experimentMinutes")
    if em is not None and not (_num(em) and em > 0):
        errors.append("run.budget.experimentMinutes must be a positive number (program.md experiment_minutes)")
    strategist = run.get("strategist") or {}
    if strategist.get("tier") not in TIERS:
        errors.append("run.strategist.tier must be one of " + ", ".join(sorted(TIERS)))
    pr = run.get("pr")
    if pr is not None:
        # Optional; when present it is the resolved PR base plus the URL 3F fills in.
        if not isinstance(pr, dict) or not isinstance(pr.get("base"), str) or not pr.get("base"):
            errors.append("run.pr must be an object with a non-empty string base (\"none\" when the PR is off)")
        elif pr.get("url") is not None and not isinstance(pr.get("url"), str):
            errors.append("run.pr.url must be a string or null")
    reason = run.get("terminatedReason")
    if reason is not None and reason not in TERMINATED:
        errors.append("run.terminatedReason %r is not one of %s" % (reason, sorted(TERMINATED)))
    if d.get("outcome") is not None and reason is None:
        errors.append("outcome present but run.terminatedReason is null — the final regeneration names why the loop stopped")

    active = []
    kept = set()
    seen = set()
    for h in d.get("hypotheses", []) or []:
        if not isinstance(h, dict):
            errors.append("hypothesis is not an object: " + json.dumps(h, ensure_ascii=False)[:80])
            continue
        hid = h.get("id")
        for key in ("id", "claim", "status"):
            if not h.get(key):
                errors.append("hypothesis without " + key + ": " + json.dumps(h, ensure_ascii=False)[:80])
        if hid in seen:
            errors.append("duplicate hypothesis id: " + str(hid))
        seen.add(hid)
        st = h.get("status")
        if st == "keep":
            kept.add(hid)
        if st in {"running", "measured"}:
            active.append(h)
        if st not in STATUSES:
            errors.append("hypothesis %s has unknown status %r" % (hid, st))
        if st in MEASURED:
            if not _num(h.get("metric")):
                errors.append("%s hypothesis %s needs a numeric metric (the independent verification)" % (st, hid))
            if not isinstance(h.get("seq"), int) or isinstance(h.get("seq"), bool):
                errors.append("%s hypothesis %s needs an integer seq (its row in results.tsv)" % (st, hid))
        if h.get("expectedPct") is not None and not _num(h.get("expectedPct")):
            errors.append("hypothesis %s expectedPct must be a number or null" % hid)
        t = h.get("turns")
        if t is not None and (not isinstance(t, int) or isinstance(t, bool) or t < 0):
            errors.append("hypothesis %s turns must be a non-negative integer or null (never estimated)" % hid)
        m = h.get("minutes")
        if m is not None and not (_num(m) and m >= 0):
            errors.append("hypothesis %s minutes must be a non-negative number or null" % hid)
        if st in MEASURED:
            # The prediction score and the time budget are read off these two.
            if not _num(h.get("expectedPct")):
                errors.append("%s hypothesis %s needs expectedPct (the session’s signed bet, for the hit rate)" % (st, hid))
            if not _num(m):
                errors.append("%s hypothesis %s needs minutes (dispatch to result file)" % (st, hid))
        if st in {"crash", "refuted"} and not (h.get("obstacle") or h.get("note")):
            errors.append("%s hypothesis %s needs obstacle or note (what broke or disproved it)" % (st, hid))
        if st in {"crash", "refuted"} and type(h.get("seq")) is not int:
            errors.append("%s hypothesis %s needs an integer seq (its row in results.tsv)" % (st, hid))
    done, limit, parallel = (budget.get(k) for k in ("done", "max", "parallel"))
    if type(limit) is not int or limit < 0:
        errors.append("run.budget.max must be a non-negative integer")
    elif limit and type(done) is int and done + len(active) > limit:
        errors.append("completed and active hypotheses exceed run.budget.max")
    if type(parallel) is not int or not 1 <= parallel <= 4 or len(active) > parallel:
        errors.append("run.budget.parallel must be 1–4 and cover all active hypotheses")
    occupied = set()
    for h in active:
        for key in ("dependsOn", "touches"):
            values = h.get(key)
            if not isinstance(values, list) or not all(isinstance(v, str) for v in values):
                errors.append("%s needs a list of strings for %s" % (h.get("id"), key))
            elif key == "dependsOn":
                if not kept.issuperset(values):
                    errors.append("%s has unmet dependencies" % h.get("id"))
            else:
                if any(_overlap(a, b) for a in occupied for b in values):
                    errors.append("%s overlaps another active hypothesis" % h.get("id"))
                occupied.update(values)
    return errors
