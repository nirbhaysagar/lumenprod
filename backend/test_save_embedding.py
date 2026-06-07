import httpx
import os
import asyncio
import json
from dotenv import load_dotenv
from supabase import create_client

# Load env variables
load_dotenv()

async def test_save_with_embedding():
    url = "http://127.0.0.1:8000/save"
    test_content = "Day 2 Test: This note will be embedded locally using sentence-transformers."
    payload = {"content": test_content}
    
    print(f"🚀 Sending POST request to local server: {url}...")
    async with httpx.AsyncClient() as client:
        try:
            # We set a long timeout since the first execution has to load the model into memory
            response = await client.post(url, json=payload, timeout=60.0)
            print("HTTP Status Code:", response.status_code)
            
            if response.status_code != 200:
                print("❌ API Save Failed!")
                print("Response text:", response.text)
                return
                
            data = response.json()
            print("API Response JSON:", json.dumps(data, indent=2))
            
            if data.get("status") == "success":
                item_id = data["data"]["id"]
                print(f"✅ API Ingestion Success! Saved item ID in DB: {item_id}")
                
                # Fetch row from database directly to inspect the vector
                supabase_url = os.getenv("SUPABASE_URL")
                supabase_key = os.getenv("SUPABASE_KEY")
                supabase = create_client(supabase_url, supabase_key)
                
                db_res = supabase.table("items").select("content, embedding").eq("id", item_id).execute()
                db_data = db_res.data
                
                if db_data:
                    embedding = db_data[0]["embedding"]
                    if embedding:
                        # embedding is returned as a list of floats
                        if isinstance(embedding, str):
                            embedding = json.loads(embedding)
                            
                        dim = len(embedding)
                        print(f"✅ Database Vector Verified!")
                        print(f"-> Content: '{db_data[0]['content']}'")
                        print(f"-> Vector Dimensions: {dim}")
                        print(f"-> Sample Values (first 5): {embedding[:5]}")
                        
                        assert dim == 384, f"❌ Error: Expected 384 dimensions, got {dim}."
                        print("🎉 Verification Complete: Day 2 Embedding works end-to-end!")
                        
                        # Clean up
                        supabase.table("items").delete().eq("id", item_id).execute()
                        print("🧹 Cleaned up verification row.")
                    else:
                        print("❌ Error: The embedding vector in the database is null!")
                else:
                    print("❌ Error: Could not find the saved item in Supabase.")
            else:
                print("❌ API returned error status:", data)
        except Exception as e:
            print("❌ Test Exception encountered:")
            print(str(e))

if __name__ == "__main__":
    asyncio.run(test_save_with_embedding())
