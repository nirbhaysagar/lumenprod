-- 1. Drop existing functions/indexes that reference 1536-dimensional vectors
DROP FUNCTION IF EXISTS match_items(vector, double precision, integer);
DROP INDEX IF EXISTS items_embedding_idx;

-- 2. Alter column in items table to 384 dimensions
ALTER TABLE items ALTER COLUMN embedding TYPE vector(384);

-- 3. Recreate index for 384-dimensional vectors
CREATE INDEX IF NOT EXISTS items_embedding_idx ON items USING hnsw (embedding vector_cosine_ops);

-- 4. Recreate match_items function for 384-dimensional vectors
CREATE OR REPLACE FUNCTION match_items (
    query_embedding VECTOR(384),
    match_threshold DOUBLE PRECISION,
    match_count INT
) RETURNS TABLE (
    id BIGINT,
    content TEXT,
    summary TEXT,
    tags TEXT[],
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE,
    similarity DOUBLE PRECISION
) AS $$
    SELECT 
        items.id,
        items.content,
        items.summary,
        items.tags,
        items.metadata,
        items.created_at,
        1 - (items.embedding <=> query_embedding) AS similarity
    FROM items
    WHERE 1 - (items.embedding <=> query_embedding) > match_threshold
    ORDER BY similarity DESC
    LIMIT match_count;
$$ LANGUAGE sql;
