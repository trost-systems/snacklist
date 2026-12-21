import 'dart:typed_data';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:material_ui/material_ui.dart';

/// One named action for the whole attachment. The thumbnail can be
/// dimmed when the sender excludes it. The review label stays legible.
class const MarketAttachment({
  required final Uint8List png,
  required final Key previewKey,
  required final String label,
  required final VoidCallback? onReview,
  final bool included = true,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return OutlinedButton(
      onPressed: onReview,
      style: marketSetupControl(context, c).copyWith(
        padding: const WidgetStatePropertyAll(EdgeInsets.all(HlSpace.s2)),
      ),
      child: Row(
        spacing: HlSpace.s2,
        children: [
          SizedBox(
            width: 72,
            height: 120,
            child: Center(
              child: ExcludeSemantics(
                child: AnimatedOpacity(
                  opacity: included ? 1 : .35,
                  duration: hlMotion(context, HlDuration.short),
                  child: Container(
                    key: previewKey,
                    decoration: BoxDecoration(
                      border: Border.all(color: c.boundary),
                      borderRadius: marketCorners(
                        MarketTokens.smallRound,
                        MarketTokens.smallTight,
                      ),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Image.memory(
                      png,
                      fit: BoxFit.contain,
                      // Never show an earlier version while new covers load.
                      errorBuilder: (_, _, _) =>
                          const Icon(Icons.broken_image_outlined),
                    ),
                  ),
                ),
              ),
            ),
          ),
          Expanded(child: HlWordWrapText(label)),
          if (!MarketSign.compact(context))
            const Icon(Icons.open_in_full_rounded, size: 20),
        ],
      ),
    );
  }
}
