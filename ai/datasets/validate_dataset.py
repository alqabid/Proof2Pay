import json
from pathlib import Path
import sys

sys.path.append(str(Path(__file__).resolve().parents[1]))
from datasets.schema import TrainingExample


def validate_jsonl(path: Path) -> tuple[int, list[str]]:
    valid_count = 0
    errors: list[str] = []
    for line_num, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            TrainingExample.model_validate(json.loads(line))
            valid_count += 1
        except Exception as exc:
            errors.append(f"Line {line_num}: {exc}")
    return valid_count, errors


if __name__ == "__main__":
    sample_path = Path(__file__).resolve().parents[1] / "data" / "sample_african_smes.jsonl"
    count, errs = validate_jsonl(sample_path)
    print(f"Validated {count} examples, {len(errs)} error(s).")
    if errs:
        for e in errs:
            print(e)
        sys.exit(1)
