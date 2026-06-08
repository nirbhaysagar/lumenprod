from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.database import get_supabase
from app.services.embedding_service import get_embedding
from app.services.groq_service import generate_chat_response

router = APIRouter()

class ChatRequest(BaseModel):
    question: str
    limit: int = Field(default=5, ge=1, le=10)
    tag: str = None

@router.post("/chat")
async def chat_endpoint(request: ChatRequest):
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
        
    try:
        supabase = get_supabase()
        
        # 1. Generate embedding vector for the question (384 dimensions)
        query_vector = get_embedding(request.question)
        
        # 2. Retrieve top matching items from database
        # Fetch more to allow for tag filter if specified
        fetch_limit = request.limit * 3 if request.tag else request.limit
        response = supabase.rpc("match_items", {
            "query_embedding": query_vector,
            "match_threshold": 0.25,
            "match_count": fetch_limit
        }).execute()
        
        sources = response.data or []
        
        # Apply tag filter in-memory if specified
        if request.tag:
            sources = [
                s for s in sources 
                if s.get("tags") and request.tag.lower() in [t.lower() for t in s["tags"]]
            ]
            
        sources = sources[:request.limit]
        
        # 3. Construct the RAG context string
        context_str = ""
        for idx, item in enumerate(sources):
            context_str += f"Source [{idx + 1}] (ID: {item['id']}):\n{item['content']}\n\n"
            
        # 4. Formulate the system prompt
        system_prompt = (
            "You are Lumen, a personal second brain assistant. "
            "Your goal is to answer the user's question using ONLY the provided sources of knowledge.\n"
            "If the provided sources do not contain enough information to answer, explain that you don't know "
            "based on the saved items. Do not extrapolate beyond the context.\n"
            "CRITICAL: You MUST include inline citations like [1] or [2] (matching the source index) for every claim "
            "you make that is based on the sources. Always cite your sources in the text."
        )
        
        # Include context in the user message or as a separate system prompt
        user_message_content = (
            f"Here are the sources of knowledge:\n\n{context_str}\n"
            f"Question: {request.question}"
        )
        
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message_content}
        ]
        
        # 5. Call Groq service to get the response
        answer = await generate_chat_response(messages)
        
        # 6. Return answer and original source cards (excluding vectors)
        cleaned_sources = []
        for s in sources:
            s_copy = s.copy()
            s_copy.pop("embedding", None)
            cleaned_sources.append(s_copy)
            
        return {
            "status": "success",
            "answer": answer,
            "sources": cleaned_sources
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat generation failed: {str(e)}")
