import 'package:family_groceries/onboarding/draft.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'first_preview.dart';

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  for (final locale in const [Locale('en'), Locale('de')]) {
    for (final step in [
      R2Step.entry,
      R2Step.handoff,
      R2Step.paywall,
      R2Step.consent,
      R2Step.list,
    ]) {
      final id = 'r2-${locale.languageCode}-${step.name}';
      testWidgets(id, (tester) async {
        await pumpFirstStart(
          tester,
          locale: locale,
          brightness: locale.languageCode == 'de'
              ? Brightness.dark
              : Brightness.light,
          draft: OnboardingDraft(
            step: OnboardingStep.account,
            r2: step,
            items: [
              if (step != R2Step.entry)
                DraftItem(
                  id: 'eggs',
                  text: locale.languageCode == 'de' ? '6 Eier' : '6 eggs',
                ),
            ],
          ),
        );
        await shoot(id);
        expect(tester.takeException(), isNull);
      });
    }
  }
}
