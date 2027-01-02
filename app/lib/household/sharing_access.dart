import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// Supplied by the shell so the sharing feature has no store dependency.
typedef SharingAccess = ({
  Future<void> Function(BuildContext) refresh,
  bool Function(BuildContext) watchPremium,
  String plansPath,
});

void openSharingPlans(BuildContext context) {
  final router = GoRouter.of(context);
  final path = context.read<SharingAccess>().plansPath;
  Navigator.of(context).pop();
  router.go(path);
}

Future<void> showSharingPremium(BuildContext context) async {
  if (ModalRoute.of(context)?.isCurrent != true) {
    return;
  }
  final t = AppLocalizations.of(context);
  final flags = context.read<Flags?>();
  if (flags == null || !flags.sharingRequiresPremium) {
    Notices.of(context)
        .showSnackBar(SnackBar(content: Text(t.genericError(t.retry))));
    return;
  }
  final colors = marketColors(context);
  final plans = await showDialog<bool>(
    context: context,
    builder: (_) => BlocBuilder<Flags, Map<String, bool>>(
      bloc: flags,
      builder: (dialog, _) {
        if (!flags.sharingRequiresPremium) {
          final route = ModalRoute.of(dialog);
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (route != null && route.isActive) {
              route.navigator?.removeRoute(route);
            }
          });
          return const SizedBox.shrink();
        }
        return MarketConfirm(
          colors: colors,
          question: t.sharePremium,
          confirm: t.firstPlans,
          confirmKey: const ValueKey('sharing-plans'),
          cancel: t.cancel,
        );
      },
    ),
  );
  if (plans == true && context.mounted && flags.sharingRequiresPremium) {
    openSharingPlans(context);
  }
}
