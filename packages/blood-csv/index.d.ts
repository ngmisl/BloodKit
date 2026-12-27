export interface CSVOptions { delimiter?: string }
export declare function parseCSV(input: string, options?: CSVOptions): string[][];
export declare function stringifyCSV(rows: Iterable<Iterable<unknown>>, options?: CSVOptions): string;
