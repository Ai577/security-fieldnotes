---
title: "逆向分析常用汇编指令｜x86-64 与 ARM64 对照"
description: "用可对照的代码片段理解访存、计算、比较、条件分支、栈和函数调用。"
date: "2026-12-17"
category: "binary"
topic: "反汇编与反编译"
minutes: 13
tags: ["逆向分析", "汇编", "x86-64", "ARM64", "条件跳转", "调用约定"]
---

阅读反汇编时，先识别目标架构、操作数宽度和汇编语法，再判断每条指令改变的是寄存器、内存、状态标志还是控制流。本文的 x86-64 例子使用 Intel 语法，目标通常在左侧。ARM64 示例使用 A64 语法。参数和返回值位置还需要核对平台的调用约定。 [Intel 指令参考](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html) · [Arm A64 指令集指南](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Learn%20the%20Architecture/Armv8-A%20Instruction%20Set%20Architecture.pdf)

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

再用 System V x86-64 调用约定读同一个逻辑。第一个 32 位整数参数在 `edi`，返回值在 `eax`。

```asm
cmp edi, 10
jbe keep
mov eax, 10
ret
keep:
mov eax, edi
ret
```

`b.ls` 和 `jbe` 在对应比较之后都表示无符号「小于或等于」。三个输入的返回值依次是 `7`、`10` 和 `10`，对应 `return value > 10u ? 10u : value;`。这两段是讲解用的指令序列。编译同一个 C 函数时，优化器也可能用条件选择实现相同语义。 [返回逆向分析学习路线](../reverse-engineering-roadmap/)
