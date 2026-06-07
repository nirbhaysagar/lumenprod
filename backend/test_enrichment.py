import httpx
import os
import asyncio
import json
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

async def test_enrichment():
    save_url = "http://127.0.0.1:8000/save"
    test_content = (
        "FastAPI is a modern, fast (high-performance), web framework for building APIs with "
        "Python 3.8+ based on standard Python type hints. It is extremely fast compared to "
        "NodeJS and Go and has automated interactive Swagger documentation built-in."
    )
    
    payload = {
        "content": test_content,
        "metadata": {
            "source_type": "clip",
            "url": "https://fastapi.tiangolo.com/"
        }
    }
    
    print("🚀 Sending save request with long text to test AI Enrichment...")
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(save_url, json=payload, timeout=30.0)
            print("HTTP Status Code:", response.status_code)
            
            if response.status_code != 200:
                print("❌ API Ingestion Failed!")
                print("Response:", response.text)
                return
                
            data = response.json()
            print("API Response JSON:\n", json.dumps(data, indent=2))
            
            if data.get("status") == "success":
                item = data["data"]
                item_id = item["id"]
                summary = item["summary"]
                tags = item["tags"]
                
                print(f"✅ Ingestion Successful! Created Row ID: {item_id}")
                print(f"✨ AI Summary: '{summary}'")
                print(f"🏷️ AI Tags: {tags}")
                
                # Assertions
                assert summary and len(summary.strip()) > 0, "❌ Error: Summary is empty!"
                assert tags and isinstance(tags, list), "❌ Error: Tags are empty or not a list!"
                assert len(tags) >= 1, "❌ Error: Expected at least 1 tag!"
                
                print("🎉 Verification Complete: Auto-Summary and Auto-Tagging works!")
                
                # Cleanup
                supabase_url = os.getenv("SUPABASE_URL")
                supabase_key = os.getenv("SUPABASE_KEY")
                supabase = create_client(supabase_url, supabase_key)
                supabase.table("items").delete().eq("id", item_id).execute()
                print("🧹 Cleaned up verification row.")
            else:
                print("❌ API returned error status:", data)
                
        except Exception as e:
            print("❌ Test Exception encountered:")
            print(str(e))

if __name__ == "__main__":
    asyncio.run(test_enrichment())
