"use strict";
// Auto-update disabled in rs-rifat-fca
function checkAndUpdateVersion(callback) {
  if (typeof callback === "function") callback(null);
  return Promise.resolve();
}
module.exports = { checkAndUpdateVersion };
