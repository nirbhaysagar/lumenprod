from sentence_transformers import SentenceTransformer

_model = None

def get_embedding_model() -> SentenceTransformer:
    global _model
    if _model is None:
        print("Loading local SentenceTransformer model (all-MiniLM-L6-v2)...")
        # Downloads model once (~90MB) and loads it locally
        _model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
        print("Model loaded successfully.")
    return _model

def get_embedding(text: str) -> list[float]:
    if not text or not text.strip():
        return []
    model = get_embedding_model()
    # encode returns a numpy array, convert to standard python list of floats
    embedding = model.encode(text)
    return embedding.tolist()
