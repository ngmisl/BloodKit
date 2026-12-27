/** Minimal POSIX glob matcher. JavaScript reference backend, not Blood compiled. */
const regexSpecial = /[|\\{}()[\]^$+?.]/g;
const escapeRegex = value => value.replace(regexSpecial, '\\$&');
export function globToRegExp(glob, {dot = true} = {}) {
  if (typeof glob !== 'string') throw new TypeError('glob must be a string');
  if (glob.includes('\\')) throw new Error('Use POSIX / path separators');
  let source = '^', segmentStart = true;
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (!dot && segmentStart && char !== '.') source += '(?!\\.)';
    if (char === '*') {
      const next = glob[i + 1], prev = glob[i - 1];
      if (next === '*' && (i === 0 || prev === '/') && (i + 2 === glob.length || glob[i + 2] === '/')) {
        i++;
        if (glob[i + 1] === '/') {
          i++; source += '(?:[^/]+/)*'; segmentStart = true; continue;
        }
        source += '.*';
      } else source += '[^/]*';
    } else if (char === '?') source += '[^/]';
    else if (char === '/') source += '/';
    else source += escapeRegex(char);
    segmentStart = char === '/';
  }
  return new RegExp(source + '$');
}
export function isMatch(path, patterns, options = {}) {
  if (typeof path !== 'string') throw new TypeError('path must be a string');
  const all = Array.isArray(patterns) ? patterns : [patterns];
  const positives = all.filter(p => typeof p === 'string' && !p.startsWith('!'));
  const negatives = all.filter(p => typeof p === 'string' && p.startsWith('!'));
  return positives.length > 0 && positives.some(p => globToRegExp(p,options).test(path)) &&
    !negatives.some(p => globToRegExp(p.slice(1),options).test(path));
}
export function filter(paths, patterns, options = {}) {
  return Array.from(paths).filter(path => isMatch(path,patterns,options));
}
