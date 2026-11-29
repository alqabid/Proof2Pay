"""Evaluate structured JSON validity and service recommendation precision/recall."""
import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))
from datasets.schema import StructuredBusinessOutput


def evaluate_predictions(predictions: list[str], references: list[dict]) -> dict[str, float]:
    valid_json = 0
    schema_valid = 0
    precisions: list[float] = []
    recalls: list[float] = []

    for pred_raw, ref in zip(predictions, references):
        try:
            parsed = json.loads(pred_raw)
            valid_json += 1
            validated = StructuredBusinessOutput.model_validate(parsed)
            schema_valid += 1

            pred_services = {s.service.lower() for s in validated.recommended_services}
            ref_services = {s["service"].lower() for s in ref["recommended_services"]}
            tp = len(pred_services & ref_services)
            precisions.append(tp / max(len(pred_services), 1))
            recalls.append(tp / max(len(ref_services), 1))
        except Exception:
            precisions.append(0.0)
            recalls.append(0.0)

    n = max(len(references), 1)
    return {
        "json_validity_rate": round(valid_json / n, 3),
        "schema_completeness_rate": round(schema_valid / n, 3),
        "service_precision": round(sum(precisions) / n, 3),
        "service_recall": round(sum(recalls) / n, 3),
    }


if __name__ == "__main__":
    sample_path = Path(__file__).resolve().parents[1] / "data" / "sample_african_smes.jsonl"
    rows = [json.loads(line) for line in sample_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    oracle_preds = [json.dumps(r["output"]) for r in rows]
    metrics = evaluate_predictions(oracle_preds, [r["output"] for r in rows])
    print("Evaluation harness check (oracle sanity):", metrics)
