import os
import json
from flask import Flask, jsonify, request
from flask_cors import CORS
from db_connect import get_schema_names, get_tables, get_table_columns, get_column_descriptions, execute_query, run_report

app = Flask(__name__)
# CORS: use CORS_ORIGINS env (comma-separated) in production, or allow all when unset
_cors_origins = os.getenv("CORS_ORIGINS", "").strip()
if _cors_origins:
    CORS(app, origins=[o.strip() for o in _cors_origins.split(",") if o.strip()], supports_credentials=True)
else:
    CORS(app)  # allow all origins (e.g. dev and simple deploy)

SAVED_QUERIES_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "saved_queries.json")
SAVED_REPORTS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "saved_reports.json")

def _load_saved_queries():
    if os.path.exists(SAVED_QUERIES_FILE):
        with open(SAVED_QUERIES_FILE, "r") as f:
            return json.load(f)
    return []

def _save_queries(queries):
    with open(SAVED_QUERIES_FILE, "w") as f:
        json.dump(queries, f, indent=2)

@app.route("/api/schemas", methods=["GET"])
def schemas():
    names = get_schema_names()
    return jsonify(names)

@app.route("/api/tables", methods=["GET"])
def tables():
    schema = (request.args.get("schema") or "").strip()
    search = (request.args.get("search") or "").strip() or None
    limit = min(int(request.args.get("limit", 500)), 1000)
    if not schema:
        return jsonify([])
    items = get_tables(schema, search=search, limit=limit)
    return jsonify(items)

@app.route("/api/table-columns", methods=["GET"])
def table_columns():
    schema = (request.args.get("schema") or "").strip()
    table = (request.args.get("table") or "").strip()
    skip_descriptions = request.args.get("skip_descriptions", "").strip().lower() in ("1", "true", "yes")
    if not schema or not table:
        return jsonify([])
    cols = get_table_columns(schema, table, with_descriptions=not skip_descriptions)
    return jsonify(cols)

@app.route("/api/table-column-descriptions", methods=["GET"])
def table_column_descriptions():
    schema = (request.args.get("schema") or "").strip()
    table = (request.args.get("table") or "").strip()
    if not schema or not table:
        return jsonify({})
    desc = get_column_descriptions(schema, table)
    return jsonify(desc)

def _load_reports():
    if os.path.exists(SAVED_REPORTS_FILE):
        with open(SAVED_REPORTS_FILE, "r") as f:
            return json.load(f)
    return []

def _save_reports(reports):
    with open(SAVED_REPORTS_FILE, "w") as f:
        json.dump(reports, f, indent=2)

@app.route("/api/reports", methods=["GET"])
def get_reports():
    return jsonify(_load_reports())


def _report_id(r):
    """Normalize report id to int for comparison (JSON may have str or int)."""
    rid = r.get("id")
    if rid is None:
        return None
    try:
        return int(rid)
    except (TypeError, ValueError):
        return None

@app.route("/api/reports/delete", methods=["POST"])
def delete_reports():
    data = request.get_json() or {}
    ids = data.get("ids") or []
    if not ids:
        return jsonify({"error": "ids required"}), 400
    try:
        ids_set = {int(x) for x in ids}
    except (TypeError, ValueError):
        return jsonify({"error": "ids must be integers"}), 400
    reports = _load_reports()
    reports = [r for r in reports if _report_id(r) not in ids_set]
    _save_reports(reports)
    return jsonify({"ok": True, "deleted": len(ids_set)})

@app.route("/api/reports", methods=["POST"])
def save_report():
    import datetime
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    description = (data.get("description") or "").strip()
    version = (data.get("version") or "").strip()
    system = (data.get("system") or "").strip()
    tables = data.get("tables") or []
    columns = data.get("columns") or {}
    joins = data.get("joins") or []
    if not name:
        return jsonify({"error": "Name is required"}), 400
    reports = _load_reports()
    report = {
        "id": len(reports) + 1,
        "name": name,
        "description": description,
        "version": version,
        "system": system,
        "tables": list(tables),
        "columns": columns,
        "joins": list(joins),
        "date": datetime.datetime.utcnow().strftime("%b %d, %Y, %I:%M:%S %p"),
    }
    reports.append(report)
    _save_reports(reports)
    return jsonify(report)


@app.route("/api/run-report", methods=["POST"])
def run_report_endpoint():
    data = request.get_json() or {}
    report_id = data.get("reportId")
    report = data.get("report")
    if report_id is not None:
        reports = _load_reports()
        report = next((r for r in reports if r.get("id") == report_id), None)
    if not report:
        return jsonify({"error": "Report not found"}), 404
    schema = (report.get("system") or "").strip()
    tables = report.get("tables") or []
    columns = report.get("columns") or {}
    joins = report.get("joins") or []
    limit = data.get("limit", 100)
    try:
        limit = int(limit)
        if limit < 1 or limit > 10000:
            limit = 100
    except (TypeError, ValueError):
        limit = 100
    filter_overrides = data.get("filterOverrides") or {}
    order_by = data.get("orderBy") or []
    combine_operator = (data.get("combineOperator") or "AND").strip().upper()
    if combine_operator not in ("AND", "OR"):
        combine_operator = "AND"
    try:
        cols, rows, query_str = run_report(
            schema, tables, columns, joins,
            limit=limit,
            filter_overrides=filter_overrides,
            order_by=order_by,
            combine_operator=combine_operator,
        )
        return jsonify({"columns": cols, "rows": rows, "query": query_str})
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/execute-sql", methods=["POST"])
def execute_sql():
    data = request.get_json() or {}
    query = (data.get("query") or "").strip()
    schema = (data.get("schema") or "").strip() or None
    if not query:
        return jsonify({"error": "Query is required"}), 400
    try:
        columns, rows = execute_query(query, schema=schema)
        return jsonify({"columns": columns, "rows": rows})
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/saved-queries", methods=["GET"])
def get_saved_queries():
    return jsonify(_load_saved_queries())

@app.route("/api/saved-queries", methods=["POST"])
def save_query():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    query = (data.get("query") or "").strip()
    if not name or not query:
        return jsonify({"error": "Name and query are required"}), 400
    queries = _load_saved_queries()
    queries.append({"name": name, "query": query})
    _save_queries(queries)
    return jsonify({"ok": True})

if __name__ == "__main__":
    app.run(port=5000)
