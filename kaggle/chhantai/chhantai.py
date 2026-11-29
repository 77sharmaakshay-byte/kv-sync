# Nyay model se saare Nainital HC faislon ki chhantai (shreni / vishay / mudda / nateeja) — Kaggle GPU par vLLM.
# .github/workflows/chhantai.yml isko kernel 'nyay-chhantai' bana kar chalata hai; __START__ / __COUNT__ wahan se.
# Input: Kaggle dataset nyay-chhantai-input (scripts/export_chhantai.py: faisle.jsonl.gz) + nyay-model (LoRA adapter).
# Prompt bilkul training wala (kaggle/train/train_nyay.py: TASKS['vargikaran'], clip 1536 token, 70% shuru + 30% ant).
# Nateeja /kaggle/working/chhantai-<start>.jsonl (har faisla ek line) + report-<start>.json (raftaar, database se mel).
import gzip
import json
import os
import subprocess
import sys
import time

T0 = time.time()
START, COUNT = int("__START__"), int("__COUNT__")
KHAALI = "__KHAALI__" == "1"   # sirf woh faisle jinka vishay database mein khaali (pehle wahi)
LIMIT_SEC = 11 * 3600          # Kaggle session 12 ghante
BASE = "Qwen/Qwen2.5-7B-Instruct"
IN_TOK, V_TOK = 1536, 128
SYSTEM = ("Aap Indian adalaton (Supreme Court, Nainital High Court) ke faislon ki chhantai karne wale anubhavi "
          "vakeel hain. Faisla padh kar in panktiyon mein likhiye: 'Shreni:', 'Vishay:' (vishay > upvishay, "
          "';' se alag), 'Mudda:' (ho to), 'Nateeja:'. Sirf faisle se.")
ASK = "Is faisle ki shreni, vishay, mudda aur nateeja batayiye."


def log(*a):
    print(*a, f"[{time.time() - T0:.0f}s]", flush=True)


def main():
    global tok
    # vLLM ka version tay: 29 Nov ke naye version mein warm-up hamesha MiniMax ka code (cutlass) kholta tha -> T4 par fail
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "vllm==" + os.environ.get("NYAY_VLLM", "0.11.0"),
                    "transformers==4.57.1"], check=True)   # Kaggle ka transformers 5 vLLM 0.11 se mel nahi khaata
    log("vllm install ho gaya")
    import torch  # noqa: E402
    from transformers import AutoTokenizer  # noqa: E402
    from vllm import LLM, SamplingParams  # noqa: E402
    from vllm.lora.request import LoRARequest  # noqa: E402

    FILES = {f: os.path.join(r, f) for r, _, fs in os.walk("/kaggle/input") for f in fs}
    ADAPTER = os.path.dirname(FILES["adapter_config.json"])
    rank = json.load(open(FILES["adapter_config.json"])).get("r", 16)
    state = json.load(open(FILES["state.json"])) if "state.json" in FILES else {}
    src = FILES.get("faisle.jsonl.gz") or FILES["faisle.jsonl"]
    opener = gzip.open if src.endswith(".gz") else open
    rows = []
    with opener(src, "rt", encoding="utf-8") as f:
        i = 0   # kram: KHAALI ho to sirf khaali-vishay wale faislon mein
        for line in f:
            if i >= START + COUNT:
                break
            r = json.loads(line)
            if KHAALI and r["gold"].get("vishay"):
                continue
            if i >= START:
                rows.append(r)
            i += 1
    log(f"faisle {START}..{START + len(rows)} · adapter round {state.get('round')} · rank {rank}")

    tok = AutoTokenizer.from_pretrained(BASE)


    def clip(text, n=IN_TOK):
        ids = tok(text, add_special_tokens=False)["input_ids"]
        if len(ids) <= n:
            return text
        head = int(n * 0.7)
        return tok.decode(ids[:head]) + "\n[...]\n" + tok.decode(ids[-(n - head):])


    def prompt(r):
        msgs = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": "Faisla:\n" + clip(r["input"]) + "\n\n" + ASK}]
        return tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)


    def fields(text):
        d = {}
        for line in text.splitlines():
            k, _, v = line.partition(":")
            d[k.strip().lower()] = v.strip()
        vis = [x.strip() for x in d.get("vishay", "").split(";") if x.strip()]
        return {"shreni": d.get("shreni", ""), "vishay": vis, "upvishay": [x.split(">")[-1].strip() for x in vis],
                "mudda": d.get("mudda", ""), "nateeja": d.get("nateeja", "")}


    ngpu = torch.cuda.device_count()
    log("GPU:", [torch.cuda.get_device_name(i) for i in range(ngpu)])
    llm = LLM(model=BASE, dtype="half", tensor_parallel_size=ngpu, enable_lora=True,
              max_lora_rank=max(8, 1 << (rank - 1).bit_length()), max_model_len=IN_TOK + 512,
              gpu_memory_utilization=0.85, enforce_eager=True, max_num_seqs=96)   # penalty hatne ke baad memory mein jagah (500 ke test mein 48 par ~0.5 faisle/sec)
    sp = SamplingParams(temperature=0, max_tokens=V_TOK)   # repetition penalty T4 par OOM (29 Nov); chhota jawab, zaroorat nahi
    lora = LoRARequest("nyay", 1, ADAPTER)
    log("model taiyaar")

    OUT = f"/kaggle/working/chhantai-{'k' if KHAALI else ''}{START}.jsonl"
    agree = {"shreni": [0, 0], "nateeja": [0, 0], "vishay": [0, 0]}
    done, B = 0, 1000
    with open(OUT, "w", encoding="utf-8") as out:
        for i in range(0, len(rows), B):
            if time.time() - T0 > LIMIT_SEC:
                log("samay khatam, yahan ruke:", START + i)
                break
            part = rows[i:i + B]
            res = llm.generate([prompt(r) for r in part], sp, lora_request=lora, use_tqdm=False)
            for r, o in zip(part, res):
                text = o.outputs[0].text.strip()
                f = fields(text)
                out.write(json.dumps({"id": r["id"], "case_no": r["case_no"], "cnr": r["cnr"], "date": r["date"], **f,
                                      "raw": text[:600]}, ensure_ascii=False) + "\n")
                g = r["gold"]
                for k in ("shreni", "nateeja"):
                    if g.get(k):
                        agree[k][1] += 1
                        agree[k][0] += f[k] == g[k]
                if g.get("vishay"):
                    agree["vishay"][1] += 1
                    agree["vishay"][0] += bool(f["upvishay"]) and f["upvishay"][0] in g["vishay"]
            done += len(part)
            sec = time.time() - T0
            log(f"{START + done} tak · {done / max(sec, 1):.2f} faisle/sec (install aur load mila kar)")
    report = {"start": START, "khaali": KHAALI, "count": done, "seconds": round(time.time() - T0), "gpus": ngpu,
              "adapter_round": state.get("round"),
              "mel": {k: (round(a / n, 3) if n else None, n) for k, (a, n) in agree.items()}}
    json.dump(report, open(f"/kaggle/working/report-{'k' if KHAALI else ''}{START}.json", "w"), indent=1)
    log(report)


# vLLM do GPU ke liye naye process 'spawn' karta hai; woh is file ko dobara import karte hain —
# isliye saara kaam sirf asli process mein (warna har process model dobara load karta: 29 Nov ki galti)
if __name__ == "__main__":
    main()
