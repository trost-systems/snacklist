// On both emulators, offer a build that has been public for 90 full days.
// Retry simulates an operator pausing enforcement.
import 'package:family_groceries/main.dart' as app;
import 'package:family_groceries/more/store_updates.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

Future<void> main() {
  if (kReleaseMode) {
    throw StateError('The update probe is debug-only');
  }
  return app.bootstrap(
    WidgetsFlutterBinding.ensureInitialized,
    updateProbe: recoveryPolicy(),
  );
}

StoreOfferReader recoveryPolicy() {
  var paused = false;
  return (trigger) async {
    if (trigger == StoreUpdateTrigger.retry) {
      paused = true;
    }
    return storeOffer(
      installed: 1800,
      served: DateTime.utc(2027, 4, 2),
      policy: {
        'schema': 1,
        'paused': paused,
        'versions': [
          {'build': 1801, 'version': '1.0.6', 'date': '2027-01-01'},
        ],
      },
    );
  };
}
