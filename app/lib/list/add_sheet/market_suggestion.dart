import 'dart:math' as math;

import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/list/list_view/item_row.dart'
    show quantityLabel;
import 'package:family_groceries/list/model.dart';
import 'package:material_ui/material_ui.dart';

// Two lines, a 2 px gap and 7 px above and below. Size the viewport and
// its rows together so scaling avoids leaving a fragment of the next row.
double optionHeight(BuildContext context) {
  final scaler = MediaQuery.textScalerOf(context);
  return math.max(
    62,
    (16 +
            scaler.scale(MarketType.row.fontSize!) * MarketType.row.height! +
            scaler.scale(MarketType.hint.fontSize!) * MarketType.hint.height!)
        .ceilToDouble(),
  );
}

String optionTitle(ParsedEntry entry) =>
    [?quantityLabel(entry.quantity), entry.name].join(' ');

/// One target per option. The return glyph is decorative.
class const MarketSuggestion({
  required final MarketColors colors,
  required final ParsedEntry entry,
  required final String origin,
  required final bool variantFirst,
  required final bool selected,
  required final bool navigated,
  required final VoidCallback onTap,
  final String? actionLabel,
  final bool separate = false,
  final bool draft = false,
  final String? store,
  final String? hint,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final label = actionLabel;
    final action = label != null;
    final variant = [?entry.brand, ?entry.properties].join(' · ');
    final prefix = variantFirst && variant.isNotEmpty;
    final subtitle = prefix
        ? '$variant · $origin'
        : [origin, ?entry.brand, ?entry.properties].join(' · ');
    final details = [subtitle, ?store].join(' · ');
    final radius = marketCorners(
      MarketTokens.smallRound,
      MarketTokens.smallTight,
    );
    final implicit = selected && !navigated && !separate;
    final hintSize = MediaQuery.textScalerOf(context)
        .scale(MarketType.hint.fontSize!);
    final actionFirst = separate && hintSize > 19;
    return Semantics(
      button: true,
      selected: selected,
      hint: hint,
      label: label ?? '${optionTitle(entry)}, $details',
      onTap: onTap,
      excludeSemantics: true,
      child: Material(
        textStyle: DefaultTextStyle.of(context).style,
        color: implicit
            ? colors.field
            : selected && !separate
            ? colors.highlight
            : colors.paper,
        shape: RoundedRectangleBorder(
          borderRadius: radius,
          side: implicit ? BorderSide(color: colors.boundary) : BorderSide.none,
        ),
        child: FocusRingInkWell(
          color: colors.focus,
          outline: (rect, outset) =>
              Path()..addRRect(radius.toRRect(rect).inflate(outset)),
          customBorder: RoundedRectangleBorder(borderRadius: radius),
          onTap: onTap,
          child: Container(
            constraints: BoxConstraints(minHeight: optionHeight(context)),
            padding: const EdgeInsets.symmetric(
              horizontal: HlSpace.s3,
              vertical: 7,
            ),
            child: Row(
              crossAxisAlignment: actionFirst
                  ? CrossAxisAlignment.start
                  : CrossAxisAlignment.center,
              spacing: HlSpace.s3,
              children: [
                if (separate)
                  SizedBox(
                    width: 32,
                    child: Icon(Icons.add, color: colors.text),
                  )
                else if (!action &&
                    MediaQuery.textScalerOf(context).scale(MarketTokens.body) <=
                        22)
                  MarketProduct(entry.name, draft: draft),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: 2,
                    children: [
                      Text(
                        actionFirst ? origin : label ?? optionTitle(entry),
                        style: MarketType.row.copyWith(color: colors.text),
                      ),
                      if (actionFirst)
                        Text(
                          [
                            optionTitle(entry),
                            ?entry.brand,
                            ?entry.properties,
                            ?store,
                          ].join(' · '),
                          style: MarketType.hint.copyWith(color: colors.detail),
                        )
                      else if (!action)
                        Text.rich(
                          TextSpan(
                            children: [
                              if (prefix)
                                TextSpan(
                                  text: variant,
                                  style: TextStyle(
                                    color: colors.text,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              if (!prefix)
                                TextSpan(text: details)
                              else if (hintSize <= 19)
                                TextSpan(text: ' · $origin'),
                              if (prefix && store != null)
                                TextSpan(text: ' · $store'),
                            ],
                          ),
                          style: MarketType.hint.copyWith(color: colors.detail),
                        ),
                    ],
                  ),
                ),
                if (action && selected)
                  Icon(Icons.keyboard_return, size: 21, color: colors.text),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
