import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv(override=True)

from .routers import documents, validations

app = FastAPI(
    title="Document Analysis API",
    description="AI-powered document field extraction and cross-validation",
    version="1.0.0",
)

allowed_origins = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(documents.router)
app.include_router(validations.router)


@app.get("/health")
async def health():
    return {"status": "ok"}
