import click
import os
import sys
import re
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from orchestration.pipeline import ResearchPipeline
from tools.file_utils import save_json, ensure_output_dir
from tools.pdf_gen import generate_pdf
from tools.docx_gen import generate_docx
from dotenv import load_dotenv

load_dotenv()
console = Console()

@click.command()
@click.argument('topic')
@click.option('--provider', default='openai', help='LLM Provider (openai, gemini, mistral)')
@click.option('--output-dir', default='output', help='Directory to save results')
@click.option('--context-file', default=None, help='Optional UTF-8 text file containing source document/link context')
@click.option('--preview-only', is_flag=True, help='Return insights without writing report files')
def main(topic, provider, output_dir, context_file, preview_only):
    """
    OmniResearch AI - Modular Multi-Agent Research Assistant
    
    Takes a research TOPIC and generates a structured report.
    """
    console.print(Panel.fit(
        "[bold cyan]🔍 OmniResearch AI[/bold cyan]\n[dim]Multi-Agent Intelligence System[/dim]",
        border_style="cyan"
    ))
    
    console.print(f"Topic: {topic}", markup=False)
    console.print(f"[bold]Provider:[/bold] {provider}")
    console.print("-" * 40)

    try:
        source_context = None
        if context_file:
            with open(context_file, "r", encoding="utf-8") as file:
                source_context = file.read().strip()

        # Initialize Pipeline
        pipeline = ResearchPipeline(provider=provider)
        
        # Execute Pipeline
        results = pipeline.execute(topic, source_context)
        
        if results.get('status') == 'insufficient_evidence':
            console.print('Insufficient matching source evidence. Refine the topic or choose a different source.', markup=False)
            sys.exit(2)
        console.print('Evidence mode: ' + results.get('status', 'unknown'), markup=False)
        if preview_only:
            console.print("Research preview; no report files saved.", markup=False)
            console.print("Themes: " + ", ".join(results["analysis"]["themes"]), markup=False)
            console.print("Insights: " + ", ".join(results["analysis"]["insights"]), markup=False)
            return

        # CLI only: Export Results
        ensure_output_dir(output_dir)
        
        clean_topic = re.sub(r"[^a-z0-9_-]+", "_", topic.lower()).strip("_-")[:40] or "topic"
        json_path = save_json(results, f"research_{clean_topic}.json", output_dir)
        pdf_path = generate_pdf(topic, results['report'], f"report_{clean_topic}.pdf", output_dir)
        docx_path = generate_docx(topic, results['report'], f"report_{clean_topic}.docx", output_dir)
        
        # Display Summary Table
        console.print("\n[bold green]✅ Research Complete![/bold green]")
        
        table = Table(title="Generated Artifacts", show_header=True, header_style="bold magenta")
        table.add_column("Format", style="dim")
        table.add_column("Location")
        
        table.add_row("JSON (Raw Data)", json_path)
        table.add_row("PDF (Report)", pdf_path)
        table.add_row("DOCX (Report)", docx_path)
        
        console.print(table)
        
        console.print("\n[bold cyan]Preview of Key Insights:[/bold cyan]")
        themes = ", ".join(results['analysis'].get('themes', []))
        console.print(f"Themes: {themes}", markup=False)
        insights = ", ".join(results['analysis'].get('insights', []))
        console.print(f"Insights: {insights}", markup=False)
        
    except Exception as e:
        console.print("Research failed. Check provider configuration and input.", markup=False)
        sys.exit(1)

if __name__ == "__main__":
    main()
