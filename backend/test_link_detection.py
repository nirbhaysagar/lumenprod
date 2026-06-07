import httpx
import os
import asyncio
import json
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

async def test_links():
    # Setup clients
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_KEY")
    supabase = create_client(supabase_url, supabase_key)

    save_url = "http://127.0.0.1:8000/save"
    
    # 1. Prepare seed notes
    seed_notes = [
        # AI related
        {"content": "Machine learning model development relies on selecting good hyper-parameters."},
        {"content": "Deep learning models are a sub-field of machine learning algorithms."},
        # Unrelated (Baking)
        {"content": "A traditional sourdough bread recipe uses only flour, water, and salt."}
    ]
    
    seeded_ids = []

    print("🌱 Seeding initial notes...")
    async with httpx.AsyncClient() as client:
        for note in seed_notes:
            res = await client.post(save_url, json=note, timeout=20.0)
            if res.status_code == 200:
                data = res.json()
                note_id = data["data"]["id"]
                seeded_ids.append(note_id)
                print(f"-> Seeded ID {note_id}: '{note['content'][:40]}...'")
            else:
                print("❌ Seeding failed:", res.text)
                return

        # 2. Ingest the target note (highly related to machine learning, unrelated to baking)
        target_note = {
            "content": "Training artificial neural networks is standard practice in modern machine learning."
        }
        
        print("\n🚀 Ingesting target note to trigger Link Detection...")
        res_target = await client.post(save_url, json=target_note, timeout=30.0)
        
        if res_target.status_code != 200:
            print("❌ Target ingestion failed:", res_target.text)
            # Cleanup
            for nid in seeded_ids:
                supabase.table("items").delete().eq("id", nid).execute()
            return
            
        target_data = res_target.json()
        target_id = target_data["data"]["id"]
        related_count = target_data["data"]["related_count"]
        
        print("API Response JSON:\n", json.dumps(target_data, indent=2))
        print(f"\n✅ Target Note Saved with ID: {target_id}")
        print(f"🔗 Reported Related Count: {related_count}")
        
        # 3. Direct DB check on relations
        print("\n🔍 Checking DB relations in 'item_relations' table...")
        relations_res = supabase.table("item_relations").select("*").eq("source_id", target_id).execute()
        relations = relations_res.data
        
        print(f"Found {len(relations)} rows in item_relations table:")
        for r in relations:
            # Get target item content
            item_res = supabase.table("items").select("content").eq("id", r["target_id"]).execute()
            item_content = item_res.data[0]["content"] if item_res.data else "Unknown"
            print(f"   - Linked to ID {r['target_id']} (Similarity: {r['similarity']:.4f}) | Content: '{item_content[:40]}...'")

        # Assertions
        assert related_count >= 1, "❌ Error: Expected related count to be at least 1!"
        assert len(relations) == related_count, "❌ Error: API related_count does not match database relations rows!"
        
        # Check that we did NOT link to the sourdough note (seeded_ids[2])
        unrelated_id = seeded_ids[2]
        linked_ids = [r["target_id"] for r in relations]
        assert unrelated_id not in linked_ids, f"❌ Error: Target note linked to unrelated note ID {unrelated_id}!"
        print("✅ Success: Linked to related ML notes, and correctly ignored unrelated sourdough recipe note.")

        # Cleanup
        print("\n🧹 Cleaning up seeded notes from database...")
        all_ids = seeded_ids + [target_id]
        for nid in all_ids:
            supabase.table("items").delete().eq("id", nid).execute()
        print("Done!")

if __name__ == "__main__":
    asyncio.run(test_links())
