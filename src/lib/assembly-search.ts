import { glossary, instructionNotes, termGroups } from './assembly-terms';
import type { Architecture, Term } from './assembly-terms';

type ArmVariant = {
  name: string;
  summary: string;
  group: string;
  features: string[];
  ref: string;
  samples: string[];
};
type Instruction = {
  name: string;
  aliases: string[];
  extensions: string[];
  summary?: string;
  lang?: string;
  forms?: number;
  samples?: string[];
  legacy?: boolean;
  ref?: string;
  variants?: ArmVariant[];
};
type Index = {
  groups: Record<string, string>;
  entries: Instruction[];
};
type Result = {
  name: string;
  aliases: string[];
  group: string;
  extensions: string[];
  summary: string;
  lang: string;
  instruction?: Instruction;
  search: string;
  names: string[];
};

const root = document.querySelector<HTMLElement>('[data-assembly]')!;
const form = root.querySelector<HTMLFormElement>('[data-controls]')!;
const search = form.querySelector<HTMLInputElement>('[name="q"]')!;
const extension = form.querySelector<HTMLSelectElement>('[name="ext"]')!;
const kind = form.querySelector<HTMLSelectElement>('[name="kind"]')!;
const status = root.querySelector<HTMLElement>('[data-status]')!;
const retry = root.querySelector<HTMLButtonElement>('[data-retry]')!;
const results = root.querySelector<HTMLOListElement>('[data-results]')!;
const template = root.querySelector<HTMLTemplateElement>('[data-result]')!;
const pager = root.querySelector<HTMLElement>('[data-pager]')!;
const pageLabel = pager.querySelector<HTMLElement>('[data-page-label]')!;
const previous = pager.querySelector<HTMLButtonElement>('[data-page="-1"]')!;
const next = pager.querySelector<HTMLButtonElement>('[data-page="1"]')!;
const rowsPerPage = 25;
const armManual = 'https://support.arm.com/documentation/ddi0602/2026-09';

const initial = new URLSearchParams(location.search);
const savedIndexes = new Map<Architecture, { index: Index; rows: Result[] }>();
let architecture: Architecture = initial.get('arch') === 'arm64' ? 'arm64' : 'x86-64';
let page = 1;
let requestId = 0;
let current: { index: Index; rows: Result[] } | undefined;

function toResult(term: Term): Result {
  return {
    name: term.name,
    aliases: term.spellings,
    group: term.group,
    extensions: [],
    summary: term.summary,
    lang: 'zh-CN',
    names: [term.name, ...term.spellings].map((value) => value.toLowerCase()),
    search: [term.name, ...term.spellings, term.summary, termGroups[term.group as keyof typeof termGroups]].join(' ').toLowerCase(),
  };
}

function instructionResult(instruction: Instruction, index: Index, arch: Architecture): Result {
  const note = instructionNotes[arch][instruction.name.toUpperCase()];
  const descriptions = [...new Set(instruction.variants?.map((variant) => variant.summary))];
  const summary = note ?? instruction.summary ?? descriptions.slice(0, 2).join('');
  const names = [instruction.name, ...instruction.aliases].map((value) => value.toLowerCase());
  const extensions = instruction.extensions.flatMap((key) => [key, index.groups[key]]);
  return {
    name: instruction.name,
    aliases: instruction.aliases,
    group: 'instruction',
    extensions: instruction.extensions,
    summary,
    lang: note ? 'zh-CN' : instruction.lang ?? 'zh-CN',
    instruction,
    names,
    search: [...names, ...extensions, summary, instruction.summary, ...descriptions].join(' ').toLowerCase(),
  };
}

function configureExtensions(index: Index, selected: string) {
  extension.replaceChildren(new Option('全部指令集', ''));
  const groups = Object.entries(index.groups);
  if (architecture === 'arm64') {
    const families = document.createElement('optgroup');
    families.label = '指令族';
    const features = document.createElement('optgroup');
    features.label = '架构扩展';
    for (const [key, label] of groups) {
      const parent = key.startsWith('FEAT_') ? features : families;
      parent.append(new Option(label, key));
    }
    extension.append(families, features);
  } else {
    const pinned = ['general-purpose', 'system', 'sse', 'avx', 'avx2', 'avx512', 'avx10-2', 'amx-tile', 'apx-f'];
    const common = document.createElement('optgroup');
    common.label = '常见指令集';
    const remaining = document.createElement('optgroup');
    remaining.label = '其他指令集与扩展';
    for (const key of pinned) {
      if (key in index.groups) common.append(new Option(index.groups[key], key));
    }
    for (const [key, label] of groups.sort((left, right) => left[1].localeCompare(right[1], 'en'))) {
      if (!pinned.includes(key)) remaining.append(new Option(label, key));
    }
    extension.append(common, remaining);
  }
  extension.value = Object.hasOwn(index.groups, selected) ? selected : '';
}

function setURL() {
  const target = new URL(location.href);
  const values = { arch: architecture === 'x86-64' ? '' : architecture, q: search.value.trim(), ext: extension.value, kind: kind.value };
  for (const [key, value] of Object.entries(values)) {
    if (value) target.searchParams.set(key, value);
    else target.searchParams.delete(key);
  }
  if (target.href !== location.href) history.replaceState(null, '', target.href);
}

function rank(row: Result, query: string) {
  if (row.names[0] === query) return 0;
  if (row.names.includes(query)) return 1;
  if (row.names.some((name) => name.startsWith(query))) return 2;
  if (row.names.some((name) => name.includes(query))) return 3;
  return 4;
}

function describeInstruction(item: HTMLElement, instruction: Instruction, index: Index) {
  const variants = item.querySelector<HTMLUListElement>('[data-forms]')!;
  const link = item.querySelector<HTMLAnchorElement>('[data-reference]')!;
  if (instruction.variants) {
    const visible = instruction.variants.filter((variant) =>
      !extension.value || variant.group === extension.value || variant.features.some((expression) =>
        expression.match(/FEAT_[a-zA-Z0-9_]+/g)?.includes(extension.value),
      ),
    );
    for (const variant of visible) {
      const row = document.createElement('li');
      const name = document.createElement('code');
      name.textContent = variant.name;
      const note = document.createElement('small');
      note.textContent = `${variant.summary} ${index.groups[variant.group]}`;
      const metadata = document.createElement('small');
      metadata.textContent = [...variant.features, `原版资料文件 ${variant.ref}.html`].join(' · ');
      row.append(name, note);
      for (const sample of variant.samples) {
        const line = document.createElement('small');
        const code = document.createElement('code');
        code.textContent = sample;
        line.append(code);
        row.append(line);
      }
      row.append(metadata);
      variants.append(row);
    }
    link.href = armManual;
    link.textContent = '打开 Arm 指令规范 ↗';
  } else {
    for (const sample of instruction.samples ?? []) {
      const row = document.createElement('li');
      const code = document.createElement('code');
      code.textContent = sample;
      row.append(code);
      variants.append(row);
    }
    const count = instruction.forms ?? 0;
    const summary = item.querySelector('summary')!;
    summary.textContent = `操作数形式与资料 · 索引含 ${count} 种形式`;
    link.href = `https://x86-64.net/insn/${encodeURIComponent(instruction.ref ?? '')}/`;
    link.textContent = '查看全部形式、标志位与 CPU 要求 ↗';
  }
}

function resultItem(row: Result, query: string, index: Index) {
  const item = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const exactAlias = row.aliases.find((value) => value.toLowerCase() === query);
  const displayMatchedAlias = exactAlias && row.group !== 'instruction' && row.group !== 'syntax';
  item.querySelector('[data-name]')!.textContent = displayMatchedAlias ? exactAlias : row.name;
  item.querySelector('[data-type]')!.textContent = row.group === 'instruction'
    ? '指令'
    : termGroups[row.group as keyof typeof termGroups];
  const summary = item.querySelector<HTMLElement>('[data-summary]')!;
  summary.textContent = row.summary;
  summary.lang = row.lang;
  const aliases = item.querySelector<HTMLElement>('[data-aliases]')!;
  const alternatives = [row.name, ...row.aliases].filter((value) => value !== (displayMatchedAlias ? exactAlias : row.name));
  if (exactAlias && !displayMatchedAlias) {
    alternatives.splice(alternatives.indexOf(exactAlias), 1);
    alternatives.unshift(exactAlias);
  }
  aliases.hidden = alternatives.length === 0;
  const sample = alternatives.slice(0, 9);
  const more = alternatives.length - sample.length;
  aliases.textContent = `含 ${sample.join('、')}${more ? ` 等 ${alternatives.length} 种写法` : ''}`;
  const extensions = item.querySelector<HTMLElement>('[data-extensions]')!;
  extensions.hidden = !row.instruction;
  const groups = row.extensions.map((key) => index.groups[key]);
  const limitation = row.instruction?.legacy ? ['历史指令 · 64 位模式不可用'] : [];
  extensions.textContent = [...limitation, ...groups].join(' · ');
  const details = item.querySelector<HTMLElement>('[data-details]')!;
  details.hidden = !row.instruction;
  if (row.instruction) describeInstruction(item, row.instruction, index);
  return item;
}

function render() {
  if (!current) return;
  const { rows, index } = current;
  const query = search.value.trim().toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);
  const matching = rows.filter((row) =>
    (!extension.value || row.extensions.includes(extension.value))
    && (!kind.value || row.group === kind.value)
    && terms.every((term) => row.search.includes(term)),
  );
  if (query) matching.sort((first, second) => rank(first, query) - rank(second, query));
  const total = matching.length;
  const pageCount = Math.max(1, Math.ceil(total / rowsPerPage));
  page = Math.min(page, pageCount);
  status.textContent = total
    ? `找到 ${total.toLocaleString('en-US')} 个词条`
    : '没有匹配的词条。可以缩短关键词或清除筛选。';
  const first = (page - 1) * rowsPerPage;
  results.replaceChildren(...matching.slice(first, first + rowsPerPage).map((row) => resultItem(row, query, index)));
  pager.hidden = pageCount === 1;
  pageLabel.textContent = `第 ${page} / ${pageCount} 页`;
  previous.disabled = page === 1;
  next.disabled = page === pageCount;
  setURL();
}

async function selectArchitecture(selectedExtension = '') {
  const id = ++requestId;
  const arch = architecture;
  current = undefined;
  page = 1;
  retry.hidden = true;
  results.replaceChildren();
  status.textContent = '正在加载指令索引…';
  pager.hidden = true;
  extension.disabled = true;
  for (const examples of form.querySelectorAll<HTMLElement>('[data-examples]')) {
    examples.hidden = examples.dataset.examples !== arch;
  }
  try {
    let data = savedIndexes.get(arch);
    if (!data) {
      const response = await fetch(`${root.dataset.base}${arch}.json`);
      if (!response.ok) throw new Error(`无法加载 ${arch}`);
      const index: Index = await response.json();
      const rows = index.entries.map((entry) => instructionResult(entry, index, arch));
      rows.push(...glossary[arch].map(toResult));
      data = { index, rows };
      savedIndexes.set(arch, data);
    }
    if (id !== requestId) return;
    current = data;
    configureExtensions(data.index, selectedExtension);
    extension.disabled = false;
    render();
  } catch {
    if (id !== requestId) return;
    status.textContent = '指令索引加载失败。';
    retry.hidden = false;
    retry.onclick = () => void selectArchitecture(selectedExtension);
  }
}

form.hidden = false;
form.querySelector<HTMLInputElement>(`[value="${architecture}"]`)!.checked = true;
search.value = (initial.get('q') ?? '').slice(0, 120);
const initialKind = initial.get('kind');
if (initialKind && [...kind.options].some((option) => option.value === initialKind)) kind.value = initialKind;
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('change', (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.name === 'arch') {
    architecture = target.value === 'arm64' ? 'arm64' : 'x86-64';
    void selectArchitecture();
  } else if (target === extension || target === kind) {
    if (target === extension && extension.value && kind.value !== 'instruction') kind.value = '';
    if (target === kind && kind.value && kind.value !== 'instruction') extension.value = '';
    page = 1;
    render();
  }
});
search.addEventListener('input', () => {
  page = 1;
  render();
});
for (const button of form.querySelectorAll<HTMLButtonElement>('[data-example]')) {
  button.addEventListener('click', () => {
    search.value = button.dataset.example ?? '';
    kind.value = '';
    extension.value = '';
    page = 1;
    render();
    search.focus();
  });
}
for (const button of [previous, next]) {
  button.addEventListener('click', () => {
    page += Number(button.dataset.page);
    render();
    status.scrollIntoView({ block: 'start' });
  });
}
void selectArchitecture(initial.get('ext') ?? '');
