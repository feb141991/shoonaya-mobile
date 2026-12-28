const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

/**
 * expo-widgets draws a red "Error: No layout found" box until the app has been opened once after installing or updating,
 * because the app hands the widget its layout. This shows a plain line instead. List it BEFORE "expo-widgets" in
 * app.json: config plugins of this kind run last to first, and it changes a file that plugin writes.
 */
const FROM = "      WidgetsEntryView(entry: entry)\n";
const to = (name, group) => `      if UserDefaults(suiteName: "${group}")?.string(forKey: "__expo_widgets_${name}_layout")?.isEmpty == false {
        WidgetsEntryView(entry: entry)
      } else if #available(iOS 17.0, *) {
        Text("Open Shoonaya to see your upcoming days").font(.footnote).containerBackground(.background, for: .widget)
      } else {
        Text("Open Shoonaya to see your upcoming days").font(.footnote).padding()
      }
`;

module.exports = function withWidgetFirstRun(config) {
  const entry = config.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === "expo-widgets");
  const { groupIdentifier, widgets } = entry[1];
  return withDangerousMod(config, ["ios", async (modConfig) => {
    for (const { name } of widgets) {
      const file = path.join(modConfig.modRequest.platformProjectRoot, "ExpoWidgetsTarget", `${name}.swift`);
      const source = fs.readFileSync(file, "utf8");
      if (!source.includes(FROM)) throw new Error(`with-widget-first-run: expo-widgets now writes ${name}.swift differently; update this plugin.`);
      fs.writeFileSync(file, source.replace(FROM, to(name, groupIdentifier)));
    }
    return modConfig;
  }]);
};
