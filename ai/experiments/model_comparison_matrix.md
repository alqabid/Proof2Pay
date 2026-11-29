# Model Evaluation & Selection Matrix

| Model Candidate | Structured JSON | Reasoning | License Check | Notes |
| --- | --- | --- | --- | --- |
| Qwen2.5 / Qwen3 Instruct (7B–8B) | Strong | Strong | Apache 2.0 (verify exact checkpoint) | Strong candidate for QLoRA fine-tuning |
| Gemma 2 / Gemma 3 Instruct | Good | Good | Gemma Terms of Use | Check commercial redistribution clauses |
| Llama 3.1 / 3.2 Instruct | Strong | Strong | Llama Community License | Check MAU thresholds |

> Always evaluate baseline zero-shot performance on `ai/data/` before running LoRA/QLoRA fine-tuning.
