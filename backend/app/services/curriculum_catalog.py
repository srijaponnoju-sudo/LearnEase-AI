"""
Hierarchical Curriculum Registry & Multi-Discipline Verified Sample Content.
Hierarchy: Education Level -> Board/Institution -> Class/Year -> Stream -> Subject -> Unit/Chapter/Topic.
"""

from typing import Any, Dict, List, Optional


CURRICULUM_HIERARCHY: List[Dict[str, Any]] = [
    {
        "education_level_id": "nursery_primary",
        "name": "Nursery to Class 5 (Primary)",
        "boards": [
            {"board_id": "state_scert", "name": "State Board (SCERT)"},
            {"board_id": "cbse_ncert", "name": "CBSE (NCERT)"},
        ],
        "classes": ["Nursery", "LKG", "UKG", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5"],
        "streams": [
            {
                "stream_id": "early_years",
                "name": "Nursery, LKG & UKG",
                "applicable_classes": ["Nursery", "LKG", "UKG"],
                "subjects": [
                    {"subject_id": "np_lang", "name": "Language (Phonics, Telugu & Hindi Basics)"},
                    {"subject_id": "np_math", "name": "Numbers, Shapes & Counting"},
                    {"subject_id": "np_evs", "name": "Picture World & Early Nature"},
                ],
            },
            {
                "stream_id": "primary_1_5",
                "name": "Classes 1 to 5 Foundations",
                "applicable_classes": ["Class 1", "Class 2", "Class 3", "Class 4", "Class 5"],
                "subjects": [
                    {"subject_id": "math_primary", "name": "Mathematics (Primary)"},
                    {"subject_id": "evs_primary", "name": "Environmental Studies (EVS)"},
                    {"subject_id": "sci_primary", "name": "General Science"},
                    {"subject_id": "eng_primary", "name": "English"},
                    {"subject_id": "te_primary", "name": "Telugu"},
                    {"subject_id": "hi_primary", "name": "Hindi"},
                ],
            },
        ],
    },
    {
        "education_level_id": "school_6_10",
        "name": "Class 6 to Class 10 (SSC & CBSE)",
        "boards": [
            {"board_id": "ssc_state", "name": "SSC (State Board)"},
            {"board_id": "cbse_ncert", "name": "CBSE (NCERT)"},
            {"board_id": "icse", "name": "ICSE"},
        ],
        "classes": ["Class 6", "Class 7", "Class 8", "Class 9", "Class 10"],
        "streams": [
            {
                "stream_id": "highschool_general",
                "name": "Secondary School (Classes 6–10)",
                "applicable_classes": ["Class 6", "Class 7", "Class 8", "Class 9", "Class 10"],
                "subjects": [
                    {"subject_id": "math_6_10", "name": "Mathematics"},
                    {"subject_id": "phy_6_10", "name": "Physics"},
                    {"subject_id": "chem_6_10", "name": "Chemistry"},
                    {"subject_id": "bio_6_10", "name": "Biology"},
                    {"subject_id": "hist_6_10", "name": "History"},
                    {"subject_id": "geo_6_10", "name": "Geography"},
                    {"subject_id": "civ_6_10", "name": "Civics"},
                    {"subject_id": "eng_6_10", "name": "English"},
                    {"subject_id": "te_6_10", "name": "Telugu"},
                    {"subject_id": "hi_6_10", "name": "Hindi"},
                    {"subject_id": "cs_6_10", "name": "Computer Science"},
                ],
            }
        ],
    },
    {
        "education_level_id": "intermediate",
        "name": "Intermediate (+1 & +2)",
        "boards": [
            {"board_id": "bie_state", "name": "Board of Intermediate Education (BIE)"},
            {"board_id": "cbse_sr", "name": "CBSE Senior Secondary (+1/+2)"},
        ],
        "classes": ["1st Year (+1)", "2nd Year (+2)"],
        "streams": [
            {
                "stream_id": "inter_mpc",
                "name": "MPC (Mathematics, Physics, Chemistry)",
                "applicable_classes": ["1st Year (+1)", "2nd Year (+2)"],
                "subjects": [
                    {"subject_id": "inter_math", "name": "Mathematics"},
                    {"subject_id": "inter_phy", "name": "Physics"},
                    {"subject_id": "inter_chem", "name": "Chemistry"},
                    {"subject_id": "inter_eng", "name": "English"},
                    {"subject_id": "inter_lang2", "name": "Telugu / Hindi / Sanskrit"},
                ],
            },
            {
                "stream_id": "inter_bipc",
                "name": "BiPC (Biology, Physics, Chemistry)",
                "applicable_classes": ["1st Year (+1)", "2nd Year (+2)"],
                "subjects": [
                    {"subject_id": "inter_botany", "name": "Botany"},
                    {"subject_id": "inter_zoology", "name": "Zoology"},
                    {"subject_id": "inter_phy", "name": "Physics"},
                    {"subject_id": "inter_chem", "name": "Chemistry"},
                    {"subject_id": "inter_eng", "name": "English"},
                ],
            },
            {
                "stream_id": "inter_cec",
                "name": "CEC (Civics, Economics, Commerce)",
                "applicable_classes": ["1st Year (+1)", "2nd Year (+2)"],
                "subjects": [
                    {"subject_id": "inter_comm", "name": "Commerce & Accountancy"},
                    {"subject_id": "inter_econ", "name": "Economics"},
                    {"subject_id": "inter_civics", "name": "Civics & Political Science"},
                    {"subject_id": "inter_eng", "name": "English"},
                ],
            },
            {
                "stream_id": "inter_mec",
                "name": "MEC (Mathematics, Economics, Commerce)",
                "applicable_classes": ["1st Year (+1)", "2nd Year (+2)"],
                "subjects": [
                    {"subject_id": "inter_math", "name": "Mathematics"},
                    {"subject_id": "inter_econ", "name": "Economics"},
                    {"subject_id": "inter_comm", "name": "Commerce & Accountancy"},
                    {"subject_id": "inter_eng", "name": "English"},
                ],
            },
        ],
    },
    {
        "education_level_id": "diploma",
        "name": "Diploma / Polytechnic",
        "boards": [
            {"board_id": "sbtet", "name": "SBTET / State Technical Board"},
            {"board_id": "aicte_poly", "name": "AICTE Polytechnic"},
        ],
        "classes": ["Year 1", "Year 2", "Year 3"],
        "streams": [
            {
                "stream_id": "dip_cse",
                "name": "Diploma CSE",
                "applicable_classes": ["Year 1", "Year 2", "Year 3"],
                "subjects": [
                    {"subject_id": "cs_prog", "name": "Programming (C / Python)"},
                    {"subject_id": "cs_dsa", "name": "Data Structures & Algorithms"},
                    {"subject_id": "eng_dbms", "name": "Database Management Systems"},
                    {"subject_id": "cs_os", "name": "Operating Systems"},
                    {"subject_id": "cs_cn", "name": "Computer Networks"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
            {
                "stream_id": "dip_ece",
                "name": "Diploma ECE",
                "applicable_classes": ["Year 1", "Year 2", "Year 3"],
                "subjects": [
                    {"subject_id": "ece_de", "name": "Digital Electronics"},
                    {"subject_id": "ece_edc", "name": "Electronic Devices & Circuits"},
                    {"subject_id": "ece_comm", "name": "Communication Systems"},
                    {"subject_id": "ece_mc", "name": "Microcontrollers"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
            {
                "stream_id": "dip_eee",
                "name": "Diploma EEE",
                "applicable_classes": ["Year 1", "Year 2", "Year 3"],
                "subjects": [
                    {"subject_id": "eee_circuits", "name": "Electrical Circuits"},
                    {"subject_id": "eee_machines", "name": "Electrical Machines"},
                    {"subject_id": "eee_power", "name": "Power Systems"},
                    {"subject_id": "ece_de", "name": "Digital Electronics"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
            {
                "stream_id": "dip_mech",
                "name": "Diploma Mechanical",
                "applicable_classes": ["Year 1", "Year 2", "Year 3"],
                "subjects": [
                    {"subject_id": "mech_som", "name": "Strength of Materials"},
                    {"subject_id": "mech_thermo", "name": "Thermodynamics"},
                    {"subject_id": "mech_mfg", "name": "Manufacturing Technology"},
                    {"subject_id": "eng_phy", "name": "Engineering Physics"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
            {
                "stream_id": "dip_civil",
                "name": "Diploma Civil",
                "applicable_classes": ["Year 1", "Year 2", "Year 3"],
                "subjects": [
                    {"subject_id": "civil_survey", "name": "Surveying & Levelling"},
                    {"subject_id": "civil_fm", "name": "Fluid Mechanics & Hydraulics"},
                    {"subject_id": "civil_rcc", "name": "Concrete & Structural Design"},
                    {"subject_id": "mech_som", "name": "Strength of Materials"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
        ],
    },
    {
        "education_level_id": "btech",
        "name": "B.Tech / Engineering",
        "boards": [
            {"board_id": "jntu_univ", "name": "JNTU / Autonomous University"},
            {"board_id": "aicte_model", "name": "AICTE Model Curriculum"},
        ],
        "classes": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
        "streams": [
            {
                "stream_id": "btech_common_1",
                "name": "First-Year Common Engineering",
                "applicable_classes": ["1st Year"],
                "subjects": [
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                    {"subject_id": "eng_phy", "name": "Engineering Physics"},
                    {"subject_id": "eng_chem", "name": "Chemistry"},
                    {"subject_id": "cs_prog", "name": "Programming"},
                    {"subject_id": "eee_circuits", "name": "Basic Electrical & Digital Electronics"},
                ],
            },
            {
                "stream_id": "btech_cse",
                "name": "CSE (Computer Science & Engineering)",
                "applicable_classes": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
                "subjects": [
                    {"subject_id": "cs_prog", "name": "Programming"},
                    {"subject_id": "cs_dsa", "name": "Data Structures & Algorithms"},
                    {"subject_id": "eng_dbms", "name": "Database Management Systems"},
                    {"subject_id": "cs_os", "name": "Operating Systems"},
                    {"subject_id": "cs_cn", "name": "Computer Networks"},
                    {"subject_id": "eng_math", "name": "Mathematics & Statistics"},
                    {"subject_id": "cs_se", "name": "Software Engineering"},
                    {"subject_id": "ece_de", "name": "Digital Electronics"},
                ],
            },
            {
                "stream_id": "btech_aids",
                "name": "AI & Data Science",
                "applicable_classes": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
                "subjects": [
                    {"subject_id": "cs_ai", "name": "Artificial Intelligence"},
                    {"subject_id": "cs_ml", "name": "Machine Learning"},
                    {"subject_id": "cs_ds", "name": "Data Science & Statistics"},
                    {"subject_id": "cs_dsa", "name": "Data Structures & Algorithms"},
                    {"subject_id": "eng_dbms", "name": "Database Management Systems"},
                    {"subject_id": "cs_prog", "name": "Programming (Python)"},
                ],
            },
            {
                "stream_id": "btech_ece",
                "name": "ECE (Electronics & Communication)",
                "applicable_classes": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
                "subjects": [
                    {"subject_id": "ece_de", "name": "Digital Electronics"},
                    {"subject_id": "ece_signals", "name": "Signals & Systems"},
                    {"subject_id": "ece_vlsi", "name": "VLSI Design"},
                    {"subject_id": "ece_dsp", "name": "Digital Signal Processing"},
                    {"subject_id": "eng_phy", "name": "Engineering Physics"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
            {
                "stream_id": "btech_eee",
                "name": "EEE (Electrical & Electronics)",
                "applicable_classes": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
                "subjects": [
                    {"subject_id": "eee_circuits", "name": "Network Theory & Circuits"},
                    {"subject_id": "eee_machines", "name": "Electrical Machines"},
                    {"subject_id": "eee_power", "name": "Power Systems"},
                    {"subject_id": "eee_ctrl", "name": "Control Systems"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
            {
                "stream_id": "btech_mech",
                "name": "Mechanical Engineering",
                "applicable_classes": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
                "subjects": [
                    {"subject_id": "mech_thermo", "name": "Engineering Thermodynamics"},
                    {"subject_id": "mech_som", "name": "Strength of Materials"},
                    {"subject_id": "civil_fm", "name": "Fluid Mechanics"},
                    {"subject_id": "mech_mfg", "name": "Machine Design & Manufacturing"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
            {
                "stream_id": "btech_civil",
                "name": "Civil Engineering",
                "applicable_classes": ["1st Year", "2nd Year", "3rd Year", "4th Year"],
                "subjects": [
                    {"subject_id": "civil_struct", "name": "Structural Analysis"},
                    {"subject_id": "civil_geo", "name": "Geotechnical Engineering"},
                    {"subject_id": "civil_fm", "name": "Fluid Mechanics"},
                    {"subject_id": "civil_survey", "name": "Surveying & Transportation"},
                    {"subject_id": "eng_math", "name": "Engineering Mathematics"},
                ],
            },
        ],
    },
]


# Backward-compatible flattened stage structure for CurriculumBrowser UI
def get_legacy_compatible_catalog() -> List[Dict[str, Any]]:
    out = []
    for lvl in CURRICULUM_HIERARCHY:
        out.append(
            {
                "stage_id": lvl["education_level_id"],
                "education_level_id": lvl["education_level_id"],
                "name": lvl["name"],
                "boards": [b["name"] for b in lvl["boards"]],
                "board_items": lvl["boards"],
                "classes": lvl["classes"],
                "branches": [
                    {
                        "branch_id": st["stream_id"],
                        "stream_id": st["stream_id"],
                        "name": st["name"],
                        "applicable_classes": st["applicable_classes"],
                        "subjects": [s["name"] for s in st["subjects"]],
                        "subject_items": st["subjects"],
                    }
                    for st in lvl["streams"]
                ],
            }
        )
    return out


# 8+ Authentic Multi-Discipline Curated Sample Lessons (Section 31)
DISCIPLINE_SAMPLE_LESSONS: Dict[str, Dict[str, Any]] = {
    "Mathematics": {
        "subject_id": "math_6_10",
        "subject": "Mathematics",
        "education_level_id": "school_6_10",
        "chapter_title": "Chapter 1: Linear Equations in One & Two Variables",
        "topic": "Linear Equations",
        "difficulty": 2,
        "learning_objective": "Solve ax + b = c by balancing operations on both sides and interpret real-world problems.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Linear Equations (Curated Sample Lesson)\n"
            "A linear equation is an algebraic equation in which every variable has degree 1. "
            "The standard one-variable form is ax + b = c (where a != 0).\n"
            "Balancing Principle: Whatever operation is performed on the Left-Hand Side (LHS) must also be performed on the Right-Hand Side (RHS). "
            "Worked Example: Solve 3x + 7 = 22. Subtract 7 from both sides -> 3x = 15. Divide both sides by 3 -> x = 5.\n"
            "Verification: Substitute x = 5 back: 3(5) + 7 = 15 + 7 = 22.\n"
            "Everyday Market Example: If 3 notebooks cost Rs. 75 after a Rs. 15 cover charge? Let notebook cost be x: 3x + 15 = 75 -> 3x = 60 -> x = Rs. 20."
        ),
    },
    "Physics": {
        "subject_id": "phy_6_10",
        "subject": "Physics",
        "education_level_id": "school_6_10",
        "chapter_title": "Chapter 1: Newton's Laws of Motion & Force",
        "topic": "Newton's Laws of Motion",
        "difficulty": 2,
        "learning_objective": "Explain inertia, F = m*a, and action-reaction force pairs with SI units.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Newton's Laws of Motion (Curated Sample Lesson)\n"
            "First Law (Law of Inertia): An object remains at rest or in uniform straight-line motion unless acted upon by an unbalanced external force.\n"
            "Second Law (F = m * a): The net force F acting on an object equals its mass m multiplied by acceleration a. "
            "Force is measured in Newtons (N), mass in kilograms (kg), and acceleration in m/s^2. Example: Pushing a 5 kg box at 2 m/s^2 requires F = 5 * 2 = 10 N.\n"
            "Third Law: For every action force, there is an equal and opposite reaction force acting on two different bodies."
        ),
    },
    "Chemistry": {
        "subject_id": "chem_6_10",
        "subject": "Chemistry",
        "education_level_id": "school_6_10",
        "chapter_title": "Chapter 1: Atomic Structure & Subatomic Particles",
        "topic": "Atomic Structure",
        "difficulty": 2,
        "learning_objective": "Identify protons, neutrons, electrons, atomic number Z, and mass number A.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Atomic Structure (Curated Sample Lesson)\n"
            "An atom consists of a dense central nucleus containing positively charged protons (+1) and neutral neutrons (0), "
            "surrounded by negatively charged electrons (-1) orbiting in energy shells (K, L, M, N).\n"
            "Atomic Number (Z) equals the number of protons in the nucleus and defines the element (e.g., Carbon has Z = 6).\n"
            "Mass Number (A) equals the sum of protons and neutrons (A = Z + N). Electron shell capacity follows 2n^2: K shell holds 2, L shell holds 8."
        ),
    },
    "Biology": {
        "subject_id": "bio_6_10",
        "subject": "Biology",
        "education_level_id": "school_6_10",
        "chapter_title": "Chapter 1: Human Digestive System & Nutrition",
        "topic": "Human Digestive System",
        "difficulty": 2,
        "learning_objective": "Trace food breakdown through mouth, stomach, small intestine, enzymes, and absorption.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Human Digestive System (Curated Sample Lesson)\n"
            "Digestion converts complex insoluble food molecules into simple soluble nutrients.\n"
            "1. Mouth: Teeth chew food mechanically and salivary amylase begins breaking starch into maltose.\n"
            "2. Stomach: Gastric juice releases hydrochloric acid (HCl) to kill microbes and pepsin to digest proteins.\n"
            "3. Small Intestine: Bile from the liver emulsifies fats, pancreatic enzymes complete digestion, and finger-like villi absorb nutrients into the bloodstream."
        ),
    },
    "History": {
        "subject_id": "hist_6_10",
        "subject": "History",
        "education_level_id": "school_6_10",
        "chapter_title": "Chapter 1: Indian Freedom Movement (1857–1947)",
        "topic": "Indian Freedom Movement",
        "difficulty": 2,
        "learning_objective": "Understand key milestones from 1857, Non-Cooperation, Dandi Salt March, Quit India, to 1947.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Key Milestones of the Indian Freedom Movement (Curated Sample Lesson)\n"
            "The Revolt of 1857 marked widespread early resistance against British East India Company rule. "
            "The Indian National Congress was founded in 1885 to voice constitutional and national aspirations.\n"
            "Mass Movements under Mahatma Gandhi included the Non-Cooperation Movement (1920), the Civil Disobedience & Dandi Salt March (1930), "
            "and the Quit India Movement (1942). India achieved independence on August 15, 1947."
        ),
    },
    "Geography": {
        "subject_id": "geo_6_10",
        "subject": "Geography",
        "education_level_id": "school_6_10",
        "chapter_title": "Chapter 1: The Water Cycle (Hydrological Cycle)",
        "topic": "Water Cycle",
        "difficulty": 1,
        "learning_objective": "Explain evaporation, transpiration, condensation, precipitation, and groundwater percolation.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: The Water Cycle (Curated Sample Lesson)\n"
            "The hydrological cycle describes the continuous movement of Earth's water powered by solar energy.\n"
            "1. Evaporation & Transpiration: Sun heats oceans, rivers, and plant leaves, turning liquid water into water vapor.\n"
            "2. Condensation: Rising vapor cools in the atmosphere and forms tiny water droplets creating clouds.\n"
            "3. Precipitation & Collection: Heavy droplets fall as rain or snow, recharging rivers, lakes, and underground aquifers."
        ),
    },
    "Computer Science": {
        "subject_id": "cs_dsa",
        "subject": "Computer Science",
        "education_level_id": "btech",
        "chapter_title": "Chapter 1: Core Data Structures — Stacks, Queues & Recursion",
        "topic": "Data Structures",
        "difficulty": 2,
        "learning_objective": "Compare LIFO Stack and FIFO Queue operations in O(1) time and design terminating recursion.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Core Data Structures & Recursion (Curated Sample Lesson)\n"
            "A Stack is a linear structure obeying LIFO (Last In, First Out): push adds to top, pop removes from top, and peek reads top in O(1) time.\n"
            "A Queue obeys FIFO (First In, First Out): enqueue inserts at the rear and dequeue removes from the front in O(1) time.\n"
            "Recursion occurs when a function calls itself on a smaller subproblem. Every valid recursive function needs a reachable base case; "
            "without a base case, repeated stack frames cause Stack Overflow."
        ),
    },
    "Database Management Systems": {
        "subject_id": "eng_dbms",
        "subject": "Database Management Systems",
        "education_level_id": "btech",
        "chapter_title": "Chapter 1: Database Fundamentals, Keys & Normalization (1NF–3NF)",
        "topic": "Database Fundamentals",
        "difficulty": 3,
        "learning_objective": "Design relational tables using primary/foreign keys and normalize up to Third Normal Form (3NF).",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Engineering Database Fundamentals & Normalization (Curated Sample Lesson)\n"
            "A Relational Database stores data in tables (relations) made of rows (tuples) and columns (attributes). "
            "A Primary Key uniquely identifies every row, while a Foreign Key links rows safely to another table.\n"
            "Normalization eliminates redundancy and insertion/update/deletion anomalies:\n"
            "- 1NF: Every column holds atomic (indivisible) values.\n"
            "- 2NF: No partial dependency on part of a composite primary key.\n"
            "- 3NF: No transitive dependency where a non-key attribute depends on another non-key attribute."
        ),
    },
    "Primary Mathematics": {
        "subject_id": "math_primary",
        "subject": "Mathematics (Primary)",
        "education_level_id": "nursery_primary",
        "chapter_title": "Chapter 1: Numbers, Shapes & Everyday Counting",
        "topic": "Shapes & Counting",
        "difficulty": 1,
        "learning_objective": "Count objects, identify basic 2D shapes, and add/subtract small numbers.",
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Fun with Numbers & Shapes (Nursery–Class 5 Curated Sample)\n"
            "Counting: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10! Grouping items into tens helps us count big numbers.\n"
            "Shapes around us: A Triangle has 3 sides (like a samosa). A Square has 4 equal sides (like a carrom board). "
            "A Rectangle has 4 sides with opposite sides equal (like a notebook). A Circle is round with 0 corners (like a wheel).\n"
            "Addition puts groups together: 4 mangoes + 3 mangoes = 7 mangoes."
        ),
    },
    "Programming": {
        "lesson_id": "curated-prog-java-arrays",
        "subject_id": "programming_java_python",
        "subject": "Programming",
        "education_level_id": "btech",
        "chapter_title": "Chapter 2: Arrays & Zero-Based Indexing (Java & Python)",
        "topic": "Java Arrays",
        "difficulty": 2,
        "prerequisites": ["Variables and basic data types (int, String)", "Basic for loops"],
        "learning_objective": "Declare, index (0 to n-1), and iterate over arrays safely without ArrayIndexOutOfBoundsException.",
        "common_misconceptions": [
            "Using index 1 for the first element instead of index 0.",
            "Accessing arr[arr.length] instead of arr[arr.length - 1].",
        ],
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 2: Arrays & Zero-Based Indexing (Curated Original Lesson)\n"
            "An array stores a fixed-size sequence of elements of the same type in contiguous memory.\n"
            "In Java: int[] marks = {75, 82, 91}; marks[0] is 75 and marks[2] is 91.\n"
            "Because indexing starts at 0, the last valid index is always marks.length - 1.\n"
            "Worked Example: To sum all elements, loop from i = 0 while i < marks.length and accumulate total += marks[i].\n"
            "Common Mistake: Writing i <= marks.length causes ArrayIndexOutOfBoundsException at index 3."
        ),
    },
    "English Grammar": {
        "lesson_id": "curated-eng-grammar-1",
        "subject_id": "english_grammar",
        "subject": "English Grammar",
        "education_level_id": "school_6_10",
        "chapter_title": "Chapter 1: Subject-Verb Agreement & Tenses",
        "topic": "English Grammar",
        "difficulty": 1,
        "prerequisites": ["Identifying nouns, pronouns, and action verbs"],
        "learning_objective": "Match singular and plural subjects with the correct present/past verb forms.",
        "common_misconceptions": [
            "Adding -s to plural verbs (e.g., 'They goes' instead of 'They go').",
            "Confusing auxiliary verbs 'does' vs 'do' with singular third-person subjects (he/she/it).",
        ],
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Subject-Verb Agreement & Simple Tenses (Curated Original Lesson)\n"
            "Rule 1: A singular third-person subject (he, she, it, Ravi) takes a verb ending in -s/-es in the simple present: 'She reads daily.'\n"
            "Rule 2: Plural subjects and 'I'/'you' take the base verb without -s: 'They read daily.'\n"
            "Rule 3: In negative/question forms, use 'does' + base verb for singular ('Does he play?'), and 'do' + base verb for plural ('Do they play?')."
        ),
    },
    "General Aptitude & Reasoning": {
        "lesson_id": "curated-aptitude-1",
        "subject_id": "aptitude_reasoning",
        "subject": "General Aptitude & Reasoning",
        "education_level_id": "intermediate",
        "chapter_title": "Chapter 1: Percentages, Ratios & Time-Speed-Distance",
        "topic": "Quantitative Aptitude & Reasoning",
        "difficulty": 2,
        "prerequisites": ["Fractions, decimals, and basic multiplication"],
        "learning_objective": "Compute percentage change, successive discounts, and average speed using step-by-step ratios.",
        "common_misconceptions": [
            "Averaging +20% and -20% to 0% instead of applying each change to the updated base (100 -> 120 -> 96 = -4%).",
            "Using arithmetic mean instead of harmonic mean for equal-distance round-trip average speed.",
        ],
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Quantitative Aptitude Foundations (Curated Original Lesson)\n"
            "Percentage Change = ((New Value - Original Value) / Original Value) * 100.\n"
            "Worked Example: If a Rs. 500 book gets a 10% discount, Discount = 0.10 * 500 = Rs. 50, Selling Price = Rs. 450.\n"
            "Time-Speed-Distance: Speed = Distance / Time. For equal distances at speeds v1 and v2, Average Speed = (2 * v1 * v2) / (v1 + v2)."
        ),
    },
    "Data Science & AI": {
        "lesson_id": "curated-ds-ai-1",
        "subject_id": "data_science_ai",
        "subject": "Data Science & AI",
        "education_level_id": "btech",
        "chapter_title": "Chapter 1: Supervised Learning & Train/Test Evaluation",
        "topic": "Machine Learning",
        "difficulty": 3,
        "prerequisites": ["Mean/variance basics", "Python functions and lists"],
        "learning_objective": "Distinguish supervised vs unsupervised learning and explain why train/test splitting prevents overfitting.",
        "common_misconceptions": [
            "Evaluating model accuracy on the same training data it memorized.",
            "Confusing classification (discrete labels) with regression (continuous numbers).",
        ],
        "source_type": "curated_sample",
        "verification_status": "verified_curriculum",
        "text": (
            "Chapter 1: Supervised Learning & Generalization (Curated Original Lesson)\n"
            "Machine Learning learns patterns from data instead of explicit if-else rules.\n"
            "Supervised learning uses labeled pairs (X, y): Regression predicts numbers (house price), while Classification predicts categories (spam vs not spam).\n"
            "Always split data into Training and Test sets so you measure generalization on unseen examples rather than memorization (overfitting)."
        ),
    },
}


# Subject-mapped multi-format assessment question bank (Section 14 & 30)
MULTI_FORMAT_QUESTION_BANK: List[Dict[str, Any]] = [
    # --- Mathematics (School & Inter) ---
    {
        "question_id": "math-mcq-1",
        "education_level_id": "school_6_10",
        "subject": "Mathematics",
        "chapter": "Linear Equations",
        "topic": "Linear Equations",
        "difficulty": 2,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Solve single-variable linear equations",
        "question_text": "Solve for x in the linear equation: 3x + 7 = 22",
        "options": ["x = 3", "x = 5", "x = 7", "x = 15"],
        "expected_answer": "x = 5",
        "hint": "Subtract 7 from both sides first, then divide by 3.",
        "explanation": "3x + 7 = 22 => 3x = 15 => x = 5.",
        "source_page": 1,
    },
    {
        "question_id": "math-num-1",
        "education_level_id": "school_6_10",
        "subject": "Mathematics",
        "chapter": "Linear Equations",
        "topic": "Linear Equations",
        "difficulty": 2,
        "question_type": "numerical",
        "marks": 2,
        "learning_objective": "Translate word problems to linear equations",
        "question_text": "If 3 notebooks cost Rs. 75 including a Rs. 15 binding fee, what is the price of 1 notebook (number only)?",
        "options": [],
        "expected_answer": "20",
        "hint": "Solve 3x + 15 = 75.",
        "explanation": "3x = 75 - 15 = 60, so x = 20.",
        "source_page": 1,
    },
    {
        "question_id": "math-tf-1",
        "education_level_id": "school_6_10",
        "subject": "Mathematics",
        "chapter": "Linear Equations",
        "topic": "Linear Equations",
        "difficulty": 1,
        "question_type": "true_false",
        "marks": 1,
        "learning_objective": "Understand equation balance property",
        "question_text": "True or False: Adding the same number to both sides of an equation changes its solution.",
        "options": ["True", "False"],
        "expected_answer": "False",
        "hint": "Think of a balanced weighing scale.",
        "explanation": "False — adding the same value to both LHS and RHS preserves equality.",
        "source_page": 1,
    },
    {
        "question_id": "math-primary-1",
        "education_level_id": "nursery_primary",
        "subject": "Mathematics (Primary)",
        "chapter": "Shapes & Counting",
        "topic": "Shapes & Counting",
        "difficulty": 1,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Recognize 2D shape sides",
        "question_text": "How many equal sides does a Square have?",
        "options": ["3 sides", "4 equal sides", "5 sides", "0 corners"],
        "expected_answer": "4 equal sides",
        "hint": "Look at a carrom board or chess square.",
        "explanation": "A square has 4 equal sides and 4 right-angle corners.",
        "source_page": 1,
    },
    # --- Physics ---
    {
        "question_id": "phy-mcq-1",
        "education_level_id": "school_6_10",
        "subject": "Physics",
        "chapter": "Newton's Laws of Motion",
        "topic": "Newton's Laws of Motion",
        "difficulty": 2,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Apply F = m * a",
        "question_text": "What force is needed to accelerate a 5 kg box at 2 m/s^2?",
        "options": ["2.5 N", "7 N", "10 N", "20 N"],
        "expected_answer": "10 N",
        "hint": "Newton's Second Law: F = m * a.",
        "explanation": "F = 5 kg × 2 m/s^2 = 10 N.",
        "source_page": 1,
    },
    {
        "question_id": "phy-fill-1",
        "education_level_id": "school_6_10",
        "subject": "Physics",
        "chapter": "Newton's Laws of Motion",
        "topic": "Newton's Laws of Motion",
        "difficulty": 1,
        "question_type": "fill_blank",
        "marks": 1,
        "learning_objective": "Recall Newton's First Law",
        "question_text": "Newton's First Law of Motion is also called the Law of _______.",
        "options": [],
        "expected_answer": "Inertia",
        "hint": "Starts with 'In...'",
        "explanation": "Inertia is the tendency of a body to resist changes in its state of rest or motion.",
        "source_page": 1,
    },
    # --- Chemistry ---
    {
        "question_id": "chem-mcq-1",
        "education_level_id": "school_6_10",
        "subject": "Chemistry",
        "chapter": "Atomic Structure",
        "topic": "Atomic Structure",
        "difficulty": 2,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Distinguish atomic number and mass number",
        "question_text": "Which subatomic particle count defines the Atomic Number (Z) of an element?",
        "options": ["Neutrons", "Protons", "Valence shells", "Isotopes"],
        "expected_answer": "Protons",
        "hint": "Positively charged particles in the nucleus.",
        "explanation": "Atomic Number Z equals the number of protons in the nucleus.",
        "source_page": 1,
    },
    # --- Biology ---
    {
        "question_id": "bio-mcq-1",
        "education_level_id": "school_6_10",
        "subject": "Biology",
        "chapter": "Human Digestive System",
        "topic": "Human Digestive System",
        "difficulty": 2,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Identify nutrient absorption site",
        "question_text": "Where are digested nutrients primarily absorbed into the bloodstream via villi?",
        "options": ["Esophagus", "Stomach", "Small Intestine", "Large Intestine"],
        "expected_answer": "Small Intestine",
        "hint": "Has finger-like projections called villi.",
        "explanation": "Villi line the inner wall of the small intestine to maximize nutrient absorption.",
        "source_page": 1,
    },
    # --- History ---
    {
        "question_id": "hist-mcq-1",
        "education_level_id": "school_6_10",
        "subject": "History",
        "chapter": "Indian Freedom Movement",
        "topic": "Indian Freedom Movement",
        "difficulty": 1,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Identify major independence movement milestones",
        "question_text": "Which movement was launched in 1930 with the Dandi Salt March?",
        "options": ["Revolt of 1857", "Civil Disobedience Movement", "Quit India Movement", "Swadeshi 1905"],
        "expected_answer": "Civil Disobedience Movement",
        "hint": "Mahatma Gandhi walked to Dandi in 1930 to break the salt tax.",
        "explanation": "The Dandi Salt March in 1930 initiated the Civil Disobedience Movement.",
        "source_page": 1,
    },
    # --- Geography ---
    {
        "question_id": "geo-mcq-1",
        "education_level_id": "school_6_10",
        "subject": "Geography",
        "chapter": "Water Cycle",
        "topic": "Water Cycle",
        "difficulty": 1,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Explain cloud formation stage",
        "question_text": "Which process turns rising water vapor into tiny liquid droplets that form clouds?",
        "options": ["Evaporation", "Condensation", "Percolation", "Erosion"],
        "expected_answer": "Condensation",
        "hint": "Vapor cools down high in the atmosphere.",
        "explanation": "Condensation converts water vapor back into liquid droplets forming clouds.",
        "source_page": 1,
    },
    # --- Computer Science & B.Tech / Diploma Engineering ---
    {
        "question_id": "cs-mcq-1",
        "education_level_id": "btech",
        "subject": "Data Structures & Algorithms",
        "chapter": "Stacks & Queues",
        "topic": "Data Structures",
        "difficulty": 2,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Analyze Stack operation complexity",
        "question_text": "What is the time complexity of push() and pop() in a Stack?",
        "options": ["O(n)", "O(log n)", "O(1)", "O(n^2)"],
        "expected_answer": "O(1)",
        "hint": "Operations access only the top index.",
        "explanation": "Both push and pop operate at the top of the stack in constant O(1) time.",
        "source_page": 1,
    },
    {
        "question_id": "cs-code-1",
        "education_level_id": "btech",
        "subject": "Programming",
        "chapter": "Recursion",
        "topic": "Recursion",
        "difficulty": 3,
        "question_type": "coding",
        "marks": 2,
        "learning_objective": "Predict output and verify recursive base case",
        "question_text": "What does f(3) return for: def f(n): return 1 if n <= 1 else n * f(n - 1)?",
        "options": ["3", "6", "9", "Infinite recursion"],
        "expected_answer": "6",
        "hint": "Compute 3 * f(2) = 3 * 2 * f(1).",
        "explanation": "f(1)=1, f(2)=2*1=2, f(3)=3*2=6.",
        "source_page": 1,
    },
    {
        "question_id": "dbms-mcq-1",
        "education_level_id": "btech",
        "subject": "Database Management Systems",
        "chapter": "Normalization",
        "topic": "Database Fundamentals",
        "difficulty": 3,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Distinguish 1NF, 2NF, and 3NF",
        "question_text": "Which Normal Form specifically eliminates transitive dependencies between non-key attributes?",
        "options": ["1NF", "2NF", "3NF", "Unnormalized"],
        "expected_answer": "3NF",
        "hint": "Every non-key attribute must depend directly on the primary key.",
        "explanation": "Third Normal Form (3NF) removes transitive dependencies.",
        "source_page": 1,
    },
    {
        "question_id": "ece-mcq-1",
        "education_level_id": "diploma",
        "subject": "Digital Electronics",
        "chapter": "Logic Gates",
        "topic": "Digital Logic Gates",
        "difficulty": 2,
        "question_type": "mcq",
        "marks": 1,
        "learning_objective": "Identify universal logic gates",
        "question_text": "Which pair of gates are Universal Gates capable of realizing any Boolean circuit?",
        "options": ["AND and OR", "NAND and NOR", "XOR and XNOR", "NOT and OR"],
        "expected_answer": "NAND and NOR",
        "hint": "Both can construct NOT, AND, and OR individually.",
        "explanation": "NAND and NOR are functionally complete universal gates.",
        "source_page": 1,
    },
    {
        "question_id": "prog-java-arr-1",
        "education_level_id": "btech",
        "subject": "Programming",
        "chapter": "Arrays & Zero-Based Indexing",
        "topic": "Java Arrays",
        "difficulty": 1,
        "question_type": "mcq",
        "question_text": "Given `int[] nums = {10, 20, 30, 40};`, what is the value of `nums[2]`?",
        "options": ["10", "20", "30", "40"],
        "expected_answer": "30",
        "hint": "Array indexing in Java starts at 0: nums[0]=10, nums[1]=20...",
        "explanation": "Index 0 is 10, index 1 is 20, so index 2 is 30.",
        "source_page": 1,
    },
    {
        "question_id": "eng-grammar-1",
        "education_level_id": "school_6_10",
        "subject": "English Grammar",
        "chapter": "Subject-Verb Agreement & Tenses",
        "topic": "English Grammar",
        "difficulty": 1,
        "question_type": "mcq",
        "question_text": "Choose the grammatically correct sentence:",
        "options": [
            "She go to college every morning.",
            "She goes to college every morning.",
            "She going to college every morning.",
            "She are going to college every morning.",
        ],
        "expected_answer": "She goes to college every morning.",
        "hint": "Singular third-person subjects (he/she/it) take -s/-es in simple present tense.",
        "explanation": "With singular subject 'She', the simple present verb is 'goes'.",
        "source_page": 1,
    },
    {
        "question_id": "apt-pct-1",
        "education_level_id": "intermediate",
        "subject": "General Aptitude & Reasoning",
        "chapter": "Percentages & Ratios",
        "topic": "Quantitative Aptitude & Reasoning",
        "difficulty": 2,
        "question_type": "numeric",
        "question_text": "A price increases by 20% from Rs. 100 and then decreases by 20%. What is the final price (number only)?",
        "options": [],
        "expected_answer": "96",
        "hint": "First +20% of 100 = 120. Then subtract 20% of 120 (not 100).",
        "explanation": "100 -> 120; 20% of 120 is 24; 120 - 24 = 96.",
        "source_page": 1,
    },
    {
        "question_id": "ds-ai-1",
        "education_level_id": "btech",
        "subject": "Data Science & AI",
        "chapter": "Supervised Learning & Evaluation",
        "topic": "Machine Learning",
        "difficulty": 2,
        "question_type": "mcq",
        "question_text": "Why do we evaluate a trained Machine Learning model on an unseen Test set?",
        "options": [
            "To measure how well it generalizes beyond memorized training data",
            "To make the training dataset larger",
            "To delete features automatically",
            "To avoid writing Python code",
        ],
        "expected_answer": "To measure how well it generalizes beyond memorized training data",
        "hint": "Training accuracy alone can hide overfitting.",
        "explanation": "Evaluating on unseen test data detects overfitting and measures real generalization.",
        "source_page": 1,
    },
]


def get_stage_for_education_level(education_level: Optional[str]) -> Optional[str]:
    low = (education_level or "").lower().strip()
    if not low or any(k in low for k in ("self", "independent", "open learning", "not applicable")):
        return None
    if any(k in low for k in ("nursery", "lkg", "ukg", "primary", "class 1", "class 2", "class 3", "class 4", "class 5")):
        return "nursery_primary"
    if any(k in low for k in ("ssc", "cbse", "school", "class 6", "class 7", "class 8", "class 9", "class 10")):
        return "school_6_10"
    if any(k in low for k in ("inter", "mpc", "bipc", "cec", "mec", "+1", "+2")):
        return "intermediate"
    if "diploma" in low or "polytechnic" in low:
        return "diploma"
    if any(k in low for k in ("b.tech", "btech", "engineering", "undergraduate", "postgraduate")):
        return "btech"
    return None


def get_lessons_for_selection(
    *, education_level_id: Optional[str] = None, subjects: Optional[List[str]] = None
) -> List[Dict[str, Any]]:
    """Return subject-accurate sample lessons with zero cross-subject contamination."""
    selected_lower = [s.lower() for s in (subjects or []) if s.strip()]
    matched: List[Dict[str, Any]] = []

    for lesson in DISCIPLINE_SAMPLE_LESSONS.values():
        if (
            education_level_id
            and education_level_id != "nursery_primary"
            and lesson.get("education_level_id") == "nursery_primary"
        ):
            continue
        if selected_lower:
            subj_l = lesson["subject"].lower()
            if any(
                (subj_l == "programming" and (s == "programming" or "java" in s))
                or (
                    subj_l != "programming"
                    and (s in subj_l or subj_l in s)
                )
                or (
                    subj_l == "computer science"
                    and any(
                        k in s
                        for k in (
                            "data structure",
                            "programming",
                            "python",
                            "coding",
                            "software",
                            "computer",
                            "artificial intelligence",
                            "machine learning",
                            "ai",
                        )
                    )
                )
                or (subj_l == "database management systems" and any(k in s for k in ("database", "dbms", "sql")))
                or (subj_l == "biology" and any(k in s for k in ("botany", "zoology", "biology")))
                or (subj_l == "physics" and any(k in s for k in ("physics", "physical science", "mechanics", "newton")))
                or (subj_l == "chemistry" and any(k in s for k in ("chemistry", "atom")))
                or (subj_l == "mathematics" and any(k in s for k in ("math", "algebra", "equation", "aptitude")))
                for s in selected_lower
            ):
                matched.append(lesson)
        elif education_level_id and lesson["education_level_id"] == education_level_id:
            matched.append(lesson)

    if matched:
        return matched

    # Match level fallback without leaking Nursery to B.Tech or Biology to Maths
    if education_level_id == "nursery_primary":
        return [DISCIPLINE_SAMPLE_LESSONS["Primary Mathematics"]]
    if education_level_id == "btech" or education_level_id == "diploma":
        return [
            DISCIPLINE_SAMPLE_LESSONS["Computer Science"],
            DISCIPLINE_SAMPLE_LESSONS["Database Management Systems"],
        ]
    if education_level_id == "intermediate":
        return [
            DISCIPLINE_SAMPLE_LESSONS["Mathematics"],
            DISCIPLINE_SAMPLE_LESSONS["Physics"],
            DISCIPLINE_SAMPLE_LESSONS["Chemistry"],
        ]
    if not education_level_id:
        return [
            DISCIPLINE_SAMPLE_LESSONS["Mathematics"],
            DISCIPLINE_SAMPLE_LESSONS["Computer Science"],
            DISCIPLINE_SAMPLE_LESSONS["Physics"],
        ]
    return [
        DISCIPLINE_SAMPLE_LESSONS["Mathematics"],
        DISCIPLINE_SAMPLE_LESSONS["Physics"],
        DISCIPLINE_SAMPLE_LESSONS["History"],
        DISCIPLINE_SAMPLE_LESSONS["Geography"],
    ]


def get_questions_for_selection(
    *,
    education_level_id: Optional[str] = None,
    subject: Optional[str] = None,
    question_type: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Return subject- and level-accurate assessment questions without cross-subject leakage."""
    results = list(MULTI_FORMAT_QUESTION_BANK)
    if subject:
        s_low = subject.strip().lower()
        filtered = [
            q
            for q in results
            if s_low in q["subject"].lower()
            or q["subject"].lower() in s_low
            or (s_low in ("data structures & algorithms", "programming", "computer science", "ai & data science") and q["subject"] in ("Data Structures & Algorithms", "Programming"))
        ]
        results = filtered
    elif education_level_id:
        if education_level_id == "nursery_primary":
            results = [q for q in results if q["education_level_id"] == "nursery_primary"]
        elif education_level_id in ("btech", "diploma"):
            results = [q for q in results if q["education_level_id"] in ("btech", "diploma")]
        else:
            results = [q for q in results if q["education_level_id"] != "nursery_primary"]

    if question_type:
        typed = [q for q in results if q["question_type"] == question_type]
        if typed:
            results = typed

    return results


OFFICIAL_TEXTBOOK_SOURCES: List[Dict[str, Any]] = [
    {
        "stages": ["nursery_primary", "school_6_10"],
        "boards": ["cbse", "ncert", "icse"],
        "source_name": "NCERT Official Textbook Portal",
        "official_url": "https://ncert.nic.in/textbook.php",
        "license_type": "NCERT Copyright — Free official viewing/download for personal study",
        "auto_download_allowed": False,
        "instruction": "Open the official NCERT portal, download your chapter PDF, and upload it in My Library for private AI study.",
    },
    {
        "stages": ["nursery_primary", "school_6_10"],
        "boards": ["telangana", "ssc", "scert", "state"],
        "source_name": "Telangana SCERT Official Textbook Portal",
        "official_url": "https://scert.telangana.gov.in/",
        "license_type": "Telangana SCERT — Official State Board portal for personal study",
        "auto_download_allowed": False,
        "instruction": "Open the official SCERT portal, download your textbook PDF, and upload it in My Library for private study.",
    },
    {
        "stages": ["intermediate"],
        "boards": ["tsbie", "apbie", "inter", "mpc", "bipc", "cec", "mec"],
        "source_name": "TSBIE / NCERT Official Intermediate Resources",
        "official_url": "https://tsbie.cgg.gov.in/",
        "license_type": "Official Board Portal — Personal educational use only",
        "auto_download_allowed": False,
        "instruction": "Open the official Intermediate board portal (or NCERT for MPC/BiPC) and upload your PDF in My Library.",
    },
    {
        "stages": ["diploma"],
        "boards": ["sbtet", "polytechnic", "diploma"],
        "source_name": "SBTET Telangana / NITTTR Official Polytechnic Portal",
        "official_url": "https://sbtet.telangana.gov.in/",
        "license_type": "Official Polytechnic Board Portal — Personal study only",
        "auto_download_allowed": False,
        "instruction": "Open the official SBTET portal for syllabus/materials and upload your PDFs privately in My Library.",
    },
    {
        "stages": ["btech"],
        "boards": ["jntuh", "jntuk", "ou", "aicte", "nptel", "btech"],
        "source_name": "NPTEL / SWAYAM Open Engineering Courseware",
        "official_url": "https://nptel.ac.in/",
        "license_type": "CC BY-SA (where specified by NPTEL course) — Open official portal",
        "auto_download_allowed": False,
        "instruction": "Open NPTEL/SWAYAM for free university lectures and notes, then upload any permitted PDF in My Library.",
    },
]


def get_official_textbook_links(
    *,
    stage_id: str = "",
    board: str = "",
    subject: str = "",
) -> List[Dict[str, Any]]:
    """Return official government/university textbook links and honest licensing metadata."""
    s_low = (stage_id or "").lower().strip()
    b_low = (board or "").lower().strip()
    matches: List[Dict[str, Any]] = []

    for src in OFFICIAL_TEXTBOOK_SOURCES:
        stage_ok = not s_low or s_low in src["stages"]
        board_ok = not b_low or any(bk in b_low or b_low in bk for bk in src["boards"])
        if stage_ok and board_ok:
            matches.append(
                {
                    "source_name": src["source_name"],
                    "official_url": src["official_url"],
                    "license_type": src["license_type"],
                    "auto_download_allowed": src["auto_download_allowed"],
                    "instruction": src["instruction"],
                    "subject": subject or "General",
                }
            )

    if not matches:
        for src in OFFICIAL_TEXTBOOK_SOURCES:
            if not s_low or s_low in src["stages"]:
                matches.append(
                    {
                        "source_name": src["source_name"],
                        "official_url": src["official_url"],
                        "license_type": src["license_type"],
                        "auto_download_allowed": src["auto_download_allowed"],
                        "instruction": src["instruction"],
                        "subject": subject or "General",
                    }
                )
    return matches
