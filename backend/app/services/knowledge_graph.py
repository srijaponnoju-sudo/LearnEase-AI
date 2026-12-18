"""NetworkX-backed prerequisite Knowledge Graph for adaptive paths and gap diagnosis."""

from typing import Any, Dict, List

import networkx as nx


def build_curriculum_graph() -> nx.DiGraph:
    """Build directed prerequisite graph: edge A -> B means A is a prerequisite for B."""
    g = nx.DiGraph()

    nodes = [
        ("Arithmetic Foundations", {"subject": "Mathematics", "chapter": "Foundations", "difficulty": 1}),
        ("Fractions", {"subject": "Mathematics", "chapter": "Number Systems", "difficulty": 1}),
        ("Ratios", {"subject": "Mathematics", "chapter": "Chapter 3: Ratios & Percentages", "difficulty": 2}),
        ("Percentages", {"subject": "Mathematics", "chapter": "Chapter 3: Ratios & Percentages", "difficulty": 2}),
        ("Algebra", {"subject": "Mathematics", "chapter": "Algebra Basics", "difficulty": 2}),
        ("Equations", {"subject": "Mathematics", "chapter": "Linear Equations", "difficulty": 3}),
        ("Functions", {"subject": "Mathematics", "chapter": "Functions", "difficulty": 4}),
        ("Calculus", {"subject": "Mathematics", "chapter": "Calculus", "difficulty": 5}),
        ("Plant Cell & Chloroplasts", {"subject": "Biology", "chapter": "Cell Biology", "difficulty": 1}),
        ("Photosynthesis", {"subject": "Biology", "chapter": "Chapter 1: Photosynthesis", "difficulty": 2}),
        ("Cellular Respiration", {"subject": "Biology", "chapter": "Bioenergetics", "difficulty": 3}),
        ("Electric Charge & Current", {"subject": "Physics", "chapter": "Electricity Basics", "difficulty": 1}),
        ("Voltage & Potential", {"subject": "Physics", "chapter": "Chapter 2: Electricity", "difficulty": 2}),
        ("Ohm's Law", {"subject": "Physics", "chapter": "Chapter 2: Ohm's Law", "difficulty": 2}),
        ("Series & Parallel Circuits", {"subject": "Physics", "chapter": "Circuits", "difficulty": 3}),
        ("Arrays & Lists", {"subject": "Computer Science", "chapter": "Linear Structures", "difficulty": 1}),
        ("Stacks and Queues", {"subject": "Computer Science", "chapter": "Chapter 4: Stacks & Queues", "difficulty": 2}),
        ("Functions & Call Stack", {"subject": "Computer Science", "chapter": "Control Flow", "difficulty": 2}),
        ("Recursion", {"subject": "Computer Science", "chapter": "Chapter 4: Recursion", "difficulty": 3}),
        ("Divide & Conquer", {"subject": "Computer Science", "chapter": "Algorithms", "difficulty": 4}),
        ("DBMS & Normalization", {"subject": "B.Tech CSE / Diploma", "chapter": "Relational Databases", "difficulty": 3}),
        ("Digital Logic Gates", {"subject": "ECE / EEE / Diploma", "chapter": "Digital Electronics", "difficulty": 2}),
        ("Signals & LTI Systems", {"subject": "B.Tech ECE / EEE", "chapter": "Signals & Systems", "difficulty": 3}),
        ("Strength of Materials", {"subject": "Mech / Civil / Diploma", "chapter": "Engineering Mechanics", "difficulty": 2}),
        ("Thermodynamics & Entropy", {"subject": "B.Tech Mech / Diploma", "chapter": "Thermal Engineering", "difficulty": 3}),
        ("Shapes & Counting", {"subject": "Nursery–Class 5", "chapter": "Primary Foundations", "difficulty": 1}),
        ("Linear Equations", {"subject": "SSC & CBSE (6–10)", "chapter": "Algebra Basics", "difficulty": 2}),
    ]
    g.add_nodes_from(nodes)

    edges = [
        ("Shapes & Counting", "Arithmetic Foundations"),
        ("Arithmetic Foundations", "Fractions"),
        ("Fractions", "Ratios"),
        ("Fractions", "Percentages"),
        ("Arithmetic Foundations", "Algebra"),
        ("Algebra", "Linear Equations"),
        ("Linear Equations", "Equations"),
        ("Equations", "Functions"),
        ("Functions", "Calculus"),
        ("Plant Cell & Chloroplasts", "Photosynthesis"),
        ("Photosynthesis", "Cellular Respiration"),
        ("Electric Charge & Current", "Voltage & Potential"),
        ("Voltage & Potential", "Ohm's Law"),
        ("Ohm's Law", "Series & Parallel Circuits"),
        ("Ohm's Law", "Digital Logic Gates"),
        ("Functions", "Signals & LTI Systems"),
        ("Arrays & Lists", "Stacks and Queues"),
        ("Stacks and Queues", "Functions & Call Stack"),
        ("Functions & Call Stack", "Recursion"),
        ("Recursion", "Divide & Conquer"),
        ("Arrays & Lists", "DBMS & Normalization"),
        ("Algebra", "Strength of Materials"),
        ("Equations", "Thermodynamics & Entropy"),
    ]
    g.add_edges_from(edges)
    return g


CURRICULUM_GRAPH = build_curriculum_graph()


def get_prerequisites(topic: str) -> List[str]:
    """Return ordered topological prerequisites for a topic if present in the graph."""
    if topic not in CURRICULUM_GRAPH:
        return []
    ancestors = nx.ancestors(CURRICULUM_GRAPH, topic)
    sub = CURRICULUM_GRAPH.subgraph(ancestors)
    return list(nx.topological_sort(sub))


def get_next_topics(topic: str) -> List[str]:
    if topic not in CURRICULUM_GRAPH:
        return []
    return list(CURRICULUM_GRAPH.successors(topic))


def export_graph_with_mastery(mastery_map: Dict[str, float]) -> Dict[str, Any]:
    """Serialize nodes, prerequisite edges, and learner mastery estimates."""
    nodes = []
    for node_id, attrs in CURRICULUM_GRAPH.nodes(data=True):
        nodes.append(
            {
                "id": node_id,
                "subject": attrs["subject"],
                "chapter": attrs["chapter"],
                "difficulty": attrs["difficulty"],
                "estimated_mastery": round(mastery_map.get(node_id, 0.0), 3),
                "prerequisites": list(CURRICULUM_GRAPH.predecessors(node_id)),
            }
        )
    edges = [{"from": u, "to": v} for u, v in CURRICULUM_GRAPH.edges()]
    return {"nodes": nodes, "edges": edges}
