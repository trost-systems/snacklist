import 'package:family_groceries/core/screen_reader.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/model.dart';
import 'package:material_ui/material_ui.dart';

/// One scroll surface for saved items and new choices. Its header and
/// bottom field stay in the same place across a change of search results.
class const MarketPicker({
  required final String query,
  required final List<Item> saved,
  required final Widget Function(Item) savedRow,
  required final List<Widget> options,
  required final List<Widget> notes,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketPicker> createState() => _MarketPickerState();
}

class _MarketPickerState() extends State<MarketPicker> {
  final _scroll = ScrollController(keepScrollOffset: false);

  @override
  void initState() {
    super.initState();
    _announce();
  }

  @override
  void didUpdateWidget(MarketPicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    final changed =
        widget.saved.firstOrNull?.id != oldWidget.saved.firstOrNull?.id;
    if (changed) {
      _announce();
    }
    if (changed || widget.query != oldWidget.query) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients && _scroll.offset != 0) {
          _scroll.jumpTo(0);
        }
      });
    }
  }

  void _announce() {
    final item = widget.saved.firstOrNull;
    if (item != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && widget.saved.firstOrNull?.id == item.id) {
          ScreenReader.of(context).announce(
            AppLocalizations.of(context).addMatchOnListReaderHint(item.name),
          );
        }
      });
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = marketColors(context);
    final existing = AppLocalizations.of(context).suggestionsExisting;
    return LayoutBuilder(
      builder: (context, bounds) {
        // A large Undo notice on a short screen must never squeeze out
        // the result list. In that case it scrolls with the choices.
        final pin =
            bounds.maxHeight >
            160 * MediaQuery.textScalerOf(context).scale(14) / 14;
        return Column(
          children: [
            Expanded(
              child: ScrollConfiguration(
                behavior: ScrollConfiguration.of(context)
                    .copyWith(scrollbars: false),
                child: RawScrollbar(
                  controller: _scroll,
                  thumbVisibility: true,
                  thumbColor: colors.detail,
                  thickness: 3,
                  radius: const Radius.circular(2),
                  child: ListView(
                    key: const ValueKey('add-suggestions'),
                    controller: _scroll,
                    padding: const EdgeInsets.symmetric(
                      horizontal: HlSpace.s3,
                      vertical: 6,
                    ),
                    children: [
                      if (!pin) ...widget.notes,
                      AnimatedSize(
                        alignment: Alignment.topCenter,
                        duration: hlMotion(context, HlDuration.medium),
                        curve: HlEasing.standard,
                        child: widget.saved.isEmpty
                            ? const SizedBox.shrink()
                            : Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  Padding(
                                    padding: const EdgeInsets.fromLTRB(
                                      6,
                                      6,
                                      6,
                                      8,
                                    ),
                                    child: Semantics(
                                      header: true,
                                      child: Text(
                                        existing,
                                        style: MarketType.action.copyWith(
                                          color: colors.text,
                                        ),
                                      ),
                                    ),
                                  ),
                                  for (final item in widget.saved)
                                    Padding(
                                      key: ValueKey(item.id),
                                      padding: const EdgeInsets.only(
                                        bottom: HlSpace.s1,
                                      ),
                                      child: widget.savedRow(item),
                                    ),
                                  const SizedBox(height: HlSpace.s1),
                                ],
                              ),
                      ),
                      ...widget.options,
                    ],
                  ),
                ),
              ),
            ),
            if (pin && widget.notes.isNotEmpty)
              ConstrainedBox(
                constraints: BoxConstraints(maxHeight: bounds.maxHeight * 0.45),
                child: SingleChildScrollView(
                  child: Column(children: widget.notes),
                ),
              ),
          ],
        );
      },
    );
  }
}

/// A real close button for both heights. The title over compact controls
/// identifies the product that the controls will change.
class const PickerHeading({
  required final VoidCallback onClose,
  required final Item? added,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final item = added;
    final colors = marketColors(context);
    final button = IconButton(
      style: withFocusRing(
        IconButton.styleFrom(
          foregroundColor: item == null ? colors.onCover : colors.text,
        ),
        item == null ? colors.focusOnCover : colors.focus,
      ),
      key: const ValueKey('add-sheet-grabber'),
      tooltip: item == null ? l10n.suggestionsClose : l10n.close,
      constraints: const BoxConstraints.tightFor(
        width: HlSize.target,
        height: HlSize.target,
      ),
      icon: const Icon(Icons.expand_more, size: 26),
      onPressed: onClose,
    );
    return item == null
        ? MarketHeader(
            title: l10n.suggestionsTitle,
            palette: marketPalette(context),
            leading: button,
          )
        : Padding(
            padding: const EdgeInsetsDirectional.only(
              start: HlSpace.s4,
              end: HlSpace.s1,
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    item.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: MarketType.detail.copyWith(
                      color: colors.text,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                button,
              ],
            ),
          );
  }
}
