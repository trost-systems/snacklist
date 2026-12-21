import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';
import 'package:snacklist_widgetbook/src/market/type_study.dart';

import 'catalog_fonts.dart';
import 'market_capture.dart';

void main() {
  setUpAll(loadCatalogFonts);
  for (final palette in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final id = '${palette.name}-${mode.name}';
      testWidgets('$id keeps the name, variety and size together', (
        tester,
      ) async {
        for (final lang in ['de', 'en']) {
          for (final (width, scale) in const [
            (358.0, 1.0),
            (288.0, 1.0),
            (320.0, 1.3),
            (320.0, 2.0),
            (320.0, 3.1),
          ]) {
            await pumpMarket(
              tester,
              mode: mode,
              lang: lang,
              width: width,
              scale: scale,
              assets: scale <= 1.3
                  ? [palette.name, 'milk', 'salt', 'yogurt']
                  : const [],
              child: MarketTypeStudy(palette: palette),
            );
            final frame = find.byKey(marketCaptureKey);
            expect(tester.takeException(), isNull);
            expect(
              find.byType(MarketProduct),
              findsNWidgets(scale <= 1.3 ? 3 : 0),
            );
            expect(
              find.bySemanticsLabel(
                lang == 'de'
                    ? 'Griechischer Joghurt, 10 % Fett · 500 g'
                    : 'Greek yogurt, 10% fat · 500 g',
              ),
              findsOneWidget,
            );
            final words = find.descendant(
              of: frame,
              matching: find.byType(RichText),
            );
            expect(words, findsNWidgets(8));
            var items = 0;
            var details = 0;
            for (final node in tester.renderObjectList<RenderParagraph>(
              words,
            )) {
              final original = node.text.style?.fontSize;
              expect(original, isNotNull);
              expect(
                node.textScaler.scale(original!),
                closeTo(original * scale, .001),
              );
              if (original == MarketType.row.fontSize) {
                items++;
              }
              if (original == MarketType.detail.fontSize) {
                details++;
              }
              expect(node.didExceedMaxLines, isFalse);
              final text = node.text.toPlainText(includeSemanticsLabels: false);
              // Flutter includes invisible trailing space when selecting a
              // full line. Inspect the bounds of each printed word instead.
              for (final word in RegExp(r'[^ \n]+').allMatches(text)) {
                final boxes = node.getBoxesForSelection(
                  TextSelection(baseOffset: word.start, extentOffset: word.end),
                );
                expect(boxes, isNotEmpty);
                for (final box in boxes) {
                  expect(
                    box.right,
                    lessThanOrEqualTo(node.size.width + 1),
                    reason: text,
                  );
                  if (word[0]!.contains('\u00a0')) {
                    expect(box.top, boxes.first.top, reason: text);
                  }
                }
              }
            }
            expect(items, 3);
            expect(details, 3);
            if (width == 358 || palette == MarketPalette.pickle && scale >= 2) {
              await captureMarket(tester, 'TYPE_OUT', '$id-$lang-$scale');
            }
          }
        }
      });
    }
  }
}
