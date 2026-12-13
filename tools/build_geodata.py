"""Compatibility entry point. The TS scene registry owns the model coordinates."""
from pathlib import Path
import subprocess

if __name__ == "__main__":
    subprocess.run(["node", "tools/build_geodata.mjs"], cwd=Path(__file__).resolve().parents[1], check=True)
