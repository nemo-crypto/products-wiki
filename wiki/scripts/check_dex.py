"""从 DEX 后端文档读取条件更新，在内存表中验证示例，无需外部数据库。"""
import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "dex"

# 每项依次为初值覆盖、参数覆盖、应变更字段、必须拒绝的参数组合。
# 其余列和输入统一用整数 1 作为占位标识，金额均为原始整数。
CASES = {
    "01": (dict(revoked_at=None), dict(now=20), dict(context_version=2, revoked_at=20), [dict(expected=0)]),
    "02": ({}, dict(h=2, amount=90), dict(height=2, raw_amount=90), [dict(h=1), dict(h=0)]),
    "03": (dict(valid_to=None), dict(height=8), dict(valid_to=8), [dict(rev=2)]),
    "04": (dict(status="READY", expires_at=5), {}, dict(status="PREPARED"), [dict(now=5), dict(route=2)]),
    "05": (dict(state="VERIFIED"), {}, dict(state="QUOTABLE"), [dict(expected_init=2)]),
    "06": (dict(status="UNKNOWN"), dict(block=8), dict(status="INCLUDED", block_hash=8), [dict(rev=0)]),
    "07": (dict(liquidity=2), dict(delta=-2, seq=2), dict(liquidity=0), [dict(delta=-3), dict(seq=1)]),
    "08": (dict(sell_total=10, filled=6, expires_at=9), dict(q=3), dict(reserved=4), [dict(q=4), dict(now=9)]),
    "09": (dict(total=10, filled=6), dict(qty=3, seq=2), dict(filled=9), [dict(qty=4), dict(seq=0)]),
    "10": (dict(settled_cash=200, risk_headroom=140, withdraw_hold=100), dict(q=40),
           dict(withdraw_hold=140), [dict(q=41), dict(q=0)]),
    "11": (dict(state="RECHECKED"), {}, dict(state="DISPATCHING", attempt=2), [dict(round=2), dict(expected_qty=2)]),
    "12": (dict(shares_locked=100, shares_settled=60, assets_claimable=72), dict(q=40, a=44),
           dict(shares_settled=100, assets_claimable=116), [dict(q=41), dict(a=-1)]),
    "13": (dict(cap=100, committed=30, paid=60), dict(amount=10), dict(committed=40), [dict(amount=11)]),
    "14": (dict(state="REFUNDABLE"), {}, dict(state="REFUND_PENDING"), [dict(bridge=2), dict(v=0)]),
    "15": (dict(status="SUCCEEDED"), dict(eta=42), dict(status="QUEUED", eta=42), [dict(digest=2)]),
    "16": (dict(height=100), dict(h=101, hash=2), dict(height=101, block_hash=2), [dict(h=102), dict(parent=3)]),
    "17": (dict(status="SUBMITTED", last_valid_height=500), dict(height=501),
           dict(status="EXPIRED_UNRESOLVED"), [dict(height=500)]),
    "18": (dict(status="CANCEL_REQUESTED", cancel_tx=None), dict(tx=88),
           dict(status="EXECUTED", execution_tx=88), [dict(rev=0)]),
}


BLOCKED_ROWS = {
    "05": [dict(liquidity=0), dict(init_block=None)],
    "06": [dict(status="FINALIZED")],
    "10": [dict(settled_cash=139)],
    "11": [dict(state="DISPATCHING")],
    "14": [dict(proof_ref=None), dict(proof_ref=""), dict(state="DELIVERED")],
    "17": [dict(last_valid_height=None)],
    "18": [dict(cancel_tx=3), dict(status="CANCELLED")],
}


def verify_sql(page):
    source = page.read_text()
    request, response = re.findall(r"```json\n(.+?)\n```", source, re.S)
    for sample in (request, response):
        if not isinstance(json.loads(sample), dict):
            raise ValueError(f"{page} 样本必须是 JSON 对象")
    table, key, fields = re.search(r"^\| `(\w+)` \| `([\w,]+)` \| `([\w,]+)` \|$", source, re.M).groups()
    sql, = re.findall(r"```sql\n(.+?)\n```", source, re.S)
    initial, args, expected, rejected = CASES[page.parent.name[:2]]
    columns = key + "," + fields
    values = dict.fromkeys(columns.split(","), 1)
    params = dict.fromkeys(re.findall(r":(\w+)", sql), 1)
    if not initial.keys() <= values.keys() or not args.keys() <= params.keys():
        raise ValueError(f"{table} 的字段与测试样本不一致")
    values.update(initial)
    params.update(args)
    db = sqlite3.connect(":memory:")
    try:
        db.row_factory = sqlite3.Row
        db.execute(f"CREATE TABLE {table} ({columns}, PRIMARY KEY ({key}))")
        db.execute(f"INSERT INTO {table} VALUES ({','.join('?' for _ in values)})", tuple(values.values()))
        blocked = BLOCKED_ROWS.get(page.parent.name[:2], [])
        for changes in blocked:
            db.execute("SAVEPOINT edge")
            for field, value in changes.items():
                db.execute(f"UPDATE {table} SET {field} = ?", (value,))
            if db.execute(sql, params).rowcount:
                raise ValueError(f"{table} 不应处理 {changes}")
            db.execute("ROLLBACK TO edge")
            db.execute("RELEASE edge")
        for overrides in rejected:
            if not overrides.keys() <= params.keys() or db.execute(sql, params | overrides).rowcount:
                raise ValueError(f"{table} 未拒绝 {overrides}")
        if db.execute(sql, params).rowcount != 1 or db.execute(sql, params).rowcount != 0:
            raise ValueError(f"{table} 首次执行或重复执行结果错误")
        row = db.execute(f"SELECT * FROM {table}").fetchone()
        if any(row[k] != v for k, v in expected.items()):
            raise ValueError(f"{table} 更新结果错误 {dict(row)}")
    finally:
        db.close()
    return len(rejected) + len(blocked) + 2


def check_dex():
    index = (ROOT / "实现场景索引.md").read_text()
    codes = set()
    count = 0
    verified = set()
    for module in sorted(ROOT.glob("[0-9]*")):
        backend = module / "后端实现.md"
        if module.name[:2] in CASES:
            count += verify_sql(backend)
            verified.add(module.name[:2])
        for group in module.glob("*/README.md"):
            if "## 联合验收" not in group.read_text():
                raise ValueError(f"{group} 缺少联合验收")
        for page in module.glob("*/[0-9]*.md"):
            text = page.read_text()
            code, = re.findall(r"^\| [^|]+ \| `([A-Z_]+)` · ", text, re.M)
            if code in codes or code not in index or code not in backend.read_text():
                raise ValueError(f"{page} 业务码重复或未收录")
            if "**联调复测**" not in text or "**明细关联**" not in text:
                raise ValueError(f"{page} 缺少后端明细或复测")
            codes.add(code)
    if verified != set(CASES):
        raise ValueError(f"未覆盖模块 {set(CASES) - verified}")
    print(f"DEX 校验通过，{len(codes)} 个业务码，{count} 次 SQL 条件更新检查。")


if __name__ == "__main__":
    check_dex()
