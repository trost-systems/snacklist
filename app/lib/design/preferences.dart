import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/group_card.dart';
import 'package:family_groceries/design/hex_switch.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:material_ui/material_ui.dart';

/// The same destinations, reading order and hit areas in both presentations.
class const PreferenceGroup({
  required final List<Widget> children,
  final double top = HlSpace.s5,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => switch (activeMarketColors(context)) {
    null => HlGroup(top: top, children: children),
    final c => Column(
      children: [
        ...children,
        Divider(
          height: HlSpace.s4,
          indent: HlSpace.s5,
          endIndent: HlSpace.s5,
          color: c.divider,
        ),
      ],
    ),
  };
}

/// A setting has one accessible switch even if the whole row can change it.
/// Keep the key on the interactive row for focus and announcement tests.
Widget preferenceSwitch(
  BuildContext context, {
  required Key key,
  required String title,
  required bool value,
  required ValueChanged<bool>? onChanged,
  String? hint,
  bool isThreeLine = false,
}) {
  final subtitle = hint == null ? null : HlWordWrapText(hint);
  if (activeMarketColors(context) case final c?) {
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s3,
        vertical: HlSpace.s1,
      ),
      child: MarketToggleRow(
        key: key,
        colors: c,
        kind: MarketToggleKind.switchTrack,
        label: title,
        subtitle: subtitle,
        value: value,
        onChanged: onChanged,
      ),
    );
  }
  return HexSwitchTile(
    key: key,
    title: HlWordWrapText(title),
    subtitle: subtitle,
    isThreeLine: isThreeLine,
    value: value,
    onChanged: onChanged,
  );
}

/// One weekday or several. Speak the full day even on abbreviated buttons.
/// A selection changes the mark and the colour without moving the next day.
class const WeekdayChoices({
  required final String keyPrefix,
  required final String Function(int) short,
  required final String Function(int) long,
  required final bool Function(int) selected,
  required final ValueChanged<int> choose,
  final bool multiple = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final colors = activeMarketColors(context);
    final days = [for (var day = 1; day <= 7; day++) _choice(colors, day)];
    const gap = HlSpace.s2;
    if (colors == null) {
      return Wrap(spacing: gap, runSpacing: gap, children: days);
    }
    // A check must never displace another day. Reserve the same width for
    // every choice, including the widest short name and its selection mark.
    final scaler = MediaQuery.textScalerOf(context);
    final measure = TextPainter(
      text: TextSpan(
        text: [for (var day = 1; day <= 7; day++) short(day)].join('\n'),
        style: MarketType.detail.copyWith(fontWeight: FontWeight.w600),
      ),
      textScaler: scaler,
      textDirection: Directionality.of(context),
    )..layout();
    final minimum = measure.width.ceil() + 2 * gap + HlSpace.s1 + 18;
    measure.dispose();
    return LayoutBuilder(
      builder: (context, bounds) {
        final count = (bounds.maxWidth + gap) ~/ (minimum + gap);
        final columns = count >= 7 ? 7 : count.clamp(1, 4);
        final width = (bounds.maxWidth - (columns - 1) * gap) / columns;
        return Wrap(
          spacing: gap,
          runSpacing: gap,
          children: [
            for (final day in days) SizedBox(width: width, child: day),
          ],
        );
      },
    );
  }

  Widget _choice(MarketColors? colors, int day) {
    final key = ValueKey('$keyPrefix-$day');
    final active = selected(day);
    final label = Text(short(day), semanticsLabel: long(day));
    if (colors != null) {
      return MergeSemantics(
        key: key,
        child: Semantics(
          selected: active,
          inMutuallyExclusiveGroup: !multiple,
          child: TextButton(
            onPressed: () => choose(day),
            style: marketControl(colors, selected: active).copyWith(
              padding: const WidgetStatePropertyAll(
                EdgeInsets.symmetric(
                  horizontal: HlSpace.s2,
                  vertical: HlSpace.s1,
                ),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              spacing: HlSpace.s1,
              children: [
                if (active) const Icon(Icons.check_rounded, size: 18),
                Flexible(child: label),
              ],
            ),
          ),
        ),
      );
    }
    void select(bool _) => choose(day);
    return multiple
        ? FocusRingChip(
            chip: FilterChip(
              key: key,
              label: label,
              selected: active,
              onSelected: select,
            ),
          )
        : FocusRingChip(
            chip: ChoiceChip(
              key: key,
              label: label,
              selected: active,
              showCheckmark: false,
              onSelected: select,
            ),
          );
  }
}
