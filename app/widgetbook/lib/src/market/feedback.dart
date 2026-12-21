import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_feedback.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

/// Component samples only. Keep the two notices inside this story's
/// messenger. The list owns the queue, timing and animated fold.
class const MarketFeedbackStudy({
  required final MarketPalette palette,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final de = t.localeName.startsWith('de');
    final item = de ? 'Olivenöl' : 'Olive oil';
    final c = palette.of(Theme.of(context).brightness);
    return MarketSurface(
      palette: palette,
      child: Material(
        color: c.paper,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.all(HlSpace.s4),
              child: Column(
                spacing: HlSpace.s3,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final offline in [true, false])
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: c.field,
                        border: Border.all(color: c.pending, width: 1.5),
                        borderRadius: marketCorners(
                          MarketTokens.smallRound,
                          MarketTokens.smallTight,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(HlSpace.s3),
                        child: Row(
                          spacing: HlSpace.s3,
                          children: [
                            Icon(
                              offline ? Icons.cloud_off : Icons.sync_problem,
                              color: c.pending,
                            ),
                            Expanded(
                              child: MarketStatusText(
                                colors: c,
                                title: offline
                                    ? t.syncOffline
                                    : t.marketSyncPaused,
                                detail: offline
                                    ? t.marketOfflineHint
                                    : t.marketSyncPending,
                                action: offline ? null : t.marketRetry,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            SizedBox(
              height: MediaQuery.textScalerOf(context).scale(220),
              child: ScaffoldMessenger(
                child: Scaffold(
                  body: Builder(
                    builder: (context) {
                      void show(SnackBar notice) => Notices.of(context)
                        ..hideCurrentSnackBar()
                        ..showSnackBar(notice);
                      return Center(
                        heightFactor: 1,
                        child: Wrap(
                          spacing: HlSpace.s2,
                          runSpacing: HlSpace.s2,
                          alignment: WrapAlignment.center,
                          children: [
                            TextButton(
                              style: marketControl(c),
                              onPressed: () => show(
                                marketUndoBar(
                                  c,
                                  message: Text(t.itemTickedUndo(item)),
                                  label: t.undo,
                                  onUndo: () {},
                                ),
                              ),
                              child: Text(de ? 'Abhaken' : 'Check off'),
                            ),
                            TextButton(
                              style: marketControl(c),
                              onPressed: () => show(
                                marketRejection(c, t.marketChangeFailed(item)),
                              ),
                              child: Text(de ? 'Fehler zeigen' : 'Show error'),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
