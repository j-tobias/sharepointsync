from pathlib import Path
from pydantic_settings import BaseSettings

_ROOT = Path(__file__).parent.parent


class Settings(BaseSettings):
    db_path: str = str(_ROOT / "data/sharepointsync.db")
    host: str = "0.0.0.0"
    port: int = 8020

    model_config = {"env_file": ".env", "extra": "ignore"}
