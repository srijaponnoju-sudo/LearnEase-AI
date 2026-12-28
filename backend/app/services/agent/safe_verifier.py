"""Safe math expression/equation verifier and sandboxed Python snippet runner for Stage 3."""

from __future__ import annotations

import ast
import math
import os
import re
import subprocess
import sys
import tempfile
from typing import Any, Dict, Optional

_SAFE_MATH_FUNCS = {
    "sqrt": math.sqrt,
    "abs": abs,
    "round": round,
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "log": math.log,
    "log10": math.log10,
    "pow": pow,
    "floor": math.floor,
    "ceil": math.ceil,
}

_SAFE_MATH_CONSTANTS = {
    "pi": math.pi,
    "e": math.e,
}

_FORBIDDEN_PYTHON_NAMES = {
    "open",
    "exec",
    "eval",
    "compile",
    "__import__",
    "getattr",
    "setattr",
    "delattr",
    "globals",
    "locals",
    "vars",
    "dir",
    "breakpoint",
    "input",
    "exit",
    "quit",
    "help",
    "memoryview",
}


def _eval_math_ast(node: ast.AST, variables: Optional[Dict[str, float]] = None) -> float:
    """Evaluate a strictly allowlisted arithmetic/algebraic AST node."""
    vars_map = variables or {}
    if isinstance(node, ast.Expression):
        return _eval_math_ast(node.body, vars_map)
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
            return float(node.value)
        raise ValueError("Only numeric constants are allowed.")
    if isinstance(node, ast.Name):
        if node.id in vars_map:
            return float(vars_map[node.id])
        if node.id in _SAFE_MATH_CONSTANTS:
            return float(_SAFE_MATH_CONSTANTS[node.id])
        raise ValueError(f"Unsupported symbol '{node.id}'.")
    if isinstance(node, ast.UnaryOp):
        val = _eval_math_ast(node.operand, vars_map)
        if isinstance(node.op, ast.UAdd):
            return +val
        if isinstance(node.op, ast.USub):
            return -val
        raise ValueError("Unsupported unary operator.")
    if isinstance(node, ast.BinOp):
        left = _eval_math_ast(node.left, vars_map)
        right = _eval_math_ast(node.right, vars_map)
        if isinstance(node.op, ast.Add):
            return left + right
        if isinstance(node.op, ast.Sub):
            return left - right
        if isinstance(node.op, ast.Mult):
            return left * right
        if isinstance(node.op, ast.Div):
            if right == 0:
                raise ZeroDivisionError("Division by zero.")
            return left / right
        if isinstance(node.op, ast.FloorDiv):
            if right == 0:
                raise ZeroDivisionError("Division by zero.")
            return left // right
        if isinstance(node.op, ast.Mod):
            if right == 0:
                raise ZeroDivisionError("Modulo by zero.")
            return left % right
        if isinstance(node.op, ast.Pow):
            if abs(right) > 1000 or (abs(left) > 1e6 and abs(right) > 10):
                raise ValueError("Exponent too large for safe evaluation.")
            return left**right
        raise ValueError("Unsupported binary operator.")
    if isinstance(node, ast.Call):
        if not isinstance(node.func, ast.Name) or node.func.id not in _SAFE_MATH_FUNCS:
            raise ValueError("Only safe math functions are allowed.")
        if node.keywords:
            raise ValueError("Keyword arguments are not supported in math expressions.")
        args = [_eval_math_ast(a, vars_map) for a in node.args]
        return float(_SAFE_MATH_FUNCS[node.func.id](*args))
    raise ValueError(f"Unsupported expression construct: {type(node).__name__}")


def _normalize_math_text(expr: str) -> str:
    cleaned = expr.strip().replace("^", "**").replace("×", "*").replace("÷", "/").replace("−", "-")
    # Convert implicit multiplication like 2x or 3(x+1) -> 2*x, 3*(x+1)
    cleaned = re.sub(r"(\d)\s*([a-zA-Z(])", r"\1*\2", cleaned)
    cleaned = re.sub(r"\)\s*(\d|[a-zA-Z(])", r")*\1", cleaned)
    return cleaned


def _format_num(val: float) -> str:
    if abs(val - round(val)) < 1e-9:
        return str(int(round(val)))
    return f"{val:.6g}"


def verify_math(expression_or_equation: str) -> Dict[str, Any]:
    """Safely evaluate arithmetic or solve/verify a linear equation without exec/eval."""
    raw = (expression_or_equation or "").strip()
    if not raw:
        return {
            "detected": False,
            "verified": False,
            "kind": "unsupported",
            "input": raw,
            "computed_result": "",
            "explanation": "No math expression provided.",
            "error": "Empty expression",
        }

    norm = _normalize_math_text(raw)
    try:
        if "=" in norm:
            parts = [p.strip() for p in norm.split("=")]
            if len(parts) != 2 or not parts[0] or not parts[1]:
                raise ValueError("Equation must have exactly one '=' with left and right sides.")
            lhs_ast = ast.parse(parts[0], mode="eval")
            rhs_ast = ast.parse(parts[1], mode="eval")

            # Check if 'x' is present
            names = {
                n.id
                for tree in (lhs_ast, rhs_ast)
                for n in ast.walk(tree)
                if isinstance(n, ast.Name) and n.id not in _SAFE_MATH_CONSTANTS and n.id not in _SAFE_MATH_FUNCS
            }
            if not names:
                lhs_val = _eval_math_ast(lhs_ast)
                rhs_val = _eval_math_ast(rhs_ast)
                holds = abs(lhs_val - rhs_val) < 1e-9
                return {
                    "detected": True,
                    "verified": holds,
                    "kind": "equation_check",
                    "input": raw,
                    "computed_result": f"{_format_num(lhs_val)} {'==' if holds else '!='} {_format_num(rhs_val)}",
                    "explanation": (
                        f"Verified: LHS ({_format_num(lhs_val)}) equals RHS ({_format_num(rhs_val)})."
                        if holds
                        else f"Incorrect equation: LHS evaluates to {_format_num(lhs_val)}, whereas RHS is {_format_num(rhs_val)}."
                    ),
                    "error": None,
                }
            if names == {"x"}:
                def f(x_val: float) -> float:
                    return _eval_math_ast(lhs_ast, {"x": x_val}) - _eval_math_ast(rhs_ast, {"x": x_val})

                f0, f1, f2 = f(0.0), f(1.0), f(2.0)
                if abs((f2 - 2.0 * f1 + f0)) > 1e-7:
                    raise ValueError("Only linear equations in x are supported by the safe solver.")
                slope = f1 - f0
                if abs(slope) < 1e-12:
                    sol_msg = "Identity (all real x)" if abs(f0) < 1e-9 else "No solution"
                    return {
                        "detected": True,
                        "verified": True,
                        "kind": "linear_solve",
                        "input": raw,
                        "computed_result": sol_msg,
                        "explanation": f"Checked linear equation `{raw}` -> {sol_msg}.",
                        "error": None,
                    }
                x_sol = -f0 / slope
                sol_str = _format_num(x_sol)
                return {
                    "detected": True,
                    "verified": True,
                    "kind": "linear_solve",
                    "input": raw,
                    "computed_result": f"x = {sol_str}",
                    "explanation": f"Solved `{raw}` safely: `x = {sol_str}` (verified by substituting x = {sol_str}).",
                    "error": None,
                }
            raise ValueError(f"Unsupported variable(s) {', '.join(sorted(names))}; use 'x' for linear equations.")

        tree = ast.parse(norm, mode="eval")
        result = _eval_math_ast(tree)
        res_str = _format_num(result)
        return {
            "detected": True,
            "verified": True,
            "kind": "arithmetic",
            "input": raw,
            "computed_result": res_str,
            "explanation": f"Computed `{raw}` = **{res_str}**.",
            "error": None,
        }
    except Exception as exc:
        return {
            "detected": True,
            "verified": False,
            "kind": "unsupported",
            "input": raw,
            "computed_result": "",
            "explanation": f"Could not verify `{raw}`: {exc}",
            "error": str(exc),
        }


def validate_python_ast(code: str) -> Optional[str]:
    """Return a block reason string if code violates sandbox rules, else None."""
    try:
        tree = ast.parse(code, mode="exec")
    except SyntaxError as exc:
        return f"SyntaxError on line {exc.lineno}: {exc.msg}"

    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return "Imports are disabled in the safe Python sandbox."
        if isinstance(node, ast.Name) and node.id in _FORBIDDEN_PYTHON_NAMES:
            return f"Builtin '{node.id}' is disabled in the safe Python sandbox."
        if isinstance(node, ast.Attribute) and node.attr.startswith("_"):
            return "Dunder/private attribute access is disabled in the safe Python sandbox."
    return None


def run_python_safely(code: str, timeout_sec: float = 2.0) -> Dict[str, Any]:
    """Validate Python AST and execute in an isolated subprocess with strict timeout."""
    snippet = (code or "").strip()
    if not snippet:
        return {
            "executed": False,
            "ok": False,
            "stdout": "",
            "stderr": "",
            "blocked_reason": "No Python code provided.",
        }

    block_reason = validate_python_ast(snippet)
    if block_reason:
        return {
            "executed": False,
            "ok": False,
            "stdout": "",
            "stderr": "",
            "blocked_reason": block_reason,
        }

    try:
        safe_env = {"PYTHONIOENCODING": "utf-8", "PYTHONHASHSEED": "0"}
        if os.environ.get("SYSTEMROOT"):
            safe_env["SYSTEMROOT"] = os.environ["SYSTEMROOT"]
        proc = subprocess.run(
            [sys.executable, "-I", "-S", "-c", snippet],
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            cwd=tempfile.gettempdir(),
            env=safe_env,
        )
        stdout = (proc.stdout or "").strip()[:1500]
        stderr = (proc.stderr or "").strip()[:1500]
        return {
            "executed": True,
            "ok": proc.returncode == 0,
            "stdout": stdout,
            "stderr": stderr,
            "blocked_reason": None,
        }
    except subprocess.TimeoutExpired:
        return {
            "executed": True,
            "ok": False,
            "stdout": "",
            "stderr": f"Execution timed out after {timeout_sec:.1f}s.",
            "blocked_reason": None,
        }
    except Exception as exc:
        return {
            "executed": False,
            "ok": False,
            "stdout": "",
            "stderr": str(exc),
            "blocked_reason": "Subprocess execution failed.",
        }


def extract_math_or_code(question: str) -> Dict[str, Optional[str]]:
    """Extract a Python code snippet or math expression/equation if present in the learner message."""
    text = (question or "").strip()
    code_snippet: Optional[str] = None
    math_expr: Optional[str] = None

    # 1. Fenced Python code block
    fence = re.search(r"```(?:python|py)?\s*\n([\s\S]+?)```", text, re.IGNORECASE)
    if fence:
        code_snippet = fence.group(1).strip()
    else:
        # Explicit inline code check trigger
        m_code = re.search(r"(?:run|check|verify|execute)\s+(?:this\s+)?python(?:\s+code)?\s*[:\-]\s*(.+)$", text, re.IGNORECASE | re.DOTALL)
        if m_code:
            code_snippet = m_code.group(1).strip()

    # 2. Explicit math expression or equation (avoid triggering on code snippets)
    if not code_snippet:
        # Equation with '=' (e.g., "solve 2x + 6 = 14" or "check 2 + 2 = 5")
        m_eq = re.search(r"([0-9xX\.\(\)\+\-\*/\^\s]+=[0-9xX\.\(\)\+\-\*/\^\s]+)", text)
        if m_eq and re.search(r"\d", m_eq.group(1)):
            candidate = m_eq.group(1).strip()
            # Trim trailing punctuation
            candidate = candidate.rstrip("?.!,;:")
            if len(candidate) >= 3:
                math_expr = candidate
        else:
            # Arithmetic expression like "(15 * 4) + 12 / 3"
            m_arith = re.search(
                r"(?:calculate|compute|evaluate|solve|check|verify|what is|find)\s+([0-9\.\(\)\+\-\*/\^\s]{3,})",
                text,
                re.IGNORECASE,
            )
            if m_arith and re.search(r"[\+\-\*/\^]", m_arith.group(1)):
                math_expr = m_arith.group(1).strip().rstrip("?.!,;:")

    return {"code": code_snippet, "math": math_expr}
