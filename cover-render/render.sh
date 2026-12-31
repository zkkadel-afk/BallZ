#!/usr/bin/env bash
# Temporary cover renderer (FLUX.1-schnell, Apache-2.0, via stable-diffusion.cpp on CPU). Not for main.
set -euo pipefail
NAME="$1"; SEEDS="$2"
PROMPT=$(python3 -c "import json,sys;print(json.load(open('cover-render/prompts.json'))[sys.argv[1]])" "$NAME")
mkdir -p cover-render/out
for SEED in $SEEDS; do
  /usr/bin/time -v "$SD" --diffusion-model "$M/flux.gguf" --vae "$M/ae.safetensors" --clip_l "$M/clip_l.safetensors" --t5xxl "$M/t5.gguf" \
    -p "$PROMPT" --cfg-scale 1.0 --sampling-method euler --steps 4 -W 1280 -H 720 --seed "$SEED" -t 4 \
    -o "cover-render/out/$NAME-$SEED.png" 2>&1 | grep -E "Elapsed|Maximum resident|completed|error|Error" || true
  ls -la "cover-render/out/$NAME-$SEED.png"
done
