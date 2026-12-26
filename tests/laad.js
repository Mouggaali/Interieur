/* Laadt de rekenbestanden van de planner in een eigen omgeving, zonder browser. */
const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
module.exports = (globals = {}) => {
  const ctx = vm.createContext({ console, setTimeout: () => 0, clearTimeout: () => {}, window: {}, ...globals });
  for (const f of ["gegevens", "geometrie", "looproutes", "toestand", "opslag", "project", "licht"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", f + ".js"), "utf8"), ctx, { filename: f + ".js" });
  return code => vm.runInContext(code, ctx);
};
