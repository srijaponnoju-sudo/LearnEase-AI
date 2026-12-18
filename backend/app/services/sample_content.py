"""Clearly labeled sample curriculum data for demo mode, baseline diagnostics, and fallback banks."""

SAMPLE_DEMO_CHAPTERS = [
    {
        "page_number": 1,
        "chapter_title": "Chapter 1: Photosynthesis & Plant Nutrition (Sample Demo)",
        "text": (
            "Chapter 1: Photosynthesis and Plant Nutrition\n"
            "Photosynthesis is the biological process by which green plants, algae, and certain bacteria "
            "convert sunlight, carbon dioxide (CO2), and water (H2O) into glucose (C6H12O6) and oxygen (O2). "
            "This reaction takes place inside specialized organelles called chloroplasts, which contain the green "
            "pigment chlorophyll. Chlorophyll absorbs light energy, primarily in the blue and red wavelengths.\n"
            "The balanced equation for photosynthesis is: 6 CO2 + 6 H2O + Light Energy -> C6H12O6 + 6 O2.\n"
            "Section 1.1 Light-Dependent and Light-Independent Reactions\n"
            "In the light-dependent stage inside the thylakoid membranes, water molecules are split to release oxygen "
            "and generate ATP and NADPH. In the Calvin cycle (light-independent reactions) in the stroma, ATP and NADPH "
            "are used to fix carbon dioxide into glucose. Stomata on the underside of leaves regulate gas exchange."
        ),
    },
    {
        "page_number": 2,
        "chapter_title": "Chapter 2: Electricity & Ohm's Law (Sample Demo)",
        "text": (
            "Chapter 2: Fundamentals of Electricity and Ohm's Law\n"
            "Electric current (I) is the rate of flow of electric charge through a conductor, measured in amperes (A). "
            "Voltage (V), also called electric potential difference, is the work done per unit charge to move electrons "
            "between two points, measured in volts (V). Electrical resistance (R) opposes the flow of current and is measured in ohms.\n"
            "Section 2.1 Ohm's Law\n"
            "Georg Simon Ohm established that at constant temperature, the current flowing through a metallic conductor "
            "is directly proportional to the voltage across its ends: V = I * R. Therefore, I = V / R and R = V / I.\n"
            "In a series circuit, the same current flows through every resistor and total resistance equals R1 + R2. "
            "In a parallel circuit, every branch receives the same voltage and total resistance decreases."
        ),
    },
    {
        "page_number": 3,
        "chapter_title": "Chapter 3: Percentages, Ratios & Everyday Arithmetic (Sample Demo)",
        "text": (
            "Chapter 3: Ratios, Percentages, and Everyday Mathematics\n"
            "A ratio compares two quantities of the same unit, written as a:b. For example, mixing 2 cups of water "
            "with 1 cup of milk gives a 2:1 water-to-milk ratio.\n"
            "Section 3.1 Percentages\n"
            "Percentage means parts per hundred (%). To convert a fraction a/b into a percentage, compute (a / b) * 100. "
            "Discount calculations in markets use the marked price as the base: Discount Amount = (Discount% / 100) * Marked Price. "
            "A common mistake is applying percentage increase and decrease sequentially on different base values: "
            "increasing 100 by 20% gives 120, and then decreasing 120 by 20% gives 96, not 100."
        ),
    },
    {
        "page_number": 4,
        "chapter_title": "Chapter 4: Core Data Structures & Recursion (Sample Demo)",
        "text": (
            "Chapter 4: Stacks, Queues, and Recursion\n"
            "A Stack is a linear data structure following LIFO (Last In, First Out) order: the newest item pushed onto "
            "the top is the first item popped off. Typical operations are push, pop, and peek in O(1) time.\n"
            "A Queue follows FIFO (First In, First Out) order: elements are inserted at the rear (enqueue) and removed "
            "from the front (dequeue), similar to a ticket counter line.\n"
            "Section 4.1 Recursion\n"
            "Recursion occurs when a function calls itself to solve smaller subproblems. Every valid recursive function "
            "requires two parts: (1) a base case that terminates recursion, and (2) a recursive step that moves closer to "
            "the base case. Missing the base case causes infinite recursion and stack overflow."
        ),
    },
]

DIAGNOSTIC_BANK = [
    {
        "question_id": "diag-bio-1",
        "subject": "Biology",
        "topic": "Photosynthesis",
        "difficulty": 1,
        "question_type": "mcq",
        "question_text": "Which green pigment inside chloroplasts absorbs sunlight for photosynthesis?",
        "options": ["Hemoglobin", "Chlorophyll", "Melanin", "Insulin"],
        "expected_answer": "Chlorophyll",
        "hint": "This pigment gives plant leaves their green color.",
        "source_page": 1,
    },
    {
        "question_id": "diag-phy-1",
        "subject": "Physics",
        "topic": "Ohm's Law",
        "difficulty": 2,
        "question_type": "mcq",
        "question_text": "If voltage is 12 V and resistance is 4 ohms, what is the electric current according to Ohm's Law (V = I * R)?",
        "options": ["48 A", "3 A", "8 A", "0.33 A"],
        "expected_answer": "3 A",
        "hint": "Rearrange V = I * R to solve for I = V / R.",
        "source_page": 2,
    },
    {
        "question_id": "diag-math-1",
        "subject": "Mathematics",
        "topic": "Percentages",
        "difficulty": 2,
        "question_type": "mcq",
        "question_text": "A vegetable basket marked at Rs. 200 has a 15% market discount. What is the discount amount?",
        "options": ["Rs. 15", "Rs. 30", "Rs. 170", "Rs. 25"],
        "expected_answer": "Rs. 30",
        "hint": "Compute (15 / 100) * 200.",
        "source_page": 3,
    },
    {
        "question_id": "diag-cs-1",
        "subject": "Computer Science",
        "topic": "Stacks and Queues",
        "difficulty": 2,
        "question_type": "mcq",
        "question_text": "Which data structure removes the MOST RECENTLY inserted item first (LIFO)?",
        "options": ["Queue", "Stack", "Linked Hash", "Binary Tree"],
        "expected_answer": "Stack",
        "hint": "Think of a pile of plates where you take from the top.",
        "source_page": 4,
    },
    {
        "question_id": "diag-cs-2",
        "subject": "Computer Science",
        "topic": "Recursion",
        "difficulty": 3,
        "question_type": "mcq",
        "question_text": "What happens if a recursive function does not reach a base case?",
        "options": [
            "It converts automatically to a queue",
            "It causes infinite recursion / stack overflow",
            "It runs in O(1) memory",
            "It skips the return value",
        ],
        "expected_answer": "It causes infinite recursion / stack overflow",
        "hint": "Each function call pushes a frame onto the call stack.",
        "source_page": 4,
    },
]

TEACH_BACK_RUBRIC_TOPICS = {
    "Photosynthesis": {
        "key_concepts": ["sunlight", "carbon dioxide", "water", "glucose", "oxygen", "chlorophyll"],
        "telugu_keywords": ["సూర్యరశ్మి", "కార్బన్", "నీరు", "గ్లూకోజ్", "ఆక్సిజన్", "హరితరేణువు", "కిరణజన్య"],
        "hindi_keywords": ["सूर्य", "कार्बन", "पानी", "जल", "ग्लूकोज", "ऑक्सीजन", "क्लोरोफिल"],
        "misconception_phrases": ["plants eat soil", "oxygen is input", "happens only at night"],
        "model_points": [
            "Green plants use chlorophyll to absorb sunlight.",
            "Inputs are carbon dioxide (from air via stomata) and water (from roots).",
            "Outputs are glucose (food/energy) and oxygen.",
        ],
    },
    "Ohm's Law": {
        "key_concepts": ["voltage", "current", "resistance", "proportional", "constant temperature", "v = i"],
        "telugu_keywords": ["వోల్టేజ్", "విద్యుత్", "ప్రవాహం", "నిరోధం", "ఉష్ణోగ్రత"],
        "hindi_keywords": ["वोल्टेज", "धारा", "प्रतिरोध", "तापमान"],
        "misconception_phrases": ["v = r / i", "resistance increases current", "voltage flows through wire"],
        "model_points": [
            "At constant temperature, voltage across a conductor is directly proportional to current (V = I * R).",
            "Current is measured in amperes, voltage in volts, and resistance in ohms.",
            "Higher resistance lowers current when voltage stays constant.",
        ],
    },
    "Stacks and Queues": {
        "key_concepts": ["lifo", "fifo", "stack", "queue", "push", "pop", "enqueue", "dequeue"],
        "telugu_keywords": ["స్టాక్", "క్యూ", "చివరి", "మొదటి", "వరుస"],
        "hindi_keywords": ["स्टैक", "कतार", "अंतिम", "पहला"],
        "misconception_phrases": ["stack is fifo", "queue is lifo", "stack removes oldest"],
        "model_points": [
            "Stack follows LIFO (Last In, First Out) with push and pop at the top.",
            "Queue follows FIFO (First In, First Out) with enqueue at rear and dequeue at front.",
        ],
    },
    "Recursion": {
        "key_concepts": ["calls itself", "base case", "smaller", "terminate", "stack"],
        "telugu_keywords": ["తనను తాను", "బేస్ కేస్", "పునరావృతం", "చిన్న"],
        "hindi_keywords": ["स्वयं को कॉल", "बेस केस", "छोटा"],
        "misconception_phrases": ["never stops", "no base case needed", "same as queue"],
        "model_points": [
            "A recursive function solves a problem by calling itself on smaller subproblems.",
            "It needs a base case to stop and prevent stack overflow.",
        ],
    },
    "Percentages": {
        "key_concepts": ["hundred", "fraction", "base", "discount", "100"],
        "telugu_keywords": ["వంద", "శాతం", "తగ్గింపు", "ధర"],
        "hindi_keywords": ["सौ", "प्रतिशत", "छूट"],
        "misconception_phrases": ["20% up and 20% down returns to original", "ignore base price"],
        "model_points": [
            "Percentage expresses a part per hundred: (part / whole) * 100.",
            "Percentage changes always depend on the current base value.",
        ],
    },
    "Linear Equations": {
        "key_concepts": ["variable", "balance", "both sides", "solve", "constant"],
        "telugu_keywords": ["సమీకరణం", "చరరాశి", "విలువ"],
        "hindi_keywords": ["समीकरण", "चर", "मान"],
        "misconception_phrases": ["change sign without balancing"],
        "model_points": [
            "Whatever operation is applied to one side of an equation must be applied equally to the other side.",
        ],
    },
    "Calculus": {
        "key_concepts": ["derivative", "rate of change", "slope", "tangent", "limit"],
        "telugu_keywords": ["అవకలనం", "మార్పు రేటు", "వాలు"],
        "hindi_keywords": ["अवकलन", "दर", "स्पर्श रेखा"],
        "misconception_phrases": ["derivative of x^n is x^n"],
        "model_points": [
            "The derivative measures instantaneous rate of change (slope of tangent).",
        ],
    },
    "Digital Logic Gates": {
        "key_concepts": ["boolean", "nand", "nor", "universal", "truth table", "input", "output"],
        "telugu_keywords": ["లాజిక్ గేట్", "ఇన్‌పుట్", "అవుట్‌పుట్"],
        "hindi_keywords": ["लॉजिक गेट", "सत्य सारणी"],
        "misconception_phrases": ["and gate is universal"],
        "model_points": [
            "NAND and NOR are universal gates capable of implementing any Boolean function.",
        ],
    },
    "Strength of Materials": {
        "key_concepts": ["stress", "strain", "force", "area", "elastic", "hooke"],
        "telugu_keywords": ["ప్రతిబలం", "వికృతి", "బలం", "వైశాల్యం"],
        "hindi_keywords": ["प्रतिबल", "विकृति", "बल"],
        "misconception_phrases": ["stress equals force times area"],
        "model_points": [
            "Stress = Force / Area, Strain = delta L / L, and Young's Modulus E = Stress / Strain in the elastic limit.",
        ],
    },
    "Thermodynamics & LTI Systems": {
        "key_concepts": ["energy", "entropy", "conservation", "heat", "work", "system"],
        "telugu_keywords": ["ఉష్ణగతిక", "శక్తి", "పని", "ఉష్ణం"],
        "hindi_keywords": ["ऊष्मागतिकी", "ऊर्जा", "एन्ट्रॉपी"],
        "misconception_phrases": ["entropy decreases in isolated system"],
        "model_points": [
            "First Law expresses energy conservation (dQ = dU + dW); Second Law says isolated entropy never decreases.",
        ],
    },
    "DBMS & Normalization": {
        "key_concepts": ["table", "primary key", "dependency", "redundancy", "3nf", "normalization"],
        "telugu_keywords": ["డేటాబేస్", "కీ", "పట్టిక"],
        "hindi_keywords": ["डेटाबेस", "कुंजी", "सामान्यीकरण"],
        "misconception_phrases": ["normalization adds duplicate data"],
        "model_points": [
            "Normalization reduces redundancy and update anomalies; 3NF eliminates transitive dependencies.",
        ],
    },
}
