'use strict';
function analyse(raw) {
  const rows = [], issues = [];
  function parseTime(value) {
    if (typeof value !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
    if (!m) return null;
    const [year, month, day, hour, minute, second] = m.slice(1,7).map(Number);
    const date = new Date(0);
    date.setUTCFullYear(year,month-1,day);
    if (date.getUTCMonth() !== month-1 || date.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) return null;
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  let previous = null;
  raw.split(/\r?\n/).forEach((line,index) => {
    if (!line.trim()) return;
    let e;
    try { e = JSON.parse(line); } catch { issues.push({line:index+1, reason:'Invalid JSON'}); return; }
    if (!e || typeof e !== 'object' || Array.isArray(e) ||
      !['source','level','message'].every(k => typeof e[k] === 'string' && e[k].trim())) {
      issues.push({line:index+1, reason:'Expected nonempty source, level and message strings'}); return;
    }
    const ms = parseTime(e.timestamp);
    const flags = [];
    if (ms === null) flags.push(e.timestamp == null || e.timestamp === '' ? 'Missing timestamp' : 'Invalid or timezone-free timestamp');
    else {
      if (previous !== null && ms < previous) flags.push('Earlier than previous timed input');
      previous = ms;
    }
    const level = e.level.trim().toUpperCase();
    rows.push({line:index+1, source:e.source.trim(), level, message:e.message, ms, flags, failure:['ERROR','FATAL'].includes(level)});
  });
  const timed = rows.filter(r => r.ms !== null);
  const undated = rows.filter(r => r.ms === null);
  timed.sort((a,b) => a.ms-b.ms || a.line-b.line);
  return {timed,undated,issues,failures:rows.filter(r => r.failure).length,orderFlags:timed.filter(r => r.flags.length).length};
}
if (typeof module !== 'undefined') module.exports = {analyse};
