"""运行 python3 scripts/check_wiki.py。只读检查，不访问外网。"""
import json
import re
from decimal import Decimal
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
CEX = ROOT / "cex"
LINK = re.compile(r"\]\(([^)]+)\)")
CHART = re.compile(r"```mermaid\n(.*?)\n```", re.S)
ERRORS = []


def check(ok, path, message):
    if not ok:
        ERRORS.append(f"{path.relative_to(ROOT)}: {message}")


def reachable(start, graph):
    seen, pending = set(), [start]
    while pending:
        node = pending.pop()
        if node not in seen:
            seen.add(node)
            pending.extend(graph.get(node, set()) - seen)
    return seen


def check_flow(path, chart):
    # 仓库流程图采用单行单边的 Mermaid flowchart，完整语法另用 Mermaid 验证。
    if not chart.startswith("flowchart "):
        return
    ids = set(re.findall(r"^\s*(\w+)\s*(?=\[|\{|\()", chart, re.M))
    graph = {}
    for line in chart.splitlines():
        if "-->" not in line:
            continue
        edge = re.match(r"\s*(\w+).*?-->\s*(?:\|[^|]*\|\s*)?(\w+)", line)
        if not edge:
            check(False, path, "无法识别的流程边 " + line)
            continue
        a, b = edge.groups()
        ids.update((a, b))
        graph.setdefault(a, set()).add(b)
    starts = ids - {t for targets in graph.values() for t in targets}
    check(len(starts) == 1, path, "流程应有一个入口")
    if not starts:
        return
    check(reachable(next(iter(starts)), graph) == ids, path, "存在不可达步骤")
    terminals = ids - set(graph)
    for node in sorted(ids):
        check(reachable(node, graph) & terminals, path, f"{node} 无法到达终态")


def inspect(paths):
    graph, sources, charts = {}, set(), 0
    for path in sorted(paths):
        text = path.read_text(encoding="utf-8")
        check(len(re.findall("^# ", text, re.M)) == 1, path, "一级标题数量异常")
        check(not re.search(r"^(<<<<<<< |=======|>>>>>>> )", text, re.M), path, "存在合并冲突")
        columns = None
        for number, line in enumerate(text.splitlines(), 1):
            if not line.startswith("|"):
                columns = None
                continue
            width = len(re.findall(r"(?<!\\)\|", line))
            check(columns in (None, width), path, f"第 {number} 行表格列数不一致")
            columns = width
        graph[path] = set()
        for target in LINK.findall(text):
            if target.startswith(("https://", "http://")):
                sources.add(target)
                continue
            check(" " not in target, path, "链接中的空格应写成 %20 " + target)
            name = unquote(target.split("#", 1)[0])
            if not name:
                continue
            dest = (path.parent / name).resolve()
            check(dest in paths or (ROOT in dest.parents and dest.is_file()), path, "失效链接 " + target)
            if dest in paths:
                graph[path].add(dest)
        blocks = CHART.findall(text)
        check(len(blocks) == text.count("```mermaid"), path, "流程图没有闭合")
        for block in blocks:
            check_flow(path, block)
        charts += len(blocks)
    return graph, sources, charts


def check_requirement(path, content, seen):
    records = re.findall(r"^\*\*(CEX-\d{2}-\d{2}-\d{2})\*\* · (详细评审稿|流程评审稿) · ", content, re.M)
    if len(records) != 1:
        check(False, path, "需求编号或评审阶段缺失或重复")
        return
    rid, stage = records[0]
    check(rid not in seen, path, "重复需求编号 " + rid)
    seen.add(rid)
    cases = re.findall(r"^\| (AC-\d+) \|", content, re.M)
    check("AC-01" in cases and len(cases) == len(set(cases)) and "AC-00" not in cases,
          path, "缺少验收用例或用例编号重复")
    check(content.count("**边界回归 AC-00**") == 1, path, "缺少独立边界回归")
    sections = ["## 分支验收"] if stage == "流程评审稿" else [
        "## 需求目标与边界", "## 字段与校验", "## 状态流转与业务影响", "## 验收场景"]
    for title in sections + ["**待产品确认**"]:
        check(title in content, path, "缺少 " + title)
    index = (path.parent / "README.md").read_text()
    rows = [line for line in index.splitlines() if line.startswith(f"| [{rid}](")]
    name = path.name.replace(" ", "%20")
    check(len(rows) == 1 and f"]({name})" in rows[0] and
          rows[0].endswith(f"| {stage} | {len(cases) + 1} |"), path, "需求索引或用例数不一致")


def check_structure(graph):
    tree, overview = CEX / "业务树.md", CEX / "产品对照/README.md"
    seen = reachable(ROOT / "README.md", graph)
    for path in sorted(set(graph) - seen):
        check(False, path, "从首页不可达")
    groups = sorted(CEX.glob("[0-9]*/*/README.md"))
    topics = sorted(CEX.glob("[0-9]*/*/[0-9]*.md"))
    handoffs = CEX / "跨步骤业务联调.md"
    scenarios_seen = set()
    for group in groups:
        text = group.read_text()
        section = text.partition("## 跨步骤联调\n")[2].split("\n## ")[0]
        for stage in ("受理与取数", "关键判断", "结果核对", "异常处理"):
            check(f"| {stage} |" in section, group, "缺少联调步骤 " + stage)
        example = section.partition("**复测示例**")[2].split("\n")[0].strip()
        check(example and example not in scenarios_seen, group, "缺少复测数据或场景重复")
        scenarios_seen.add(example)
        check(group in graph.get(handoffs, set()), group, "联调目录未收录")
    for module in sorted(CEX.glob("[0-9]*/README.md")):
        backend = module.with_name("后端实现.md")
        check(backend in graph[module], module, "缺少后端文档入口")
        check(backend in graph.get(CEX / "后端实现.md", set()), module, "后端索引遗漏模块")
        if backend in graph:
            guide = backend.read_text()
            check(backend in graph.get(handoffs, set()), backend, "联调目录缺少时序入口")
            seq = guide.partition("## 服务交互时序\n")[2].split("\n## ")[0]
            check(any(chart.startswith("sequenceDiagram") for chart in CHART.findall(seq)),
                  backend, "缺少服务交互时序图")
            check(CHART.search(guide), backend, "缺少处理流程图")
            for group in sorted(module.parent.glob("*/README.md")):
                name = group.parent.name.split("-", 1)[1]
                check(group in graph[backend], backend, "缺少业务链接 " + name)
                check("../后端实现.md#" + name.lower() + ")" in group.read_text(), group, "缺少实现入口")
                section = guide.partition("\n## " + name + "\n")[2].split("\n## ")[0]
                check("**处理过程**" in section and "**异常与验收**" in section, backend, "缺少实现或验收 " + name)
        content = module.read_text()
        check(CHART.search(content), module, "缺少模块主流程图")
        check("## 角色权限与数据范围" in content, module, "缺少模块权限表")
    scenarios = CEX / "场景导航.md"
    for section in scenarios.read_text().split("\n## ")[1:]:
        title = section.splitlines()[0]
        check(CHART.search(section), scenarios, title + " 缺少排查流程图")
        check("**责任与交接**" in section, scenarios, title + " 缺少责任交接说明")
    rules, cases = {}, {}
    for group in groups:
        check(group in graph[overview], group, "缺少对照索引记录")
        check(group in graph[tree], group, "未收录至业务树")
        check(CHART.search(group.read_text()), group, "缺少流程图")
        check("## 角色与职责" in group.read_text(), group, "缺少子模块角色说明")
    backend_links = {p: set(LINK.findall(p.read_text())) for p in CEX.glob("[0-9]*/后端实现.md")}
    flows = set()
    requirements = set()
    introductions = {}
    for path in topics:
        content = path.read_text()
        check(CHART.search(content), path, "主题缺少业务流程图")
        check_requirement(path, content, requirements)
        flow = content.partition("## 业务实现流程\n")[2].split("\n## ")[0]
        steps = tuple(re.findall(r"^\d+\. (.+)$", flow, re.M))
        check(len(steps) >= 3 and steps not in flows, path, "业务实现步骤不足或重复")
        flows.add(steps)
        check("**联调核对项**" in flow, path, "缺少联调依据")
        check("](README.md#跨步骤联调)" in flow, path, "缺少子模块联调入口")
        group_name = path.parent.name.split("-", 1)[1].lower()
        check("../后端实现.md#" + group_name + ")" in flow, path, "缺少对应后端章节")
        backend = path.parents[1] / "后端实现.md"
        backlink = path.relative_to(backend.parent).as_posix().replace(" ", "%20") + "#业务实现流程"
        check(backlink in backend_links.get(backend, set()), path, "后端章节未链接回主题流程")
        if "### 联调演练 · " in content:
            check(path in graph.get(CEX / "后端实现.md", set()), path, "联调演练未加入总览")
        intro = re.search(r"^# [^\n]+\n\n([^\n]+)", content, re.M)
        if not intro or intro[1].startswith(("#", "**", "[")):
            check(False, path, "缺少独立业务介绍")
        else:
            first = intro[1].strip()
            check(first not in introductions, path, "业务介绍重复 " + introductions.get(first, ""))
            introductions[first] = path.name
        check(re.search(r"^## (角色与职责|谁参与审核|角色与操作权限)$", content, re.M),
              path, "缺少角色说明")
        for index in [path.parent / "README.md", path.parents[1] / "README.md", tree]:
            check(path in graph[index], path, "目录未收录 " + str(index.relative_to(ROOT)))
        for key, table in [("执行规则", rules), ("验收用例", cases)]:
            match = re.search(r"\*\*" + key + r"\*\*\s*([^\n]+)", path.read_text())
            check(match, path, "缺少" + key)
            if match:
                line = match[1].strip()
                check(line not in table, path, key + "重复 " + str(table.get(line, "")))
                table[line] = path.name
    for index in [ROOT / "README.md", CEX / "README.md"]:
        check(f"{len(topics)} 个" in index.read_text(), index, "主题统计未更新")
    return len(groups), len(topics)


def check_examples():
    guide = CEX / "计算口径与复算.md"
    text = guide.read_text().replace(",", "")
    d = Decimal
    total = 4 * 98 + 2 * 99
    net = 1100 - total * d("1.001")
    check(net == 99 + d("10.01") + d("400.4") and str(net.normalize()) in text, guide, "撤单后余额不符")
    # 每行依次校验累计量、冻结、实际支出和可用余额，包含撤单与重放。
    def scenario_rows(heading, count):
        section = guide.read_text().partition("### " + heading)[2].split("\n## ")[0]
        rows = [[v.strip() for v in line.split("|")[1:-1]]
                for line in section.splitlines() if line.startswith("| ")][1:]
        check(len(rows) == count, guide, heading + " 事件行数错误")
        return rows

    fills = [(0, 0), (4, 392), (4, 392), (6, 590), (6, 590), (6, 590)]
    for i, (row, (qty, cost)) in enumerate(zip(scenario_rows("撤单先到", 6), fills)):
        spent = cost * d("1.001")
        frozen = (10 - qty) * d("100.1") if i < 4 else d(0)
        expected = [qty, 1100 - frozen - spent, frozen, spent]
        check([d(v) for v in row[1:5]] == expected, guide, row[0] + " 资金或成交量不符")

    balances = [500, 600, 600, d("599.5")]
    for row, balance in zip(scenario_rows("同一笔多仓", 4), balances):
        equity = balance + d("0.1") * (46000 - 50000)
        trigger = (50000 - balance / d("0.1")) / d("0.995")
        expected = [balance, equity, equity - 23, round(trigger, 2)]
        check([d(v.replace(",", "")) for v in row[1:]] == expected, guide, row[0] + " 逐仓复算不符")
    for margin, sign in [(500, 1), (500, -1), (600, 1), (d("599.5"), 1)]:
        price = (50000 - sign * margin / d(".1")) / (1 - sign * d(".005"))
        check(str(round(price, 2)) in text, guide, f"逐仓边界缺失 {price}")
    shares = [d(".40"), d(".25"), d(".10"), d(0)]
    net_ratio = sum(a-b for a, b in zip(shares, shares[1:]))
    check(str((8 * net_ratio).normalize()) in text and 10 * net_ratio == 4, guide, "返佣净额异常")


def check_domain(name, graph):
    root = ROOT / name
    index = root / "README.md"
    tree = root / "业务树.md"
    modules = sorted(root.glob("[0-9]*/README.md"))
    groups = sorted(root.glob("[0-9]*/*/README.md"))
    topics = sorted(root.glob("[0-9]*/*/[0-9]*.md"))
    check(bool(modules and groups and topics), index, "业务目录不完整")
    for page in modules + groups + topics:
        parent = page.parent.parent if page.name == "README.md" else page.parent
        check(page in graph.get(parent / "README.md", set()), page, "上级目录缺少入口")
    for module in modules:
        check(module.with_name("后端实现.md") in graph.get(module, set()), module, "缺少后端入口")
    seen = set()
    for topic in topics:
        number = "-".join([name.upper()] + [part.split("-")[0] for part in topic.relative_to(root).parts])
        text = topic.read_text()
        ids = re.findall(r"^\*\*([A-Z0-9]+-\d{2}-\d{2}-\d{2})\*\*", text, re.M)
        check(ids == [number] and number not in seen, topic, "主题编号不匹配或重复")
        seen.add(number)
        if tree.exists():
            check(topic in graph.get(tree, set()), topic, "业务树缺少主题")
        check(CHART.search(text), topic, "主题缺少流程图")
        for title in ("操作与权限", "业务实现流程", "边界验收"):
            check(f"## {title}" in text, topic, "缺少 " + title)
    return len(groups), len(topics)


if __name__ == "__main__":
    paths = {p for p in ROOT.rglob("*.md") if not any(
        part.startswith(".") or part == "node_modules" for part in p.relative_to(ROOT).parts
    )}
    graph, urls, charts = inspect(paths)
    groups, topics = check_structure(graph)
    for name in json.loads((ROOT / "domains.json").read_text()):
        if name != "cex":
            more_groups, more_topics = check_domain(name, graph)
            groups += more_groups
            topics += more_topics
    check_examples()
    from check_dex import check_dex
    check_dex()
    if ERRORS:
        raise SystemExit("\n".join(ERRORS))
    print(f"通过，{len(paths)} 份文档，{groups} 个子模块，{topics} 个主题，"
          f"{charts} 个图块，{sum(map(len, graph.values()))} 条内部引用，{len(urls)} 个外部网址。")
