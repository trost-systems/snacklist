import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/shell/shell.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';

/// Only the route change is simulated. The bar is the one in the app.
class const MarketNavigationStudy({
  required final MarketPalette palette,
  required final bool history,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketNavigationStudy> createState() => _MarketNavigationStudyState();
}

class _MarketNavigationStudyState() extends State<MarketNavigationStudy> {
  var _selected = ShellTab.list;

  @override
  Widget build(BuildContext context) => MarketScope(
    palette: widget.palette,
    child: ColoredBox(
      color: widget.palette.of(Theme.of(context).brightness).paper,
      child: Padding(
        padding: const EdgeInsets.all(HlSpace.s4),
        child: Center(
          child: PhoneTabs(
            shown: [
              ShellTab.list,
              if (widget.history) ShellTab.history,
              ShellTab.more,
            ],
            branch: _selected.branch,
            onSelect: (tab) => setState(() => _selected = tab),
          ),
        ),
      ),
    ),
  );
}
