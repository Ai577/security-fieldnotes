---
title: "逆向分析常用汇编指令｜x86-64 与 ARM64 对照"
description: "用 x86-64 和 ARM64 的代码片段理解常用指令，并逐项查阅本文的指令、寄存器、标志位、条件后缀和语法符号。"
date: "2026-12-17"
category: "binary"
topic: "反汇编与反编译"
minutes: 28
tags: ["逆向分析", "汇编", "x86-64", "ARM64", "条件跳转", "调用约定"]
---

阅读反汇编时，先识别目标架构、操作数宽度和汇编语法，再判断每条指令改变的是寄存器、内存、状态标志还是控制流。本文的 x86-64 例子使用 Intel 语法，目标通常在左侧。ARM64 示例使用 A64 语法。参数和返回值位置还需要核对平台的调用约定。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

查询任一助记符、寄存器或扩展，可打开 [x86-64 与 ARM64 汇编指令参考](../../assembly/)。本篇提供[逐词示例](#逐词读懂-x86-64-汇编)和[示例词表](#本文汇编关键词速查)。

## 数据移动、寻址与位宽

| 任务 | x86-64 | ARM64 | 读法 |
| --- | --- | --- | --- |
| 复制寄存器值 | `mov eax, ebx` | `mov w0, w1` | 读取源寄存器，再写入目标寄存器 |
| 读内存 | `mov eax, [rbx+4]` | `ldr w0, [x1, #4]` | 计算有效地址，读取 4 字节 |
| 写内存 | `mov [rbx+4], eax` | `str w0, [x1, #4]` | 计算有效地址，将 32 位值写入该位置 |
| 计算地址 | `lea rax, [rbx+4]` | `add x0, x1, #4` | 结果是算出的地址，后续读写内存要看下一条访存指令 |
| 读取窄值并扩展 | `movzx`、`movsx` | `ldrb`、`ldrsb` | 零扩展在高位补零，符号扩展按原最高位填充 |
| 定位全局或常量地址 | `lea rax, [rip+偏移]` | 常见 `adrp` 配合 `add` 或 `ldr` | 结合重定位、符号和后续指令确定地址用途 |

`eax` 和 `w0` 都是 32 位视图。在这两个架构上，写这类 32 位通用寄存器会清零对应 64 位寄存器的高 32 位。读数组访问时，先根据偏移与指令宽度写出「读了哪里、读了几个字节」，再用类型或调用上下文解释字段。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

## 运算、比较与状态标志

| 阅读对象 | x86-64 | ARM64 | 读法 |
| --- | --- | --- | --- |
| 加减与乘法 | `add`、`sub`、`imul` | `add`、`sub`、`mul` | 看参与运算的值、位宽和结果去向 |
| 按位逻辑 | `and`、`or`、`xor` | `and`、`orr`、`eor` | 结合掩码判断哪些位被保留、合并或翻转 |
| 左移与右移 | `shl`、`shr`、`sar` | `lsl`、`lsr`、`asr` | 逻辑右移高位补零，算术右移保留符号位的意义 |
| 比较大小 | `cmp a, b` | `cmp a, b` | 根据减法结果更新标志，原操作数保留 |
| 检查零值或位掩码 | `test` | `tst` | 按位与的结果用于标志判断，原操作数保留 |

注意标志位离分支最近的**写入者**。常见 x86-64 的 `add/sub` 会改写相关标志。ARM64 的普通 `ADD/SUB` 保留 NZCV，`ADDS/SUBS` 更新 NZCV。ARM64 的 `cbz/cbnz` 直接检查寄存器是否为零，`tbz/tbnz` 直接检查某一位。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

## 条件跳转怎样读成 C 条件

用运算后的解释方式区分有符号和无符号条件。例如，同样的 32 位比特模式，在两种解释下大小关系可能不同。下面以 `cmp a, b` 为前提。

| 表达式 | x86-64 | ARM64 |
| --- | --- | --- |
| `a == b` / `a != b` | `je/jz` / `jne/jnz` | `b.eq` / `b.ne` |
| 有符号 `a < b` / `a > b` | `jl` / `jg` | `b.lt` / `b.gt` |
| 无符号 `a < b` / `a > b` | `jb` / `ja` | `b.lo` / `b.hi` |
| 无符号 `a <= b` | `jbe` | `b.ls` |

还有条件选择。编译器可用 x86-64 的 `cmovcc` 或 ARM64 的 `csel` 选择结果。看到这类指令时，仍要回找产生条件的比较，并列出条件成立与不成立时各自写入的值。

## 栈、调用与返回

| 任务 | x86-64 | ARM64 |
| --- | --- | --- |
| 调整栈 | `push`、`pop`、`sub rsp, N`、`add rsp, N` | `sub sp, sp, #N`、`add sp, sp, #N`，也可见 `stp/ldp` 配合写回 |
| 保存成对寄存器 | 常见 `push` 或用 `mov` 写入栈槽 | `stp` 存两个寄存器，`ldp` 成对取回 |
| 调用 | `call` 保存返回地址到栈并转移 | `bl` 或 `blr` 将返回地址放入链接寄存器 `x30` 并转移 |
| 返回 | 普通 `ret` 从栈取回返回地址 | `ret` 默认使用 `x30` 作为返回地址 |

例如 `stp x29, x30, [sp, #-16]!` 表示从新的栈位置保存两个 64 位寄存器，并更新 `sp`。随后可见 `ldp x29, x30, [sp], #16` 从当前栈位置恢复两者，再把栈指针向上调整。优化后的短函数可能省略显式栈帧。参数寄存器和调用时要保留的寄存器以实际 ABI 为准。 [System V AMD64 ABI](https://gitlab.com/x86-psABIs/x86-64-ABI/-/blob/master/x86-64-ABI/low-level-sys-info.tex) · [Arm AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)

## 一道读代码练习

先读 ARM64 片段。输入和返回值都用 `w0`。对输入 `7`、`10` 和 `12` 分别走一遍。

```asm
cmp  w0, #10
b.ls done
mov  w0, #10
done:
ret
```

上面的 `#10` 是立即数 10，`done:` 是代码位置标签。`b.ls done` 在无符号的「小于或等于」条件成立时跳到该位置。条件成立就保留 `w0` 中的原值，条件不成立则执行 `mov w0, #10`，最后都由 `ret` 返回。

## 逐词读懂 x86-64 汇编

同一个例子用 System V x86-64 调用约定表达时，第一个 32 位整数参数放在 `edi`，返回值放在 `eax`。下面的片段把输入限制在上限 10。

```asm
cmp edi, 10
jbe keep
mov eax, 10
ret
keep:
mov eax, edi
ret
```

| 词或符号 | 在这段汇编中的意思 |
| --- | --- |
| `mov` | Move，复制一个值。Intel 语法用 `mov 目标, 来源`，所以 `mov eax, edi` 将 `edi` 的值复制给 `eax`，`edi` 原值保留。 |
| `ret` | Return，函数返回。本例的 `ret` 从栈顶取回先前由调用保存的返回地址，控制流回到调用者。调用者按约定从 `eax` 读取结果。 |
| `eax` | `rax` 的低 32 位。在此作为返回值寄存器，`mov eax, 10` 将本次返回值设为 10。 |
| `edi` | `rdi` 的低 32 位。此例按 System V AMD64 调用约定由它承载第一个 32 位整数参数，也就是输入 `value`。 |
| `keep` | 作者起的标签名，指向 `mov eax, edi` 所在位置。`keep:` 定义标签，`jbe keep` 引用它。这里的英文意在提示保留原值。 |
| `jbe` | Jump if Below or Equal。按无符号比较，小于或等于就跳转。配合上一行 `cmp edi, 10`，意思是「如果 `edi <= 10`，就跳到 `keep`」。 |
| `cmp` | Compare，比较两个值。`cmp edi, 10` 根据 `edi - 10` 的结果更新标志位，原来的 `edi` 值保留。 |
| `10` | 写在指令中的十进制常量，称为立即数。比较时它是上限，赋值时它是返回值。 |
| `,` / `:` | 逗号分隔操作数，冒号标记标签的定义。 |

`jbe` 读取比较留下的标志位。对本例的无符号比较，`CF=1` 表示减法发生借位，对应小于 10。`ZF=1` 表示比较结果为零，对应等于 10。满足任意一个条件都会跳到 `keep`。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [System V AMD64 ABI](https://gitlab.com/x86-psABIs/x86-64-ABI/-/blob/master/x86-64-ABI/low-level-sys-info.tex) · [GNU 汇编器标签语法](https://sourceware.org/binutils/docs/as/Labels.html)

| 输入 `edi` | `jbe keep` 的结果 | 返回值 `eax` |
| --- | --- | --- |
| `7` | 小于 10，跳到 `keep` 并复制输入 | `7` |
| `10` | 等于 10，跳到 `keep` 并复制输入 | `10` |
| `12` | 大于 10，顺序执行 `mov eax, 10` | `10` |

整段对应 `return value > 10u ? 10u : value;`。两段汇编用于讲解同一个条件。编译实际 C 函数时，优化器也可能用条件选择实现相同语义。 [返回逆向分析学习路线](../reverse-engineering-roadmap/)

## 本文汇编关键词速查

同一写法出现在两种架构上时，词表会分别说明它的语义。可以用目录跳转到[指令](#数据搬运与寻址指令)、[寄存器和调用约定](#寄存器和调用约定)、[标志位](#状态标志)或[汇编语法](#语法符号和示例名称)。

## 数据搬运与寻址指令

| 关键词 | 含义与读法 |
| --- | --- |
| `mov` | 复制值。x86-64 的 `mov eax, ebx` 从 `ebx` 复制到 `eax`，`mov eax, [rbx+4]` 从内存读取。A64 的 `mov w0, w1` 复制寄存器。 |
| `movzx` | x86-64 的零扩展复制。读入较窄的值，高位补零。例如字节 `0xff` 扩展为 32 位时得到 `0x000000ff`。 |
| `movsx` | x86-64 的符号扩展复制。高位填入原值的最高位。例如字节 `0xff` 扩展为 32 位时得到 `0xffffffff`。 |
| `lea` | x86-64 的 Load Effective Address。`lea rax, [rbx+4]` 计算 `rbx + 4` 并写入 `rax`，这个例子没有发生内存读取。 |
| `ldr` | A64 的 Load Register，从内存读取。`ldr w0, [x1, #4]` 读取地址 `x1 + 4` 处的 4 字节。 |
| `ldrb` | A64 从内存读一个字节，再把它零扩展到目标寄存器。 |
| `ldrsb` | A64 从内存读一个字节，再把它符号扩展到目标寄存器。目标写成 `w` 或 `x` 会影响结果位宽。 |
| `str` | A64 的 Store Register，把寄存器的值写入内存。`str w0, [x1, #4]` 写入 4 字节，地址为 `x1 + 4`。 |
| `adrp` | A64 的页相对寻址。根据当前指令所在的 4 KiB 页计算目标页基址，再结合后续的 `add` 或 `ldr` 加上页内偏移。 |

读取指令时可以问「产生的是地址，还是这个地址里的值」以及「读写了多少字节」。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

## 算术与位运算指令

| 关键词 | 含义与读法 |
| --- | --- |
| `add` | 加法。x86-64 的 `add` 更新算术标志。A64 的普通 `add` 写入结果并保留 `NZCV`，也常用于计算地址。 |
| `adds` | A64 的加法并更新 `N`、`Z`、`C`、`V` 标志。 |
| `sub` | 减法。x86-64 的 `sub` 更新算术标志。A64 的普通 `sub` 写入结果并保留 `NZCV`。 |
| `subs` | A64 的减法并更新 `NZCV`，可让后续分支读取减法状态。 |
| `imul` | x86-64 的有符号整数乘法。根据操作数形式查看乘积写到哪个寄存器以及保留多少位。 |
| `mul` | 本文的 A64 整数乘法，乘积写入目标寄存器，保留目标位宽内的低位。 |
| `and` | 按位与。两个对应的位都为 1 时结果才为 1，常用于保留掩码指定的位。 |
| `or`、`orr` | x86-64 的 `or` 和 A64 的 `orr` 都是按位或。至少一个对应位为 1 时结果为 1。 |
| `xor`、`eor` | x86-64 的 `xor` 和 A64 的 `eor` 都是按位异或。两个对应位不同时结果为 1。 |
| `shl`、`lsl` | 分别是 x86-64 和 A64 的逻辑左移，低位补零，移出的高位从结果中丢弃。 |
| `shr`、`lsr` | 分别是 x86-64 和 A64 的逻辑右移，高位补零。 |
| `sar`、`asr` | 分别是 x86-64 和 A64 的算术右移，高位复制原来的最高位。 |
| `cmp` | 比较。根据减法结果更新标志，两个原操作数保留。`cmp edi, 10` 按 `edi - 10` 的结果更新标志。 |
| `test`、`tst` | x86-64 的 `test` 和 A64 的 `tst` 按位与并更新相关标志，两个原操作数保留。常用于判断值是否为零或某些位是否被设置。 |

对同一个二进制值，逻辑右移和算术右移可能产生不同结果。解释分支时，也需要确认实际是哪条指令最后写入了标志。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

## 跳转、条件后缀和条件选择

比较表里的大小关系以刚执行过 `cmp a, b` 为前提。

| 关键词 | 含义与读法 |
| --- | --- |
| `je`、`jz`、`b.eq` | x86-64 的 `je` 和 `jz` 检查 `ZF=1`，A64 的 `b.eq` 检查 `Z=1`，都可表示比较结果相等时跳转。 |
| `jne`、`jnz`、`b.ne` | x86-64 的 `jne` 和 `jnz` 检查 `ZF=0`，A64 的 `b.ne` 检查 `Z=0`，比较结果不等时跳转。 |
| `jl`、`b.lt` | 有符号小于时跳转。x86-64 检查 `SF` 与 `OF` 不等，A64 检查 `N` 与 `V` 不等。 |
| `jg`、`b.gt` | 有符号大于时跳转。x86-64 要求 `ZF=0` 且 `SF=OF`，A64 要求 `Z=0` 且 `N=V`。 |
| `jb`、`b.lo` | 无符号小于时跳转。x86-64 用 `CF=1` 表示比较有借位，A64 用 `C=0` 表示比较有借位。 |
| `ja`、`b.hi` | 无符号大于时跳转。x86-64 要求 `CF=0` 且 `ZF=0`，A64 要求 `C=1` 且 `Z=0`。 |
| `jbe`、`b.ls` | 无符号小于或等于时跳转。x86-64 判断 `CF=1` 或 `ZF=1`，A64 判断 `C=0` 或 `Z=1`。 |
| `cbz` | A64 的 Compare and Branch on Zero，寄存器为零时跳转，保持原有标志位。 |
| `cbnz` | A64 的 Compare and Branch on Nonzero，寄存器非零时跳转，保持原有标志位。 |
| `tbz` | A64 的 Test Bit and Branch on Zero，指定的一位为 0 时跳转。 |
| `tbnz` | A64 的 Test Bit and Branch on Nonzero，指定的一位为 1 时跳转。 |
| `cmovcc`、`cc` | x86-64 条件复制的写法，其中 `cc` 代表具体条件后缀。例如 `cmove` 在相等条件成立时复制来源，否则保留目标寄存器原值。 |
| `csel`、`cond` | A64 条件选择。`cond` 表示条件，条件成立就选第一个来源，否则选第二个来源，再把选中的值写到目标寄存器。 |

在 A64 的 `b.eq` 这类写法里，`b` 表示分支，点号后的 `eq` 是条件。`eq/ne` 表示相等或不等，`lt/gt` 对应有符号小于或大于，`lo/hi/ls` 对应无符号小于、大于、小于或等于。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

## 栈和函数调用指令

| 关键词 | 含义与读法 |
| --- | --- |
| `push` | x86-64 入栈，向下调整栈指针并把值写入新栈顶。 |
| `pop` | x86-64 出栈，把栈顶的值读到指定位置并向上调整栈指针。 |
| `stp` | A64 存储一对寄存器。`stp x29, x30, [sp, #-16]!` 从新的栈地址依次保存 `x29` 和 `x30`，并更新 `sp`。 |
| `ldp` | A64 加载一对寄存器。`ldp x29, x30, [sp], #16` 先用原来的 `sp` 取两个值，再把 `sp` 加 16。 |
| `call` | 普通的 x86-64 近调用。处理器把下一条指令的地址压栈，然后跳到被调用函数。 |
| `bl` | A64 的 Branch with Link。跳转到指令指定的目标，并把返回地址写入 `x30`。 |
| `blr` | A64 的 Branch with Link to Register。跳转目标来自寄存器，返回地址也写入 `x30`。 |
| `ret` | 函数返回。本文的 x86-64 `ret` 从栈中取返回地址，A64 的普通 `ret` 使用 `x30`。返回值要从调用约定指定的寄存器读取。 |

`sub rsp, N` 和 `sub sp, sp, #N` 都表示把栈指针向低地址挪 `N` 个字节，常用来留出栈空间。对应的 `add` 可以释放这段空间。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)

## 寄存器和调用约定

| 关键词 | 含义与读法 |
| --- | --- |
| `rax`、`eax` | x86-64 的 `rax` 是 64 位通用寄存器，`eax` 是同一个寄存器的低 32 位。示例的 32 位整数结果放在 `eax`。 |
| `rdi`、`edi` | `rdi` 是 64 位通用寄存器，`edi` 是其低 32 位。按 System V AMD64 约定，示例由 `edi` 收到第一个 32 位整数参数。 |
| `rbx`、`ebx` | `rbx` 是 64 位通用寄存器，`ebx` 是其低 32 位。`[rbx+4]` 用 `rbx` 中的地址作为计算起点。 |
| `rip` | x86-64 指令指针。RIP 相对寻址用下一条指令的地址加偏移来定位目标。 |
| `rsp` | x86-64 栈指针，指向当前栈顶。看调用、返回和局部栈空间时常要跟踪它。 |
| `x0`、`x1`、`w0`、`w1` | A64 的 `x0`、`x1` 分别是 64 位通用寄存器，`w0`、`w1` 是它们的低 32 位。本文例子用 `w0` 传入并返回一个 32 位整数。 |
| `x29`、`FP` | A64 常用帧指针寄存器，帮助定位当前函数栈帧里的位置。省略帧指针的构建可能用不同方式定位。 |
| `x30`、`LR` | A64 链接寄存器，`bl` 或 `blr` 把返回地址写到这里。 |
| `sp` | A64 栈指针。`[sp]` 是以当前栈顶地址为基准的访存操作数。 |
| `PC` | 程序计数器，表示处理器取指相关的地址位置。读相对寻址时，基准地址的规定以该架构和指令为准。 |
| `ABI`、`System V AMD64`、`AAPCS64` | ABI 是应用二进制接口，调用时的参数位置、返回值和寄存器保存规则属于其中一部分。System V AMD64 与 AAPCS64 分别是本文用到的 x86-64 和 AArch64 调用约定。 |
| 栈帧、调用者、被调用者、返回地址 | 栈帧是一次调用关联的栈空间，可保存局部数据和寄存器。发起调用的是调用者，被跳转进入的函数是被调用者，返回地址指出调用者从哪里继续执行。 |

写本文出现的 `eax`、`edi`、`ebx` 或 `w0`、`w1` 时，对应 64 位通用寄存器的高 32 位会清零。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [System V AMD64 ABI](https://gitlab.com/x86-psABIs/x86-64-ABI/-/blob/master/x86-64-ABI/low-level-sys-info.tex) · [Arm AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)

## 状态标志

| 关键词 | 含义与读法 |
| --- | --- |
| `ZF`、`Z` | x86-64 的 `ZF` 和 A64 的 `Z` 都是零标志。比较结果为零时，它们支持相等判断。 |
| `CF` | x86-64 的进位标志。无符号加法产生进位时置位，无符号减法或比较发生借位时也置位。 |
| `C` | A64 的进位标志。无符号加法有进位时为 1，减法或比较没有借位时为 1。 |
| `SF`、`N` | x86-64 的符号标志与 A64 的负数标志。反映结果的最高位。用于有符号大小关系时，要结合对应的溢出标志。 |
| `OF`、`V` | x86-64 和 A64 的有符号溢出标志。表示按当前位宽解释的有符号运算结果超出可表示范围。 |
| `NZCV` | A64 的四个标志位名称，依次为负数、零、进位和有符号溢出。 |
| 有符号、无符号 | 两种解释同一组比特的方式。无符号值的范围从 0 开始。有符号解释有正数和负数。例子中的 `jbe` 采用无符号解释。 |

用 `cmp` 做大小比较时，x86-64 的 `CF` 和 A64 的 `C` 对借位采用不同约定。直接按目标架构的分支条件读标志，可以避免把 `jb` 和 `b.lo` 的测试值写反。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

## 语法符号和示例名称

| 关键词 | 含义与读法 |
| --- | --- |
| x86-64、ARM64、AArch64、A64 | x86-64 是本文的第一种架构。ARM64 通常用于称呼 AArch64 平台，A64 是 AArch64 执行状态使用的指令集。 |
| Intel 语法、助记符、操作数 | Intel 语法在本文的 `mov` 中把目标写在前面。`mov` 这样的指令简称叫助记符，寄存器、立即数、内存地址或标签可以作为操作数。 |
| `10`、`#10`、`#-16`、`N` | `10` 是写在 x86-64 指令里的常量，A64 示例用 `#` 标出立即数。`#-16` 是负 16。`N` 是文章用来表示字节数的占位符。 |
| `[rbx+4]`、`[x1, #4]`、`[sp]` | 方括号给出寻址表达式。通常由访存指令用它找到内存位置。`lea` 示例用同类表达式算出地址。 |
| `+`、`-`、偏移、基址 | 在寻址例子里，`+` 与 `-` 说明偏移相对于基址的方向。基址是地址计算起点，偏移量是离起点的字节数。 |
| `!`、`[sp, #-16]!`、`[sp], #16` | A64 的 `!` 在这个例子里表示先用更新后的地址访问并写回基址。括号后的 `#16` 是后索引，先用原地址访问，再更新基址。 |
| `keep`、`done`、`:` | `keep`、`done` 是示例作者取的标签名。标签后加冒号定义位置，跳转指令使用名称引用该位置。 |
| `,`、`a`、`b`、`value` | 逗号分隔操作数。`a`、`b` 在比较规则里表示任意两个值，`value` 是对应 C 示例中的变量名。 |
| `>`、`<=`、`==`、`!=`、`?:`、`10u` | 这些是文中 C 代码或条件表达式的写法，依次表示大于、小于或等于、相等、不等、按条件选值和无符号整数常量 10。 |
| 位宽、零扩展、符号扩展 | 位宽是值占多少位。扩到更宽时，零扩展填零，符号扩展复制原值的最高位。 |
| 符号、重定位 | 符号为函数或数据等位置提供名字。重定位让链接器或装载器把需要引用的地址按实际位置填写或调整。 |

用浏览器搜索指令名或寄存器名即可在本页定位定义。 [GNU 汇编器标签语法](https://sourceware.org/binutils/docs/as/Labels.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)
