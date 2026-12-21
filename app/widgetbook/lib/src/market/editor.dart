import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/cover.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';

/// Staged changes stay in this example. The real editor also handles
/// free-form quantities, store, notes and the amount claimed.
class const MarketEditor({
  required final MarketPalette palette,
  required final MarketDepth depth,
  final bool failFirst = false,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketEditor> createState() => _MarketEditorState();
}

typedef _Selection = ({int count, bool bringing});

class _MarketEditorState() extends State<MarketEditor> {
  _Selection _saved = (count: 4, bringing: false);
  late _Selection _draft = _saved;
  var _editing = true;
  var _failed = false;
  var _savedLast = false;

  void _close({required bool save}) {
    setState(() {
      if (save && widget.failFirst && !_failed) {
        _failed = true;
        return;
      }
      if (save) {
        _saved = _draft;
      } else {
        _draft = _saved;
      }
      _savedLast = save;
      _editing = false;
      _failed = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final de = t.localeName.startsWith('de');
    final c = widget.palette.of(Theme.of(context).brightness);
    final message = _savedLast
        ? (de ? 'Gespeichert' : 'Saved')
        : (de ? 'Unverändert' : 'Unchanged');
    final claim = de ? 'Du bringst sie mit' : t.claimYou;
    final title = de ? 'Bananen' : 'Bananas';
    final note = de
        ? 'Zwei reif, die anderen grün'
        : 'Two ripe, the rest green';
    final scaler = MediaQuery.textScalerOf(context);
    final large = scaler.scale(MarketTokens.body) > 21;
    final textOnly = scaler.scale(MarketTokens.item) > 46;
    final ink = MarketType.row.copyWith(color: c.text);
    final quantity = _draft.count;
    void changeBy(int delta) => setState(() {
      _draft = (count: quantity + delta, bringing: _draft.bringing);
    });
    final stepper = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        MarketButton(
          colors: c,
          depth: widget.depth,
          role: MarketRole.secondary,
          label: t.quantityMinus,
          icon: Icons.remove,
          onPressed: quantity > 1 ? () => changeBy(-1) : null,
        ),
        ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 52),
          child: Semantics(
            liveRegion: true,
            label: t.itemQuantity,
            value: '$quantity',
            excludeSemantics: true,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: HlSpace.s2),
              child: Text(
                '$quantity',
                textAlign: TextAlign.center,
                style: MarketType.item.copyWith(
                  color: c.text,
                  height: MarketType.row.height,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ),
          ),
        ),
        MarketButton(
          colors: c,
          depth: widget.depth,
          role: MarketRole.secondary,
          label: t.quantityPlus,
          icon: Icons.add,
          onPressed: quantity < 99 ? () => changeBy(1) : null,
        ),
      ],
    );
    final cancel = MarketButton(
      label: t.cancel,
      colors: c,
      depth: widget.depth,
      role: MarketRole.secondary,
      onPressed: () => _close(save: false),
    );
    final commit = MarketButton(
      label: _failed ? t.retry : t.done,
      colors: c,
      onPressed: () => _close(save: true),
    );
    final radius = marketCorners(
      MarketTokens.checkRound,
      MarketTokens.checkTight,
    );
    return Material(
      color: c.paper,
      borderRadius: BorderRadius.circular(HlSpace.s5),
      clipBehavior: Clip.antiAlias,
      child: DefaultTextStyle(
        style: ink,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            MarketCover(
              colors: c,
              palette: widget.palette,
              title: de ? 'Einkauf' : 'Weekly shop',
            ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      if (!textOnly) ...[
                        Image.asset(
                          'assets/market/banana.png',
                          width: 52,
                          height: 52,
                          excludeFromSemantics: true,
                        ),
                        const SizedBox(width: HlSpace.s3),
                      ],
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          spacing: HlSpace.s1,
                          children: [
                            Text(
                              _editing ? title : '${_saved.count}× $title',
                              style: MarketType.item.copyWith(
                                color: c.text,
                                fontSize: textOnly ? MarketTokens.button : null,
                              ),
                            ),
                            Text(
                              note,
                              style: MarketType.detail.copyWith(
                                color: c.detail,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Divider(height: 1, color: c.divider),
                  if (_editing) ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
                      child: Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: HlSpace.s2,
                        runSpacing: HlSpace.s2,
                        children: [Text(t.itemQuantity), stepper],
                      ),
                    ),
                    Divider(height: 1, color: c.divider),
                    MergeSemantics(
                      child: FocusRingInkWell(
                        onTap: () => setState(() {
                          _draft = (
                            count: quantity,
                            bringing: !_draft.bringing,
                          );
                        }),
                        color: c.focus,
                        outline: (rect, outset) => Path()
                          ..addRRect(
                            radius
                                .toRRect(
                                  const EdgeInsets.symmetric(
                                    horizontal: HlSpace.s2,
                                  ).inflateRect(rect),
                                )
                                .inflate(outset),
                          ),
                        customBorder: RoundedRectangleBorder(
                          borderRadius: radius,
                        ),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 60),
                          child: Row(
                            children: [
                              Expanded(child: Text(t.claimMine)),
                              const SizedBox(width: 8),
                              ExcludeFocus(
                                child: IgnorePointer(
                                  child: Checkbox(
                                    value: _draft.bringing,
                                    onChanged: (_) {},
                                    shape: RoundedRectangleBorder(
                                      borderRadius: radius,
                                    ),
                                    activeColor: c.selection,
                                    checkColor: c.onSelection,
                                    side: WidgetStateBorderSide.resolveWith(
                                      (_) => BorderSide(
                                        width: HlBorder.width,
                                        color: c.text,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    if (_failed)
                      Semantics(
                        liveRegion: true,
                        child: Text(
                          de
                              ? 'Speichern fehlgeschlagen.'
                              : 'Couldn’t save changes.',
                          style: ink.copyWith(color: c.error),
                        ),
                      ),
                    const SizedBox(height: HlSpace.s3),
                    LayoutBuilder(
                      builder: (context, bounds) {
                        if (large || bounds.maxWidth < 266 || _failed) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            spacing: HlSpace.s3,
                            children: [commit, cancel],
                          );
                        }
                        return Row(
                          spacing: HlSpace.s3,
                          children: [
                            Expanded(child: cancel),
                            Expanded(child: commit),
                          ],
                        );
                      },
                    ),
                  ] else ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: HlSpace.s4),
                      child: Semantics(
                        liveRegion: true,
                        child: Text(
                          [message, if (_saved.bringing) claim].join(' · '),
                        ),
                      ),
                    ),
                    MarketButton(
                      label: t.editSheet,
                      colors: c,
                      onPressed: () => setState(() => _editing = true),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
