---
title: "逆向分析学习路线｜从源码、反汇编到调试"
description: "使用同一个自编译的小程序，依次练习文件识别、调用约定、Ghidra 静态分析和调试核对。"
date: "2026-12-17"
category: "binary"
topic: "逆向分析学习路线"
minutes: 10
tags: ["逆向分析", "Ghidra", "LLDB", "反汇编", "ARM64", "x86-64"]
---

选一台能编译 C 程序的机器，从本机架构开始。Apple Silicon 对应 ARM64，常见的 x86-64 Linux 环境可使用 System V AMD64 调用约定。整条路线用同一个无网络示例，保留源码、构建命令、静态笔记和调试观察，方便对照。 [Arm AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst) · [System V AMD64 ABI](https://gitlab.com/x86-psABIs/x86-64-ABI/-/blob/master/x86-64-ABI/low-level-sys-info.tex)

## 阶段一 · 建立源码和运行基线

将下面的示例保存为 `scale.c`。它包含一次函数调用和两个分支，输入和预期结果都已知。

```c
#include <stdio.h>

unsigned scale_value(unsigned value) {
    if (value > 10u) {
        return value + 3u;
    }
    return value * 2u;
}

int main(void) {
    unsigned first = scale_value(4u);
    unsigned second = scale_value(12u);
    printf("%u %u\n", first, second);
    return 0;
}
```

```sh
clang -O0 -g scale.c -o scale-debug
clang -O2 -g scale.c -o scale-opt
./scale-debug
./scale-opt
file scale-debug scale-opt
```

如果使用 GCC，可用 `gcc` 替换两条编译命令中的 `clang`。记录操作系统、CPU 架构、编译器版本和优化选项。两份程序都应输出 `8 15`。在 macOS 上会看到 Mach-O，在常见的 Linux 构建环境里会看到 ELF。

## 阶段二 · 看懂反汇编里的参数与分支

先找到 `scale_value`，沿入口标记参数所在寄存器、判断 `value > 10` 的位置、两条路径和返回值。在 ARM64 上，先用博客里的函数调用文章对照参数和栈帧。为程序里每处关键观察标上函数名、指令位置和对应的源码含义。 [本站 · 从反汇编读懂一次函数调用](../reading-an-arm64-function-call/)

**过关标准**是能分别解释输入 `4` 和 `12` 为什么会得到不同结果，并在其中一个构建中指出参数进入和返回值离开的证据。

## 阶段三 · 用 Ghidra 做一份静态笔记

把自编译的调试构建导入 Ghidra，核对识别出的架构和文件格式。按 **Listing → 函数 → 调用关系 → 反编译视图** 的顺序看。先标记 `main` 如何到达计算函数，再用汇编核对反编译器对参数和分支的解释。在笔记里把「直接观察」和「工具推断」分成两列。 [Ghidra 官方入门指南](https://ghidra.re/ghidra_docs/GhidraClass/Beginner/Introduction_to_Ghidra_Student_Guide.html)

## 阶段四 · 用调试器核对静态判断

用 LLDB 启动自己的 `scale-debug`，在 `scale_value` 设断点。第一次命中时查看 `value` 和调用栈，继续运行到第二次命中并记下参数变化。

```text
lldb ./scale-debug
(lldb) breakpoint set --name scale_value
(lldb) run
(lldb) frame variable value
(lldb) thread backtrace
(lldb) continue
(lldb) frame variable value
(lldb) continue
```

应观察到两次调用的参数分别是 `4` 和 `12`，调用者都能追到 `main`。使用 GDB 时，也可以按同样顺序练习断点、参数查看和栈回溯。 [LLDB 官方教程](https://lldb.llvm.org/use/tutorial.html) · [GNU GDB 手册](https://sourceware.org/gdb/current/onlinedocs/gdb.html/)

## 阶段五 · 用优化版本做独立对照

在 `scale-opt` 里重新检查 `main` 与 `scale_value`。编译器可能内联调用、提前计算常量，或者把条件分支改成等价的条件选择。记录这一台机器上实际出现的变化，并用两次执行输出复核程序对外表现一致。

最终交付一页笔记，包括**文件格式与架构、调用图、两条路径、静态判断与运行证据，以及优化前后的解释**。完成后再进入进程映射和诊断报告阅读。 [本站 · 二进制缺陷诊断路线](../binary-analysis-roadmap/)

读反汇编时可以对照两种架构的访存、标志位、跳转和函数调用。[x86-64 与 ARM64 常用汇编指令](../assembly-instructions-for-reversing/)
