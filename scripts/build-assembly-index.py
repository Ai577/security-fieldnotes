"""Build the reference snapshots from an x86-64.net export and Arm A64 XML.

Usage: python3 scripts/build-assembly-index.py /path/to/insn.json /path/to/a64-xml
Source/attribution links are published on the assembly reference page.
"""

import argparse
import collections
import hashlib
import json
import re
from pathlib import Path
from xml.etree import ElementTree


OUT = Path(__file__).resolve().parent.parent / 'src/data/assembly'
ARM_GROUPS = {
    'index': ('base', 'A64 基础与系统指令'),
    'fpsimdindex': ('advsimd', 'AdvSIMD 与浮点'),
    'sveindex': ('sve', 'SVE 与 SVE2'),
    'mortlachindex': ('sme', 'SME 与 SME2'),
}
ARM_CONDITIONS = 'EQ NE CS HS CC LO MI PL VS VC HI LS GE LT GT LE AL NV'.split()


def unique(items):
    return list(dict.fromkeys(items))


def ordered(items):
    return sorted(items, key=str.casefold)


def save(architecture, payload):
    # Keep one row per entry so a data refresh can be reviewed with git diff.
    entries = payload.pop('entries')
    metadata = json.dumps(payload, ensure_ascii=False, separators=(',', ':'))
    rows = ',\n'.join(json.dumps(entry, ensure_ascii=False, separators=(',', ':')) for entry in entries)
    (OUT / f'{architecture}.json').write_text(
        metadata[:-1] + ',\n"entries":[\n' + rows + '\n]}\n', encoding='utf-8',
    )


def x86_index(path):
    raw = path.read_bytes()
    data = json.loads(raw)
    labels = {
        item['id']: {'general-purpose': '通用指令', 'system': '系统指令'}.get(item['id'], item['name'])
        for item in data['extensions']
    }
    entries = []
    for item in data['mnemonics']:
        forms = item['forms']
        live = [form for form in forms if 'not in 64-bit mode' not in form['tags']]
        extensions = unique([
            *item['extensions'],
            *(
                feature['name'].lower()
                for form in (live or forms)
                for alternative in data['isa_sets'].get(form['isa_set'], {}).get('requirement') or []
                for feature in alternative
                if feature['name'].startswith('AVX512')
            ),
        ])
        for extension in extensions:
            if extension.startswith('avx512') and extension not in labels:
                labels[extension] = extension.upper()
        if any(extension.startswith('avx512') for extension in extensions):
            labels['avx512'] = 'AVX-512'
            extensions.append('avx512')
        selected = {}
        pool = live or forms
        for form in pool:
            selected.setdefault((form['space'], form['isa_set']), form['syntax'])
        samples = unique([*selected.values(), *(form['syntax'] for form in pool)])[:10]
        entries.append(dict(
            name=item['name'],
            aliases=item['aliases'],
            extensions=extensions,
            summary=item['summary'],
            lang='en',
            forms=len(forms),
            samples=samples,
            legacy=not live,
            ref=item['id'],
        ))
    used = {extension for entry in entries for extension in entry['extensions']}
    return {
        'snapshot': data['updated'][:10],
        'sourceHash': hashlib.sha256(raw).hexdigest(),
        'groups': {key: labels[key] for key in labels if key in used},
        'entries': entries,
    }


# These are short Chinese operation notes based on architectural behavior.
# Match specific operations before broader ones. Qualifiers add properties
# that are sometimes only distinguished between variants of one mnemonic.
ARM_OPERATIONS = [
    (r'compare.*(?:and|then).*branch|compare and branch|test bit and branch', '比较操作数或测试一位，条件成立时转移控制流'),
    (r'compare and swap|compare and exchange', '原子读取内存并比较，在匹配时写入替换值'),
    (r'atomic.*exclusive[- ]or', '原子读取内存，按位异或后写回'),
    (r'atomic.*(?:bit clear|clear bits)', '原子读取内存，清除掩码选中的位后写回'),
    (r'atomic.*(?:bit set|set bits)', '原子读取内存，置位掩码选中的位后写回'),
    (r'atomic.*add', '原子读取内存，与操作数相加后写回'),
    (r'atomic.*(?:swap|exchange)', '以原子操作将寄存器值与内存中的值交换'),
    (r'atomic.*(?:maximum|minimum)', '原子读取内存，比较后写回极值'),
    (r'branch with link|branch with return', '跳转并将后续指令地址保存到链接寄存器 X30'),
    (r'conditional branch|branch conditionally', '按指定条件转移控制流'),
    (r'\bbranch\b', '转移控制流到目标地址'),
    (r'exception return|return from exception', '恢复异常返回地址与状态并退出异常处理'),
    (r'return from|^return\b', '把控制流交回返回地址'),
    (r'conditional select|conditionally select', '按指定条件从候选值中选出一个结果'),
    (r'conditional compare|conditionally compare', '按指定条件执行比较或写入给定的条件标志'),
    (r'conditional.*(?:set|increment|invert|negate)', '按条件生成或变换结果值'),
    (r'outer product.*subtract|subtract.*outer product', '计算向量外积并从矩阵分块中减去结果'),
    (r'outer product', '计算向量外积并将乘积累加到矩阵分块'),
    (r'dot product|dot-product', '把对应元素相乘，再将一组乘积相加形成结果或累加量'),
    (r'multiply.*(?:subtract|subtraction)|multiply-subtract', '计算乘积并将其从累加值中减去'),
    (r'multiply.*(?:add|accumulate)|multiply-add', '把乘积加到另一操作数或累加器中'),
    (r'(?:polynomial|galois).*multiply', '按多项式规则计算乘积'),
    (r'multiply', '将操作数相乘，取指令规定宽度或位置的乘积'),
    (r'\bdivide\b|division', '按操作数类型执行除法'),
    (r'square root', '计算平方根或平方根相关的估算值'),
    (r'reciprocal', '计算倒数相关的估算值或迭代步骤'),
    (r'absolute difference', '相减并取差的绝对值'),
    (r'absolute value|absolute negate', '计算操作数绝对值'),
    (r'compare|comparison', '比较操作数并按该形式记录比较结果'),
    (r'while', '对连续索引检查循环条件，构造谓词掩码'),
    (r'predicate break|break after|break before', '按输入谓词中命中的位置切分有效元素'),
    (r'predicate|ptrue|pfalse', '生成或处理逐元素的谓词掩码'),
    (r'preload|prefetch', '向处理器提示后续可能访问的内存位置'),
    (r'first-fault', '读取有效元素，按首故障规则处理访问异常'),
    (r'non-faulting', '按非故障加载规则读取有效元素'),
    (r'load[- ](?:acquire|exclusive)', '从内存读取，采用该形式规定的访问顺序或独占监视行为'),
    (r'store[- ](?:release|exclusive)', '向内存写入，采用该形式规定的访问顺序或独占监视行为'),
    (r'gather', '按各元素自己的地址从内存聚集读取数据'),
    (r'scatter', '按各元素自己的地址将数据分散写入内存'),
    (r'\bload\b|loads\b|restore.*register', '从内存取值并写入该形式指定的目标'),
    (r'\bstore\b|stores\b', '把寄存器中的数据写入内存'),
    (r'\bconvert\b|conversion', '在指令指定的数据类型、表示或精度间转换'),
    (r'round.*integer|round to', '按指令指定的舍入方式得到结果'),
    (r'exclusive[- ]or|\beor\b|\bxor\b', '对相应输入位计算异或'),
    (r'bitwise.*and not|bitwise.*bit clear|bitwise.*bic', '用反相掩码清除选中的位'),
    (r'bitwise.*inclusive or|bitwise.*\bor\b', '对对应位计算按位或'),
    (r'bitwise.*\band\b', '对对应位计算按位与'),
    (r'bitwise.*(?:not|invert)|\binvert\b', '翻转选中的二进制位'),
    (r'bitwise', '对操作数逐位执行逻辑变换'),
    (r'subtract|subtraction', '计算差值'),
    (r'\badd\b|addition|\bsum\b', '计算操作数之和'),
    (r'\bmaximum\b', '按指令指定的比较规则选取最大值'),
    (r'\bminimum\b', '按指令指定的比较规则选取最小值'),
    (r'negate|negation', '对操作数取负'),
    (r'shift|shifts', '移动二进制位并按该形式规定补位'),
    (r'rotate|rotation', '循环移动二进制位，移出的一端回到另一端'),
    (r'count.*(?:leading|trailing)', '统计从指定位端起连续满足条件的位数'),
    (r'count|population', '统计满足指令指定条件的位、元素或长度'),
    (r'reverse', '反转指定单位内的位、字节或元素次序'),
    (r'(?:unzip|deinterleave)', '拆开交错排列的元素'),
    (r'\bzip\b|interleave', '按规则交错重排数据元素'),
    (r'transpose', '按该形式规定交换元素位置'),
    (r'lookup|look-up|\btable\b', '把索引作为查表位置来选取元素'),
    (r'broadcast|duplicate|replicate', '复制源标量或元素到多个位置'),
    (r'concatenate', '将多个数据片段拼接在一起'),
    (r'\bextract\b', '从源值中取出指定片段或元素'),
    (r'\binsert\b', '把源值的一部分填入目标指定位置'),
    (r'bitfield|bit field', '选取或改写操作数中连续的一段位'),
    (r'compress|compact|pack', '把选定的数据元素合并或重新排布'),
    (r'copy|\bmove\b', '将数据传送到该形式指定的目标'),
    (r'pc-relative', '以当前指令地址为基准形成目标地址'),
    (r'authenticate|authentication', '计算、检查或移除与指针相关的认证信息'),
    (r'memory tag|allocation tag', '访问内存标记或改变与地址关联的标记'),
    (r'memory.*barrier|synchronization|barrier', '约束处理器的访问或执行顺序'),
    (r'cache|tlb|translation lookaside', '执行指定的缓存或地址转换维护操作'),
    (r'system register|system instruction', '访问系统状态或执行架构定义的系统操作'),
    (r'exception|supervisor call|hypervisor call|breakpoint', '触发或参与架构定义的异常处理'),
    (r'wait|yield', '向处理器提供等待事件或让出执行资源的提示'),
    (r'\bread\b', '读取指定架构状态并返回到目标位置'),
    (r'\bwrite\b', '把输入值写入指令指定的架构状态'),
    (r'\bclear\b|reset|zero', '按指定范围清除数据或状态'),
    (r'^set\b|initialize|start|stop', '按操作数或指令规定更新指定状态'),
    (r'\baes\b', '执行 AES 密码算法的轮变换或列混合相关步骤'),
    (r'\bsha\d*\b', '执行 SHA 系列散列的轮计算或消息调度步骤'),
    (r'\bsm3\b|\bsm4\b', '执行对应国密算法的轮计算或密钥、消息调度步骤'),
    (r'crc', '更新循环冗余校验的中间值'),
    (r'\bswap\b', '交换指令指定的值或字段'),
    (r'hint|no operation', '向处理器提供提示或占据一个指令位置'),
    (r'test', '测试操作数或状态中的指定条件'),
    (r'increment', '增加计数或按规定步长前进'),
    (r'decrement', '减少计数或按规定步长后退'),
    (r'debug|trace|profil|monitor', '控制或记录调试、跟踪或监控状态'),
    (r'associate physical address space', '为指定物理地址空间执行访问属性关联操作'),
    (r'address translate', '触发架构定义的地址翻译操作'),
    (r'prediction restriction', '为指定上下文施加预测限制'),
    (r'check feature status', '检查该形式指定的架构功能状态'),
    (r'conditional fault', '检查比较条件，在对应情形下报告故障'),
    (r'guarded control stack pop', '按保护控制栈规则弹出并检查记录'),
    (r'guarded control stack push', '向保护控制栈推入记录'),
    (r'guarded control stack switch', '执行保护控制栈切换的一个阶段'),
    (r'generic interrupt controller', '执行指定的通用中断控制器系统指令'),
    (r'halt instruction', '请求进入调试停机状态'),
    (r'evaluation.*flag', '根据指定宽度的数值更新条件标志'),
    (r'memory set', '把同一个字节值写入一段连续内存，带标记形式同时更新分配标记'),
    (r'send event local', '将事件发送给当前处理单元'),
    (r'send event', '向处理单元发送事件，使等待事件的执行单元能够继续'),
    (r'scope[d]? release', '为指定范围建立释放顺序约束'),
    (r'enable access to streaming', '开启流式 SVE 模式或启用 SME 的 ZA 状态，取决于选项'),
    (r'disable access to streaming', '退出流式 SVE 模式或禁用 SME 的 ZA 状态，取决于选项'),
    (r'unsigned extend', '把低位值扩展到更宽的结果，新增高位填零'),
    (r'sign(?:ed)? extend', '把低位值扩展到更宽的结果，新增高位复制符号位'),
    (r'permanently undefined', '执行永久未定义编码，会产生未定义指令异常'),
    (r'adjust exponent', '按输入调整浮点值的指数'),
    (r'\bsm3\w*', '执行 SM3 散列的轮函数或消息扩展步骤'),
    (r'accumulate.*za array', '把多个向量的结果累加到 ZA 矩阵存储中'),
    (r'saturating accumulate', '把输入加到累加值中，超出表示范围时钳位'),
    (r'calculate vector address', '利用向量中的基址或偏移计算逐元素地址'),
    (r'group bits', '根据掩码将不同位分组并移向相应一端'),
    (r'propagate break', '将中断位置传播到下一段谓词分区'),
    (r'exponential accelerator', '为浮点指数函数计算提供近似值'),
    (r'base 2 logarithm', '提取对应于以 2 为底对数的整数信息'),
    (r'trigonometric select coefficient', '选择三角函数计算用的系数'),
    (r'detect.*matching elements', '检查指定分组中是否有匹配元素，并记录匹配状态'),
]

ARM_PROPERTIES = [
    (r'floating.point|\bfp(?:8|16|32|64)\b', '浮点'),
    (r'\bbfloat16\b|\bbf16\b', 'BF16'),
    (r'setting flags|set.*condition flags', '更新条件标志'),
    (r'with carry', '计入进位'),
    (r'saturat', '饱和处理'),
    (r'rounding', '涉及舍入'),
    (r'(?<!non-)\bwidening', '扩宽'),
    (r'non-widening', '保持精度'),
    (r'(?<!non-)\bnarrowing', '缩窄'),
    (r'\bpredicated\b', '谓词控制'),
    (r'contiguous', '连续地址'),
    (r'fault.first|first-fault', '首故障处理'),
    (r'non-faulting', '非故障形式'),
    (r'acquire', '获取语义'),
    (r'release', '释放语义'),
    (r'exclusive', '独占访问'),
    (r'atomic', '原子访问'),
    (r'immediate', '立即数形式'),
    (r'per.element|by element', '按元素形式'),
    (r'pc-relative', 'PC 相对'),
]


def arm_note(description, heading):
    subject = description.lower()
    context = f'{subject} {heading.lower()}'
    meaning = next((note for pattern, note in ARM_OPERATIONS if re.search(pattern, subject)), '')
    if not meaning:
        return ''
    properties = [label for pattern, label in ARM_PROPERTIES if label and re.search(pattern, context)]
    if re.search(r'\bunsigned\b', subject):
        properties.append('无符号')
    elif re.search(r'\bsigned\b', subject):
        properties.append('有符号')
    qualifiers = f'（{"、".join(properties)}）' if properties else ''
    return f'{meaning}{qualifiers}。'


def arm_index(directory):
    groups = dict(ARM_GROUPS.values())
    entries = {}
    reviewed = collections.Counter()
    uncategorized = collections.Counter()
    for chapter, (group, _) in ARM_GROUPS.items():
        root = ElementTree.parse(directory / f'{chapter}.xml')
        for form in root.findall('.//iform'):
            filename = form.attrib['iformfile']
            heading = form.attrib['heading']
            instruction = ElementTree.parse(directory / filename)
            feature_sets = unique(
                item.attrib['feature']
                for item in instruction.findall('.//arch_variant')
                if 'feature' in item.attrib
            )
            features = ordered(set(re.findall(r'FEAT_[a-zA-Z0-9_]+', ' '.join(feature_sets))))
            groups.update({feature: feature for feature in features})
            raw_names = heading.split(' (', 1)[0].split(', ')
            if heading in ('B.cond', 'BC.cond'):
                prefix = heading.split('.')[0]
                names = [f'{prefix}.{condition}' for condition in ARM_CONDITIONS]
            else:
                names = unique(
                    option.attrib['value'] for option in instruction.findall('.//encoding/docvars/docvar')
                    if option.attrib['key'] in ('mnemonic', 'alias_mnemonic')
                )
            alias_names = [name for name in names if name not in raw_names]
            if not any('<' in name for name in raw_names) and heading not in ('B.cond', 'BC.cond'):
                alias_names = []
            summary = arm_note(form.text or '', heading)
            if summary:
                reviewed[group] += 1
            else:
                uncategorized[(form.text or '').strip()] += 1
                summary = '按所列操作数形式执行对应的 A64 操作。'
            details = dict(
                name=heading,
                summary=summary,
                group=group,
                features=feature_sets,
                ref=Path(filename).stem,
            )
            for name in raw_names:
                entry = entries.setdefault(name, dict(name=name, aliases=[], extensions=[], variants=[]))
                entry['aliases'] = unique([*entry['aliases'], *alias_names])
                entry['extensions'] = unique([*entry['extensions'], group, *features])
                syntaxes = unique(' '.join(''.join(node.itertext()).split()) for node in instruction.findall('.//asmtemplate'))
                spellings = {name.upper(), *(alias.upper() for alias in alias_names)}
                examples = [
                    syntax for syntax in syntaxes
                    if syntax.split(' ', 1)[0].upper() in spellings
                ]
                entry['variants'].append({**details, 'samples': (examples or syntaxes)[:3]})
    print('ARM indexed forms by group:', dict(reviewed))
    if uncategorized:
        print('Arm summaries needing specific wording:', sum(uncategorized.values()))
        for description, count in uncategorized.most_common():
            print(f'{count:3} {description}')
    return {
        'snapshot': directory.name.rsplit('profile-', 1)[-1],
        'groups': groups,
        'entries': [entries[name] for name in ordered(entries)],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('x86', type=Path)
    parser.add_argument('arm', type=Path)
    paths = parser.parse_args()
    for architecture, data in [('x86-64', x86_index(paths.x86)), ('arm64', arm_index(paths.arm))]:
        print(architecture, len(data['entries']), 'entries')
        save(architecture, data)


if __name__ == '__main__':
    main()
