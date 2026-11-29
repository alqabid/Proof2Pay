"""
Proof2Pay Africa — Parameter-Efficient Fine-Tuning (LoRA / QLoRA) Pipeline.
Run only after human-reviewed African SME datasets pass validation & baseline eval.
"""
import json
from pathlib import Path
import yaml


SYSTEM_PROMPT = (
    "You are Proof2Pay Business Intelligence. Analyze the African business owner's request "
    "in plain English and return strict JSON matching StructuredBusinessOutput. "
    "Never invent market prices or assume missing requirements."
)


def format_prompt(example: dict) -> str:
    return (
        f"<|system|>\n{SYSTEM_PROMPT}\n"
        f"<|user|>\nCountry: {example['country']}\nRequest: {example['input']}\n"
        f"<|assistant|>\n{json.dumps(example['output'], ensure_ascii=False)}"
    )


def main(config_path: Path):
    cfg = yaml.safe_load(config_path.read_text(encoding="utf-8"))
    print(f"Loaded training config for base model: {cfg['model']['base_model']}")
    print("To run GPU fine-tuning, install ai/requirements.txt and launch with accelerate:")
    print("  accelerate launch training/train_lora.py")


if __name__ == "__main__":
    main(Path(__file__).resolve().parents[1] / "configs" / "lora_qwen3_8b.yaml")
