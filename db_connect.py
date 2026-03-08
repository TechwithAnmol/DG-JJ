import os
import re
from decimal import Decimal
from datetime import date, datetime
import psycopg
from psycopg import sql
from dotenv import load_dotenv

load_dotenv()

def get_conn():
    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=int(os.getenv("DB_PORT", 5432)),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        dbname=os.getenv("DB_NAME"),
        sslmode=os.getenv("DB_SSL_MODE", "prefer"),
    )

def check_db_connection():
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute("SELECT 1")
        cur.fetchone()
        cur.close()
        print("Connection successful.")
        return True
    except Exception as e:
        print(f"Connection failed: {e}")
        return False
    finally:
        if conn:
            conn.close()

def get_schema_names():
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute("""
            SELECT schema_name FROM information_schema.schemata
            WHERE schema_name NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
            ORDER BY schema_name
        """)
        return [row[0] for row in cur.fetchall()]
    except Exception as e:
        print(f"Fetch schemas failed: {e}")
        return []
    finally:
        if conn:
            conn.close()

def _serialize(val):
    if val is None:
        return None
    if isinstance(val, (date, datetime)):
        return val.isoformat()
    if isinstance(val, Decimal):
        return float(val)
    return val

def execute_query(query_sql, schema=None):
    """Run SELECT query with automatic LIMIT 20. If schema is set, use it as search_path. Returns (columns, rows)."""
    query_sql = query_sql.strip().rstrip(";")
    if not query_sql.upper().startswith("SELECT"):
        raise ValueError("Only SELECT queries are allowed")
    if "LIMIT" in query_sql.upper():
        query_sql = re.sub(r"\bLIMIT\s+\d+\s*(?:OFFSET\s+\d+\s*)?", "LIMIT 20 ", query_sql, flags=re.I)
    else:
        query_sql = query_sql + " LIMIT 20"
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        if schema and re.match(r"^[a-zA-Z_][a-zA-Z0-9_]*$", schema):
            cur.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(schema)))
        cur.execute(query_sql)
        columns = [d[0] for d in cur.description]
        rows = [[_serialize(v) for v in row] for row in cur.fetchall()]
        return columns, rows
    finally:
        if conn:
            conn.close()

def get_tables(schema, search=None, limit=500, with_descriptions=True):
    """Return list of {name, description}. Schema is the selected system (e.g. public, nsp). Description from DD02T when that table exists in the schema."""
    schema = (schema or "").strip()
    if not schema or not re.match(r"^[a-zA-Z_][a-zA-Z0-9_]*$", schema):
        return []
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        # Schema is always from request (selected system); use %s so any schema name works
        if search and search.strip():
            pattern = "%" + search.strip().replace("%", "\\%").replace("_", "\\_") + "%"
            cur.execute(
                """
                SELECT table_name FROM information_schema.tables
                WHERE table_schema = %s AND table_name ILIKE %s
                ORDER BY table_name LIMIT %s
                """,
                (schema, pattern, limit),
            )
        else:
            cur.execute(
                """
                SELECT table_name FROM information_schema.tables
                WHERE table_schema = %s
                ORDER BY table_name LIMIT %s
                """,
                (schema, limit),
            )
        rows = cur.fetchall()
        names = [row[0] for row in rows]
        result = [{"name": n, "description": ""} for n in names]
        if not with_descriptions or not names:
            return result
        # Optional: table descriptions from DD02T (tabname, ddtext). Try DD02T and dd02t, and TABNAME/DDTEXT or tabname/ddtext.
        desc_map = {}
        for tbl in ("DD02T", "dd02t"):
            for cols in [("TABNAME", "DDTEXT", "DDLANGUAGE"), ("tabname", "ddtext", "ddlanguage")]:
                try:
                    cur.execute(
                        sql.SQL("SELECT {}, {}, {} FROM {} WHERE {} = ANY(%s) ORDER BY {}, CASE WHEN {} = 'E' THEN 0 ELSE 1 END").format(
                            sql.Identifier(cols[0]),
                            sql.Identifier(cols[1]),
                            sql.Identifier(cols[2]),
                            sql.Identifier(schema, tbl),
                            sql.Identifier(cols[0]),
                            sql.Identifier(cols[0]),
                            sql.Identifier(cols[2]),
                        ),
                        (names,),
                    )
                    for r in cur.fetchall():
                        key = str(r[0]).upper()
                        lang = str(r[2]).upper() if r[2] else ""
                        if key not in desc_map or lang == "E":
                            desc_map[key] = r[1] or ""
                    break
                except Exception:
                    try:
                        cur.execute(
                            sql.SQL("SELECT {}, {} FROM {} WHERE {} = ANY(%s)").format(
                                sql.Identifier(cols[0]),
                                sql.Identifier(cols[1]),
                                sql.Identifier(schema, tbl),
                                sql.Identifier(cols[0]),
                            ),
                            (names,),
                        )
                        for r in cur.fetchall():
                            desc_map[str(r[0]).upper()] = r[1] or ""
                        break
                    except Exception:
                        continue
            if desc_map:
                break
        for i, n in enumerate(names):
            result[i]["description"] = desc_map.get(str(n).upper(), "")
        return result
    except Exception as e:
        print(f"get_tables failed: {e}")
        return []
    finally:
        if conn:
            conn.close()

def get_table_columns(schema, table_name, with_descriptions=True):
    """Return list of {column_name, data_type, description}. Description from ZDDIC when with_descriptions=True."""
    if not schema or not re.match(r"^[a-zA-Z_][a-zA-Z0-9_]*$", schema):
        return []
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute(
            """
            SELECT column_name, data_type
            FROM information_schema.columns
            WHERE table_schema = %s AND table_name = %s
            ORDER BY ordinal_position
            """,
            (schema, table_name),
        )
        rows = cur.fetchall()
        result = [{"column_name": r[0], "data_type": r[1], "description": ""} for r in rows]
        if not rows or not with_descriptions:
            return result
        col_names = [r[0] for r in rows]
        desc_map = _get_zddic_descriptions(cur, schema, table_name, col_names)
        for i, r in enumerate(rows):
            result[i]["description"] = desc_map.get(str(r[0]).upper(), "")
        return result
    except Exception as e:
        print(f"get_table_columns failed: {e}")
        return []
    finally:
        if conn:
            conn.close()

def _get_zddic_descriptions(cur, schema, table_name, col_names):
    """Return dict of column_name_upper -> description from ZDDIC."""
    desc_map = {}
    for zddic_tbl in ("ZDDIC", "zddic"):
        for tn, fn, ft in [("TABNAME", "FIELDNAME", "FIELDTEXT"), ("tabname", "fieldname", "fieldtext")]:
            try:
                cur.execute(
                    sql.SQL("SELECT {}, {} FROM {} WHERE {} = %s AND {} = ANY(%s)").format(
                        sql.Identifier(fn),
                        sql.Identifier(ft),
                        sql.Identifier(schema, zddic_tbl),
                        sql.Identifier(tn),
                        sql.Identifier(fn),
                    ),
                    (table_name, col_names),
                )
                for r in cur.fetchall():
                    desc_map[str(r[0]).upper()] = r[1] or ""
                break
            except Exception:
                continue
        if not desc_map:
            for tn, fn, ft in [("TABNAME", "FIELDNAME", "FIELDTEXT"), ("tabname", "fieldname", "fieldtext")]:
                try:
                    cur.execute(
                        sql.SQL("SELECT {}, {} FROM {} WHERE UPPER(trim({}::text)) = UPPER(trim(%s)) AND {} = ANY(%s)").format(
                            sql.Identifier(fn),
                            sql.Identifier(ft),
                            sql.Identifier(schema, zddic_tbl),
                            sql.Identifier(tn),
                            sql.Identifier(fn),
                        ),
                        (table_name, col_names),
                    )
                    for r in cur.fetchall():
                        desc_map[str(r[0]).upper()] = r[1] or ""
                    break
                except Exception:
                    continue
        if desc_map:
            break
    return desc_map

def get_column_descriptions(schema, table_name):
    """Return dict {column_name: description} from ZDDIC only. Used for async description loading."""
    if not schema or not re.match(r"^[a-zA-Z_][a-zA-Z0-9_]*$", schema):
        return {}
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute(
            "SELECT column_name FROM information_schema.columns WHERE table_schema = %s AND table_name = %s ORDER BY ordinal_position",
            (schema, table_name),
        )
        col_names = [r[0] for r in cur.fetchall()]
        if not col_names:
            return {}
        desc_map = _get_zddic_descriptions(cur, schema, table_name, col_names)
        return {col: desc_map.get(str(col).upper(), "") for col in col_names}
    except Exception as e:
        print(f"get_column_descriptions failed: {e}")
        return {}
    finally:
        if conn:
            conn.close()

_IDENT_RE = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_]*$")

def run_report(schema, tables, columns, joins, limit=100, filter_overrides=None, order_by=None, combine_operator="AND"):
    """Build and run a report query. filter_overrides: {"table.column": {value, operator}}. order_by: [{table, column, direction}]. Returns (column_headers, rows, query_display_string)."""
    if not schema or not _IDENT_RE.match(schema) or not tables:
        return [], [], ""
    tables = [t for t in tables if isinstance(t, str) and _IDENT_RE.match(t)]
    if not tables:
        return [], [], ""
    filter_overrides = filter_overrides or {}
    order_by = order_by or []
    combine_operator = "OR" if (combine_operator or "").strip().upper() == "OR" else "AND"
    col_config = {}
    for tbl in tables:
        col_config[tbl] = columns.get(tbl) or {}
    aliases = {}
    for i, tbl in enumerate(tables):
        aliases[tbl] = f"t{i}"
    from_clause = sql.SQL("FROM {}.{} {}").format(sql.Identifier(schema), sql.Identifier(tables[0]), sql.Identifier(aliases[tables[0]]))
    join_clauses = []
    tables_in_query = {tables[0]}
    for j in joins or []:
        if not isinstance(j, dict):
            continue
        t1, t2 = j.get("table1"), j.get("table2")
        c1, c2 = j.get("column1"), j.get("column2")
        if not all((t1, t2, c1, c2)) or t1 not in aliases or t2 not in aliases:
            continue
        if not _IDENT_RE.match(c1) or not _IDENT_RE.match(c2):
            continue
        tables_in_query.add(t2)
        jtype = (j.get("joinType") or "inner").lower()
        if jtype not in ("inner", "left", "right", "outer"):
            jtype = "inner"
        op = (j.get("operator") or "=").strip()
        if op not in ("=", "<", ">", "<>", "!="):
            op = "="
        join_clauses.append(sql.SQL("{} JOIN {}.{} {} ON {}.{} {} {}.{}").format(
            sql.SQL(jtype.upper()), sql.Identifier(schema), sql.Identifier(t2), sql.Identifier(aliases[t2]),
            sql.Identifier(aliases[t1]), sql.Identifier(c1), sql.SQL(op), sql.Identifier(aliases[t2]), sql.Identifier(c2),
        ))
    select_parts = []
    params = []
    for tbl in tables:
        if tbl not in tables_in_query:
            continue
        alias = aliases[tbl]
        for col, cfg in (col_config.get(tbl) or {}).items():
            if not isinstance(cfg, dict) or not cfg.get("display") or not _IDENT_RE.match(col):
                continue
            select_parts.append(sql.SQL("{}.{} AS {}").format(sql.Identifier(alias), sql.Identifier(col), sql.Identifier(f"{alias}_{col}")))
    if not select_parts:
        select_parts.append(sql.SQL("1 AS {}").format(sql.Identifier("_placeholder")))
    where_parts = []
    for tbl in tables:
        if tbl not in tables_in_query:
            continue
        alias = aliases[tbl]
        for col, cfg in (col_config.get(tbl) or {}).items():
            if not isinstance(cfg, dict) or not cfg.get("filter") or not _IDENT_RE.match(col):
                continue
            key = f"{tbl}.{col}"
            override = filter_overrides.get(key) if isinstance(filter_overrides.get(key), dict) else None
            op = (override.get("operator") if override else None) or "="
            if op not in ("=", "!=", "<", ">", "<=", ">=", "Range", "Contains"):
                op = "="
            val = override.get("value") if override is not None else (cfg.get("filterValue") if cfg else "")
            if val is None:
                val = ""
            val = str(val)
            if op == "Contains":
                where_parts.append(sql.SQL("{}.{}::text ILIKE %s").format(sql.Identifier(alias), sql.Identifier(col)))
                params.append("%" + val + "%")
            elif op == "Range":
                continue
            else:
                where_parts.append(sql.SQL("{}.{} {} %s").format(sql.Identifier(alias), sql.Identifier(col), sql.SQL(op)))
                params.append(val)
    join_sql = (sql.SQL(" ") + sql.SQL(" ").join(join_clauses)) if join_clauses else sql.SQL("")
    where_sql = sql.SQL(" WHERE {}").format(sql.SQL(f" {combine_operator} ").join(where_parts)) if where_parts else sql.SQL("")
    order_parts = []
    for ob in order_by:
        if not isinstance(ob, dict):
            continue
        t, c = ob.get("table"), ob.get("column")
        if t not in tables_in_query or t not in aliases or not c or not _IDENT_RE.match(c):
            continue
        direction = "DESC" if (ob.get("direction") or "asc").lower() == "desc" else "ASC"
        order_parts.append(sql.SQL("{}.{} {}").format(sql.Identifier(aliases[t]), sql.Identifier(c), sql.SQL(direction)))
    order_sql = sql.SQL(" ORDER BY {}").format(sql.SQL(", ").join(order_parts)) if order_parts else sql.SQL("")
    query = sql.SQL("SELECT {} {} {} {} {} LIMIT {}").format(
        sql.SQL(", ").join(select_parts), from_clause, join_sql, where_sql, order_sql, sql.Literal(limit),
    )
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        if schema:
            cur.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(schema)))
        cur.execute(query, params)
        cols = [d[0] for d in cur.description]
        rows = [[_serialize(v) for v in row] for row in cur.fetchall()]
        try:
            query_display = query.as_string(conn)
            for p in params:
                if isinstance(p, str):
                    repl = "'" + p.replace("\\", "\\\\").replace("'", "''") + "'"
                else:
                    repl = str(p) if p is not None else "NULL"
                query_display = query_display.replace("%s", repl, 1)
        except Exception:
            query_display = "SELECT ..."
        return cols, rows, query_display
    except Exception as e:
        print(f"run_report failed: {e}")
        return [], [], ""
    finally:
        if conn:
            conn.close()

def fetch_schema():
    conn = None
    try:
        conn = get_conn()
        cur = conn.cursor()
        cur.execute("""
            SELECT table_schema, table_name, column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
            ORDER BY table_schema, table_name, ordinal_position
        """)
        rows = cur.fetchall()
        cur.close()
        schema = {}
        for schema_name, table_name, col_name, data_type, nullable in rows:
            key = f"{schema_name}.{table_name}"
            if key not in schema:
                schema[key] = []
            schema[key].append((col_name, data_type, nullable))
        return schema
    except Exception as e:
        print(f"Fetch failed: {e}")
        return {}
    finally:
        if conn:
            conn.close()

if __name__ == "__main__":
    check_db_connection()
    schema = fetch_schema()
    for table, cols in schema.items():
        print(f"\n{table}")
        for col, dtype, nullable in cols:
            print(f"  {col}: {dtype} (nullable: {nullable})")
