import os
import asyncio
from dotenv import load_dotenv

# Load env
load_dotenv()

async def test_connection():
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        print("❌ Error: SUPABASE_URL or SUPABASE_KEY not set in .env file.")
        return
        
    print(f"Connecting to Supabase at: {url}")
    
    # Try importing supabase client
    try:
        from supabase import create_client
    except ImportError:
        print("❌ Error: 'supabase' package is not installed in the python environment.")
        return

    try:
        supabase = create_client(url, key)
        print("Connected! Testing table insert on 'items' table...")
        
        # Try inserting a row
        response = supabase.table("items").insert({
            "content": "Connection verification test note."
        }).execute()
        
        inserted_data = response.data
        if inserted_data:
            print("✅ Success: Inserted row successfully!")
            print(f"Row data: {inserted_data[0]}")
            
            # Clean up the test row
            row_id = inserted_data[0]["id"]
            supabase.table("items").delete().eq("id", row_id).execute()
            print("🧹 Cleaned up verification row.")
        else:
            print("❌ Error: Insert executed but returned no data. Check table permissions or RLS policies.")
    except Exception as e:
        print("❌ Database Connection/Insert Failed!")
        print("Detail:", str(e))
        print("\nPossible solutions:")
        print("1. Make sure you have run the SQL script in schema.sql inside the Supabase SQL Editor.")
        print("2. Ensure Row Level Security (RLS) is disabled for the 'items' table, or a policy is set to allow anon inserts.")

if __name__ == "__main__":
    asyncio.run(test_connection())
