import type { Reading } from './references';

export interface LearningPath {
  prerequisites: string;
  sequence: string;
  practice: string;
  completion: string;
}

export interface LearningNode {
  id: string;
  title: string;
  goals: string[];
  readings: Reading[];
}

export interface Topic extends LearningNode {
  children?: LearningNode[];
}

interface ChapterInfo {
  id: string;
  name: string;
  icon: string;
  description: string;
  path: LearningPath;
}

export interface Branch extends ChapterInfo {
  topics: Topic[];
}

export type Chapter = Branch | (ChapterInfo & { stages: Branch[] });

export function node(id: string, title: string, goals: string[], readings: Reading[]): LearningNode {
  return { id, title, goals, readings };
}
