import json
from app.services.groq_service import generate_chat_response

async def generate_summary_and_tags(content: str) -> tuple[str, list[str]]:
    """
    Sends text to Groq (Llama 3.3) and requests a 2-sentence summary and 3-5 tags in JSON format.
    Returns a tuple: (summary: str, tags: list[str])
    """
    if not content or not content.strip():
        return "", []

    system_prompt = (
        "You are an expert content analyzer.\n"
        "Your task is to analyze the provided text and extract a summary and tags.\n"
        "You MUST respond ONLY with a valid JSON object matching this schema:\n"
        "{\n"
        "  \"summary\": \"A concise 1-2 sentence summary of the text.\",\n"
        "  \"tags\": [\"tag1\", \"tag2\", \"tag3\"]\n"
        "}\n"
        "Instructions:\n"
        "1. The 'summary' must be a maximum of 2 sentences.\n"
        "2. The 'tags' list must contain between 3 to 5 lowercase topic or entity tags.\n"
        "3. Do NOT include any markdown formatting (like ```json), no conversational filler, and no extra text outside the JSON object."
    )

    user_prompt = f"Analyze this text:\n\n{content}"

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt}
    ]

    try:
        raw_response = await generate_chat_response(messages)
        
        # Clean response in case the model wraps it in markdown backticks
        clean_response = raw_response.strip()
        if clean_response.startswith("```json"):
            clean_response = clean_response[7:]
        if clean_response.endswith("```"):
            clean_response = clean_response[:-3]
        clean_response = clean_response.strip()
        
        # Parse JSON
        data = json.loads(clean_response)
        summary = data.get("summary", "").strip()
        tags = data.get("tags", [])
        
        # Format/Clean tags
        cleaned_tags = []
        for tag in tags:
            tag_str = str(tag).strip().lower().replace(" ", "-")
            if tag_str:
                cleaned_tags.append(tag_str)
                
        # Constrain tag list size between 3 and 5, fallback if empty
        cleaned_tags = cleaned_tags[:5]
        if not cleaned_tags:
            cleaned_tags = ["uncategorized"]
            
        return summary, cleaned_tags
        
    except Exception as e:
        print(f"⚠️ Summary/Tagging failed: {e}")
        # Fallback values to keep ingestion working even if LLM fails
        words = content.split()
        fallback_summary = " ".join(words[:15]) + "..." if len(words) > 15 else content
        return fallback_summary, ["imported"]
