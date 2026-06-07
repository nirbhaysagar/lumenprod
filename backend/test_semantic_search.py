import httpx
import os
import asyncio
import json
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

async def test_search():
    # Supabase connection for direct DB operations (seeding/cleanup)
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_KEY")
    supabase = create_client(supabase_url, supabase_key)

    # local server search endpoint
    search_url = "http://127.0.0.1:8000/search"
    save_url = "http://127.0.0.1:8000/save"

    # Seed data details
    seed_notes = [
        {"content": "MCP is an open standard protocol that connects AI models to data sources."},
        {"content": "I need to buy apples, bananas, and yogurt from the grocery store tomorrow."},
        {"content": "Python is a versatile programming language used widely in data science."}
    ]
    
    seeded_ids = []

    print("🌱 Seeding test data via /save endpoint...")
    async with httpx.AsyncClient() as client:
        for note in seed_notes:
            res = await client.post(save_url, json=note, timeout=20.0)
            if res.status_code == 200:
                data = res.json()
                note_id = data["data"]["id"]
                seeded_ids.append(note_id)
                print(f"-> Saved: '{note['content'][:30]}...' with ID: {note_id}")
            else:
                print(f"❌ Failed to seed note: {note['content']}")
                return

        print("\n🔍 Running Semantic Search Tests...")
        
        # Test Query 1: Concept matches Note A (MCP)
        query1 = "AI context tools"
        print(f"\n1. Searching for: '{query1}'")
        res1 = await client.post(search_url, json={"query": query1, "threshold": 0.2, "limit": 3})
        print("Status:", res1.status_code)
        results1 = res1.json().get("results", [])
        
        for idx, item in enumerate(results1):
            print(f"   [{idx + 1}] Similarity: {item['similarity']:.4f} | ID: {item['id']} | Content: '{item['content']}'")
            
        if results1 and "MCP" in results1[0]["content"]:
            print("✅ Success: Note A (MCP) ranked #1!")
        else:
            print("❌ Failure: Note A (MCP) did not rank #1.")

        # Test Query 2: Concept matches Note B (Shopping list)
        query2 = "shopping list"
        print(f"\n2. Searching for: '{query2}'")
        res2 = await client.post(search_url, json={"query": query2, "threshold": 0.2, "limit": 3})
        print("Status:", res2.status_code)
        results2 = res2.json().get("results", [])
        
        for idx, item in enumerate(results2):
            print(f"   [{idx + 1}] Similarity: {item['similarity']:.4f} | ID: {item['id']} | Content: '{item['content']}'")
            
        if results2 and "grocery store" in results2[0]["content"]:
            print("✅ Success: Note B (Grocery list) ranked #1!")
        else:
            print("❌ Failure: Note B (Grocery list) did not rank #1.")

        # Test Query 3: Concept matches Note C (Python coding)
        query3 = "writing code"
        print(f"\n3. Searching for: '{query3}'")
        res3 = await client.post(search_url, json={"query": query3, "threshold": 0.2, "limit": 3})
        print("Status:", res3.status_code)
        results3 = res3.json().get("results", [])
        
        for idx, item in enumerate(results3):
            print(f"   [{idx + 1}] Similarity: {item['similarity']:.4f} | ID: {item['id']} | Content: '{item['content']}'")
            
        if results3 and "Python" in results3[0]["content"]:
            print("✅ Success: Note C (Python) ranked #1!")
        else:
            print("❌ Failure: Note C (Python) did not rank #1.")

        # Clean up seeded items
        print("\n🧹 Cleaning up seeded test rows from database...")
        for nid in seeded_ids:
            supabase.table("items").delete().eq("id", nid).execute()
        print("Done!")

if __name__ == "__main__":
    asyncio.run(test_search())
