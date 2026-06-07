import httpx
import os
import asyncio
import json
from dotenv import load_dotenv
from supabase import create_client
from docx import Document

load_dotenv()

async def test_file_upload():
    # Setup Supabase client for cleanup
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_KEY")
    supabase = create_client(supabase_url, supabase_key)

    save_file_url = "http://127.0.0.1:8000/save/file"
    
    # 1. Create mock TXT file
    txt_filename = "mock_research_paper.txt"
    txt_content = (
        "Quantum computing is a rapidly-emerging technology that harnesses the laws of quantum "
        "mechanics to solve problems too complex for classical computers. It utilizes qubits, "
        "superposition, and entanglement to perform calculations at unprecedented speeds."
    )
    with open(txt_filename, "w", encoding="utf-8") as f:
        f.write(txt_content)
        
    # 2. Create mock DOCX file programmatically
    docx_filename = "mock_business_plan.docx"
    doc = Document()
    doc.add_paragraph(
        "Lumen is a personal second brain SaaS application that charges a subscription fee "
        "of fifteen dollars per month. It captures web clips, notes, and PDF files, "
        "providing a cited chat search interface powered by vector database similarity."
    )
    doc.save(docx_filename)

    seeded_ids = []

    print("🚀 Starting File Ingestion Verification tests...")
    
    async with httpx.AsyncClient() as client:
        # Test 1: Upload TXT file
        print(f"\n1. Uploading TXT file: '{txt_filename}'")
        with open(txt_filename, "rb") as f:
            files = {"file": (txt_filename, f, "text/plain")}
            data = {"metadata": json.dumps({"test_run": "true"})}
            
            res_txt = await client.post(save_file_url, files=files, data=data, timeout=30.0)
            
        print("HTTP Status Code:", res_txt.status_code)
        if res_txt.status_code == 200:
            res_data = res_txt.json()
            print("API Response JSON:\n", json.dumps(res_data, indent=2))
            
            item = res_data["data"]
            seeded_ids.append(item["id"])
            print(f"✅ TXT Ingestion Success! Created Row ID: {item['id']}")
            print(f"✨ AI Summary: '{item['summary']}'")
            print(f"🏷️ AI Tags: {item['tags']}")
            assert "quantum" in item["summary"].lower() or "quantum" in str(item["tags"]).lower(), "❌ Error: AI failed to identify quantum computing topic."
        else:
            print("❌ TXT Ingestion Failed:", res_txt.text)

        # Test 2: Upload DOCX file
        print(f"\n2. Uploading DOCX file: '{docx_filename}'")
        with open(docx_filename, "rb") as f:
            files = {"file": (docx_filename, f, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
            data = {"metadata": json.dumps({"test_run": "true"})}
            
            res_docx = await client.post(save_file_url, files=files, data=data, timeout=30.0)
            
        print("HTTP Status Code:", res_docx.status_code)
        if res_docx.status_code == 200:
            res_data = res_docx.json()
            print("API Response JSON:\n", json.dumps(res_data, indent=2))
            
            item = res_data["data"]
            seeded_ids.append(item["id"])
            print(f"✅ DOCX Ingestion Success! Created Row ID: {item['id']}")
            print(f"✨ AI Summary: '{item['summary']}'")
            print(f"🏷️ AI Tags: {item['tags']}")
            assert "lumen" in item["summary"].lower() or "pricing" in item["summary"].lower() or "lumen" in str(item["tags"]).lower(), "❌ Error: AI failed to identify Lumen business details."
        else:
            print("❌ DOCX Ingestion Failed:", res_docx.text)

        # Clean up local mock files
        print("\n🧹 Cleaning up local mock files...")
        if os.path.exists(txt_filename):
            os.remove(txt_filename)
        if os.path.exists(docx_filename):
            os.remove(docx_filename)
            
        # Clean up database records
        print("🧹 Cleaning up database records...")
        for nid in seeded_ids:
            supabase.table("items").delete().eq("id", nid).execute()
        print("Verification complete!")

if __name__ == "__main__":
    asyncio.run(test_file_upload())
