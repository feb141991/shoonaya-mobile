// One build number for both stores (AGENTS.md section 56). It lives in build-number.json and `npm run release:store`
// raises it. Everything else is in app.json: never set ios.buildNumber or android.versionCode there.
const { buildNumber } = require('./build-number.json');

module.exports = ({ config }) => ({
  ...config,
  ios: { ...config.ios, buildNumber: String(buildNumber) },
  android: { ...config.android, versionCode: buildNumber },
});
