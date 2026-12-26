import 'dart:io';
import 'dart:ui' show ImageByteFormat;

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter/rendering.dart' show RenderRepaintBoundary;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/app_art.dart';

const marketCaptureKey = ValueKey('market-frame');
final _frame = find.byKey(marketCaptureKey);

Future<void> pumpMarket(
  WidgetTester tester, {
  required Widget child,
  required Brightness mode,
  required String lang,
  required double width,
  required double scale,
  required List<String> assets,
  bool reduce = false,
}) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = const Size(720, 2400);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      builder: withMarketArt,
      localizationsDelegates: appLocalizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      locale: Locale(lang),
      theme: appTheme(mode),
      home: MediaQuery(
        data: MediaQueryData(
          size: Size(width, 844),
          textScaler: TextScaler.linear(scale),
          disableAnimations: reduce,
        ),
        child: Center(
          child: RepaintBoundary(
            key: marketCaptureKey,
            child: SizedBox(width: width, child: child),
          ),
        ),
      ),
    ),
  );
  if (assets.isNotEmpty) {
    final context = tester.element(_frame);
    await tester.runAsync(() async {
      await precacheImage(
        const AssetImage('assets/market/goods-essentials-0.webp'),
        context,
      );
      for (final asset in assets) {
        await precacheImage(AssetImage('assets/market/$asset.png'), context);
      }
    });
  }
  await tester.pumpAndSettle();
}

// Optional native proof from a repaint boundary. Never update tracked goldens.
Future<void> captureMarket(
  WidgetTester tester,
  String directory,
  String name,
) async {
  if (Platform.environment[directory] case final out?) {
    final boundary = tester.renderObject<RenderRepaintBoundary>(_frame);
    await tester.runAsync(() async {
      final image = await boundary.toImage(pixelRatio: 2);
      try {
        final bytes = await image.toByteData(format: ImageByteFormat.png);
        await File('$out/$name.png').writeAsBytes(bytes!.buffer.asUint8List());
      } finally {
        image.dispose();
      }
    });
  }
}
