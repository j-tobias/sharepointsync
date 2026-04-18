from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    litellm_base_url: str = "http://malve:4100/v1"
    litellm_api_key: str = "sk-BD64UaPb0AXvc8Uhv4lGew"
    litellm_model: str = "Gemma4-26B"
    db_path: str = "./data/localfeed.db"
    media_dir: str = "./data/media/images"
    host: str = "0.0.0.0"
    port: int = 8000

    model_config = {"env_file": ".env", "extra": "ignore"}
