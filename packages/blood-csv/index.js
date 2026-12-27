/** Strict quoted CSV parser: experimental JS reference, not Blood compiled. */
export function parseCSV(input, {delimiter = ','} = {}) {
  if (typeof input !== 'string') throw new TypeError('CSV input must be a string');
  if (delimiter.length !== 1 || delimiter === '"' || delimiter === '\n' || delimiter === '\r') throw new Error('Invalid delimiter');
  if (input === '') return [];
  const rows = [], row = [];
  let field = '', inQuotes = false, justClosed = false, atStart = true;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') { field += '"'; i++; }
        else { inQuotes = false; justClosed = true; }
      } else field += ch;
      continue;
    }
    if (ch === '"') {
      if (!atStart) throw new SyntaxError('Unexpected quote inside unquoted CSV field');
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field); field = ''; atStart = true; justClosed = false;
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      row.push(field); rows.push(row.splice(0)); field = ''; atStart = true; justClosed = false;
    } else {
      if (justClosed) throw new SyntaxError('Unexpected character after quoted CSV field');
      field += ch; atStart = false;
    }
  }
  if (inQuotes) throw new SyntaxError('Unterminated CSV quoted field');
  if (input.at(-1) !== '\n' && input.at(-1) !== '\r') { row.push(field); rows.push(row); }
  return rows;
}
export function stringifyCSV(rows, {delimiter = ','} = {}) {
  if (delimiter.length !== 1 || delimiter === '"' || delimiter === '\n' || delimiter === '\r') throw new Error('Invalid delimiter');
  return Array.from(rows, row => Array.from(row, value => {
    const str = String(value ?? '');
    return /["\r\n]/.test(str) || str.includes(delimiter) ? '"' + str.replaceAll('"','""') + '"' : str;
  }).join(delimiter)).join('\r\n');
}
