export type Architecture = 'x86-64' | 'arm64';
export type Term = { name: string; spellings: string[]; summary: string; group: string };

function term(spellings: string, group: string, summary: string): Term {
  const names = spellings.split('|');
  return { name: names[0], spellings: names.slice(1), summary, group };
}

const x86Registers = [
  ['RAX', 'EAX', 'AX', 'AL', 'AH'],
  ['RBX', 'EBX', 'BX', 'BL', 'BH'],
  ['RCX', 'ECX', 'CX', 'CL', 'CH'],
  ['RDX', 'EDX', 'DX', 'DL', 'DH'],
  ['RSI', 'ESI', 'SI', 'SIL'],
  ['RDI', 'EDI', 'DI', 'DIL'],
  ['RBP', 'EBP', 'BP', 'BPL'],
  ['RSP', 'ESP', 'SP', 'SPL'],
  ...Array.from({ length: 24 }, (_, index) => {
    const reg = `R${index + 8}`;
    return [reg, `${reg}D`, `${reg}W`, `${reg}B`];
  }),
].map(([full, dword, word, byte, high], index) => term(
  [full, dword, word, byte, high].filter(Boolean).join('|'), 'register',
  `${full} 是 64 位通用寄存器。${dword}、${word}、${byte} 分别表示它的低 32、16 和 8 位。`
  + `在 64 位模式下写入 ${dword} 会把高 32 位清零。`
  + (high ? `${high} 表示第 8 至 15 位。带 REX 前缀的指令形式无法用它。` : '')
  + (index >= 16 ? '这个寄存器组需要 Intel APX。' : '')
  + (full === 'RSP' ? 'RSP 还充当栈指针。' : '')
  + (full === 'RBP' ? '编译器可以用它作为帧指针。' : '')
  + (full === 'RDI' ? '在 System V AMD64 ABI 中，RDI 通常承载首个整型或指针参数。' : ''),
));

export const x86Conditions = [
  ['O', 'OF=1', '有符号溢出'],
  ['NO', 'OF=0', '无有符号溢出'],
  ['B/C/NAE', 'CF=1', '无符号小于'],
  ['AE/NB/NC', 'CF=0', '无符号大于或等于'],
  ['E/Z', 'ZF=1', '等于或为零'],
  ['NE/NZ', 'ZF=0', '不等于或非零'],
  ['BE/NA', 'CF=1 或 ZF=1', '无符号小于或等于'],
  ['A/NBE', 'CF=0 且 ZF=0', '无符号大于'],
  ['S', 'SF=1', '结果符号位为 1'],
  ['NS', 'SF=0', '结果符号位为 0'],
  ['P/PE', 'PF=1', '低字节中 1 的个数为偶数'],
  ['NP/PO', 'PF=0', '低字节中 1 的个数为奇数'],
  ['L/NGE', 'SF≠OF', '有符号小于'],
  ['GE/NL', 'SF=OF', '有符号大于或等于'],
  ['LE/NG', 'ZF=1 或 SF≠OF', '有符号小于或等于'],
  ['G/NLE', 'ZF=0 且 SF=OF', '有符号大于'],
];

export const armConditions = [
  ['EQ', 'Z=1', '等于'],
  ['NE', 'Z=0', '不等于'],
  ['CS/HS', 'C=1', '无符号大于或等于'],
  ['CC/LO', 'C=0', '无符号小于'],
  ['MI', 'N=1', '结果为负'],
  ['PL', 'N=0', '结果为非负'],
  ['VS', 'V=1', '有符号溢出'],
  ['VC', 'V=0', '无有符号溢出'],
  ['HI', 'C=1 且 Z=0', '无符号大于'],
  ['LS', 'C=0 或 Z=1', '无符号小于或等于'],
  ['GE', 'N=V', '有符号大于或等于'],
  ['LT', 'N≠V', '有符号小于'],
  ['GT', 'Z=0 且 N=V', '有符号大于'],
  ['LE', 'Z=1 或 N≠V', '有符号小于或等于'],
  ['AL/NV', '恒成立', '标准 ConditionHolds 判定。可用取值按指令形式检查'],
];

const commonSyntax = [
  term('标签|label|label:|keep|:|symbol', 'syntax', '标签是汇编源码给当前位置起的名字。keep: 定义一个标签，分支指令可把 keep 当作目标。名字由作者选择。'),
  term('.text|.data|.rodata|.bss|.section', 'directive', '选择代码、数据、只读数据、零初始化存储或其他节。节名及指令支持情况取决于汇编器和目标文件格式。'),
  term('.globl|.global|.extern|.weak|.local', 'directive', '这些 GNU 汇编器指示符用于全局符号、外部符号和符号绑定。具体支持随目标格式变化。'),
  term('.byte|.short|.word|.long|.quad|.octa', 'directive', '在当前节中放置指定宽度的数据。尤其留意 .word，宽度由目标架构和汇编器决定。'),
  term('.ascii|.asciz|.string', 'directive', '写入字符串字节。GNU as 的 .asciz 添加终止的零字节，对 .string 还应核对目标平台定义。'),
  term('.align|.balign|.p2align', 'directive', '调整当前位置的对齐。.balign 按字节指定边界，.p2align 按 2 的幂指定，.align 的含义随目标变化。'),
  term('.equ|.set|.equiv', 'directive', '让汇编符号具有指定的值或表达式结果。各指示符对重定义的规则有所不同。'),
  term('.type|.size', 'directive', '在 ELF 汇编源码中记录符号类型和大小，供链接器和其他工具读取。'),
  term('.cfi_startproc|.cfi_endproc|.cfi_def_cfa|.cfi_offset|.cfi_restore', 'directive', 'GNU as 的 CFI 指示符为栈展开器记录函数边界、规范帧地址以及寄存器保存或恢复位置。'),
  term('.macro|.endm|.rept|.endr|.if|.endif|.include', 'directive', '定义宏、重复展开、进行条件汇编或引入其他源码。不同汇编器采用各自的语法。'),
];

const x86Terms = [
  ...x86Registers,
  term('RIP|EIP|IP', 'register', '指令指针。64 位反汇编中的 [RIP+位移] 用下一条指令地址加位移计算有效地址。'),
  term('XMM0–XMM31', 'register', '128 位向量寄存器视图。可用的寄存器编号、元素布局与指令编码和扩展有关。'),
  term('YMM0–YMM31', 'register', '256 位向量寄存器视图。低 128 位与对应的 XMM 视图重叠。'),
  term('ZMM0–ZMM31', 'register', '512 位向量寄存器视图。低 256 位与对应的 YMM 视图重叠。'),
  term('MM0–MM7', 'register', '64 位 MMX 寄存器。MMX 与 x87 浮点寄存器共享硬件状态。'),
  term('ST(0)–ST(7)|ST|ST0', 'register', 'x87 浮点栈寄存器。ST(0) 是当前栈顶，其余编号相对于栈顶。'),
  term('K0–K7', 'register', '向量掩码寄存器，某些指令用它按元素控制写入或读取。许多 EVEX 写掩码形式把编码中的 K0 解释为不使用写掩码。'),
  term('TMM0–TMM7|TILECFG', 'register', 'AMX 的 TMM 寄存器存放二维数据块。TILECFG 描述可用分块的布局与尺寸。'),
  term('CS|DS|ES|FS|GS|SS', 'register', '段寄存器。在 64 位模式中，FS 和 GS 仍常用于基址寻址，例如访问线程或系统状态。'),
  term('CR0|CR2|CR3|CR4|CR8', 'register', '控制寄存器，用于配置或记录处理器模式、分页和中断优先级等状态，具体功能按编号区分。'),
  term('DR0|DR1|DR2|DR3|DR6|DR7', 'register', '调试寄存器。DR0 至 DR3 保存硬件断点地址，DR6 记录调试状态，DR7 控制断点。'),
  term('RFLAGS|EFLAGS|FLAGS', 'flag', '标志寄存器的不同宽度视图，包含运算结果和处理器控制相关位。'),
  term('CF', 'flag', '进位标志。无符号加法溢出或减法借位时置位。JBE 读取 CF 与 ZF。'),
  term('ZF', 'flag', '零标志。相关运算结果为零时置位。'),
  term('SF', 'flag', '符号标志，反映相关结果的最高位。'),
  term('OF', 'flag', '溢出标志。相关运算的有符号数学结果超出目标宽度可表示范围时置位。'),
  term('PF', 'flag', '奇偶标志。结果低字节中置位的比特数是偶数时置位。'),
  term('AF', 'flag', '辅助进位标志，反映第 3 位与第 4 位之间的进位或借位。'),
  term('DF|IF|TF', 'flag', 'DF 控制字符串操作的地址步进方向。IF 控制可屏蔽中断响应。TF 用于单步调试。'),
  term('LOCK', 'prefix', '用于支持该前缀的内存读改写指令，让对应读改写按原子方式执行。'),
  term('REP|REPE|REPZ|REPNE|REPNZ', 'prefix', '字符串指令的重复前缀。计数到零时停止。REPE/REPZ 和 REPNE/REPNZ 还会检查 ZF。'),
  term('XACQUIRE|XRELEASE', 'prefix', '硬件锁消除提示前缀。具体用法和处理器支持情况以对应指令形式为准。'),
  term('REX|REX2|VEX|EVEX', 'prefix', '机器码前缀格式，用于携带寄存器扩展位、操作数宽度、向量长度或掩码等信息，字段按格式区分。'),
  term('[base+index*scale+disp]|[]|*|[|]', 'syntax', 'Intel 语法中的内存寻址表达式。由基址、索引乘比例和位移组成，比例可为 1、2、4 或 8。LEA 用相同语法计算地址。'),
  term('BYTE PTR|WORD PTR|DWORD PTR|QWORD PTR|XMMWORD PTR|YMMWORD PTR|ZMMWORD PTR', 'syntax', 'Intel 语法中的内存操作数宽度提示，依次表示 8、16、32、64、128、256 和 512 位。'),
  term('r8|r16|r32|r64|imm8|imm16|imm32|imm64|m8|m16|m32|m64', 'syntax', '指令手册中的占位符。r 表示寄存器，imm 表示立即数，m 表示内存操作数。数字表示位宽。手册中的 r8 可表示任意 8 位通用寄存器，具体汇编里的 R8 是编号为 8 的寄存器。'),
  term('%reg|%rax|$imm|$|disp(base,index,scale)|AT&T', 'syntax', 'AT&T 语法常用 % 标记寄存器、$ 标记立即数，用括号表示内存地址。双操作数指令通常将源写在目标前。'),
];

const armTerms = [
  ...Array.from({ length: 31 }, (_, index) => term(
    `X${index}|W${index}`, 'register',
    `X${index} 是 64 位通用寄存器，W${index} 是它的低 32 位视图。写入 W${index} 会把高 32 位清零。`
    + (index < 8 ? '按 AAPCS64 调用约定，它可用于传递整型或指针参数。' : '')
    + (index === 29 ? '按 AAPCS64，X29 用作帧指针时也称 FP。' : '')
    + (index === 30 ? 'X30 也称 LR，BL 和 BLR 将返回地址写入这里。' : ''),
  )),
  term('SP|WSP', 'register', '栈指针的 64 位和低 32 位视图。可使用 SP 的操作数位置由指令定义。'),
  term('XZR|WZR', 'register', '零寄存器。读取得到零，作为目的操作数时写入被丢弃。'),
  term('FP|LR|PC', 'register', 'FP 和 LR 分别是 X29 和 X30 的约定名称。PC 表示指令地址状态，ADR 与分支等形式会用到它。'),
  term('V0–V31|B0–B31|H0–H31|S0–S31|D0–D31|Q0–Q31', 'register', '浮点与 AdvSIMD 寄存器视图。B、H、S、D、Q 分别表示 8、16、32、64、128 位视图。V 加元素排布后缀表示向量用法。'),
  term('Z0–Z31', 'register', 'SVE 可伸缩向量寄存器。向量长度由实现与运行配置决定。同编号 V 视图与 Z 的低 128 位重叠。'),
  term('P0–P15|PN0–PN15|FFR', 'register', 'SVE 谓词由 P 寄存器表示。部分多向量形式用 PN 表示计数形式，允许编号按指令规定。FFR 记录先故障加载相关状态。'),
  term('ZA|ZA0|ZA1|ZT0', 'register', 'ZA 是 SME 的二维数组存储，指令可以访问分块或切片。ZT0 用于支持它的 SME 形式，例如查表。'),
  term('PSTATE|NZCV', 'flag', 'PSTATE 表示处理器状态。NZCV 是其中的四个整数条件标志，也可以通过相应系统寄存器视图访问。'),
  term('N', 'flag', '负标志，反映相关运算结果的最高位。'),
  term('Z', 'flag', '零标志，相关运算结果为零时置位。'),
  term('C', 'flag', '进位标志。对 SUBS 和 CMP 的无符号减法，C=1 表示未借位。'),
  term('V', 'flag', '溢出标志，相关有符号运算超出目标宽度的表示范围时置位。'),
  term('FPCR|FPSR', 'register', 'FPCR 控制浮点操作行为，例如舍入模式。FPSR 记录浮点异常和部分饱和操作的累计状态。'),
  term('EL0|EL1|EL2|EL3', 'syntax', '异常级别标记。系统寄存器名末尾的 _ELx 标识其架构命名所关联的异常级别，访问权限由具体寄存器定义。'),
  term('#|#imm|immediate', 'syntax', '表示立即数，例如 ADD W0, W0, #4 使用常量 4，立即数范围和编码由指令形式规定。'),
  term('[Xn,#imm]|[Xn,#imm]!|[Xn],#imm|[]|!|[|]', 'syntax', '方括号给出内存地址。普通偏移形式保留基址。带 ! 的前变址形式先算新地址并回写。后变址形式用旧地址访问，然后回写。'),
  term('.8B|.16B|.4H|.8H|.2S|.4S|.1D|.2D', 'syntax', 'AdvSIMD 向量排布后缀。数字表示元素个数，B、H、S、D 分别表示每个元素宽 8、16、32、64 位。'),
  term('.B|.H|.S|.D|.Q|/M|/Z', 'syntax', 'SVE 的元素宽度由寄存器后缀表示。受谓词控制的形式中，/M 合并原值，/Z 将不活跃元素对应的结果清零，具体以指令为准。'),
];

function numberedRegisters(prefixes: string[], limit: number) {
  return prefixes.flatMap((prefix) => Array.from({ length: limit }, (_, index) => `${prefix}${index}`));
}

function addSpellings(terms: Term[], label: string, names: string[]) {
  terms.find((item) => item.name === label)?.spellings.push(...names);
}

for (const prefix of ['XMM', 'YMM', 'ZMM', 'MM', 'K', 'TMM']) {
  const limit = prefix.length === 3 && prefix !== 'TMM' ? 32 : 8;
  addSpellings(x86Terms, `${prefix}0–${prefix}${limit - 1}`, numberedRegisters([prefix], limit));
}
addSpellings(x86Terms, 'ST(0)–ST(7)', Array.from({ length: 8 }, (_, index) => [`ST(${index})`, `ST${index}`]).flat());
addSpellings(armTerms, 'V0–V31', numberedRegisters(['V', 'B', 'H', 'S', 'D', 'Q'], 32));
addSpellings(armTerms, 'Z0–Z31', numberedRegisters(['Z'], 32));
addSpellings(armTerms, 'P0–P15', numberedRegisters(['P', 'PN'], 16));

for (const [names, test, meaning] of x86Conditions) {
  const suffixes = names.split('/');
  for (const [prefix, action] of [
    ['J', '跳到目标地址'],
    ['CMOV', '把源值写入目标寄存器'],
    ['SET', '将目标字节写成 1，条件不成立时写成 0'],
  ]) {
    const spellings = suffixes.map((suffix) => prefix + suffix);
    x86Terms.push(term(spellings.join('|'), 'condition', `${meaning}。条件为 ${test}，成立时${action}。`));
  }
}

for (const [names, test, meaning] of armConditions) {
  const suffixes = names.split('/');
  for (const prefix of ['B.', 'BC.']) {
    const spellings = suffixes.map((suffix) => prefix + suffix);
    armTerms.push(term(spellings.join('|'), 'condition', `${meaning}。检查 NZCV，条件为 ${test}。条件成立时跳转。`));
  }
  armTerms.push(term(suffixes.join('|'), 'condition', `${meaning}。对应 NZCV 条件为 ${test}。`));
}

export const glossary: Record<Architecture, Term[]> = {
  'x86-64': [...x86Terms, ...commonSyntax],
  arm64: [...armTerms, ...commonSyntax],
};

export const termGroups = {
  register: '寄存器',
  flag: '状态标志',
  condition: '条件写法',
  prefix: '指令前缀',
  directive: '汇编器指示符',
  syntax: '语法与符号',
};

export const instructionNotes: Record<Architecture, Record<string, string>> = {
  'x86-64': {
    MOV: '把源值复制到目标寄存器或内存。Intel 语法写作 MOV 目标, 源。普通形式保留算术标志。',
    RET: '近返回从栈顶取出返回地址并跳过去。带立即数的形式还会将 RSP 向上调整相应字节数。',
    CMP: '用第一个操作数减去第二个操作数来更新标志位，丢弃差值。随后由分支或条件移动指令决定使用有符号还是无符号条件。',
    TEST: '对两个操作数做按位与，在标志位中留下结果，丢弃计算值。常用于检查某位或检查寄存器是否为零。',
    LEA: '计算内存寻址表达式的有效地址并写入寄存器。它只做地址运算，保留算术标志。',
    CALL: '近调用将下一条指令地址压栈，再跳到目标。目标可以是相对地址，也可经寄存器或内存间接指定。',
    JMP: '将执行转移到目标地址。相对跳转的位移以紧接该指令的位置为基准。',
    JCC: '按标志位条件选择是否跳转。例 JBE 在 CF=1 或 ZF=1 时跳转，适合无符号小于或等于的判断。',
    CMOVCC: '按标志位条件决定是否将源值写到目标寄存器。传统形式保留原目标值直到条件成立。',
    SETCC: '把标志位条件转为一字节布尔值，成立写 1，条件为假写 0。',
    PUSH: '栈指针向更低地址移动，然后将操作数存到栈顶。',
    POP: '从栈顶取值，再将栈指针向更高地址移动。目标和栈指针重叠的形式以指令手册为准。',
    SYSCALL: '按处理器配置进入操作系统的系统调用入口。系统调用编号和参数寄存器由操作系统 ABI 定义。',
    MOVZX: '将较窄的源复制到较宽的目标，高位补零。',
    MOVSX: '将较窄的源复制到较宽的目标，高位复制源的符号位。',
    MOVSXD: '常见的 64 位形式将低 32 位源值符号扩展到 64 位目标。',
    NOP: '执行一条无架构操作的指令，可用于代码对齐。机器码有多个长度。',
    ADD: '相加并写回结果，传统形式更新算术标志。APX 另有三操作数与抑制标志写入的形式。',
    SUB: '用第一个操作数减去第二个操作数并写回结果，传统形式更新算术标志。',
    XOR: '对操作数逐位求异或。XOR EAX,EAX 是将 EAX 清零的常见写法。',
    CPUID: '用 EAX 和部分叶的 ECX 选择查询项，在 EAX、EBX、ECX、EDX 返回处理器标识或功能等信息。',
    VPADDD: '按每个 32 位向量元素分别做整数加法。溢出时按 32 位回绕。',
    VADDPS: '对两个向量中的对应单精度浮点元素分别做加法。',
    TILELOADD: '从内存按行读取矩阵数据到 AMX 分块寄存器。地址中的索引指定行与行之间的距离。',
    ENDBR64: '标记 64 位模式中 CET 间接分支跟踪允许到达的目标位置。',
    AESENC: '对 128 位状态执行 AES 的常规加密轮，包含列混合以及与轮密钥异或。',
    VZEROUPPER: '将对应向量寄存器视图的 128 位以上部分清零，常见于 AVX 代码和旧式 SSE 代码的交界。',
  },
  arm64: {
    MOV: '把源值写到目标。根据寄存器类别和常量形式，反汇编中的 MOV 可能对应 ORR、MOVZ、MOVN 或其他指令的别名。',
    RET: '跳到操作数给出的地址返回，省略寄存器时使用 X30。',
    BL: '保存下一条指令地址到 X30，再跳转到指令指定的目标。',
    BLR: '保存下一条指令地址到 X30，再经寄存器地址间接跳转。',
    'B.COND': '判断 NZCV 中的条件后决定是否跳转。例 B.LS 在 C=0 或 Z=1 时跳转。',
    CMP: '从第一个操作数减去第二个操作数，更新 NZCV 并丢弃差值。它是 SUBS 的一种别名。',
    CMN: '计算两值之和并更新 NZCV，丢弃和。它是 ADDS 的一种别名。',
    CBZ: '比较寄存器值是否为零，值为零时跳转。执行时保留 NZCV。',
    CBNZ: '检查寄存器值是否非零，非零时跳转。执行时保留 NZCV。',
    LDR: '根据选定的寻址形式从内存加载数据到目标寄存器。位宽及是否更新基址以操作数为准。',
    STR: '将源寄存器中的数据写到指定内存地址。前变址和后变址形式还会更新基址。',
    LDP: '从相邻位置加载一对值到两个寄存器，常用于恢复成对保存的寄存器。',
    STP: '将两个寄存器中的值保存到相邻内存位置，常用于函数入口保存 FP 和 LR。',
    ADR: '将当前指令地址与编码中的有符号位移相加，把结果写到寄存器。',
    ADRP: '使用当前指令所在的 4 KiB 页为基准，计算相对目标页的起始地址。',
    CSEL: '测试指定的 NZCV 条件，成立时选第一个寄存器值，否则选第二个。',
    CAS: '原子读取内存，并与预期值比较。相等时将另一个寄存器的值写入内存，读到的原值返回到比较寄存器。',
    AESE: '执行 AES 加密轮中的轮密钥异或、替换和行移位步骤。列混合可通过单独的 AESMC 指令完成。',
    PTRUE: '按元素宽度与模式设置 SVE 谓词。如果省略模式，默认选择全部可用元素。',
    FMOPA: '对两个受谓词控制的源向量做浮点外积，再把乘积累加到 ZA 目的分块中。',
    PACIA: '使用指令地址相关的 A 密钥和修饰值计算指针认证码，并将认证码编码到指针中。',
    BTI: '在启用分支目标识别的页面中，给对应类型的间接分支标记可进入的目标位置。',
    NOP: '占据一个 A64 指令位置。执行后继续下一条指令。',
  },
};
