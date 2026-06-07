import io
from pypdf import PdfReader
from docx import Document

def parse_pdf(file_bytes: bytes) -> str:
    """Extracts text page-by-page from PDF bytes."""
    pdf_file = io.BytesIO(file_bytes)
    reader = PdfReader(pdf_file)
    text = []
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text.append(page_text)
    return "\n".join(text).strip()

def parse_docx(file_bytes: bytes) -> str:
    """Extracts paragraph text from DOCX bytes."""
    docx_file = io.BytesIO(file_bytes)
    doc = Document(docx_file)
    text = []
    for para in doc.paragraphs:
        if para.text:
            text.append(para.text)
    return "\n".join(text).strip()

def parse_txt(file_bytes: bytes) -> str:
    """Decodes raw text bytes into string (handles UTF-8 and Latin-1)."""
    try:
        return file_bytes.decode("utf-8").strip()
    except UnicodeDecodeError:
        return file_bytes.decode("latin-1").strip()

def extract_text_from_file(filename: str, file_bytes: bytes) -> str:
    """
    Extracts text based on the file extension.
    Supports: .pdf, .docx, .txt, .md
    """
    ext = filename.lower().split(".")[-1]
    
    if ext == "pdf":
        return parse_pdf(file_bytes)
    elif ext == "docx":
        return parse_docx(file_bytes)
    elif ext in ["txt", "md"]:
        return parse_txt(file_bytes)
    else:
        raise ValueError(f"Unsupported file extension: .{ext}")
