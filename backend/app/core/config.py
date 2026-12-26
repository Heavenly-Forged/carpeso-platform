from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "CARPESO API"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    FRONTEND_URL: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def frontend_origins(self) -> list[str]:
        """FRONTEND_URL may hold several comma-separated origins."""
        return [o.strip().rstrip("/") for o in self.FRONTEND_URL.split(",") if o.strip()]

    @property
    def cross_site_cookies(self) -> bool:
        """True when deployed: the frontend and API live on different HTTPS sites."""
        return self.ENVIRONMENT == "production" or any(
            o.startswith("https://") for o in self.frontend_origins
        )


settings = Settings()
