from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.database import get_supabase
from app.services.embedding_service import get_embedding

router = APIRouter()

class SearchRequest(BaseModel):
    query: str
    threshold: float = Field(default=0.3, ge=0.0, le=1.0)
    limit: int = Field(default=5, ge=1, le=50)

@router.post("/search")
async def semantic_search(request: SearchRequest):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Search query cannot be empty.")
        
    try:
        supabase = get_supabase()
        
        # 1. Generate the embedding vector for the search query (384 dimensions)
        query_vector = get_embedding(request.query)
        
        # 2. Call the Supabase RPC function (match_items) to run vector similarity search
        response = supabase.rpc("match_items", {
            "query_embedding": query_vector,
            "match_threshold": request.threshold,
            "match_count": request.limit
        }).execute()
        
        results = response.data
        
        return {
            "status": "success",
            "results": results
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")
