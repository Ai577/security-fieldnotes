---
title: "从反汇编读懂一次函数调用"
description: "对照一段 C 源码和 Apple Silicon 上的 ARM64 反汇编，读懂参数寄存器、栈帧和返回值。"
date: "2026-12-15"
category: "binary"
topic: "反汇编与反编译"
minutes: 6
tags: ["C 语言", "汇编", "ARM64", "AArch64", "调用约定", "ABI", "反汇编"]
---

想知道一个函数如何被调用，可以从一个可核对的输入开始。下面让 `total(20u, 21u)` 调用 `add_values` 得到 41，再加 1 得到 42。示例使用 Apple Silicon 上的 Apple Clang 17 和 `otool`。

## 编译 C 源码并查看反汇编

将下面的源码保存为 `call.c`。

```c
unsigned add_values(unsigned a, unsigned b) {
    return a + b;
}

unsigned total(unsigned a, unsigned b) {
    return add_values(a, b) + 1u;
}

int main(void) {
    return total(20u, 21u) == 42u ? 0 : 1;
}
```

```sh
clang -arch arm64 -O0 -g call.c -o call
./call
otool -tvV call
```

下方是 `_total` 的实际指令，省略了左侧地址。Mach-O 符号显示的前导下划线对应 C 源码中的 `total`。

```asm
_total:
    sub  sp, sp, #0x20
    stp  x29, x30, [sp, #0x10]
    add  x29, sp, #0x10
    stur w0, [x29, #-0x4]
    str  w1, [sp, #0x8]
    ldur w0, [x29, #-0x4]
    ldr  w1, [sp, #0x8]
    bl   _add_values
    add  w0, w0, #0x1
    ldp  x29, x30, [sp, #0x10]
    add  sp, sp, #0x20
    ret
```

## 跟踪参数、栈帧与返回地址

对于这次调用，`w0` 和 `w1` 分别携带两个 32 位整数参数。`w0` 是 `x0` 的低 32 位视图，返回的 32 位整数也通过 `w0` 传递。ARM64 的详细调用约定可查阅 Arm 的 AAPCS64 规范。[Arm AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)

| 位置 | 接着观察什么 |
| --- | --- |
| 进入 `_total` | `w0 = 20`，`w1 = 21` |
| `sub sp` 与 `stp` | 栈向下分配 32 字节，旧帧指针 `x29` 和返回地址寄存器 `x30` 保存到栈上 |
| `add x29` | 当前 `x29` 指向保存在栈中的帧记录；参数临时槽位于 `sp + 12` 与 `sp + 8` |
| `bl _add_values` | 参数已重新装回 `w0`、`w1`。调用把下一条指令地址写入 `x30` |
| 返回到 `_total` | `w0 = 41`，下一条 `add` 将它更新为 42 |
| `ldp`、`add sp` 与 `ret` | 恢复原来的 `x29`、`x30` 和栈指针，带着 `w0 = 42` 回到调用者 |

继续跟进 `_add_values`，实际反汇编会看到 `add w0, w8, w9`。前面的指令把两个参数从它自己的栈槽读到 `w8`、`w9`，求和后直接写入返回寄存器 `w0`。

## 对比优化后的同一函数

改用 `-O2` 编译，同一个 `_total` 在本次构建中变成三条指令。

```asm
_total:
    add w8, w0, w1
    add w0, w8, #0x1
    ret
```

编译器把求和运算内联进了 `total`，并把临时值留在寄存器中。对比两份输出时，先找哪条指令读取参数、哪条指令最后写入返回寄存器，再判断编译器是否生成了显式调用与栈帧。
