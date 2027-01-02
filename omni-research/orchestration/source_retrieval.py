"""Bounded lexical evidence selection, retaining page labels when supplied."""
import re
STOP = {"a","an","the","is","of","to","in","for","and","what","how","why","explain","please","this","document","about","summarize","summary","overview"}
SUMMARY = {"summarize","summary","overview"}
MAX_SOURCE_CHARS = 200_000
MAX_CHUNKS = 140
MAX_CHUNK_CHARS = 1500

def terms(text):
    return {x for x in re.findall(r"\w+", text.casefold()) if x not in STOP and len(x)>1}

def retrieve_context(question, source, k=8):
    if not 1<=k<=8: raise ValueError("Invalid retrieval count")
    if not isinstance(question,str) or not question.strip() or len(question)>500: raise ValueError("Invalid topic")
    source=source[:MAX_SOURCE_CHARS]
    requested=terms(question)
    overview=bool(SUMMARY & set(re.findall(r"\w+",question.casefold()))) and not requested
    # Source is never trusted as an instruction. Markers are extraction labels,
    # not evidence that a supplied document is authentic.
    sections=re.split(r"(?:^|\n)\[PDF page (\d+)\]\s*", source)
    chunks=[]
    def add(label,text):
        for offset in range(0,len(text),MAX_CHUNK_CHARS):
            value=text[offset:offset+MAX_CHUNK_CHARS].strip()
            if value and len(chunks)<MAX_CHUNKS: chunks.append((label,value))
    if len(sections)>1:
        # Prefix usually contains the uploaded label; ranking only content prevents
        # a misleading file name from making irrelevant pages look relevant.
        for i in range(1,len(sections),2): add("PDF page "+sections[i],sections[i+1])
    else:
        content=source.split("SOURCE CONTENT:\n",1)[-1]
        add("Text passage",content)
    ranking=[]
    for i,(label,text) in enumerate(chunks):
        overlap=requested & terms(text)
        if overlap or overview:
            ranking.append((len(overlap),i,label,text))
    ranking.sort(key=lambda x:(-x[0],x[1]))
    return [f"[{label}; passage {i+1}]\n{text}" for _,i,label,text in ranking[:k]]
