from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes import save, search, chat

app = FastAPI(title="Lumen Brain API", version="0.1.0")

# Enable CORS for Chrome Extension and Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(save.router, tags=["Capture"])
app.include_router(search.router, tags=["Retrieval"])
app.include_router(chat.router, tags=["Retrieval"])

@app.get("/")
async def root():
    return {"message": "Lumen Brain API is running."}
