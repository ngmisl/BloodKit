export interface DiffEntry { type: 'equal' | 'add' | 'remove'; value: string }
export declare function diffLines(before: string, after: string, options?: {maxCells?: number}): DiffEntry[];
