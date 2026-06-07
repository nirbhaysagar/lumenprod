from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from pydantic import BaseModel
from app.database import get_supabase
from app.services.embedding_service import get_embedding
from app.services.enrichment_service import generate_summary_and_tags
from app.services.link_service import detect_and_save_links
from app.services.parser_service import extract_text_from_file
from datetime import datetime
import json

router = APIRouter()

class SaveRequest(BaseModel):
    content: str
    metadata: dict = {}

@router.post("/save")
async def save_item(request: SaveRequest):
    if not request.content.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty.")
    
    try:
        supabase = get_supabase()
        
        # 1. Generate local 384-dim vector embedding
        vector = get_embedding(request.content)
        
        # 2. Extract summary and tags using Llama 3.3 (via Groq)
        summary, tags = await generate_summary_and_tags(request.content)
        
        # 3. Insert content + embedding + summary + tags + metadata into 'items'
        response = supabase.table("items").insert({
            "content": request.content,
            "embedding": vector,
            "summary": summary,
            "tags": tags,
            "metadata": request.metadata,
            "created_at": datetime.utcnow().isoformat()
        }).execute()
        
        inserted_rows = response.data
        
        if not inserted_rows:
            raise HTTPException(status_code=500, detail="Failed to save item to database.")
            
        row = inserted_rows[0]
        
        # 4. Detect and save semantic links in item_relations table
        related_count = await detect_and_save_links(supabase, row["id"], vector)
        
        # Clean up response payload (hide vector to save bandwidth)
        result = row.copy()
        result.pop("embedding", None)
        result["related_count"] = related_count
            
        return {
            "status": "success",
            "data": result
        }
    except ValueError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@router.post("/save/file")
async def save_file(file: UploadFile = File(...), metadata: str = Form(None)):
    try:
        # 1. Read file bytes
        file_bytes = await file.read()
        
        # 2. Parse text from file bytes
        try:
            content = extract_text_from_file(file.filename, file_bytes)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
            
        if not content.strip():
            raise HTTPException(status_code=400, detail="Uploaded file does not contain readable text.")
            
        # 3. Parse optional metadata form field
        parsed_metadata = {}
        if metadata:
            try:
                parsed_metadata = json.loads(metadata)
            except json.JSONDecodeError:
                pass
                
        # Inject file source properties into metadata
        parsed_metadata.update({
            "filename": file.filename,
            "source_type": "file"
        })
        
        supabase = get_supabase()
        
        # 4. Ingest parsed content into second brain loop
        vector = get_embedding(content)
        summary, tags = await generate_summary_and_tags(content)
        
        response = supabase.table("items").insert({
            "content": content,
            "embedding": vector,
            "summary": summary,
            "tags": tags,
            "metadata": parsed_metadata,
            "created_at": datetime.utcnow().isoformat()
        }).execute()
        
        inserted_rows = response.data
        if not inserted_rows:
            raise HTTPException(status_code=500, detail="Failed to save parsed file content to database.")
            
        row = inserted_rows[0]
        
        # 5. Link detection
        related_count = await detect_and_save_links(supabase, row["id"], vector)
        
        result = row.copy()
        result.pop("embedding", None)
        result["related_count"] = related_count
        
        return {
            "status": "success",
            "data": result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"File ingestion failed: {str(e)}")



