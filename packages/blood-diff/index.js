/** Minimal LCS line diff. JS reference backend, not compiled Blood. */
export function diffLines(before, after, {maxCells = 1_000_000} = {}) {
  if (typeof before !== 'string' || typeof after !== 'string') throw new TypeError('Inputs must be strings');
  const a = before.split('\n'), b = after.split('\n');
  const n=a.length, m=b.length;
  if ((n+1)*(m+1)>maxCells) throw new RangeError('Diff too large for this LCS implementation');
  const dp = new Uint32Array((n+1)*(m+1));
  const idx = (i,j)=>i*(m+1)+j;
  for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--)
    dp[idx(i,j)] = a[i]===b[j] ? 1+dp[idx(i+1,j+1)] : Math.max(dp[idx(i+1,j)],dp[idx(i,j+1)]);
  const output=[]; let i=0,j=0;
  while(i<n && j<m) {
    if(a[i]===b[j]) {output.push({type:'equal',value:a[i++]});j++;}
    else if(dp[idx(i+1,j)]>=dp[idx(i,j+1)]) output.push({type:'remove',value:a[i++]});
    else output.push({type:'add',value:b[j++]});
  }
  while(i<n) output.push({type:'remove',value:a[i++]});
  while(j<m) output.push({type:'add',value:b[j++]});
  return output;
}
