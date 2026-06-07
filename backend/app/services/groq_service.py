import httpx
from app.config import settings

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

async def generate_chat_response(messages: list[dict], model: str = "llama-3.3-70b-versatile") -> str:
    """
    Sends a chat completion request to the Groq API using an OpenAI-compatible endpoint.
    Uses 'llama-3.3-70b-versatile' as the default high-quality reasoning model.
    """
    api_key = settings.GROQ_API_KEY
    if not api_key:
        raise ValueError("GROQ_API_KEY must be set in environment variables (.env).")

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.2,
        "max_tokens": 1024
    }
    
    async with httpx.AsyncClient() as client:
        response = await client.post(GROQ_API_URL, headers=headers, json=payload, timeout=45.0)
        
        if response.status_code != 200:
            raise Exception(f"Groq API request failed with status {response.status_code}: {response.text}")
            
        res_json = response.json()
        try:
            return res_json["choices"][0]["message"]["content"]
        except (KeyError, IndexModule) as e:
            raise Exception(f"Invalid response format from Groq API: {res_json}")
