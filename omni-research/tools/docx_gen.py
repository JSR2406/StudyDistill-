from docx import Document
from docx.shared import Pt
import os

def generate_docx(topic, report_content, filename, output_dir="output"):
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, filename)
    doc = Document()
    
    # Add Title
    doc.add_heading(f"Research Report: {topic}", 0)
    
    # Process content
    paragraphs = report_content.split('\n')
    for p in paragraphs:
        if p.strip():
            para = doc.add_paragraph(p.strip())
            
    doc.save(filepath)
    return filepath
