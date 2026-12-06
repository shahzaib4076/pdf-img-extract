"""Export the OpenAPI schema consumed by the frontend type generator."""
import json
from pathlib import Path

from main import app

OUTPUT = Path(__file__).resolve().parent.parent / "docs" / "api" / "openapi.json"


def main() -> None:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(app.openapi(), indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
