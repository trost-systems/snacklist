import 'dart:math';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'recording_art.dart';

void main() {
  // Check the foreground/background combinations on actual Flutter colours,
  // including dark surfaces underneath the always-bright sign and controls.
  for (final palette in MarketPalette.values) {
    testWidgets('${palette.name} uses the dark edge on rim and depth', (
      tester,
    ) async {
      final c = palette.dark;
      const key = ValueKey('primary');
      await tester.pumpWidget(
        MaterialApp(
          home: Material(
            color: c.paper,
            child: Center(
              child: MarketButton(
                key: key,
                colors: c,
                label: 'Save',
                onPressed: () {},
              ),
            ),
          ),
        ),
      );
      final boxes = tester
          .widgetList<DecoratedBox>(
            find.descendant(
              of: find.byKey(key),
              matching: find.byType(DecoratedBox),
            ),
          )
          .map((box) => box.decoration)
          .whereType<BoxDecoration>();
      final face = boxes.singleWhere((d) => d.color == c.action);
      expect(face.border?.top.color, c.actionEdge);
      expect(boxes.where((d) => d.color == c.actionEdge), hasLength(1));
    });
    for (final brightness in Brightness.values) {
      test('${palette.name} ${brightness.name} contrast', () {
        final c = palette.of(brightness);
        void pair(Color ink, Color surface, [double minimum = 4.5]) {
          final a = ink.computeLuminance();
          final b = surface.computeLuminance();
          expect(
            (max(a, b) + 0.05) / (min(a, b) + 0.05),
            greaterThanOrEqualTo(minimum),
            reason: '$ink on $surface',
          );
        }

        pair(c.onCover, c.cover);
        pair(c.onSelection, c.selection);
        pair(c.onAction, c.action);
        pair(c.selectionEdge, c.selection, 3);
        pair(c.actionEdge, c.action, 3);
        pair(c.actionEdge, c.paper, 3);
        pair(c.actionEdge, c.field, 3);
        pair(
          c.actionEdge,
          Color.alphaBlend(c.onAction.withValues(alpha: .07), c.action),
          3,
        );
        pair(c.onNotice, c.notice);
        pair(c.focusOnCover, c.cover, 3);
        for (final surface in [c.paper, c.highlight, c.field]) {
          for (final ink in [c.text, c.detail, c.success, c.pending, c.error]) {
            pair(ink, surface);
          }
          pair(c.boundary, surface, 3);
          pair(c.focus, surface, 3);
        }
      });
    }
  }

  test(
    'product pictures stay separate from the character and the fallback',
    () {
      expect(recordingIndex.assetFor(' Olive Oil '), 'oil');
      expect(recordingIndex.assetFor('Olivenöl'), 'oil');
      expect(recordingIndex.assetFor(' Öl '), 'cooking-oil');
      expect(recordingIndex.assetFor('Tomate'), 'tomatoes');
      expect(recordingIndex.assetFor('Tomatenpflücker für die Reise'), isNull);
      expect(recordingIndex.assetFor('2× Hafermilch'), 'oat-milk');
      expect(recordingIndex.assetFor('2x MILK'), 'milk');
      expect(recordingIndex.assetFor('2xMilch'), 'milk');
      expect(recordingIndex.assetFor('2×Bio-Milch'), 'milk');
      expect(recordingIndex.assetFor('2 Xylit'), 'birch');
      expect(
        recordingIndex.assetFor('Mu\u0308lltu\u0308ten 60 l'),
        'trash-bags',
      );
      expect(recordingIndex.assetFor('Milch laktosefrei'), 'lf-milk');
      expect(recordingIndex.assetFor('Proteinriegel'), 'protein-bar');
      expect(recordingIndex.assetFor('2x Rinderhack 500g'), 'beef-mince');
      expect(recordingIndex.assetFor('Olivenöl 0,75 l'), 'oil');
      expect(recordingIndex.assetFor('Zahnbürtse'), 'toothbrush');
      expect(recordingIndex.assetFor('2 × Gelbe Rüben'), 'carrots');
      expect(recordingIndex.assetFor('Katzenmilch'), 'cat-milk');
      expect(recordingIndex.assetFor('Streusalz'), 'road-salt');
      expect(recordingIndex.assetFor('Zahnseide, 2x Milch 1l'), isNull);
      expect(recordingIndex.assetFor('Milch, frisch und regional'), 'milk');
      expect(recordingIndex.assetFor('Milch, Reis oder Nudeln'), isNull);
      expect(recordingIndex.assetFor('Cola, Fanta/Sprite'), isNull);
      expect(recordingIndex.assetFor('Salt, 2 apples & 1 orange'), isNull);
      expect(recordingIndex.assetFor('Hair straightener'), 'hair-straightener');
      expect(recordingIndex.assetFor('Bügeleisen'), 'iron');
      expect(recordingIndex.assetFor('Preis'), isNull);
      expect(recordingIndex.assetFor('Seife zum Nachfüllen 100 ml'), isNull);
      expect(recordingIndex.assetFor('Forsthaus 2l'), isNull);
      expect(recordingIndex.assetFor('Olive bread'), 'olive-bread');
      expect(recordingIndex.assetFor('Olivenbrot'), 'olive-bread');
      expect(recordingIndex.assetFor('Zahnbuerste'), 'toothbrush');
      expect(recordingIndex.assetFor('Zahnbürste'), 'toothbrush');
      expect(recordingIndex.assetFor('Apfel'), 'apple');
      expect(recordingIndex.assetFor('2 kg Äpfel'), 'apple');
      expect(recordingIndex.assetFor('1,5 l Milch, bitte frisch'), 'milk');
      expect(recordingIndex.assetFor('Olive oil, small bottle'), 'oil');
      expect(recordingIndex.assetFor('Olive oil, 3 apples'), isNull);
      expect(recordingIndex.assetFor('Tomato juice mix 7B'), isNull);
    },
  );
}
