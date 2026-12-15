---
title: "一次 C++ 对象生命周期错误，如何定位到释放路径"
description: "结合对象所有权、调用栈和 AddressSanitizer 报告，定位悬空引用并验证修复。"
date: "2026-12-15"
category: "code-audit"
topic: "C/C++ 代码审计"
minutes: 6
tags: ["C++", "RAII", "对象生命周期", "AddressSanitizer", "内存检查"]
---

一个音频程序支持重新加载采样配置。配置重载时，已排队的任务仍应使用排队时的采样率。案例中的任务却保留了配置对象的借用指针。重载释放旧对象后，稍晚执行的任务仍尝试读取它。要定位这类错误，需要把读取、释放和分配三条路径放在一起看。

## 找到所有者和借用者

下面是案例中与生命周期有关的两处源码摘录。任务调度和回调正文已省略。

```cpp
auto active = std::make_unique<Config>(Config{48000});
const Config* queued_config = active.get();  // 延迟任务保留的借用指针
```

```cpp
// 重载路径中的所有权变更
active = std::make_unique<Config>(Config{44100});
```

| 时间点 | 所有者 | 借用者看到的状态 |
| --- | --- | --- |
| 建立配置 | `active` 拥有 48000 Hz 对象 | 任务尚未排队 |
| 任务入队 | 所有权仍在 `active` | 任务保存当时的地址 |
| 重新加载 | `active` 改为拥有 44100 Hz 对象，旧对象被销毁 | 旧地址仍留在任务里 |
| 任务执行 | 新对象仍然存活 | 任务持有已销毁对象的地址 |

`get()` 返回借用指针，延长任务的寿命也不会延长配置对象的寿命。排查时应找到任务**捕获的是数据还是地址**，再去找对象所有权在哪一行发生变化。

## 对照内存报告的三段调用栈

下方是按 Clang AddressSanitizer 格式编写的示意摘录，使用案例函数名并省略地址和运行库细节。[Clang AddressSanitizer 文档](https://clang.llvm.org/docs/AddressSanitizer.html)

```text
ERROR: AddressSanitizer: heap-use-after-free
READ of size 4
    #0  render_queued_task
    #1  dispatch_next

freed by thread T0 here:
    #0  operator delete
    #1  std::default_delete<Config>::operator()
    #2  reload_config

previously allocated by thread T0 here:
    #0  operator new
    #1  std::make_unique<Config>
    #2  load_initial_config
```

从上往下读，可以把 `render_queued_task` 对到延迟读取点，把 `reload_config` 对到替换配置的语句，再用分配栈确认那块旧内存的来源。读取栈说明错误暴露在哪，释放栈说明指针从什么时候失效。报告中的四字节读取与示例的整数采样率字段对应。

## 让回调保存它需要的值

这个任务的语义是使用入队时的采样率，因此可以按值保存一个整数。下面的回归用例覆盖了旧任务、新任务和重载顺序。

```cpp
#include <cassert>
#include <memory>

struct Config {
    int sample_rate;
};

auto make_rate_reader(const Config& config) {
    return [rate = config.sample_rate] { return rate; };
}

int main() {
    auto active = std::make_unique<Config>(Config{48000});
    auto first = make_rate_reader(*active);

    active = std::make_unique<Config>(Config{44100});
    auto second = make_rate_reader(*active);

    assert(first() == 48000);
    assert(second() == 44100);
}
```

把修正版保存为 `rate_reader.cpp`，可以在支持 AddressSanitizer 的环境里编译并运行。

```sh
clang++ -std=c++17 -O1 -g -fsanitize=address -fno-omit-frame-pointer \
  rate_reader.cpp -o rate_reader
./rate_reader
```

修正版在本机的普通构建中通过了两条断言。本机 Apple Clang 17 的 AddressSanitizer 在程序启动时卡住，因此本次内存检查报告用示意摘录讲解。遇到同样问题时，可以在支持 AddressSanitizer 的 Linux 环境运行上面的命令，同时检查两条断言和内存检查结果。[LLVM 运行时问题记录](https://github.com/llvm/llvm-project/issues/200447)
