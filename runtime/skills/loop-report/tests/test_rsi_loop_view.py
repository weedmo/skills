"""rsi-loop experiment board: validate.py's data rules, a render.py round trip,
and the page's prediction hit rate (node, DOM stubbed).

    python3 -m unittest skills/loop-report/tests/test_rsi_loop_view.py
"""
import copy
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
VIEW_DIR = os.path.join(HERE, "..", "views", "rsi-loop")
RENDER = os.path.join(HERE, "..", "assets", "render.py")

spec = importlib.util.spec_from_file_location("ac_validate", os.path.join(VIEW_DIR, "validate.py"))
ac = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ac)


def hyp(hid, seq, status, delta, expected, minutes=10.0, turns=12):
    return {"id": hid, "seq": seq, "claim": "c", "experiment": "e", "expectedDelta": "x",
            "expectedPct": expected, "status": status,
            "metric": 100 + delta, "delta": delta,
            "turns": turns, "minutes": minutes}


BASE = {
    "title": "rsi-loop", "slug": "rsi-loop", "generated": "2026-12-06T15:00:00+09:00",
    "summary": "s",
    "progress": {"state": "running", "updated": "2026-12-06T15:00:00+09:00"},
    "run": {"branch": "rsi-loop/x", "bestCommit": "abc",
            "metric": {"name": "ms", "direction": "lower", "baseline": 100, "noiseBand": 1, "best": 80},
            "budget": {"done": 5, "max": 10, "parallel": 2, "experimentMinutes": 60},
            "strategist": {"tier": "session", "escalated": False, "consecutiveDiscards": 1},
            "terminatedReason": None},
    "hypotheses": [
        hyp("H1", 1, "keep", -20.0, -20),      # hit
        hyp("H2", 2, "keep", -8.0, -20),       # same sign, < half -> miss
        hyp("H3", 3, "discard", 1.0, -10),     # wrong sign -> miss
        hyp("H4", 4, "keep", -12.0, -20),      # >= half -> hit
        {"id": "H5", "seq": 5, "claim": "c", "status": "crash", "obstacle": "out of time",
         "turns": None, "minutes": 60.0},
        {"id": "H6", "claim": "c", "status": "pending", "expectedPct": -5},
    ],
}


class ValidateTest(unittest.TestCase):
    def test_good_data_passes(self):
        self.assertEqual(ac.validate(copy.deepcopy(BASE)), [])

    def test_parallel_reservations_and_dependencies(self):
        d = copy.deepcopy(BASE)
        first = d["hypotheses"][-1]
        first.update(status="running", touches=["a"], dependsOn=["H1"])
        second = dict(first, id="H7", touches=["b"])
        d["hypotheses"].append(second)
        budget = d["run"]["budget"]
        budget["max"] = 7
        self.assertEqual(ac.validate(d), [])
        budget["max"] = 6
        self.assertIn("budget.max", " ".join(ac.validate(d)))
        budget["max"] = 0
        self.assertEqual(ac.validate(d), [])
        budget["parallel"] = 1
        self.assertIn("budget.parallel", " ".join(ac.validate(d)))
        budget["parallel"] = 2
        second.update(dependsOn=["H6"], touches=["a"])
        errors = " ".join(ac.validate(d))
        self.assertIn("unmet dependencies", errors)
        self.assertIn("overlaps", errors)
        first["touches"], second["touches"] = ["./src"], ["src/a.ts"]
        self.assertIn("overlaps", " ".join(ac.validate(d)))
        first["touches"], second["touches"] = ["src"], ["src2/a.ts"]
        self.assertNotIn("overlaps", " ".join(ac.validate(d)))

    def test_refuted_needs_evidence_but_no_metric(self):
        d = copy.deepcopy(BASE)
        d["run"]["budget"]["max"] = 0
        h = {"id": "H7", "claim": "c", "status": "refuted", "seq": 7, "obstacle": "the cache is already there"}
        d["hypotheses"].append(h)
        self.assertEqual(ac.validate(d), [])
        del h["obstacle"], h["seq"]
        self.assertIn("refuted hypothesis H7 needs an integer seq", " ".join(ac.validate(d)))
        self.assertIn("refuted hypothesis H7 needs", " ".join(ac.validate(d)))

    def test_measured_needs_expected_pct_and_minutes(self):
        d = copy.deepcopy(BASE)
        del d["hypotheses"][0]["expectedPct"]
        del d["hypotheses"][1]["minutes"]
        errs = " ".join(ac.validate(d))
        self.assertIn("H1 needs expectedPct", errs)
        self.assertIn("H2 needs minutes", errs)

    def test_turns_are_counted_not_estimated(self):
        d = copy.deepcopy(BASE)
        d["hypotheses"][0]["turns"] = 3.5
        self.assertTrue(any("turns" in e for e in ac.validate(d)))
        d["hypotheses"][0]["turns"] = None  # platform did not report one
        self.assertEqual(ac.validate(d), [])

    def test_experiment_minutes_positive(self):
        d = copy.deepcopy(BASE)
        d["run"]["budget"]["experimentMinutes"] = 0
        self.assertTrue(any("experimentMinutes" in e for e in ac.validate(d)))

    def test_snake_case_still_refused(self):
        d = copy.deepcopy(BASE)
        d["hypotheses"][0]["expected_pct"] = -20
        self.assertTrue(any("snake_case" in e for e in ac.validate(d)))


class RenderTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def render(self, data):
        dp, out = os.path.join(self.tmp, "d.json"), os.path.join(self.tmp, "p.html")
        with open(dp, "w") as f:
            json.dump(data, f)
        r = subprocess.run([sys.executable, RENDER, "--data", dp, "--out", out,
                            "--view", os.path.join(VIEW_DIR, "view.html")], capture_output=True, text=True)
        return r, out

    def test_render_round_trip(self):
        r, out = self.render(BASE)
        self.assertEqual(r.returncode, 0, r.stderr)
        with open(out) as f:
            self.assertIn("예측 적중", f.read())

    def test_render_refuses_missing_minutes(self):
        d = copy.deepcopy(BASE)
        del d["hypotheses"][0]["minutes"]
        r, _ = self.render(d)
        self.assertNotEqual(r.returncode, 0)

    @unittest.skipUnless(shutil.which("node"), "node not installed")
    def test_hit_rate_tile(self):
        with open(os.path.join(VIEW_DIR, "view.html")) as f:
            view = f.read()
        script = re.search(r"^<script>\n(.*?)^</script>$", view, re.S | re.M).group(1)
        harness = r"""
const data = %s;
function node() {
  const n = { children: [], classList: { add() {} }, textContent: "", appendChild(c) { this.children.push(c); return c; },
              setAttribute() {}, querySelector() { return node(); }, addEventListener() {} };
  return n;
}
global.document = { getElementById: () => ({ textContent: JSON.stringify(data) }),
                    createElementNS: () => node(), createTextNode: (t) => ({ t }) };
global.window = {};
const stats = {};
const ctx = { el: () => node(), minutesSince: () => 0, fmtMinutes: (m) => m + "m",
  stat: (k, v, sub) => { stats[k] = v; return node(); }, section: () => node(), kvRow() {},
  clickable() {}, modal() {}, shortRef: (s) => s };
%s
window.LoopView.renderProgress(node(), ctx);
window.LoopView.renderOutcome(node(), ctx);   // the outcome tile and the log's new columns must not throw
window.LoopView.render(node(), ctx);
console.log(JSON.stringify(stats["예측 적중"]));
""" % (json.dumps(BASE), script)
        js = os.path.join(self.tmp, "t.js")
        with open(js, "w") as f:
            f.write(harness)
        r = subprocess.run(["node", js], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        # H1 and H4 hit, H2 (under half) and H3 (wrong sign) miss; crash and pending are not judged.
        self.assertEqual(json.loads(r.stdout.strip()), "2/4 (50%)")


if __name__ == "__main__":
    unittest.main()
