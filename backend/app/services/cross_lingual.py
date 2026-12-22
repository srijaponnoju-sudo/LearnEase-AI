"""Cross-lingual script detection, normalization, and STEM concept bridge (Telugu, Hindi, English)."""

import re
import unicodedata
from typing import Dict, List, Set, Tuple


# Curated bidirectional STEM & learning concept lexicon for cross-lingual retrieval & glossary preservation.
CONCEPT_LEXICON: List[Tuple[str, str, str, Tuple[str, ...]]] = [
    ("photosynthesis", "కిరణజన్య సంయోగక్రియ", "प्रकाश संश्लेषण", ("kiranajanya", "chlorophyll", "sunlight", "glucose", "హరితరేణువు")),
    ("chlorophyll", "హరితరేణువు", "क्लोरोफिल", ("chloroplast", "green pigment", "ఆకుపచ్చ")),
    ("respiration", "శ్వాసక్రియ", "श्वसन", ("swasakriya", "oxygen", "atp", "mitochondria")),
    ("cell", "జీవకణం", "कोशिका", ("jeevakanam", "nucleus", "membrane", "cytoplasm")),
    ("osmosis", "ద్రవాభిసరణ", "परासरण", ("semi-permeable", "water movement", "concentration")),
    ("acid", "ఆమ్లం", "अम्ल", ("amlam", "ph", "hydrogen ion", "litmus", "sour")),
    ("base", "క్షారం", "क्षार", ("ksharam", "alkali", "hydroxide", "bitter")),
    ("neutralization", "తటస్థీకరణం", "उदासीनीकरण", ("salt", "acid base reaction")),
    ("electricity", "విద్యుత్", "विद्युत", ("vidyut", "current", "circuit", "charge", "ampere")),
    ("voltage", "వోల్టేజ్", "वोल्टेज", ("potential difference", "volt", "విద్యుత్ పొటెన్షియల్")),
    ("resistance", "నిరోధం", "प्रतिरोध", ("nirodham", "ohm", "ohms law", "v = i r")),
    ("current", "విద్యుత్ ప్రవాహం", "विद्युत धारा", ("flow of charge", "ampere", "circuit")),
    ("force", "బలం", "बल", ("balam", "newton", "mass", "acceleration", "f = m a")),
    ("gravity", "గురుత్వాకర్షణ", "गुरुत्वाकर्षण", ("gurutvakarshana", "gravitational", "weight")),
    ("energy", "శక్తి", "ऊर्जा", ("shakti", "kinetic", "potential", "joule", "work")),
    ("percentage", "శాతం", "प्रतिशत", ("shatam", "percent", "discount", "hundred", "%")),
    ("ratio", "నిష్పత్తి", "अनुपात", ("nishpatti", "proportion", "fraction")),
    ("equation", "సమీకరణం", "समीकरण", ("samikaranam", "algebra", "variable", "solve")),
    ("function", "ప్రమేయం", "फलन", ("domain", "range", "mapping", "input output")),
    ("calculus", "కలనగణితం", "कलन", ("derivative", "integral", "rate of change")),
    ("stack", "స్టాక్", "स्टैक", ("lifo", "last in first out", "push", "pop")),
    ("queue", "క్యూ", "कतार", ("fifo", "first in first out", "enqueue", "dequeue")),
    ("recursion", "పునరావృతం", "पुनरावृत्ति", ("recursive", "base case", "call stack", "self call")),
    ("algorithm", "అల్గారిథమ్", "एल्गोरिदम", ("step by step", "complexity", "procedure")),
    ("ecosystem", "జీవావరణ వ్యవస్థ", "पारिस्थितिकी तंत्र", ("food chain", "habitat", "biotic", "abiotic")),
    ("fraction", "భిన్నం", "भिन्न", ("numerator", "denominator", "bhinnam")),
    ("area", "వైశాల్యం", "क्षेत्रफल", ("vaisalyam", "perimeter", "length", "width")),
    ("velocity", "వేగం", "वेग", ("vegam", "speed", "displacement", "time")),
    ("thermodynamics", "ఉష్ణగతిక శాస్త్రం", "ऊष्मागतिकी", ("entropy", "enthalpy", "heat transfer", "dq = du + dw")),
    ("database", "డేటాబేస్", "डेटाबेस", ("dbms", "normalization", "3nf", "primary key", "sql")),
    ("logic gate", "లాజిక్ గేట్", "लॉजिक गेट", ("nand", "nor", "boolean", "digital electronics")),
    ("stress", "ప్రతిబలం", "प्रतिबल", ("strain", "youngs modulus", "hookes law", "strength of materials")),
    ("derivative", "అవకలనం", "अवकलन", ("differentiation", "slope", "tangent", "dx")),
    ("signal", "సంకేతం", "सिग्नल", ("lti", "convolution", "frequency", "fourier")),
    ("triangle", "త్రిభుజం", "त्रिभुज", ("square", "circle", "shapes", "geometry")),
    ("python", "పైథాన్", "पायथन", ("programming", "code", "loop", "variable", "coding", "प्रोग्रामिंग")),
    ("loop", "లూప్", "लूप", ("iteration", "for loop", "while loop", "java loop", "दोहराव")),
    ("variable", "వేరియబుల్", "चर", ("identifier", "assignment", "data type", "वेरिएबल")),
    ("artificial intelligence", "కృత్రిమ మేధస్సు", "कृत्रिम बुद्धिमत्ता", ("machine learning", "neural network", "ai", "ml", "मशीन लर्निंग")),
    ("operating system", "ఆపరేటింగ్ సిస్టమ్", "ऑपरेटिंग सिस्टम", ("process", "scheduling", "memory management", "os", "deadlock")),
    ("grammar", "వ్యాకరణం", "व्याकरण", ("tense", "noun", "verb", "sentence", "english grammar")),
    ("atom", "పరమాణువు", "परमाणु", ("proton", "neutron", "electron", "atomic", "nucleus")),
    ("digestive system", "జీర్ణవ్యవస్థ", "पाचन तंत्र", ("stomach", "enzyme", "digestion", "amylase", "nutrition")),
    ("water cycle", "జల చక్రం", "जल चक्र", ("evaporation", "condensation", "precipitation", "hydrological")),
    ("freedom movement", "స్వాతంత్ర్య ఉద్యమం", "स्वतंत्रता आंदोलन", ("gandhi", "quit india", "independence", "satyagraha", "1947")),
]

# Stopwords & generic words that must NEVER trigger cross-lingual concept expansion
_EXPANSION_STOPWORDS = {
    "in", "out", "of", "to", "by", "on", "at", "is", "are", "was", "were", "the", "and", "or",
    "first", "last", "step", "rate", "flow", "work", "part", "base", "case", "call", "self",
    "time", "green", "pigment", "change", "small", "water", "light", "price", "salt", "line",
    "kya", "hai", "hain", "aur", "mein", "kaise", "kyun", "kiska", "kaun", "ela", "enti",
}

# Reverse lookup index built once with strict filtering
_TERM_TO_EXPANSIONS: Dict[str, Set[str]] = {}
for en, te, hi, aliases in CONCEPT_LEXICON:
    group = {en.lower(), te.lower(), hi.lower(), *(a.lower() for a in aliases)}
    # Only map distinct concept names & domain aliases (not generic words inside multi-word aliases)
    anchor_terms = [en.lower(), te.lower(), hi.lower()] + [a.lower() for a in aliases if len(a.split()) == 1]
    for term in anchor_terms:
        for token in re.findall(r"[\w\u0C00-\u0C7F\u0900-\u097F]+", term):
            if token not in _EXPANSION_STOPWORDS and len(token) >= 3:
                _TERM_TO_EXPANSIONS.setdefault(token, set()).update(group)


def detect_script_language(text: str) -> str:
    """Detect primary or mixed script language across Telugu, Hindi, and English."""
    if not text:
        return "en"
    telugu_chars = len(re.findall(r"[\u0C00-\u0C7F]", text))
    hindi_chars = len(re.findall(r"[\u0900-\u097F]", text))
    latin_chars = len(re.findall(r"[A-Za-z]", text))

    if telugu_chars > 3 and latin_chars > 10 and telugu_chars < latin_chars:
        return "mixed_te_en"
    if telugu_chars >= 3:
        return "te"
    if hindi_chars > 3 and latin_chars > 10 and hindi_chars < latin_chars:
        return "mixed_hi_en"
    if hindi_chars >= 3:
        return "hi"
    return "en"


def normalize_text(text: str) -> str:
    """Normalize Unicode NFC and collapse excessive whitespace while preserving Telugu/Devanagari matras."""
    normalized = unicodedata.normalize("NFC", text)
    normalized = re.sub(r"[ \t]+", " ", normalized)
    normalized = re.sub(r"\n{3,}", "\n\n", normalized)
    return normalized.strip()


def tokenize_multilingual(text: str) -> List[str]:
    """Tokenize English, Telugu, and Devanagari text safely without stripping combining vowel signs."""
    clean = unicodedata.normalize("NFC", text.lower())
    return re.findall(r"[a-z0-9]+|[\u0C00-\u0C7F]+|[\u0900-\u097F]+", clean)


def expand_cross_lingual_query(query: str) -> Tuple[str, List[str]]:
    """Expand a Telugu/Hindi/mixed query with bridged English/native STEM terms for retrieval."""
    normalized = unicodedata.normalize("NFC", query.lower())
    tokens = tokenize_multilingual(normalized)
    expansions: Set[str] = set(tokens)

    # Check full phrase matches with safe boundaries and token matches against concept lexicon
    for en, te, hi, aliases in CONCEPT_LEXICON:
        candidates = [en.lower(), te.lower(), hi.lower(), *(a.lower() for a in aliases)]
        matched = False
        for c in candidates:
            if c in _EXPANSION_STOPWORDS or len(c) < 3:
                continue
            if re.search(r"[\u0C00-\u0C7F\u0900-\u097F]", c):
                if c in normalized:
                    matched = True
                    break
            elif re.search(rf"\b{re.escape(c)}\b", normalized):
                matched = True
                break
        if matched:
            expansions.add(en.lower())
            expansions.add(te.lower())
            expansions.add(hi.lower())
            for alias in aliases:
                expansions.update(tokenize_multilingual(alias))

    for tok in tokens:
        if tok in _TERM_TO_EXPANSIONS:
            for item in _TERM_TO_EXPANSIONS[tok]:
                expansions.update(tokenize_multilingual(item))
        # Handle Telugu suffix inflection via 4+ char prefix match
        if len(tok) >= 5 and re.match(r"^[\u0C00-\u0C7F\u0900-\u097F]+$", tok):
            prefix = tok[:5]
            for known, group in _TERM_TO_EXPANSIONS.items():
                if known.startswith(prefix):
                    for item in group:
                        expansions.update(tokenize_multilingual(item))

    expanded_tokens = sorted(expansions)
    return " ".join(expanded_tokens), expanded_tokens
