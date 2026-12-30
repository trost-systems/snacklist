import 'dart:async';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/sticker.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

// Hold still between transitions. The chat is gone before the first tick.
enum _Beat(final int milliseconds) {
  recipe(3100),
  request(1600),
  dough(340),
  tomatoes(340),
  cheese(1260),
  done(1600),
  shopping(900),
  first(740),
  second(740),
  last(0),
}

/// A local illustration, never a request to an assistant or a household.
class const PremiumDemo({super.key}) extends StatefulWidget {
  @override
  State<PremiumDemo> createState() => _PremiumDemoState();
}

enum _Playback() {
  poster,
  playing,
  paused,
}

class _PremiumDemoState() extends State<PremiumDemo> {
  Timer? _timer;
  var _beat = _Beat.recipe;
  var _playback = _Playback.playing;
  bool get _paused => _playback != _Playback.playing;
  var _reduced = false;
  var _visible = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduce =
        hlReduceMotion(context) ||
        // At accessibility sizes the illustration may exceed one screen.
        // Leave the example still unless the shopper chooses to play it.
        MediaQuery.textScalerOf(context).scale(13) > 22;
    if (_reduced != reduce) {
      _reduced = reduce;
      _playback = reduce ? _Playback.poster : _Playback.playing;
      _beat = reduce ? _Beat.cheese : _Beat.recipe;
    }
    _visible = TickerMode.valuesOf(context).enabled;
    _schedule();
  }

  void _schedule() {
    // Leave the finished trip still while the shopper reads the prices.
    if (_paused || !_visible || _beat == _Beat.last) {
      _timer?.cancel();
      _timer = null;
      return;
    }
    _timer ??= Timer(Duration(milliseconds: _beat.milliseconds), () {
      _timer = null;
      setState(() => _beat = _Beat.values[_beat.index + 1]);
      _schedule();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final duration = _reduced
        ? Duration.zero
        : hlMotion(context, const Duration(milliseconds: 220));
    final compact = MediaQuery.sizeOf(context).height < 760;
    final shopping = _beat.index >= _Beat.shopping.index;
    final showingList = _beat.index >= _Beat.dough.index;
    final trip = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.shopping_cart_outlined, size: 18),
        const SizedBox(width: 5),
        Flexible(
          child: Text(
            l10n.premiumDemoTrip,
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
        ),
      ],
    );
    final finished = _beat == _Beat.last;
    final control = IconButton(
      key: const ValueKey('premium-demo-play'),
      tooltip: finished
          ? l10n.premiumDemoReplay
          : _paused
          ? l10n.premiumDemoPlay
          : l10n.premiumDemoPause,
      icon: Icon(
        finished
            ? Icons.replay
            : _paused
            ? Icons.play_circle_outline
            : Icons.pause_circle_outline,
      ),
      onPressed: () {
        setState(() {
          if (finished || _playback == _Playback.poster) {
            _beat = _Beat.recipe;
            _playback = _Playback.playing;
          } else {
            _playback = _paused ? _Playback.playing : _Playback.paused;
          }
        });
        _schedule();
      },
    );
    Widget panel(Widget child, {bool user = false}) => DecoratedBox(
      decoration: BoxDecoration(
        border: Border.all(color: t.border, width: 2),
        borderRadius: BorderRadius.circular(14),
        color: user ? t.cobalt : t.surfaceRaised,
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        child: child,
      ),
    );
    final request = panel(
      Text(
        l10n.premiumDemoRequest,
        style: TextStyle(color: t.onCobalt, fontWeight: FontWeight.w600),
      ),
      user: true,
    );
    final reply = panel(
      Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.chat_outlined, size: 16, color: t.brand),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              l10n.premiumDemoDone,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
    final recipe = panel(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.premiumDemoChat,
            style: TextStyle(fontWeight: FontWeight.w700, color: t.brand),
          ),
          HlWordWrapText(
            l10n.premiumDemoRecipe,
            style: const TextStyle(
              fontFamily: HlFont.display,
              fontSize: 16,
              fontWeight: FontWeight.w800,
            ),
          ),
          HlWordWrapText(l10n.premiumDemoIngredients),
        ],
      ),
    );
    final items = [
      l10n.premiumDemoDough,
      l10n.premiumDemoTomatoes,
      l10n.premiumDemoCheese,
    ];
    Widget item(int i) {
      final bought = _beat.index >= _Beat.first.index + i;
      return AnimatedOpacity(
        opacity: _beat.index >= _Beat.dough.index + i ? 1 : 0,
        duration: duration,
        child: Padding(
          padding: const EdgeInsets.only(top: 3),
          child: Row(
            children: [
              AnimatedContainer(
                duration: duration,
                decoration: BoxDecoration(
                  color: bought ? t.mint : null,
                  borderRadius: BorderRadius.circular(4),
                  border: Border.all(color: t.border),
                ),
                child: AnimatedScale(
                  duration: duration,
                  curve: Curves.easeOutBack,
                  scale: bought ? 1 : 0,
                  child: Icon(Icons.check, size: 13, color: t.onMint),
                ),
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  items[i],
                  style: TextStyle(
                    decoration: bought ? TextDecoration.lineThrough : null,
                    color: bought ? t.textMuted : t.text,
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    }

    final list = panel(
      Column(
        children: [
          Row(
            children: [
              Image.asset(
                dark
                    ? 'assets/brand/mark-dark.png'
                    : 'assets/brand/mark-light.png',
                width: 18,
                height: 18,
              ),
              const SizedBox(width: 5),
              Flexible(
                child: Text(
                  l10n.appTitle,
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
          for (var i = 0; i < items.length; i++) item(i),
        ],
      ),
    );
    // Reserve the largest frame so the price and buy controls never move.
    Widget layer(bool visible, Widget child) => AnimatedOpacity(
      duration: duration,
      opacity: visible ? 1 : 0,
      child: child,
    );
    return HlSticker(
      color: dark ? t.accentSoft : t.honey,
      child: DefaultTextStyle(
        style: TextStyle(
          fontFamily: HlFont.sans,
          fontSize: 13,
          height: 1.24,
          color: t.text,
        ),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final large = MediaQuery.textScalerOf(context).scale(13) > 16;
            final single = large || compact || constraints.maxWidth < 320;
            final picture = Image.asset(
              'assets/premium-pizza.png',
              width: large
                  ? 76
                  : compact
                  ? 84
                  : 110,
            );
            final caption = Stack(
              alignment: Alignment.center,
              children: [
                layer(!single || _beat.index < _Beat.done.index, picture),
                if (single) ...[
                  layer(_beat == _Beat.done, reply),
                  layer(shopping, trip),
                ],
              ],
            );
            final story = Stack(
              alignment: Alignment.center,
              children: [
                if (single) ...[
                  layer(_beat == _Beat.recipe, recipe),
                  layer(_beat == _Beat.request, request),
                  layer(showingList, list),
                ] else ...[
                  // These two columns reserve room for the longest frame.
                  // The same outgoing message moves up as the recipe leaves.
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      layer(_beat == _Beat.recipe, recipe),
                      const SizedBox(height: 6),
                      Stack(
                        alignment: Alignment.center,
                        children: [
                          Opacity(opacity: 0, child: request),
                          layer(
                            _beat == _Beat.request,
                            const Icon(Icons.more_horiz),
                          ),
                        ],
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Stack(
                        alignment: Alignment.center,
                        children: [
                          Opacity(opacity: 0, child: request),
                          layer(_beat == _Beat.done, reply),
                          layer(shopping, trip),
                        ],
                      ),
                      const SizedBox(height: 6),
                      layer(showingList, list),
                    ],
                  ),
                  Positioned.fill(
                    child: AnimatedAlign(
                      duration: duration,
                      curve: Curves.easeInOut,
                      alignment: _beat == _Beat.recipe
                          ? Alignment.bottomCenter
                          : Alignment.topCenter,
                      child: layer(_beat.index < _Beat.done.index, request),
                    ),
                  ),
                ],
              ],
            );
            return Stack(
              alignment: Alignment.center,
              children: [
                Semantics(
                  label: l10n.premiumDemoDescription,
                  excludeSemantics: true,
                  child: Padding(
                    padding: const EdgeInsets.all(10),
                    child: large
                        ? Column(
                            children: [
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 32,
                                ),
                                child: _playback == _Playback.poster
                                    ? picture
                                    : caption,
                              ),
                              const SizedBox(height: 6),
                              // Don't reserve space for off-screen chat on
                              // the large-type still. Play starts at the top.
                              if (_playback == _Playback.poster)
                                list
                              else
                                story,
                            ],
                          )
                        : Row(
                            children: [
                              Expanded(
                                flex: 2,
                                child: Padding(
                                  padding: const EdgeInsets.only(bottom: 24),
                                  child: caption,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(flex: 3, child: story),
                            ],
                          ),
                  ),
                ),
                Positioned(
                  left: 0,
                  bottom: large ? null : 0,
                  top: large ? 0 : null,
                  child: control,
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// A still example of the assistant's list, using the active Market palette.
class const MarketPremiumDemo({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final c = marketColors(context);
    final items = [
      ('dough', l10n.premiumDemoDough),
      ('tomato', l10n.premiumDemoTomatoes),
      ('cheese', l10n.premiumDemoCheese),
    ];
    return Semantics(
      container: true,
      label: l10n.premiumDemoDescription,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: c.field,
          border: Border.all(color: c.boundary),
          borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
        ),
        child: Padding(
          padding: const EdgeInsets.all(HlSpace.s3),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                l10n.premiumDemoRequest,
                style: MarketType.detail.copyWith(color: c.detail),
              ),
              const SizedBox(height: HlSpace.s2),
              Text(
                l10n.premiumDemoDone,
                style: MarketType.action.copyWith(color: c.text),
              ),
              const SizedBox(height: HlSpace.s2),
              // Keep the offer within reach on phones. Larger text gets
              // a full row per item, with room for the name to wrap.
              if (MediaQuery.textScalerOf(context).scale(14) > 16 ||
                  MediaQuery.sizeOf(context).width < 350)
                for (final (product, label) in items)
                  Row(
                    children: [
                      ..._icons(product, c),
                      const SizedBox(width: HlSpace.s2),
                      Expanded(
                        child: Text(
                          label,
                          style: MarketType.row.copyWith(color: c.text),
                        ),
                      ),
                    ],
                  )
              else
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final (product, label) in items)
                      Expanded(
                        child: Column(
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: _icons(product, c),
                            ),
                            Text(
                              label,
                              style: MarketType.detail.copyWith(color: c.text),
                              textAlign: TextAlign.center,
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _icons(String product, MarketColors colors) => [
    Icon(Icons.check_box_outline_blank, color: colors.text, size: 20),
    const SizedBox(width: HlSpace.s1),
    Image.asset(
      'assets/market/$product.png',
      width: 28,
      height: 28,
      excludeFromSemantics: true,
    ),
  ];
}
