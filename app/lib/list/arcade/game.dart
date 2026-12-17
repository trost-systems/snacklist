import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

enum ArcadeGame(final Color color, final IconData icon, [final int? scene]) {
  sling(Color(0xffffdf67), Icons.sports_baseball_outlined, 0),
  loop(Color(0xffffae79), Icons.replay_outlined, 1),
  magnets(Color(0xff8bd3ff), Icons.kitchen_outlined),
  hook(Color(0xff77ebcc), Icons.phishing_outlined, 2),
  slice(Color(0xffff99cd), Icons.content_cut_outlined, 3),
  pour(Color(0xffb4ef82), Icons.local_drink_outlined);

  String title(AppLocalizations l) => switch (this) {
    sling => l.arcadeSling,
    loop => l.arcadeLoop,
    magnets => l.arcadeMagnets,
    hook => l.arcadeHook,
    slice => l.arcadeSlice,
    pour => l.arcadePour,
  };

  String guide(AppLocalizations l) => switch (this) {
    sling => l.arcadeSlingGuide,
    loop => l.arcadeLoopGuide,
    magnets => l.arcadeMagnetsGuide,
    hook => l.arcadeHookGuide,
    slice => l.arcadeSliceGuide,
    pour => l.arcadePourGuide,
  };

  BoxDecoration get backdrop => BoxDecoration(
    color: this == pour ? const Color(0xff1c3a39) : const Color(0xff1c3c5a),
    image: switch (scene) {
      final n? => DecorationImage(
        image: AssetImage('assets/arcade/field-$n.webp'),
        fit: BoxFit.cover,
      ),
      null => null,
    },
  );
}
