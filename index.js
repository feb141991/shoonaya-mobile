import 'expo-router/entry';

import { drawExtraWidgets, drawWidgets, registerWidgetTask } from './lib/widgets/surface';
import { clearWidgetsOnIdentityChange } from './lib/widgets/sync';

// Android draws a widget without opening the app, so this has to be registered before any screen exists.
registerWidgetTask();
clearWidgetsOnIdentityChange(drawWidgets, drawExtraWidgets);
