"""Comprehensive Curriculum Registry covering Nursery-5th, 6th-10th (SSC & CBSE), Intermediate (MPC/BiPC/CEC/MEC), Diploma branches, and B.Tech Engineering branches."""

from typing import Any, Dict, List


CURRICULUM_TREE: List[Dict[str, Any]] = [
    {
        "stage_id": "nursery_primary",
        "name": "Nursery to Class 5 (Primary Foundations)",
        "boards": ["SSC / State", "CBSE", "Foundational Literacy & Numeracy"],
        "branches": [
            {
                "branch_id": "early_years",
                "name": "Nursery, LKG & UKG",
                "subjects": [
                    "English Phonics & Rhymes",
                    "Telugu Varnamala & Stories",
                    "Hindi Aksharamala",
                    "Numbers, Shapes & Counting",
                    "Picture World & Colors",
                ],
            },
            {
                "branch_id": "primary_1_5",
                "name": "Classes 1 to 5 (Primary)",
                "subjects": [
                    "Primary Mathematics",
                    "Environmental Studies (EVS)",
                    "English Reading & Grammar",
                    "Telugu First/Second Language",
                    "Hindi Reading & Writing",
                ],
            },
        ],
    },
    {
        "stage_id": "school_6_10",
        "name": "Class 6 to Class 10 (SSC & CBSE)",
        "boards": ["SSC (State Board)", "CBSE (NCERT)", "ICSE"],
        "branches": [
            {
                "branch_id": "ssc_6_10",
                "name": "SSC State Board (Classes 6–10)",
                "subjects": [
                    "Mathematics (SSC)",
                    "Physical Science (Physics & Chemistry)",
                    "Biological Science",
                    "Social Studies (History, Civics, Geography, Economics)",
                    "English (SSC)",
                    "Telugu (SSC)",
                    "Hindi (SSC)",
                ],
            },
            {
                "branch_id": "cbse_6_10",
                "name": "CBSE / NCERT (Classes 6–10)",
                "subjects": [
                    "Mathematics (NCERT)",
                    "Science (Physics, Chemistry, Biology)",
                    "Social Science",
                    "English Language & Literature",
                    "Hindi Course A/B",
                    "Telugu / Regional Language",
                    "Computer Applications & AI Basics",
                ],
            },
        ],
    },
    {
        "stage_id": "intermediate",
        "name": "Intermediate (+1 & +2 / Junior College)",
        "boards": ["BIE (TS/AP Intermediate)", "CBSE Senior Secondary (+1/+2)"],
        "branches": [
            {
                "branch_id": "inter_mpc",
                "name": "MPC (Maths, Physics, Chemistry)",
                "subjects": [
                    "Mathematics 1A / 2A (Algebra & Probability)",
                    "Mathematics 1B / 2B (Coordinate Geometry & Calculus)",
                    "Intermediate Physics",
                    "Intermediate Chemistry",
                    "English & Second Language",
                ],
            },
            {
                "branch_id": "inter_bipc",
                "name": "BiPC (Biology, Physics, Chemistry)",
                "subjects": [
                    "Botany",
                    "Zoology",
                    "Intermediate Physics",
                    "Intermediate Chemistry",
                    "English & Second Language",
                ],
            },
            {
                "branch_id": "inter_cec_mec",
                "name": "CEC / MEC / HEC (Commerce, Economics, Civics)",
                "subjects": [
                    "Commerce & Accountancy",
                    "Economics",
                    "Civics & Political Science",
                    "History",
                    "Mathematics (MEC)",
                ],
            },
        ],
    },
    {
        "stage_id": "diploma",
        "name": "Diploma / Polytechnic (All Engineering Branches)",
        "boards": ["SBTET / State Technical Board", "AICTE Polytechnic"],
        "branches": [
            {
                "branch_id": "dip_cse",
                "name": "Diploma in Computer Engineering (DCME)",
                "subjects": [
                    "C Programming & Problem Solving",
                    "Data Structures",
                    "Database Management Systems (DBMS)",
                    "Operating Systems",
                    "Computer Networks",
                    "Web Technologies",
                ],
            },
            {
                "branch_id": "dip_ece",
                "name": "Diploma in Electronics & Communication (DECE)",
                "subjects": [
                    "Electronic Devices & Circuits",
                    "Digital Electronics",
                    "Microcontrollers & Embedded Basics",
                    "Analog & Digital Communication",
                    "Basic Electrical Engineering",
                ],
            },
            {
                "branch_id": "dip_eee",
                "name": "Diploma in Electrical & Electronics (DEEE)",
                "subjects": [
                    "DC & AC Electrical Circuits",
                    "Electrical Machines",
                    "Power Systems & Protection",
                    "Electrical Measurements",
                    "Power Electronics",
                ],
            },
            {
                "branch_id": "dip_mech",
                "name": "Diploma in Mechanical Engineering (DME)",
                "subjects": [
                    "Engineering Mechanics",
                    "Strength of Materials",
                    "Thermodynamics & Thermal Engineering",
                    "Manufacturing Technology",
                    "Engineering Drawing & CAD",
                ],
            },
            {
                "branch_id": "dip_civil",
                "name": "Diploma in Civil Engineering (DCE)",
                "subjects": [
                    "Surveying & Levelling",
                    "Building Materials & Construction",
                    "Hydraulics & Fluid Mechanics",
                    "Reinforced Concrete Structures",
                    "Transportation & Estimation",
                ],
            },
        ],
    },
    {
        "stage_id": "btech",
        "name": "B.Tech / B.E. Engineering (All Branches)",
        "boards": ["JNTU / Autonomous / University Curriculum", "AICTE Model Curriculum"],
        "branches": [
            {
                "branch_id": "btech_cse",
                "name": "B.Tech CSE / IT / AI & Data Science",
                "subjects": [
                    "Data Structures & Algorithms (DSA)",
                    "Database Management Systems (DBMS)",
                    "Operating Systems (OS)",
                    "Computer Networks (CN)",
                    "Discrete Mathematics",
                    "Object-Oriented Programming (Java/Python)",
                    "Machine Learning & AI Foundations",
                    "Software Engineering & Cloud Basics",
                ],
            },
            {
                "branch_id": "btech_ece",
                "name": "B.Tech Electronics & Communication (ECE)",
                "subjects": [
                    "Signals & Systems",
                    "Analog & Digital Electronic Circuits",
                    "VLSI Design",
                    "Digital Signal Processing (DSP)",
                    "Microprocessors & Embedded Systems",
                    "Electromagnetic Waves & Antennas",
                ],
            },
            {
                "branch_id": "btech_eee",
                "name": "B.Tech Electrical & Electronics (EEE)",
                "subjects": [
                    "Network Theory & Circuit Analysis",
                    "Electrical Machines I & II",
                    "Power Systems Engineering",
                    "Control Systems",
                    "Power Electronics & Drives",
                    "Measurements & Instrumentation",
                ],
            },
            {
                "branch_id": "btech_mech",
                "name": "B.Tech Mechanical Engineering (MECH)",
                "subjects": [
                    "Engineering Thermodynamics",
                    "Fluid Mechanics & Hydraulic Machinery",
                    "Strength of Materials",
                    "Heat & Mass Transfer",
                    "Kinematics & Dynamics of Machinery",
                    "Machine Design & Manufacturing",
                ],
            },
            {
                "branch_id": "btech_civil",
                "name": "B.Tech Civil Engineering (CIVIL)",
                "subjects": [
                    "Structural Analysis",
                    "Geotechnical Engineering",
                    "Design of Reinforced Concrete & Steel Structures",
                    "Fluid Mechanics & Water Resources",
                    "Transportation & Highway Engineering",
                    "Environmental Engineering & Surveying",
                ],
            },
            {
                "branch_id": "btech_first_year",
                "name": "B.Tech 1st Year Common (All Branches)",
                "subjects": [
                    "Engineering Mathematics (Matrices, Calculus & Differential Equations)",
                    "Engineering Physics",
                    "Engineering Chemistry",
                    "Programming for Problem Solving (C / Python)",
                    "Basic Electrical & Electronics Engineering",
                ],
            },
        ],
    },
    {
        "stage_id": "pg_independent",
        "name": "Postgraduate & Independent / Competitive Learning",
        "boards": ["Self-Paced", "GATE / Competitive Prep", "University PG"],
        "branches": [
            {
                "branch_id": "pg_general",
                "name": "Self-Paced & Competitive Foundations",
                "subjects": [
                    "Quantitative Aptitude & Logical Reasoning",
                    "Computer Science Core",
                    "General Science & Current Studies",
                    "Communication & Academic English",
                ],
            }
        ],
    },
]


# Curriculum-matched sample lessons so any learner immediately sees relevant chapters (never forced into Biology alone)
STREAM_SAMPLE_CHAPTERS: Dict[str, List[Dict[str, Any]]] = {
    "nursery_primary": [
        {
            "page_number": 1,
            "chapter_title": "Chapter 1: Joyful Numbers, Shapes & Counting (Nursery–Class 5)",
            "text": (
                "Chapter 1: Joyful Numbers, Shapes, and Everyday Counting\n"
                "Counting starts with 1, 2, 3, 4, 5 up to 10 and beyond. Grouping objects in bundles of 10 makes big numbers easy.\n"
                "Basic Shapes: A Triangle has 3 sides, a Square has 4 equal sides, a Rectangle has 4 sides with opposite sides equal, "
                "and a Circle is round with zero corners.\n"
                "Everyday Addition & Subtraction: Adding puts groups together (3 apples + 2 apples = 5 apples). "
                "Subtraction takes away (5 bananas - 2 eaten = 3 bananas left)."
            ),
        },
        {
            "page_number": 2,
            "chapter_title": "Chapter 2: Phonics, Seasons & Healthy Habits (Primary EVS)",
            "text": (
                "Chapter 2: Our World, Seasons, and Phonics\n"
                "Vowels in English are A, E, I, O, U. Blending letter sounds like c-a-t makes words.\n"
                "Plants need sunlight, water, air, and soil to grow. Drinking clean water, washing hands before eating, "
                "and eating fresh fruits and vegetables keep our body strong."
            ),
        },
    ],
    "school_6_10": [
        {
            "page_number": 1,
            "chapter_title": "Chapter 1: Linear Equations & Percentages (Class 6–10 SSC & CBSE Maths)",
            "text": (
                "Chapter 1: Linear Equations, Ratios, and Percentages\n"
                "A linear equation in one variable has the form ax + b = c, where x is the unknown variable. "
                "To solve 2x + 6 = 14, subtract 6 from both sides (2x = 8) and divide by 2 (x = 4).\n"
                "Percentage means parts per hundred (%). Market Discount Amount = (Discount% / 100) * Marked Price."
            ),
        },
        {
            "page_number": 2,
            "chapter_title": "Chapter 2: Electricity, Ohm's Law & Acids-Bases (Physical Science)",
            "text": (
                "Chapter 2: Electric Current, Ohm's Law, and Acids & Bases\n"
                "Ohm's Law states that at constant temperature, potential difference V is directly proportional to current I: V = I * R. "
                "Current is measured in amperes (A), voltage in volts (V), and resistance in ohms.\n"
                "Acids turn blue litmus red and have pH < 7. Bases turn red litmus blue and have pH > 7. "
                "Acid + Base -> Salt + Water is called neutralization."
            ),
        },
        {
            "page_number": 3,
            "chapter_title": "Chapter 3: Nutrition & Photosynthesis (Biological Science)",
            "text": (
                "Chapter 3: Autotrophic Nutrition & Photosynthesis\n"
                "Green plants perform photosynthesis inside chloroplasts using chlorophyll to convert sunlight, carbon dioxide (CO2), "
                "and water (H2O) into glucose (C6H12O6) and oxygen (O2). Balanced equation: 6 CO2 + 6 H2O -> C6H12O6 + 6 O2."
            ),
        },
    ],
    "intermediate": [
        {
            "page_number": 1,
            "chapter_title": "Chapter 1: Limits, Derivatives & Functions (Inter MPC Mathematics)",
            "text": (
                "Chapter 1: Functions, Limits, and Calculus Foundations\n"
                "A function f: A -> B assigns exactly one output f(x) in codomain B to every input x in domain A. "
                "The derivative f'(x) represents the instantaneous rate of change or slope of the tangent line: d/dx(x^n) = n * x^(n-1).\n"
                "For example, if position s(t) = t^2, velocity v(t) = ds/dt = 2t."
            ),
        },
        {
            "page_number": 2,
            "chapter_title": "Chapter 2: Kinematics, Ohm's Law & Chemical Equilibrium (Inter Physics/Chemistry)",
            "text": (
                "Chapter 2: Equations of Motion, Circuits, and Equilibrium\n"
                "For uniform acceleration a: v = u + at, s = ut + (1/2)at^2, and v^2 - u^2 = 2as.\n"
                "In DC circuits, Ohm's Law V = I * R governs linear resistors; Kirchhoff's Current Law states sum of currents entering a node equals sum leaving.\n"
                "In Chemistry, pH = -log10[H+]. Le Chatelier's principle states an equilibrium system shifts to oppose applied stress."
            ),
        },
        {
            "page_number": 3,
            "chapter_title": "Chapter 3: Photosynthesis, Cell Division & Economic Utility (BiPC / CEC)",
            "text": (
                "Chapter 3: Plant Physiology & Commerce Foundations\n"
                "In Botany (BiPC), photosynthesis splits water in thylakoids (light reaction) and fixes CO2 in the stroma (Calvin cycle) using ATP and NADPH.\n"
                "In Economics (CEC/MEC), the Law of Demand states that ceteris paribus, as price falls, quantity demanded rises."
            ),
        },
    ],
    "diploma": [
        {
            "page_number": 1,
            "chapter_title": "Chapter 1: C Programming, Stacks & Queues (Diploma CSE/ECE)",
            "text": (
                "Chapter 1: Modular Programming & Linear Data Structures\n"
                "A Stack follows LIFO (Last In, First Out): push adds to top, pop removes from top in O(1) time.\n"
                "A Queue follows FIFO (First In, First Out): enqueue inserts at rear, dequeue removes from front.\n"
                "In C, pointers store memory addresses (& gives address, * dereferences value)."
            ),
        },
        {
            "page_number": 2,
            "chapter_title": "Chapter 2: Digital Logic Gates & Electrical Machines (Diploma ECE/EEE)",
            "text": (
                "Chapter 2: Logic Gates, Ohm's Law, and Transformers\n"
                "AND gate outputs 1 only when all inputs are 1. NAND and NOR are universal gates because any Boolean function can be built from them.\n"
                "In Electrical Engineering, Ohm's Law V = I * R and Faraday's Law of Electromagnetic Induction (e = -N dPhi/dt) govern transformers and motors."
            ),
        },
        {
            "page_number": 3,
            "chapter_title": "Chapter 3: Stress, Strain & Surveying Basics (Diploma Mech/Civil)",
            "text": (
                "Chapter 3: Strength of Materials, Thermodynamics & Surveying\n"
                "Stress (sigma = Force / Area) and Strain (epsilon = Change in length / Original length) follow Hooke's Law within the elastic limit: E = Stress / Strain.\n"
                "The First Law of Thermodynamics states energy is conserved: dQ = dU + dW. In Civil Surveying, levelling measures relative elevations using a benchmark."
            ),
        },
    ],
    "btech": [
        {
            "page_number": 1,
            "chapter_title": "Chapter 1: Data Structures, Recursion & DBMS Normalization (B.Tech CSE/IT)",
            "text": (
                "Chapter 1: Stacks, Queues, Recursion, and Relational Databases\n"
                "A Stack operates in LIFO (Last In, First Out) order via push/pop in O(1) time, powering function call stacks and undo systems. "
                "A Queue operates in FIFO (First In, First Out) order via enqueue/dequeue.\n"
                "Recursion solves problems by calling itself on smaller inputs until reaching a terminating base case; omitting the base case causes stack overflow.\n"
                "In DBMS, Third Normal Form (3NF) removes transitive dependencies so non-key attributes depend only on the primary key."
            ),
        },
        {
            "page_number": 2,
            "chapter_title": "Chapter 2: Signals, KVL/KCL & Control Stability (B.Tech ECE/EEE)",
            "text": (
                "Chapter 2: Linear Circuits, Signals & Systems, and Feedback Control\n"
                "A system is Linear Time-Invariant (LTI) if it satisfies superposition and time-invariance; its output is the convolution y(t) = x(t) * h(t).\n"
                "In Power & Circuit Analysis, V = I * R (Ohm's Law) and complex impedance Z = R + jX govern AC steady-state response. "
                "A feedback control system is BIBO stable when all closed-loop poles lie strictly in the left-half s-plane."
            ),
        },
        {
            "page_number": 3,
            "chapter_title": "Chapter 3: Thermodynamics, Fluid Mechanics & Structural Analysis (B.Tech Mech/Civil)",
            "text": (
                "Chapter 3: Engineering Thermodynamics, Bernoulli's Principle, and Beam Bending\n"
                "The First Law of Thermodynamics (dQ = dU + dW) defines energy conservation; the Second Law states entropy of an isolated system never decreases.\n"
                "Bernoulli's equation for steady, incompressible, inviscid flow along a streamline: P/(rho*g) + v^2/(2g) + z = constant.\n"
                "In Civil Structural Analysis, bending stress follows sigma / y = M / I = E / R."
            ),
        },
    ],
}

STREAM_DIAGNOSTIC_BANKS: Dict[str, List[Dict[str, Any]]] = {
    "nursery_primary": [
        {
            "question_id": "np-math-1",
            "subject": "Primary Mathematics",
            "topic": "Shapes & Counting",
            "difficulty": 1,
            "question_type": "mcq",
            "question_text": "How many equal sides does a Square have?",
            "options": ["3 sides", "4 equal sides", "5 sides", "0 sides"],
            "expected_answer": "4 equal sides",
            "hint": "Count the corners and sides of a square box.",
            "source_page": 1,
        },
        {
            "question_id": "np-math-2",
            "subject": "Primary Mathematics",
            "topic": "Everyday Addition",
            "difficulty": 1,
            "question_type": "mcq",
            "question_text": "If you have 4 mangoes and your friend gives you 3 more mangoes, how many mangoes do you have?",
            "options": ["6", "7", "8", "1"],
            "expected_answer": "7",
            "hint": "Count 3 steps forward starting from 4.",
            "source_page": 1,
        },
        {
            "question_id": "np-evs-1",
            "subject": "Environmental Studies (EVS)",
            "topic": "Plant Growth",
            "difficulty": 1,
            "question_type": "mcq",
            "question_text": "Which two things do plants need every day to grow healthy?",
            "options": ["Sunlight and Water", "Plastic and Ice", "Only Darkness", "Mobile Phone"],
            "expected_answer": "Sunlight and Water",
            "hint": "Think about what falls from rain and shines from the sky.",
            "source_page": 2,
        },
    ],
    "school_6_10": [
        {
            "question_id": "sc-math-1",
            "subject": "Mathematics (SSC & CBSE)",
            "topic": "Linear Equations",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "Solve for x: 2x + 6 = 14",
            "options": ["x = 2", "x = 4", "x = 8", "x = 10"],
            "expected_answer": "x = 4",
            "hint": "Subtract 6 from 14 first, then divide by 2.",
            "source_page": 1,
        },
        {
            "question_id": "sc-phy-1",
            "subject": "Physical Science",
            "topic": "Ohm's Law",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "At constant temperature, if Voltage = 12 V and Resistance = 4 ohms, what is Electric Current (I)?",
            "options": ["48 A", "3 A", "8 A", "0.33 A"],
            "expected_answer": "3 A",
            "hint": "Use I = V / R.",
            "source_page": 2,
        },
        {
            "question_id": "sc-bio-1",
            "subject": "Biological Science",
            "topic": "Photosynthesis",
            "difficulty": 1,
            "question_type": "mcq",
            "question_text": "Which green pigment inside chloroplasts absorbs sunlight for photosynthesis?",
            "options": ["Hemoglobin", "Chlorophyll", "Melanin", "Insulin"],
            "expected_answer": "Chlorophyll",
            "hint": "This pigment gives leaves their green color.",
            "source_page": 3,
        },
    ],
    "intermediate": [
        {
            "question_id": "int-math-1",
            "subject": "Mathematics 1B/2B",
            "topic": "Calculus",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "What is the derivative d/dx of x^3?",
            "options": ["3x^2", "x^2", "3x^3", "x^4 / 4"],
            "expected_answer": "3x^2",
            "hint": "Apply power rule: d/dx(x^n) = n * x^(n-1).",
            "source_page": 1,
        },
        {
            "question_id": "int-phy-1",
            "subject": "Intermediate Physics",
            "topic": "Ohm's Law",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "If a body starts from rest (u = 0) with uniform acceleration a = 2 m/s^2 for t = 5 s, what is its final velocity v?",
            "options": ["10 m/s", "25 m/s", "7 m/s", "2.5 m/s"],
            "expected_answer": "10 m/s",
            "hint": "Use v = u + at.",
            "source_page": 2,
        },
        {
            "question_id": "int-chem-1",
            "subject": "Intermediate Chemistry",
            "topic": "Acids & Equilibrium",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "If [H+] concentration in a solution is 10^-3 M, what is its pH?",
            "options": ["1", "3", "7", "11"],
            "expected_answer": "3",
            "hint": "pH = -log10([H+]).",
            "source_page": 2,
        },
    ],
    "diploma": [
        {
            "question_id": "dip-cs-1",
            "subject": "Diploma Computer Engineering",
            "topic": "Stacks and Queues",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "Which data structure removes the MOST RECENTLY pushed element first (LIFO)?",
            "options": ["Queue", "Stack", "Array List", "Router"],
            "expected_answer": "Stack",
            "hint": "Think of plates stacked on top of one another.",
            "source_page": 1,
        },
        {
            "question_id": "dip-ece-1",
            "subject": "Diploma ECE / EEE",
            "topic": "Digital Logic Gates",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "Which pair of logic gates are known as Universal Gates?",
            "options": ["AND and OR", "NAND and NOR", "XOR and XNOR", "NOT and Buffer"],
            "expected_answer": "NAND and NOR",
            "hint": "Any Boolean expression can be built using only one of these two gates.",
            "source_page": 2,
        },
        {
            "question_id": "dip-mech-1",
            "subject": "Diploma Mechanical / Civil",
            "topic": "Strength of Materials",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "Within the elastic limit, Young's Modulus (E) is defined as the ratio of:",
            "options": ["Force / Velocity", "Stress / Strain", "Mass / Volume", "Work / Time"],
            "expected_answer": "Stress / Strain",
            "hint": "Hooke's Law states stress is proportional to strain.",
            "source_page": 3,
        },
    ],
    "btech": [
        {
            "question_id": "bt-cse-1",
            "subject": "B.Tech CSE (DSA)",
            "topic": "Stacks and Queues",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "What is the time complexity of push() and pop() operations on an array/linked Stack?",
            "options": ["O(n)", "O(log n)", "O(1)", "O(n^2)"],
            "expected_answer": "O(1)",
            "hint": "Both operations happen only at the single top pointer.",
            "source_page": 1,
        },
        {
            "question_id": "bt-cse-2",
            "subject": "B.Tech CSE (DSA)",
            "topic": "Recursion",
            "difficulty": 3,
            "question_type": "mcq",
            "question_text": "What causes a Stack Overflow in a recursive function?",
            "options": [
                "Having two return statements",
                "Missing or unreachable base case",
                "Using integer parameters",
                "Converting recursion to a queue",
            ],
            "expected_answer": "Missing or unreachable base case",
            "hint": "Each recursive call consumes stack memory until the base case terminates.",
            "source_page": 1,
        },
        {
            "question_id": "bt-eng-1",
            "subject": "B.Tech Core Engineering (ECE/EEE/Mech/Civil)",
            "topic": "Thermodynamics & LTI Systems",
            "difficulty": 2,
            "question_type": "mcq",
            "question_text": "For an isolated thermodynamic system, what does the Second Law state about total entropy?",
            "options": [
                "Entropy always drops to zero",
                "Entropy never decreases (dS >= 0)",
                "Entropy equals voltage times current",
                "Entropy is independent of heat transfer",
            ],
            "expected_answer": "Entropy never decreases (dS >= 0)",
            "hint": "Natural spontaneous processes increase disorder.",
            "source_page": 3,
        },
    ],
}


def get_stage_for_education_level(education_level: str) -> str:
    low = education_level.lower()
    if any(k in low for k in ("nursery", "lkg", "ukg", "primary", "class 1", "class 2", "class 3", "class 4", "class 5")):
        return "nursery_primary"
    if any(k in low for k in ("ssc", "cbse", "school", "class 6", "class 7", "class 8", "class 9", "class 10", "high school")):
        return "school_6_10"
    if any(k in low for k in ("inter", "mpc", "bipc", "cec", "mec", "+1", "+2")):
        return "intermediate"
    if "diploma" in low or "polytechnic" in low:
        return "diploma"
    if any(k in low for k in ("b.tech", "btech", "b.e", "engineering", "undergraduate")):
        return "btech"
    return "btech"


def get_sample_chapters_for_stage(stage_id: str) -> List[Dict[str, Any]]:
    return STREAM_SAMPLE_CHAPTERS.get(stage_id, STREAM_SAMPLE_CHAPTERS["btech"])


def get_diagnostic_for_stage(stage_id: str) -> List[Dict[str, Any]]:
    return STREAM_DIAGNOSTIC_BANKS.get(stage_id, STREAM_DIAGNOSTIC_BANKS["btech"])


def get_all_practice_questions() -> List[Dict[str, Any]]:
    all_q: List[Dict[str, Any]] = []
    seen = set()
    for qs in STREAM_DIAGNOSTIC_BANKS.values():
        for q in qs:
            if q["question_id"] not in seen:
                seen.add(q["question_id"])
                all_q.append(q)
    return all_q
