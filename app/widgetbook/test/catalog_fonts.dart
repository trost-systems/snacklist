import 'package:flutter/services.dart';
import 'package:snacklist_widgetbook/catalog.dart';

/// flutter_tester otherwise draws missing-glyph boxes for Material icons.
Future<void> loadCatalogFonts() async {
  await loadAppFonts();
  final icons = FontLoader('MaterialIcons')
    ..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'));
  await icons.load();
}
