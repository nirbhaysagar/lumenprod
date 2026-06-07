import httpx
import os
import asyncio
import json
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

async def test_rag():
    # Supabase connection for direct DB operations (seeding/cleanup)
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_KEY")
    supabase = create_client(supabase_url, supabase_key)

    # API endpoints
    save_url = "http://127.0.0.1:8000/save"
    chat_url = "http://127.0.0.1:8000/chat"

    # Seed factual notes
    seed_notes = [
        {"content": "Ajay's favorite food is sushi, and he likes to eat it on Friday evenings."},
        {"content": "The Lumen MVP pricing is set to fifteen dollars per month."}
    ]
    
    seeded_ids = []

    print("🌱 Seeding RAG test facts...")
    async with httpx.AsyncClient() as client:
        for note in seed_notes:
            res = await client.post(save_url, json=note, timeout=20.0)
            if res.status_code == 200:
                data = res.json()
                note_id = data["data"]["id"]
                seeded_ids.append(note_id)
                print(f"-> Seeded: '{note['content'][:35]}...' ID: {note_id}")
            else:
                print("❌ Failed to seed note:", res.text)
                return

        print("\n🤖 Running RAG Chat Pipeline Tests (via Groq)...")
        
        # Test Query 1: Costs
        question1 = "How much does the Lumen MVP cost?"
        print(f"\nQuestion 1: '{question1}'")
        res1 = await client.post(chat_url, json={"question": question1, "limit": 3}, timeout=30.0)
        
        if res1.status_code == 200:
            data1 = res1.json()
            print("Answer:", data1["answer"])
            print("Sources used:")
            for s in data1["sources"]:
                print(f"  - ID {s['id']}: {s['content']}")
                
            # Verify the answer has citations and correct info
            ans = data1["answer"].lower()
            if ("fifteen" in ans or "$15" in ans or "15" in ans) and ("[" in ans and "]" in ans):
                print("✅ Test 1 Success: Correct price answered with citations!")
            else:
                print("❌ Test 1 Failed: Price or citation format missing.")
        else:
            print("❌ Chat endpoint failed:", res1.text)

        # Test Query 2: Ajay's food
        question2 = "What is Ajay's favorite food and when does he eat it?"
        print(f"\nQuestion 2: '{question2}'")
        res2 = await client.post(chat_url, json={"question": question2, "limit": 3}, timeout=30.0)
        
        if res2.status_code == 200:
            data2 = res2.json()
            print("Answer:", data2["answer"])
            print("Sources used:")
            for s in data2["sources"]:
                print(f"  - ID {s['id']}: {s['content']}")
                
            ans = data2["answer"].lower()
            if "sushi" in ans and "friday" in ans and ("[" in ans and "]" in ans):
                print("✅ Test 2 Success: Correct food and time answered with citations!")
            else:
                print("❌ Test 2 Failed: Answer or citation format missing.")
        else:
            print("❌ Chat endpoint failed:", res2.text)

        # Clean up seeded items
        print("\n🧹 Cleaning up seeded RAG test facts from database...")
        for nid in seeded_ids:
            supabase.table("items").delete().eq("id", nid).execute()
        print("Done!")

if __name__ == "__main__":
    asyncio.run(test_rag())
