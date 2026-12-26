import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// The person who owns a private draft, across household changes.
String? sessionAccount(Session session) => switch (session) {
  InHousehold(:final userId) || NeedsHousehold(:final userId) => userId,
  SignedOut() || SessionLoading() => null,
};

/// Keep a private editor, picker or attachment on its account. The root
/// navigator can outlive the account, even with multiple popups stacked.
/// Remove only the affected route. A transient reload is not a sign-out.
WidgetBuilder accountPopup(
  BuildContext source,
  WidgetBuilder build, {
  ValueChanged<String?>? onDeparture,
}) {
  final session = source.read<SessionCubit?>();
  if (session == null) {
    return build;
  }
  final owner = sessionAccount(session.state);
  bool changed(Session state) =>
      state is! SessionLoading && sessionAccount(state) != owner;
  return (context) {
    final route = ModalRoute.of(context);
    void leave(Session state) {
      if (route != null && route.isActive) {
        onDeparture?.call(sessionAccount(state));
        route.navigator?.removeRoute(route);
      }
    }

    // The account could already differ before the first frame.
    if (changed(session.state)) {
      WidgetsBinding.instance.addPostFrameCallback((_) => leave(session.state));
      return const SizedBox.shrink();
    }
    return BlocListener<SessionCubit, Session>(
      bloc: session,
      listenWhen: (_, next) => changed(next),
      listener: (_, state) => leave(state),
      child: build(context),
    );
  };
}
