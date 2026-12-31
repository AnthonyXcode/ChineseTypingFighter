// Order matters: localStorage and the bundled word lists must exist before any engine module reads them.
import 'expo-sqlite/localStorage/install';
import './src/content';
import 'expo-router/entry';
