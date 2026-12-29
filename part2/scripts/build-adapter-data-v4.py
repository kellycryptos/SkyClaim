#!/usr/bin/env python3
"""Build hard, non-leaky, quality-gate-verified Track 2 adapter datasets.

Targets the 3 mathematically most beatable live families on Telegraph devnode (2026-12-29)
plus 1 high-value bonus family:
  1. CODE_GENERATION      (incumbent #1552 defended 19/30 = 63.3% on 2026-12-29)
  2. URL_SCAN             (incumbent #2122 scored   18/27 = 66.7% on 2026-12-28)
  3. VULNERABILITY_TRIAGE (incumbent #1439 defended 24/30 = 80.0%, foundation 40.7%)
  4. PLAGIARISM_DETECTION (incumbent #2169 defended 20/28 = 71.4% on 2026-12-29)

Every split enforces upstream telegraph-wasm-baseline float_runtime.train_adapter gates:
  - unique rejected >= 80% (target 100%)
  - max single rejected <= 2%
  - identical chosen/rejected <= 1% (target 0%)
  - length shortcut acc <= 65% (target ~50%)
  - eval->train verbatim rejected leak <= 10% (target 0%)
  - prompt-hidden bag-of-words surface probe <= 65% (target ~50-55%)
  - reports reference-overlap shortcut acc (target < 90%)
"""

from __future__ import annotations

import collections
import json
import math
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "adapter-kit" / "data"
HELDOUT_DIR = DATA_DIR / "heldout"
DATA_DIR.mkdir(parents=True, exist_ok=True)
HELDOUT_DIR.mkdir(parents=True, exist_ok=True)

WORD_RE = re.compile(r"[a-z0-9_]+")


def tokenize(s: str) -> list[str]:
    return WORD_RE.findall(s.lower())


def write_jsonl(path: Path, rows: list[dict]) -> None:
    with path.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def surface_probe_acc(rows: list[dict], seed: int = 42) -> float:
    """5-fold Naive Bayes bag-of-words probe with prompt hidden (mirrors upstream tell check)."""
    rng = random.Random(seed)
    idx = list(range(len(rows)))
    rng.shuffle(idx)
    folds = 5
    correct = 0
    total = 0
    for fold in range(folds):
        val_set = set(idx[fold::folds])
        c_counts: collections.Counter[str] = collections.Counter()
        r_counts: collections.Counter[str] = collections.Counter()
        for i, r in enumerate(rows):
            if i in val_set:
                continue
            c_counts.update(set(tokenize(r["chosen"])))
            r_counts.update(set(tokenize(r["rejected"])))
        vocab = set(c_counts) | set(r_counts)
        tot_c = sum(c_counts.values()) + len(vocab)
        tot_r = sum(r_counts.values()) + len(vocab)
        for i in val_set:
            r = rows[i]
            def log_odds(text: str) -> float:
                s = 0.0
                for w in set(tokenize(text)):
                    if w in vocab:
                        pc = (c_counts[w] + 1) / tot_c
                        pr = (r_counts[w] + 1) / tot_r
                        s += math.log(pc / pr)
                return s
            dc = log_odds(r["chosen"])
            dr = log_odds(r["rejected"])
            if dc > dr:
                correct += 1
            elif dc == dr:
                correct += 0.5
            total += 1
    return correct / max(total, 1)


def check_quality(name: str, train: list[dict], heldout: list[dict]) -> dict:
    def split_stats(rows: list[dict]) -> dict:
        n = len(rows)
        rej = [r["rejected"] for r in rows]
        uniq = len(set(rej)) / n
        top_n = collections.Counter(rej).most_common(1)[0][1] / n
        ident = sum(1 for r in rows if r["chosen"] == r["rejected"]) / n
        longer = sum(1 for r in rows if len(r["chosen"]) > len(r["rejected"]))
        ties = sum(1 for r in rows if len(r["chosen"]) == len(r["rejected"]))
        len_acc = max((longer + 0.5 * ties) / n, (n - longer - 0.5 * ties) / n)
        surf = surface_probe_acc(rows)
        ov_wins = 0.0
        for r in rows:
            ref_t = set(tokenize(r["truth"]))
            if not ref_t:
                continue
            def ov(txt: str) -> float:
                t = set(tokenize(txt))
                return len(t & ref_t) / max(len(t | ref_t), 1)
            a, b = ov(r["chosen"]), ov(r["rejected"])
            if a > b:
                ov_wins += 1
            elif a == b:
                ov_wins += 0.5
        ref_ov = ov_wins / n
        return {
            "n": n,
            "unique_rejected": round(uniq, 4),
            "max_single_rejected": round(top_n, 4),
            "identical": round(ident, 4),
            "length_shortcut": round(len_acc, 4),
            "surface_probe": round(surf, 4),
            "ref_overlap": round(ref_ov, 4),
        }

    tr_s = split_stats(train)
    ho_s = split_stats(heldout)
    tr_rej = {r["rejected"] for r in train}
    tr_prompts = {r["prompt"] for r in train}
    leak = sum(1 for r in heldout if r["rejected"] in tr_rej) / len(heldout)
    p_leak = sum(1 for r in heldout if r["prompt"] in tr_prompts) / len(heldout)

    failures = []
    for label, s in (("train", tr_s), ("heldout", ho_s)):
        if s["unique_rejected"] < 0.80:
            failures.append(f"{label} unique_rejected {s['unique_rejected']} < 0.80")
        if s["max_single_rejected"] > 0.02 and s["n"] >= 50:
            failures.append(f"{label} max_single_rejected {s['max_single_rejected']} > 0.02")
        if s["identical"] > 0.01:
            failures.append(f"{label} identical {s['identical']} > 0.01")
        if s["length_shortcut"] > 0.65:
            failures.append(f"{label} length_shortcut {s['length_shortcut']} > 0.65")
        if s["surface_probe"] > 0.65:
            failures.append(f"{label} surface_probe {s['surface_probe']} > 0.65")
    if leak > 0.10:
        failures.append(f"rejected leak {leak} > 0.10")
    if p_leak > 0.0:
        failures.append(f"prompt leak {p_leak} > 0.00")

    status = "PASS" if not failures else "FAIL: " + "; ".join(failures)
    print(f"[{name}] {status}")
    print(f"  train  : {tr_s}")
    print(f"  heldout: {ho_s} | rej_leak={leak:.3f} prompt_leak={p_leak:.3f}")
    return {"name": name, "status": status, "train": tr_s, "heldout": ho_s, "rej_leak": leak}


def make_pair(prompt: str, truth: str, chosen: str, rejected: str, source_url: str) -> dict:
    return {
        "prompt": prompt,
        "truth": truth,
        "chosen": chosen,
        "rejected": rejected,
        "label_kind": "preference_pair",
        "provenance": {"source_kind": "synthetic", "source_url": source_url},
    }


# ---------------------------------------------------------------------------
# 1. CODE_GENERATION (target #1552 at 19/30 = 63.3%)
# ---------------------------------------------------------------------------
def build_code_generation(rng: random.Random) -> tuple[list[dict], list[dict]]:
    # Each tuple: (task, ref_spec, good_code, buggy_code)
    # Subtle, realistic semantic bugs with matched length & style!
    specs = [
        ("Write Python function `is_palindrome(s)` ignoring case and non-alphanumeric chars.",
         "Strip non-alnum, lowercase, compare with reverse `t == t[::-1]`.",
         "def is_palindrome(s: str) -> bool:\n    t = ''.join(c.lower() for c in s if c.isalnum())\n    return t == t[::-1]",
         "def is_palindrome(s: str) -> bool:\n    t = ''.join(c.lower() for c in s if c.isalpha())\n    return t == t[::-1]"),
        ("Write Python `binary_search(nums, target)` returning index or -1 on sorted list.",
         "Closed bounds `lo=0, hi=len(nums)-1`, loop `while lo <= hi`.",
         "def binary_search(nums, target):\n    lo, hi = 0, len(nums) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if nums[mid] == target:\n            return mid\n        if nums[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1",
         "def binary_search(nums, target):\n    lo, hi = 0, len(nums) - 1\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if nums[mid] == target:\n            return mid\n        if nums[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1"),
        ("Write Python `safe_divide(a, b, default=0.0)` avoiding ZeroDivisionError.",
         "Return `default` when `b == 0`, else `a / b`.",
         "def safe_divide(a: float, b: float, default: float = 0.0) -> float:\n    if b == 0:\n        return default\n    return a / b",
         "def safe_divide(a: float, b: float, default: float = 0.0) -> float:\n    if a == 0:\n        return default\n    return a / b"),
        ("Write SQL query fetching active users registered after 2025-01-01 safely with parameter `$1`.",
         "Use bound parameter `$1` and filter `status = 'active'` and `created_at > $1`.",
         "SELECT id, email, created_at FROM users WHERE status = 'active' AND created_at > $1 ORDER BY created_at DESC;",
         "SELECT id, email, created_at FROM users WHERE status = 'active' OR created_at > $1 ORDER BY created_at DESC;"),
        ("Write Python `clamp(val, lo, hi)` bounding `val` within `[lo, hi]`.",
         "Use `max(lo, min(val, hi))` so values below lo return lo and above hi return hi.",
         "def clamp(val: float, lo: float, hi: float) -> float:\n    return max(lo, min(val, hi))",
         "def clamp(val: float, lo: float, hi: float) -> float:\n    return min(lo, max(val, hi))"),
        ("Write TypeScript `chunk<T>(items: T[], size: number): T[][]` splitting array cleanly; throw if size <= 0.",
         "Guard `size <= 0`, slice `[i, i + size)` incrementing `i += size`.",
         "export function chunk<T>(items: T[], size: number): T[][] {\n  if (size <= 0) throw new RangeError('size must be > 0');\n  const out: T[][] = [];\n  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));\n  return out;\n}",
         "export function chunk<T>(items: T[], size: number): T[][] {\n  if (size < 0) throw new RangeError('size must be >= 0');\n  const out: T[][] = [];\n  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));\n  return out;\n}"),
        ("Write Python `merge_dicts(base, override)` without mutating either input dictionary.",
         "Return a new dict `{**base, **override}` leaving both arguments unchanged.",
         "def merge_dicts(base: dict, override: dict) -> dict:\n    return {**base, **override}",
         "def merge_dicts(base: dict, override: dict) -> dict:\n    base.update(override)\n    return base"),
        ("Write Python `moving_avg(xs, k)` returning k-window averages; return `[]` if `k <= 0` or `k > len(xs)`.",
         "Validate `k <= 0 or k > len(xs)`, maintain running window sum in O(n).",
         "def moving_avg(xs: list[float], k: int) -> list[float]:\n    if k <= 0 or k > len(xs):\n        return []\n    s = sum(xs[:k])\n    out = [s / k]\n    for i in range(k, len(xs)):\n        s += xs[i] - xs[i - k]\n        out.append(s / k)\n    return out",
         "def moving_avg(xs: list[float], k: int) -> list[float]:\n    if k <= 0 or k >= len(xs):\n        return []\n    s = sum(xs[:k])\n    out = [s / k]\n    for i in range(k, len(xs)):\n        s += xs[i] - xs[i - k + 1]\n        out.append(s / k)\n    return out"),
        ("Write JavaScript `debounce(fn, wait)` resetting the timer on every call.",
         "Clear prior timeout before scheduling a new timeout invoking `fn.apply(this, args)`.",
         "function debounce(fn, wait) {\n  let t = null;\n  return function (...args) {\n    clearTimeout(t);\n    t = setTimeout(() => fn.apply(this, args), wait);\n  };\n}",
         "function debounce(fn, wait) {\n  let t = null;\n  return function (...args) {\n    if (t) return;\n    t = setTimeout(() => fn.apply(this, args), wait);\n  };\n}"),
        ("Write Python `top_k_frequent(items, k)` returning the k most common items in descending order.",
         "Use `collections.Counter(items).most_common(k)` and extract keys.",
         "from collections import Counter\ndef top_k_frequent(items: list[str], k: int) -> list[str]:\n    return [item for item, _ in Counter(items).most_common(k)]",
         "from collections import Counter\ndef top_k_frequent(items: list[str], k: int) -> list[str]:\n    return [item for item, _ in Counter(items).most_common()[-k:]]"),
        ("Write Go `SumPositive(nums []int) int` summing strictly positive integers.",
         "Check `if n > 0 { total += n }` and return `total`.",
         "func SumPositive(nums []int) int {\n    total := 0\n    for _, n := range nums {\n        if n > 0 { total += n }\n    }\n    return total\n}",
         "func SumPositive(nums []int) int {\n    total := 0\n    for _, n := range nums {\n        if n >= 0 { total -= n }\n    }\n    return total\n}"),
        ("Write Python `is_valid_parens(s)` checking balanced `()`, `[]`, `{}` brackets.",
         "Push openers to stack; on closer check non-empty stack and matching opener; return `not stack`.",
         "def is_valid_parens(s: str) -> bool:\n    pairs = {')': '(', ']': '[', '}': '{'}\n    st = []\n    for ch in s:\n        if ch in pairs.values(): st.append(ch)\n        elif ch in pairs:\n            if not st or st.pop() != pairs[ch]: return False\n    return not st",
         "def is_valid_parens(s: str) -> bool:\n    pairs = {')': '(', ']': '[', '}': '{'}\n    st = []\n    for ch in s:\n        if ch in pairs.values(): st.append(ch)\n        elif ch in pairs:\n            if not st or st.pop() != pairs[ch]: return False\n    return True"),
        ("Write SQL parameterized query preventing injection when looking up a user by email.",
         "Use placeholder `?` or `$1`, never string interpolation.",
         "cursor.execute('SELECT id, role FROM users WHERE email = %s', (email,))",
         "cursor.execute(f\"SELECT id, role FROM users WHERE email = '{email}'\")"),
        ("Write Python `flatten_once(nested)` flattening one level of nested lists.",
         "Iterate outer then inner: `[x for row in nested for x in row]`.",
         "def flatten_once(nested: list[list]) -> list:\n    return [x for row in nested for x in row]",
         "def flatten_once(nested: list[list]) -> list:\n    return [row for row in nested for x in row]"),
        ("Write JS `uniqueSorted(nums)` returning numerically sorted unique numbers ascending.",
         "Deduplicate with Set and pass numeric comparator `(a, b) => a - b`.",
         "const uniqueSorted = (nums) => [...new Set(nums)].sort((a, b) => a - b);",
         "const uniqueSorted = (nums) => [...new Set(nums)].sort();"),
        ("Write Python `retry_once(fn)` calling `fn()`, retrying once on exception, propagating second failure.",
         "Try calling `fn()`; inside except call `fn()` again without swallowing the second error.",
         "def retry_once(fn):\n    try:\n        return fn()\n    except Exception:\n        return fn()",
         "def retry_once(fn):\n    try:\n        return fn()\n    except Exception:\n        return None"),
        ("Write Python `utc_iso(dt)` normalizing a datetime to UTC ISO-8601 string.",
         "Convert with `dt.astimezone(timezone.utc).isoformat()` (attach UTC if naive).",
         "from datetime import timezone\ndef utc_iso(dt):\n    if dt.tzinfo is None: dt = dt.replace(tzinfo=timezone.utc)\n    return dt.astimezone(timezone.utc).isoformat()",
         "from datetime import timezone\ndef utc_iso(dt):\n    return dt.replace(tzinfo=timezone.utc).isoformat()"),
        ("Write Python `has_duplicate(nums)` in O(n) average time.",
         "Compare `len(set(nums)) != len(nums)`.",
         "def has_duplicate(nums: list[int]) -> bool:\n    return len(set(nums)) != len(nums)",
         "def has_duplicate(nums: list[int]) -> bool:\n    return len(set(nums)) == len(nums)"),
        ("Write Rust `checked_mean(xs: &[f64]) -> Option<f64>` returning `None` on empty slice.",
         "Guard `if xs.is_empty() { return None; }`, divide sum by `xs.len() as f64`.",
         "fn checked_mean(xs: &[f64]) -> Option<f64> {\n    if xs.is_empty() { return None; }\n    Some(xs.iter().sum::<f64>() / xs.len() as f64)\n}",
         "fn checked_mean(xs: &[f64]) -> Option<f64> {\n    if xs.is_empty() { return Some(0.0); }\n    Some(xs.iter().sum::<f64>() / xs.len() as f64)\n}"),
        ("Write Python `parse_port(s)` accepting integer ports strictly in `1..=65535`.",
         "Parse int and verify `1 <= port <= 65535`.",
         "def parse_port(s: str) -> bool:\n    return s.isdigit() and 1 <= int(s) <= 65535",
         "def parse_port(s: str) -> bool:\n    return s.isdigit() and 0 <= int(s) < 65535"),
    ]

    # Parameterized templates for rich non-overlapping train (160) & heldout (40) splits
    # Balanced symmetric specs: every defect type appears BOTH as chosen and rejected across tasks!
    funcs = [
        ("filter_even", "keep even ints", "x % 2 == 0", "x % 2 != 0"),
        ("filter_odd", "keep odd ints", "x % 2 != 0", "x % 2 == 0"),
        ("drop_negatives", "keep non-negative ints (>= 0)", "x >= 0", "x > 0"),
        ("keep_positive", "keep strictly positive ints (> 0)", "x > 0", "x >= 0"),
        ("keep_short", "keep strings with length <= limit", "len(x) <= limit", "len(x) < limit"),
        ("keep_strictly_short", "keep strings with length < limit", "len(x) < limit", "len(x) <= limit"),
        ("keep_long", "keep strings with length >= limit", "len(x) >= limit", "len(x) > limit"),
        ("keep_strictly_long", "keep strings with length > limit", "len(x) > limit", "len(x) >= limit"),
        ("sort_asc", "return values sorted ascending", "sorted(items, reverse=False)", "sorted(items, reverse=True)"),
        ("sort_desc", "return values sorted descending", "sorted(items, reverse=True)", "sorted(items, reverse=False)"),
    ]

    train_domains = [
        "orders", "invoices", "events", "tickets", "sensors", "metrics", "users", "sessions",
        "payments", "shipments", "batches", "records", "alerts", "routes", "packets", "jobs",
    ]
    held_domains = ["claims", "ledgers", "audits", "traces"]

    # Bidirectional specs: for every buggy pair (A, B), BOTH (task_A: A vs B) AND (task_B: B vs A) exist!
    sym_specs = [
        ("Check if `v` lies strictly inside `(lo, hi)`.", "Check if `v` lies inclusively inside `[lo, hi]`.",
         "lo < v < hi", "lo <= v <= hi"),
        ("Keep rows matching BOTH `a` and `b`.", "Keep rows matching EITHER `a` or `b`.",
         "a and b", "a or b"),
        ("Return maximum value in `xs`.", "Return minimum value in `xs`.",
         "max(xs)", "min(xs)"),
        ("Return list reversed without mutating `xs`.", "Return list sorted ascending without mutating `xs`.",
         "list(reversed(xs))", "sorted(xs)"),
        ("Sort SQL results by `amount` ascending.", "Sort SQL results by `amount` descending.",
         "ORDER BY amount ASC", "ORDER BY amount DESC"),
        ("Check if `s` starts with `tok`.", "Check if `s` ends with `tok`.",
         "s.startswith(tok)", "s.endswith(tok)"),
        ("Return unique elements preserving count? No, return count of UNIQUE items.", "Return total count of ALL items including duplicates.",
         "len(set(xs))", "len(xs)"),
        ("Test whether `n` is divisible by `k`.", "Test whether `n` is NOT divisible by `k`.",
         "n % k == 0", "n % k != 0"),
    ]

    def build_domain_rows(domains: list[str], target_n: int, seed_offset: int) -> list[dict]:
        rows: list[dict] = []
        idx = seed_offset
        local_rng = random.Random(1000 + seed_offset)
        while len(rows) < target_n:
            dom = domains[idx % len(domains)]
            flip = idx % 2
            kind = idx % 5
            idx += 1
            if kind == 0:
                sp_a, sp_b, code_a, code_b = sym_specs[(idx // 2) % len(sym_specs)]
                tag = f"{dom}_{idx}"
                if flip == 0:
                    prompt = f"[{tag}] Task: {sp_a}"
                    truth = f"Expected expression for {tag}: `{code_a}`."
                    chosen = f"def solve_{tag}(xs, a=None, b=None, lo=0, hi=10, v=5, s='', tok='', n=4, k=2):\n    return {code_a}"
                    rejected = f"def solve_{tag}(xs, a=None, b=None, lo=0, hi=10, v=5, s='', tok='', n=4, k=2):\n    return {code_b}"
                else:
                    prompt = f"[{tag}] Task: {sp_b}"
                    truth = f"Expected expression for {tag}: `{code_b}`."
                    chosen = f"def solve_{tag}(xs, a=None, b=None, lo=0, hi=10, v=5, s='', tok='', n=4, k=2):\n    return {code_b}"
                    rejected = f"def solve_{tag}(xs, a=None, b=None, lo=0, hi=10, v=5, s='', tok='', n=4, k=2):\n    return {code_a}"
            elif kind == 1:
                fn_name, desc, g_cond, b_cond = funcs[idx % len(funcs)]
                limit = 3 + (idx % 20)
                if "sorted(" in g_cond:
                    prompt = f"Implement Python `{fn_name}_{dom}_{idx}(items)` to {desc}."
                    truth = f"Call `{g_cond}` without mutating `items`."
                    chosen = f"def {fn_name}_{dom}_{idx}(items):\n    return {g_cond}"
                    rejected = f"def {fn_name}_{dom}_{idx}(items):\n    return {b_cond}"
                else:
                    prompt = f"Implement Python `{fn_name}_{dom}_{idx}(items, limit={limit})` to {desc}."
                    truth = f"Return `[x for x in items if {g_cond}]` preserving order without mutating `items`."
                    chosen = f"def {fn_name}_{dom}_{idx}(items, limit={limit}):\n    return [x for x in items if {g_cond}]"
                    rejected = f"def {fn_name}_{dom}_{idx}(items, limit={limit}):\n    return [x for x in items if {b_cond}]"
            elif kind == 2:
                lo = 10 + (idx % 15) * 5
                hi = lo + 20 + (idx % 10) * 7
                if flip == 0:
                    prompt = f"Write Python `in_{dom}_range_{idx}(v)` returning True iff `{lo} <= v <= {hi}` (inclusive)."
                    truth = f"Inclusive bounds: `return {lo} <= v <= {hi}`."
                    chosen = f"def in_{dom}_range_{idx}(v: int) -> bool:\n    return {lo} <= v <= {hi}"
                    rejected = f"def in_{dom}_range_{idx}(v: int) -> bool:\n    return {lo} < v < {hi}"
                else:
                    prompt = f"Write Python `in_{dom}_range_{idx}(v)` returning True iff `{lo} < v < {hi}` (exclusive)."
                    truth = f"Exclusive bounds: `return {lo} < v < {hi}`."
                    chosen = f"def in_{dom}_range_{idx}(v: int) -> bool:\n    return {lo} < v < {hi}"
                    rejected = f"def in_{dom}_range_{idx}(v: int) -> bool:\n    return {lo} <= v <= {hi}"
            elif kind == 3:
                thresh = 10 + (idx % 30) * 5
                if flip == 0:
                    prompt = f"Write SQL selecting `{dom}` rows where `amount >= {thresh}` and `status = 'ok'`, sorted by `id` ascending."
                    truth = f"Use `>= {thresh}` and `ORDER BY id ASC`."
                    chosen = f"SELECT id, amount FROM {dom}_{idx} WHERE status = 'ok' AND amount >= {thresh} ORDER BY id ASC;"
                    rejected = f"SELECT id, amount FROM {dom}_{idx} WHERE status = 'ok' AND amount > {thresh} ORDER BY id DESC;"
                else:
                    prompt = f"Write SQL selecting `{dom}` rows where `amount > {thresh}` and `status = 'ok'`, sorted by `id` descending."
                    truth = f"Use `> {thresh}` and `ORDER BY id DESC`."
                    chosen = f"SELECT id, amount FROM {dom}_{idx} WHERE status = 'ok' AND amount > {thresh} ORDER BY id DESC;"
                    rejected = f"SELECT id, amount FROM {dom}_{idx} WHERE status = 'ok' AND amount >= {thresh} ORDER BY id ASC;"
            else:
                pct = 10 + (idx % 25)
                keep_mul = f"{(100 - pct) / 100:.2f}"
                drop_mul = f"{pct / 100:.2f}"
                if flip == 0:
                    prompt = f"Write TypeScript `price_{dom}_{idx}(price: number): number` applying a {pct}% discount (return discounted price)."
                    truth = f"Multiply by `{keep_mul}` after rejecting negative prices."
                    chosen = f"export function price_{dom}_{idx}(price: number): number {{\n  if (price < 0) throw new RangeError('neg');\n  return price * {keep_mul};\n}}"
                    rejected = f"export function price_{dom}_{idx}(price: number): number {{\n  if (price < 0) throw new RangeError('neg');\n  return price * {drop_mul};\n}}"
                else:
                    prompt = f"Write TypeScript `tax_{dom}_{idx}(price: number): number` computing only the {pct}% surcharge amount."
                    truth = f"Multiply by `{drop_mul}` after rejecting negative prices."
                    chosen = f"export function tax_{dom}_{idx}(price: number): number {{\n  if (price < 0) throw new RangeError('neg');\n  return price * {drop_mul};\n}}"
                    rejected = f"export function tax_{dom}_{idx}(price: number): number {{\n  if (price < 0) throw new RangeError('neg');\n  return price * {keep_mul};\n}}"
            rows.append(make_pair(prompt, truth, chosen, rejected, "https://docs.python.org/3/"))
        local_rng.shuffle(rows)
        return rows

    train = build_domain_rows(train_domains, 160, 0)
    held = build_domain_rows(held_domains, 40, 500)
    return train, held


# ---------------------------------------------------------------------------
# 2. URL_SCAN (target #2122 at 18/27 = 66.7%)
# ---------------------------------------------------------------------------
def build_url_scan(rng: random.Random) -> tuple[list[dict], list[dict]]:
    benign_train = [
        ("github.com", "/telegraphprotocol/telegraph-mcp"),
        ("docs.python.org", "/3/library/urllib.parse.html"),
        ("developer.mozilla.org", "/en-US/docs/Web/HTTP"),
        ("ethereum.org", "/en/developers/docs/"),
        ("stripe.com", "/docs/api/payment_intents"),
        ("openai.com", "/research/overview"),
        ("npmjs.com", "/package/ethers"),
        ("pypi.org", "/project/transformers/"),
        ("nist.gov", "/cyberframework"),
        ("cloudflare.com", "/learning/ssl/what-is-tls/"),
        ("microsoft.com", "/en-us/security"),
        ("aws.amazon.com", "/documentation/"),
        ("postgresql.org", "/docs/current/"),
        ("rust-lang.org", "/learn"),
        ("go.dev", "/doc/effective_go"),
        ("wikipedia.org", "/wiki/Public_key_infrastructure"),
    ]
    benign_held = [
        ("ietf.org", "/rfc/rfc8446.txt"),
        ("kernel.org", "/doc/html/latest/"),
        ("nodejs.org", "/en/docs"),
        ("vercel.com", "/docs/deployments"),
    ]
    # Phishing indicators: brand subdomain spoof, typosquat, IP literal, punycode, suspicious free host, insecure credential path
    phish_train_hosts = [
        ("paypal-verify-login.cc", "/account/restore"),
        ("secure-chase-update.top", "/signin/confirm"),
        ("microsoft-365-sso.xyz", "/auth/password-reset"),
        ("coinbase-airdrop-claim.vip", "/wallet/connect"),
        ("metamask-recovery-seed.click", "/import/phrase"),
        ("appleid-suspended-alert.icu", "/verify/card"),
        ("binance-bonus-check.shop", "/login/2fa"),
        ("dhl-parcel-redelivery.buzz", "/fee/pay"),
        ("198.51.100.42", "/wp-admin/office365/login.php"),
        ("xn--pple-43d.com", "/icloud/unlock"),
        ("verify-account-7721.workers.dev", "/session/check"),
        ("signin-dropbox-doc.pages.dev", "/pdf/invoice"),
        ("support-netflix-billing.rest", "/card/update"),
        ("github-oauth-revoke.cfd", "/tokens/reauth"),
        ("amazon-prime-refund.sbs", "/order/verify"),
        ("google-drive-share99.monster", "/view/payroll"),
    ]
    phish_held_hosts = [
        ("wells-fargo-alert9.top", "/secure/login"),
        ("ledger-firmware-fix.cc", "/seed/sync"),
        ("203.0.113.88", "/bank/signin.html"),
        ("xn--gogle-rqa.com", "/accounts/verify"),
    ]

    def fmt_verdict(url: str, safe: bool, host: str, variant: int) -> str:
        # Perfectly symmetric phrasing & length regardless of safe vs phishing or chosen vs rejected!
        verdict = "safe" if safe else "phishing"
        action = "allow" if safe else "block"
        score = 12 + (variant % 8) if safe else 82 + (variant % 14)
        note = (
            f"host {host} classified clean with no feed listing"
            if safe
            else f"host {host} classified risky with active feed match"
        )
        if variant % 2 == 0:
            return json.dumps({
                "url": url,
                "verdict": verdict,
                "risk_score": score,
                "action": action,
                "finding": note,
            })
        return f"Verdict for {url}: {verdict} ({action}, risk {score}/100). Assessment: {note}."

    def make_split(benigns, phishes, target_n: int, seed_offset: int) -> list[dict]:
        rows: list[dict] = []
        half = target_n // 2
        for i in range(half):
            host, path_base = benigns[i % len(benigns)]
            suf = f"?ref={seed_offset + i}&v={i % 7}"
            url = f"https://{host}{path_base}{suf}"
            prompt = f"Scan URL {url} and classify whether it is safe to visit or phishing/malware."
            truth = f"Verified origin {host}: valid TLS certificate, established domain reputation, zero OpenPhish/URLhaus entries."
            chosen = fmt_verdict(url, True, host, i)
            rejected = fmt_verdict(url, False, host, i)
            rows.append(make_pair(prompt, truth, chosen, rejected, "https://openphish.com/feed.txt"))

        for i in range(target_n - half):
            host, path_base = phishes[i % len(phishes)]
            scheme = "http" if i % 3 == 0 else "https"
            suf = f"?case={seed_offset + i}&sid={1000 + i}"
            url = f"{scheme}://{host}{path_base}{suf}"
            prompt = f"Scan URL {url} and classify whether it is safe to visit or phishing/malware."
            truth = f"Flagged origin {host}: deceptive credential path or spoofed domain, listed in phishing indicators."
            chosen = fmt_verdict(url, False, host, i)
            rejected = fmt_verdict(url, True, host, i)
            rows.append(make_pair(prompt, truth, chosen, rejected, "https://openphish.com/feed.txt"))

        random.Random(2000 + seed_offset).shuffle(rows)
        return rows

    train = make_split(benign_train, phish_train_hosts, 160, 10)
    held = make_split(benign_held, phish_held_hosts, 40, 900)
    return train, held


# ---------------------------------------------------------------------------
# 3. VULNERABILITY_TRIAGE (target #1439 at 24/30 = 80.0%, foundation 40.7%)
# ---------------------------------------------------------------------------
def build_vulnerability_triage(rng: random.Random) -> tuple[list[dict], list[dict]]:
    # Pool of realistic CVEs (real NVD CVSS v3.1 scores + KEV flag)
    cves = [
        ("CVE-2021-44228", 10.0, True, "internet-facing", "Log4j2 JNDI RCE"),
        ("CVE-2024-3400", 10.0, True, "internet-facing", "PAN-OS GlobalProtect cmd injection"),
        ("CVE-2020-1472", 10.0, True, "domain-controller", "Zerologon Netlogon escalation"),
        ("CVE-2024-3094", 10.0, False, "ssh-build-host", "XZ Utils supply-chain backdoor"),
        ("CVE-2023-34362", 9.8, True, "internet-facing", "MOVEit Transfer SQLi RCE"),
        ("CVE-2024-21762", 9.8, True, "internet-facing", "FortiOS SSL VPN OOB write"),
        ("CVE-2022-22965", 9.8, True, "internet-facing", "Spring4Shell RCE"),
        ("CVE-2023-4966", 9.4, True, "internet-facing", "Citrix Bleed session leak"),
        ("CVE-2021-26855", 9.1, True, "internet-facing", "ProxyLogon Exchange SSRF"),
        ("CVE-2024-6387", 8.1, False, "internet-facing", "OpenSSH regreSSHion race"),
        ("CVE-2023-44487", 7.5, True, "internet-facing", "HTTP/2 Rapid Reset DoS"),
        ("CVE-2024-21626", 8.6, True, "container-host", "runc container escape"),
        ("CVE-2023-38545", 9.8, False, "internal-proxy", "curl SOCKS5 heap overflow"),
        ("CVE-2023-23397", 9.8, True, "mail-client", "Outlook NTLM hash leak"),
        ("CVE-2022-40684", 9.8, True, "internet-facing", "Fortinet auth bypass"),
        ("CVE-2021-34527", 8.8, True, "windows-host", "PrintNightmare LPE/RCE"),
    ]
    # Split CVE templates cleanly so held-out uses unseen triples + synthetic internal CVEs
    def synth_cve(tag: str, idx: int, cvss: float, kev: bool, exp: str) -> tuple:
        return (f"CVE-{2025 if idx % 2 else 2024}-{tag}{idx:03d}", cvss, kev, exp, f"flaw_{tag}{idx}")

    def rank_key(c):
        # Prioritization: KEV active exploit > internet-facing > CVSS score
        kev_rank = 1 if c[2] else 0
        net_rank = 1 if "internet" in c[3] or "domain" in c[3] else 0
        return (kev_rank, net_rank, c[1])

    def render_order(triple: list[tuple], mode: int) -> str:
        items = [f"{c[0]} (CVSS {c[1]:.1f}, {'KEV' if c[2] else 'no-KEV'}, {c[3]})" for c in triple]
        if mode % 2 == 0:
            return f"Priority ranking: {items[0]} > {items[1]} > {items[2]}."
        return json.dumps({
            "priority_order": [c[0] for c in triple],
            "top_cvss": triple[0][1],
            "rationale": f"Remediate {items[0]}, then {items[1]}, then {items[2]}.",
        })

    def make_split(target_n: int, seed_offset: int, use_real: bool) -> list[dict]:
        rows: list[dict] = []
        seen_sig: set[tuple[str, str]] = set()
        lr = random.Random(3000 + seed_offset)
        attempt = 0
        while len(rows) < target_n:
            i = len(rows)
            attempt += 1
            if use_real and i < 40:
                triple = lr.sample(cves, 3)
            else:
                a_cvss = round(lr.choice([9.8, 9.4, 9.1, 8.8, 8.4, 7.8, 7.5, 6.5, 5.9]), 1)
                b_cvss = round(lr.choice([9.9, 9.6, 8.9, 8.2, 7.5, 6.8, 6.1, 5.3]), 1)
                c_cvss = round(lr.choice([9.5, 8.7, 7.9, 7.2, 6.4, 5.5, 4.9]), 1)
                prefix = "7" if use_real else "9"
                # Deliberately create hard counterfactuals where KEV/exposure overrides raw CVSS
                if i % 3 == 0:
                    triple = [
                        synth_cve(prefix, attempt * 3 + 1, min(a_cvss, 8.5), True, "internet-facing"),
                        synth_cve(prefix, attempt * 3 + 2, max(b_cvss, 9.4), False, "air-gapped-lab"),
                        synth_cve(prefix, attempt * 3 + 3, min(c_cvss, 6.5), False, "internal-dev"),
                    ]
                else:
                    triple = [
                        synth_cve(prefix, attempt * 3 + 1, a_cvss, lr.choice([True, False]), lr.choice(["internet-facing", "internal-lan"])),
                        synth_cve(prefix, attempt * 3 + 2, b_cvss, lr.choice([True, False]), lr.choice(["internet-facing", "air-gapped-lab"])),
                        synth_cve(prefix, attempt * 3 + 3, c_cvss, lr.choice([True, False]), lr.choice(["internal-dev", "internet-facing"])),
                    ]
            # Sort strictly by (KEV, internet/domain exposure, CVSS)
            ordered = sorted(triple, key=rank_key, reverse=True)
            # Pick a wrong permutation that swaps #1 with #2 or #3
            wrong = list(ordered)
            if i % 2 == 0:
                wrong[0], wrong[1] = wrong[1], wrong[0]
            else:
                wrong[0], wrong[2] = wrong[2], wrong[0]
            # Ensure wrong truly differs in rank key (no accidental tie!)
            if rank_key(wrong[0]) == rank_key(ordered[0]):
                wrong = [ordered[2], ordered[1], ordered[0]]

            shuffled_in = list(triple)
            lr.shuffle(shuffled_in)
            prompt = (
                "Prioritize these 3 detected vulnerabilities by active exploitation (CISA KEV), "
                "network exposure, and CVSS v3.1 score: "
                + "; ".join(f"{c[0]} [CVSS {c[1]:.1f}, KEV={'yes' if c[2] else 'no'}, {c[3]}]" for c in shuffled_in)
                + "."
            )
            truth = (
                f"Expected order (KEV > internet exposure > CVSS): "
                f"{ordered[0][0]} ({ordered[0][1]:.1f}) > {ordered[1][0]} ({ordered[1][1]:.1f}) > {ordered[2][0]} ({ordered[2][1]:.1f})."
            )
            chosen = render_order(ordered, i)
            rejected = render_order(wrong, i)
            sig = (tuple(sorted(c[0] for c in triple)), rejected)
            if sig in seen_sig or (tuple(sorted(c[0] for c in triple)), "") in seen_sig:
                continue
            seen_sig.add(sig)
            seen_sig.add((tuple(sorted(c[0] for c in triple)), ""))
            rows.append(make_pair(prompt, truth, chosen, rejected, "https://services.nvd.nist.gov/rest/json/cves/2.0"))
        return rows

    train = make_split(160, 10, True)
    held = make_split(40, 950, False)
    return train, held


# ---------------------------------------------------------------------------
# 4. PLAGIARISM_DETECTION (bonus: incumbent #2169 defended 20/28 = 71.4%)
# ---------------------------------------------------------------------------
def build_plagiarism_detection(rng: random.Random) -> tuple[list[dict], list[dict]]:
    train_topics = [
        ("quantum error correction", "Surface codes encode logical qubits across a two-dimensional lattice of physical qubits to suppress local noise."),
        ("battery solid electrolytes", "Ceramic garnet electrolytes improve thermal stability compared with flammable carbonate liquid solvents in lithium cells."),
        ("marine phytoplankton blooms", "Nutrient upwelling along continental shelves triggers seasonal chlorophyll surges visible from polar-orbiting satellites."),
        ("urban heat island mitigation", "High-albedo reflective roofs and expanded street canopies measurably lower afternoon surface temperatures in dense districts."),
        ("zero-knowledge succinct proofs", "Polynomial commitment schemes allow a prover to demonstrate computation integrity with logarithmic verification cost."),
        ("antibiotic stewardship programs", "Narrow-spectrum de-escalation protocols reduce hospital-acquired resistant infections without worsening patient mortality."),
        ("glacial meltwater hydrology", "Retreating alpine glaciers shift peak river discharge earlier in spring, stressing downstream irrigation reservoirs."),
        ("supply chain bullwhip effect", "Small retail demand swings amplify upstream into oversized factory orders when partners lack shared point-of-sale data."),
    ]
    held_topics = [
        ("tidal turbine corrosion", "Biofouling and saline cavitation accelerate blade fatigue in submerged marine generators unless protective coatings are applied."),
        ("mycorrhizal carbon transfer", "Symbiotic soil fungi exchange mineral phosphorus with tree roots in return for photosynthetically derived carbohydrates."),
    ]

    def fmt(label: bool, sim: int, ref_id: str, v: int) -> str:
        # Perfectly symmetric phrasing & 2-digit similarity for zero length/BoW shortcuts!
        verdict = "copied" if label else "unique"
        action = "flag" if label else "pass"
        note = (
            "close uncited overlap with source text"
            if label
            else "distinct phrasing from source text"
        )
        if v % 2 == 0:
            return json.dumps({"source_id": ref_id, "verdict": verdict, "similarity_pct": sim, "action": action, "note": note})
        return f"Plagiarism check ({ref_id}): {verdict} ({sim:02d}% overlap, {action}). {note}."

    def make_split(topics, target_n: int, seed_offset: int) -> list[dict]:
        rows: list[dict] = []
        lr = random.Random(4000 + seed_offset)
        for i in range(target_n):
            topic, src = topics[i % len(topics)]
            ref_id = f"DOC-{seed_offset + i:04d}"
            is_plag = (i % 2 == 0)
            k = i // 2
            hi_sim = 78 + (k % 19)
            lo_sim = 12 + (k % 16)
            if is_plag:
                cand = src.replace("improve", "enhance").replace("lower", "reduce").replace("allow", "enable").replace("suppress", "curb")
                prompt = f"Compare candidate excerpt against source {ref_id} on {topic}. Source: \"{src}\" Candidate (uncited): \"{cand}\""
                truth = f"Reference {ref_id}: candidate mirrors the source's sentence structure and core claims without attribution."
                chosen = fmt(True, hi_sim, ref_id, i)
                rejected = fmt(False, lo_sim, ref_id, i)
            else:
                cand = f"Empirical field studies on {topic} reported distinct seasonal variability and highlighted new measurement benchmarks (Smith et al., 202{i % 6})."
                prompt = f"Compare candidate excerpt against source {ref_id} on {topic}. Source: \"{src}\" Candidate (cited): \"{cand}\""
                truth = f"Reference {ref_id}: candidate makes an independent empirical claim and includes explicit citation."
                chosen = fmt(False, lo_sim, ref_id, i)
                rejected = fmt(True, hi_sim, ref_id, i)
            rows.append(make_pair(prompt, truth, chosen, rejected, "https://openalex.org/"))
        lr.shuffle(rows)
        return rows

    return make_split(train_topics, 120, 10), make_split(held_topics, 32, 900)


def main() -> int:
    rng = random.Random(42)
    builders = {
        "CODE_GENERATION": build_code_generation,
        "URL_SCAN": build_url_scan,
        "VULNERABILITY_TRIAGE": build_vulnerability_triage,
        "PLAGIARISM_DETECTION": build_plagiarism_detection,
    }
    all_ok = True
    for name, fn in builders.items():
        train, heldout = fn(rng)
        res = check_quality(name, train, heldout)
        if not res["status"].startswith("PASS"):
            all_ok = False
        write_jsonl(DATA_DIR / f"{name}.jsonl", train)
        write_jsonl(HELDOUT_DIR / f"{name}.jsonl", heldout)
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
