import hashlib
import json
from pathlib import Path
from sklearn.model_selection import train_test_split


def clean_and_split(
    input_path: Path,
    output_dir: Path,
    seed: int = 42,
) -> dict[str, int]:
    """Deduplicate by normalized input text and split into train/val/test."""
    seen_hashes: set[str] = set()
    records: list[dict] = []

    for line in input_path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        norm_hash = hashlib.sha256(row["input"].strip().lower().encode("utf-8")).hexdigest()
        if norm_hash in seen_hashes:
            continue
        seen_hashes.add(norm_hash)
        records.append(row)

    output_dir.mkdir(parents=True, exist_ok=True)
    if len(records) < 5:
        (output_dir / "train.jsonl").write_text(
            "\n".join(json.dumps(r) for r in records) + "\n", encoding="utf-8"
        )
        return {"train": len(records), "val": 0, "test": 0}

    train, temp = train_test_split(records, test_size=0.3, random_state=seed)
    val, test = train_test_split(temp, test_size=0.5, random_state=seed)

    for name, split in [("train", train), ("val", val), ("test", test)]:
        (output_dir / f"{name}.jsonl").write_text(
            "\n".join(json.dumps(r) for r in split) + "\n", encoding="utf-8"
        )
    return {"train": len(train), "val": len(val), "test": len(test)}


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    counts = clean_and_split(
        root / "data" / "sample_african_smes.jsonl",
        root / "data" / "processed",
    )
    print(f"Split complete: {counts}")
