import json
import os
import logging
from pathlib import Path
from typing import Any, Dict

def save_json(data: Dict[str, Any], filename: str, output_dir: str = "output"):
    os.makedirs(output_dir, exist_ok=True)
    filepath = Path(output_dir) / filename
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=4, ensure_ascii=False)
    return str(filepath)

def ensure_output_dir(output_dir: str = "output"):
    os.makedirs(output_dir, exist_ok=True)

def get_logger(name: str):
    logger = logging.getLogger(name)
    if not logger.handlers:
        logger.setLevel(logging.INFO)
        formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
        
        # Console handler
        ch = logging.StreamHandler()
        ch.setFormatter(formatter)
        logger.addHandler(ch)
        
        # File handler
        if os.getenv("STUDYDISTILL_PREVIEW_ONLY") != "1":
            fh = logging.FileHandler("omni_research.log")
            fh.setFormatter(formatter)
            logger.addHandler(fh)
    return logger
