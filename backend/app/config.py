import os
from dotenv import load_dotenv

# Load local environment files if present
load_dotenv()

class Settings:
    PROJECT_NAME: str = "AI-First CRM HCP Module"
    # By default, use a local SQLite file database for development simplicity
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./crm_hcp.db")
    
    # Groq configuration - assume we use gemma2-9b-it as requested
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "gemma2-9b-it")
    # Context model
    GROQ_CONTEXT_MODEL: str = os.getenv("GROQ_CONTEXT_MODEL", "llama-3.3-70b-versatile")

settings = Settings()
