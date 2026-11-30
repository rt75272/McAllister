#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

uv run --locked --extra test --no-sync python -m pytest "$@"
node --test tests/*.js
