from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.colors import HexColor, white, grey
import os

def generate_pdf(topic, report_content, filename, output_dir="output"):
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, filename)
    doc = SimpleDocTemplate(filepath, pagesize=letter, topMargin=50, bottomMargin=50)
    styles = getSampleStyleSheet()
    
    # Premium Colors
    PRIMARY_COLOR = HexColor("#1A73E8")
    TEXT_COLOR = HexColor("#202124")
    
    # Custom Styles
    title_style = ParagraphStyle(
        'TitleStyle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=PRIMARY_COLOR,
        alignment=TA_CENTER,
        spaceAfter=30
    )
    
    subheader_style = ParagraphStyle(
        'SubheaderStyle',
        parent=styles['Heading2'],
        fontSize=16,
        textColor=PRIMARY_COLOR,
        spaceBefore=15,
        spaceAfter=10
    )
    
    body_style = ParagraphStyle(
        'BodyStyle',
        parent=styles['Normal'],
        fontSize=11,
        textColor=TEXT_COLOR,
        leading=16,
        alignment=TA_LEFT,
        spaceAfter=12
    )
    
    elements = []
    
    # Add Header
    elements.append(Paragraph(f"{topic.upper()}", title_style))
    elements.append(HRFlowable(width="100%", thickness=1, color=PRIMARY_COLOR, spaceBefore=5, spaceAfter=20))
    
    # Process report content
    import re
    sections = report_content.split('\n')
    for section in sections:
        text = section.strip()
        if not text:
            continue
            
        # Basic Markdown to ReportLab Tag conversion
        # **bold** -> <b>bold</b>
        text = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', text)
        # *italic* -> <i>italic</i>
        text = re.sub(r'\*(.*?)\*', r'<i>\1</i>', text)
        
        # Basic heuristic for subheaders (shorter lines, specific keywords)
        if len(text) < 80 and any(kw in text.lower() for kw in ['summary', 'conclusion', 'findings', 'introduction', 'themes', 'insights', 'executive summary']):
            # Clean up potential tags for header check but keep them for display
            clean_text = re.sub(r'<.*?>', '', text)
            elements.append(Paragraph(text, subheader_style))
        else:
            elements.append(Paragraph(text, body_style))
            
    doc.build(elements)
    return filepath
