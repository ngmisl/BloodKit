export interface MatchOptions { dot?: boolean }
export declare function globToRegExp(glob: string, options?: MatchOptions): RegExp;
export declare function isMatch(path: string, patterns: string | string[], options?: MatchOptions): boolean;
export declare function filter(paths: Iterable<string>, patterns: string | string[], options?: MatchOptions): string[];
