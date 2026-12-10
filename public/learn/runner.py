"""Runs a student's program inside Pyodide for the /learn classroom.

Loaded by public/learn/worker.js (browser) and by the Jest test that boots real
Pyodide in Node, so there is one copy of this logic.

What it does:
  * `input()` in the browser cannot block, so every `input(...)` call in the
    student's code is rewritten to `await input(...)` before it runs. Functions
    the student writes that use input() become async, and calls to those
    functions are awaited too. Students keep writing plain `input()`.
  * Every run starts with a fresh set of variables (the lesson relies on
    NameError for the levels a student has not reached yet).
  * Errors are shown the way Python shows them, trimmed to the student's lines.

The host (worker or test) provides a JS module named `_learn_host` with:
  write(stream, text)        stream is "stdout" or "stderr"
  read_line(prompt)          returns a Promise of the typed line (None = stopped)
  http(method, url, headers_json, body, timeout_seconds)   see requests.py
"""

import ast
import builtins
import inspect
import json
import linecache
import sys
import traceback

import _learn_host

FILENAME = "main.py"
_AWAITED_BUILTINS = frozenset({"input"})
_INDENT_TIP = (
    "Tip: when you remove the # from a line, remove the space after it too, "
    "so the line starts at the same place as the lines around it."
)


class _Writer:
    """A stdout/stderr stand-in that hands text straight to the page."""

    def __init__(self, stream):
        self._stream = stream

    def write(self, text):
        text = str(text)
        if text:
            _learn_host.write(self._stream, text)
        return len(text)

    def flush(self):
        return None

    def isatty(self):
        return False


async def _input(prompt=""):
    line = await _learn_host.read_line(str(prompt))
    if not isinstance(line, str):  # the host sends null when the program is stopped
        raise EOFError("The program was stopped while it was waiting for an answer.")
    return str(line)


def _scope_calls(node):
    """Names called directly in this scope (not inside nested defs/lambdas/classes)."""
    found = set()
    stack = list(ast.iter_child_nodes(node))
    while stack:
        child = stack.pop()
        if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)):
            continue
        if isinstance(child, ast.Call) and isinstance(child.func, ast.Name):
            found.add(child.func.id)
        stack.extend(ast.iter_child_nodes(child))
    return found


def _functions_needing_await(tree):
    """Student functions that (directly or through each other) call input()."""
    functions = [n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)]
    calls = {id(fn): _scope_calls(fn) for fn in functions}
    async_names = set()
    changed = True
    while changed:
        changed = False
        for fn in functions:
            if fn.name in async_names:
                continue
            if calls[id(fn)] & (_AWAITED_BUILTINS | async_names):
                async_names.add(fn.name)
                changed = True
    return async_names


class _AwaitRewriter(ast.NodeTransformer):
    def __init__(self, async_names):
        self._awaited = _AWAITED_BUILTINS | async_names
        self._async_names = async_names
        self._can_await = [True]  # module level: top-level await is allowed

    def visit_FunctionDef(self, node):
        is_async = node.name in self._async_names
        self._can_await.append(is_async)
        self.generic_visit(node)
        self._can_await.pop()
        if not is_async:
            return node
        new = ast.AsyncFunctionDef(
            name=node.name,
            args=node.args,
            body=node.body,
            decorator_list=node.decorator_list,
            returns=node.returns,
            type_comment=getattr(node, "type_comment", None),
        )
        if hasattr(node, "type_params"):
            new.type_params = node.type_params
        return ast.copy_location(new, node)

    def visit_AsyncFunctionDef(self, node):
        self._can_await.append(True)
        self.generic_visit(node)
        self._can_await.pop()
        return node

    def _no_await_scope(self, node):
        self._can_await.append(False)
        self.generic_visit(node)
        self._can_await.pop()
        return node

    visit_Lambda = _no_await_scope
    visit_ClassDef = _no_await_scope

    def visit_Call(self, node):
        self.generic_visit(node)
        if (
            self._can_await[-1]
            and isinstance(node.func, ast.Name)
            and node.func.id in self._awaited
        ):
            return ast.copy_location(ast.Await(value=node), node)
        return node


def _compile(source):
    tree = ast.parse(source, FILENAME, "exec")
    tree = _AwaitRewriter(_functions_needing_await(tree)).visit(tree)
    ast.fix_missing_locations(tree)
    return compile(
        tree, FILENAME, "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT, dont_inherit=True
    )


def _error_line(exc):
    if isinstance(exc, SyntaxError):
        return exc.lineno
    line = None
    for frame in traceback.extract_tb(exc.__traceback__):
        if frame.filename == FILENAME:
            line = frame.lineno
    return line


def _show_error(exc):
    if isinstance(exc, SyntaxError):
        text = "".join(traceback.format_exception_only(type(exc), exc))
    else:
        frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == FILENAME]
        text = ""
        if frames:
            text = "Traceback (most recent call last):\n" + "".join(traceback.format_list(frames))
        text += "".join(traceback.format_exception_only(type(exc), exc))
    sys.stderr.write(text)
    if isinstance(exc, IndentationError):
        sys.stderr.write(_INDENT_TIP + "\n")


def _defined_names(namespace):
    """Names the student's program created. Names only, never values."""
    return sorted(
        name
        for name, value in namespace.items()
        if not name.startswith("_") and name != "input" and not inspect.ismodule(value)
    )


async def run(source):
    """Run one program. Returns a JSON report: {ok, error:{type,line}|null, names}."""
    old_stdout, old_stderr = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = _Writer("stdout"), _Writer("stderr")
    linecache.cache[FILENAME] = (len(source), None, source.splitlines(True), FILENAME)
    namespace = {"__name__": "__main__", "__builtins__": builtins, "input": _input}
    report = {"ok": True, "error": None, "names": []}
    try:
        code = _compile(source)
        result = eval(code, namespace)  # the student's own code, in their own browser
        if inspect.isawaitable(result):
            await result
    except SystemExit:
        pass
    except BaseException as exc:  # show every error the way Python would
        report["ok"] = False
        report["error"] = {"type": type(exc).__name__, "line": _error_line(exc)}
        _show_error(exc)
    finally:
        report["names"] = _defined_names(namespace)
        sys.stdout, sys.stderr = old_stdout, old_stderr
    return json.dumps(report)
