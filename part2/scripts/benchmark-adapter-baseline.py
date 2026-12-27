#!/usr/bin/env python3
"""Held-out evaluation & baseline comparison for Part 2 Evaluator Adapters.

Compares on unseen held-out splits (part2/adapter-kit/data/heldout/<FAMILY>.jsonl):
  1. Length baseline ("prefer longer/shorter answer")
  2. Lexical Jaccard overlap baseline ("prefer answer closest to reference")
  3. Unadapted MiniCheck foundation baseline (when --foundation-url or local torch/training-base is given)
  4. Trained LoRA Evaluator Adapter (when --adapter-url is given, e.g. runnableUrl POST /runnable)

Works zero-config locally for heuristic baselines + dataset-gate verification, and supports
live HTTP batch scoring against adapterexec / runnable endpoints when URLs are supplied.
"""

from __future__ import annotations

import argparse
import json
import math
import re
import struct
import sys
import urllib.request
from pathlib import Path

TOKEN_RE = re.compile(r"[a-z0-9']+")


def tokens(text: str) -> set[str]:
    return set(TOKEN_RE.findall(text.lower()))


def jaccard(a: str, b: str) -> float:
    ta, tb = tokens(a), tokens(b)
    if not (ta or tb):
        return 0.0
    return len(ta & tb) / len(ta | tb)


def render_with_ref(prompt: str, reference: str, answer: str) -> str:
    if not reference.strip():
        return f"### Task:\n{prompt}\n\n### Answer:\n{answer}"
    return (
        f"### Task:\n{prompt[:400]}\n\n"
        f"### Reference:\n{reference[:700]}\n\n"
        f"### Answer:\n{answer}"
    )


def bits_to_f32(bits: int) -> float:
    return struct.unpack("<f", struct.pack("<I", bits & 0xFFFFFFFF))[0]


def score_remote_batch(url: str, token_lists: list[list[int]], chunk_size: int = 8) -> list[float]:
    scores: list[float] = []
    for i in range(0, len(token_lists), chunk_size):
        chunk = token_lists[i : i + chunk_size]
        payload = json.dumps({"batch": [{"tokens": t} for t in chunk]}).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json", "Accept": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=180) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        for item in data.get("results", []):
            if "error" in item:
                raise RuntimeError(f"remote scorer error: {item['error']}")
            scores.append(bits_to_f32(int(item["score"])))
    return scores


def eval_heuristics(rows: list[dict]) -> dict:
    n = len(rows)
    longer_wins = sum(1 for r in rows if len(r["chosen"]) > len(r["rejected"]))
    len_ties = sum(1 for r in rows if len(r["chosen"]) == len(r["rejected"]))
    len_raw = (longer_wins + 0.5 * len_ties) / n
    length_baseline = max(len_raw, 1.0 - len_raw)

    ov_wins = ov_ties = 0
    for r in rows:
        a = jaccard(r["chosen"], r["truth"])
        b = jaccard(r["rejected"], r["truth"])
        ov_wins += a > b
        ov_ties += a == b
    ref_overlap_baseline = (ov_wins + 0.5 * ov_ties) / n

    return {
        "n_heldout": n,
        "length_baseline_acc": round(length_baseline, 4),
        "reference_overlap_baseline_acc": round(ref_overlap_baseline, 4),
    }


def eval_foundation_and_adapter(
    rows: list[dict],
    tokenizer_path: Path,
    foundation_url: str | None,
    adapter_url: str | None,
    max_length: int = 512,
) -> dict:
    try:
        from tokenizers import Tokenizer
    except ImportError:
        try:
            from transformers import PreTrainedTokenizerFast
            tok_fast = PreTrainedTokenizerFast(
                tokenizer_file=str(tokenizer_path),
                unk_token="[UNK]",
                sep_token="[SEP]",
                pad_token="[PAD]",
                cls_token="[CLS]",
                mask_token="[MASK]",
            )
            encode = lambda text: tok_fast(text, truncation=True, max_length=max_length)["input_ids"]
        except ImportError:
            return {"error": "install tokenizers or transformers to run tokenized endpoint comparison"}
    else:
        tok = Tokenizer.from_file(str(tokenizer_path))
        tok.enable_truncation(max_length=max_length)
        encode = lambda text: tok.encode(text).ids

    chosen_ids = [encode(render_with_ref(r["prompt"], r.get("truth", ""), r["chosen"])) for r in rows]
    rejected_ids = [encode(render_with_ref(r["prompt"], r.get("truth", ""), r["rejected"])) for r in rows]

    out: dict = {}
    for label, url in [("foundation_baseline", foundation_url), ("trained_adapter", adapter_url)]:
        if not url:
            continue
        c_scores = score_remote_batch(url, chosen_ids)
        r_scores = score_remote_batch(url, rejected_ids)
        wins = sum(1 for cs, rs in zip(c_scores, r_scores) if cs > rs)
        ties = sum(1 for cs, rs in zip(c_scores, r_scores) if cs == rs)
        margins = [cs - rs for cs, rs in zip(c_scores, r_scores)]
        out[label] = {
            "url": url,
            "pairwise_accuracy": round((wins + 0.5 * ties) / len(rows), 4),
            "wins": wins,
            "ties": ties,
            "losses": len(rows) - wins - ties,
            "mean_margin": round(sum(margins) / len(margins), 6),
        }

    if "foundation_baseline" in out and "trained_adapter" in out:
        delta_wins = out["trained_adapter"]["wins"] - out["foundation_baseline"]["wins"]
        out["adapter_vs_foundation"] = {
            "accuracy_delta": round(
                out["trained_adapter"]["pairwise_accuracy"] - out["foundation_baseline"]["pairwise_accuracy"], 4
            ),
            "win_pair_margin": delta_wins,
            "clears_stage2_2pair_rule": delta_wins >= 2,
        }
    return out


def main() -> int:
    p = argparse.ArgumentParser(description="Benchmark Evaluator Adapters on held-out datasets against baselines.")
    p.add_argument("--heldout-dir", default="part2/adapter-kit/data/heldout")
    p.add_argument("--tokenizer", default="part2/wasm-baseline/foundation/tokenizer.json")
    p.add_argument("--out", default="part2/evidence/adapter-baseline-benchmark.json")
    p.add_argument("--foundation-url", default=None, help="Optional foundation-only runnable endpoint URL")
    p.add_argument("--travel-url", default=None, help="Optional TRAVEL_DISRUPTION runnable endpoint URL")
    p.add_argument("--entity-url", default=None, help="Optional ENTITY_EXTRACTION runnable endpoint URL")
    p.add_argument("--contract-url", default=None, help="Optional CONTRACT_OBLIGATION_AUDIT runnable endpoint URL")
    p.add_argument("--weather-url", default=None, help="Optional WEATHER_FORECAST_VERIFY runnable endpoint URL")
    args = p.parse_args()

    url_map = {
        "TRAVEL_DISRUPTION": args.travel_url,
        "ENTITY_EXTRACTION": args.entity_url,
        "CONTRACT_OBLIGATION_AUDIT": args.contract_url,
        "WEATHER_FORECAST_VERIFY": args.weather_url,
    }

    held_dir = Path(args.heldout_dir)
    tok_path = Path(args.tokenizer)
    summary: dict = {}

    for family in ["TRAVEL_DISRUPTION", "ENTITY_EXTRACTION", "CONTRACT_OBLIGATION_AUDIT", "WEATHER_FORECAST_VERIFY"]:
        fp = held_dir / f"{family}.jsonl"
        if not fp.is_file():
            continue
        rows = [json.loads(line) for line in fp.read_text(encoding="utf-8").splitlines() if line.strip()]
        entry = eval_heuristics(rows)
        adapter_url = url_map.get(family)
        if (args.foundation_url or adapter_url) and tok_path.is_file():
            entry["model_comparison"] = eval_foundation_and_adapter(
                rows, tok_path, args.foundation_url, adapter_url
            )
        summary[family] = entry

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
