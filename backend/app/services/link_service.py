from supabase import Client

async def detect_and_save_links(supabase: Client, item_id: int, embedding: list[float], threshold: float = 0.35) -> int:
    """
    Finds up to the top 3 most semantically similar notes in the database
    (excluding the note itself), saves these connections in the 'item_relations' table,
    and returns the count of connections established.
    
    A threshold of 0.35 is recommended for all-MiniLM-L6-v2 to catch moderately related notes
    while filtering out unrelated contents.
    """
    if not embedding:
        return 0
        
    try:
        # 1. Query Supabase using match_items function
        # Request 4 matches (just in case the newly created item itself is returned in results)
        response = supabase.rpc("match_items", {
            "query_embedding": embedding,
            "match_threshold": threshold,
            "match_count": 4
        }).execute()
        
        matches = response.data or []
        
        # 2. Filter out the current item itself from results
        related_items = [m for m in matches if m["id"] != item_id][:3]
        
        if not related_items:
            return 0
            
        # 3. Construct rows for bulk insert into item_relations
        relations_data = []
        for match in related_items:
            relations_data.append({
                "source_id": item_id,
                "target_id": match["id"],
                "similarity": match["similarity"]
            })
            
        # Bulk insert the relations
        supabase.table("item_relations").insert(relations_data).execute()
        return len(relations_data)
        
    except Exception as e:
        print(f"⚠️ Link Detection Error: {e}")
        return 0
