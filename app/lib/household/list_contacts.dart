import 'dart:async';

import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/member_tiles.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Refresh when the session observes a change to this account's grants.
/// No list content is read until the recipient accepts.
class const ListOffers({
  required final InHousehold session,
  final ValueChanged<bool>? onJoining,
  super.key,
}) extends StatefulWidget {
  @override
  State<ListOffers> createState() => _ListOffersState();
}

class _ListOffersState() extends State<ListOffers> {
  late final _session = context.read<SessionCubit>();
  late Future<List<ShoppingOffer>> _offers = _session.listOffers();
  var _busy = false;

  @override
  void didUpdateWidget(ListOffers oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.session != oldWidget.session) {
      _offers = _session.listOffers();
    }
  }

  Future<void> _answer(ShoppingOffer offer, {required bool accept}) async {
    if (_busy) {
      return;
    }
    if (accept) {
      widget.onJoining?.call(true);
    }
    setState(() => _busy = true);
    final ok = await tellRefusal(
      context,
      () => _session.answerOffer(offer.id, accept: accept),
    );
    if (!mounted) {
      return;
    }
    if (ok && accept && (ModalRoute.of(context)?.isCurrent ?? false)) {
      popIfCurrent<void>(context);
      return;
    }
    if (accept) {
      widget.onJoining?.call(false);
    }
    setState(() {
      _busy = false;
      _offers = _session.listOffers();
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return FutureBuilder(
      future: _offers,
      builder: (context, snapshot) {
        final market = activeMarketColors(context);
        if (market != null &&
            snapshot.hasError &&
            snapshot.connectionState == ConnectionState.done) {
          return Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
            child: MarketRetryLine(
              message: l10n.marketOffersUnavailable,
              retryKey: const ValueKey('list-offers-retry'),
              retry: () => setState(() {
                _offers = _session.listOffers();
              }),
            ),
          );
        }
        final offers = snapshot.data;
        if (offers == null || offers.isEmpty) {
          return const SizedBox.shrink();
        }
        if (market != null) {
          return Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                MarketSectionTitle(l10n.flatOffers, inset: false),
                for (final offer in offers)
                  Container(
                    key: ValueKey('list-offer-${offer.id}'),
                    margin: const EdgeInsets.only(bottom: HlSpace.s3),
                    padding: const EdgeInsets.all(HlSpace.s3),
                    decoration: BoxDecoration(
                      color: market.highlight,
                      borderRadius: marketCorners(
                        MarketTokens.round,
                        MarketTokens.tight,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: HlSpace.s2,
                      children: [
                        HlWordWrapText(
                          offer.name,
                          style: MarketType.item.copyWith(color: market.text),
                        ),
                        if (offer.inviter case final name?)
                          Text(
                            l10n.flatFrom(name),
                            style: MarketType.row.copyWith(color: market.text),
                          ),
                        Text(
                          l10n.flatJoinHint,
                          style: MarketType.detail.copyWith(color: market.text),
                        ),
                        Wrap(
                          spacing: HlSpace.s2,
                          runSpacing: HlSpace.s2,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            MarketButton(
                              key: ValueKey('list-join-${offer.id}'),
                              colors: market,
                              label: l10n.flatJoin,
                              // One raised action per page.
                              role: offers.length == 1
                                  ? MarketRole.primary
                                  : MarketRole.secondary,
                              onPressed: _busy
                                  ? null
                                  : () =>
                                        unawaited(_answer(offer, accept: true)),
                            ),
                            MarketAction(
                              key: ValueKey('list-decline-${offer.id}'),
                              label: l10n.joinRequestDecline,
                              onPressed: _busy
                                  ? null
                                  : () => unawaited(
                                      _answer(offer, accept: false),
                                    ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          );
        }
        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              HlSectionLabel(l10n.flatOffers),
              for (final offer in offers)
                Card.outlined(
                  key: ValueKey('list-offer-${offer.id}'),
                  child: Padding(
                    padding: const EdgeInsets.all(HlSpace.s3),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          offer.name,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if (offer.inviter case final name?)
                          Text(l10n.flatFrom(name)),
                        Text(l10n.flatJoinHint),
                        Wrap(
                          spacing: HlSpace.s2,
                          children: [
                            FilledButton(
                              onPressed: _busy
                                  ? null
                                  : () =>
                                        unawaited(_answer(offer, accept: true)),
                              child: Text(l10n.flatJoin),
                            ),
                            TextButton(
                              onPressed: _busy
                                  ? null
                                  : () => unawaited(
                                      _answer(offer, accept: false),
                                    ),
                              child: Text(l10n.joinRequestDecline),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

/// Suggestions are limited to existing partners who chose a display name.
/// If names collide, use a link instead of guessing who will receive access.
class const ListContacts({
  required final Household list,

  /// Build the code option with the same snapshot as the named actions.
  final Widget Function(bool hasContacts)? alternatives,
  super.key,
}) extends StatefulWidget {
  @override
  State<ListContacts> createState() => _ListContactsState();
}

class _ListContactsState() extends State<ListContacts> {
  late final _session = context.read<SessionCubit>();
  late Future<List<ShoppingContact>> _contacts = _load();
  var _busy = false;

  Future<List<ShoppingContact>> _load() =>
      _session.contacts(widget.list.listId!);

  @override
  void didUpdateWidget(ListContacts oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.list.listId != oldWidget.list.listId) {
      _contacts = _load();
    }
  }

  // The dialog lives above the switcher. It can otherwise outlive a role
  // change, a rename or removal of the list behind it.
  static bool _canInvite(Session session, Household list) =>
      session is InHousehold &&
      session.households.any(
        (h) => h.listId == list.listId && h.name == list.name && h.role.manages,
      );

  Future<void> _invite(ShoppingContact person, String name) async {
    if (_busy) {
      return;
    }
    final list = widget.list;
    final l10n = AppLocalizations.of(context);
    final offer = person.offer;
    final market = activeMarketColors(context);
    if (offer == null) {
      final yes = await showDialog<bool>(
        context: context,
        builder: (dialog) => market != null
            ? BlocListener<SessionCubit, Session>(
                bloc: _session,
                listener: (context, session) {
                  if (!_canInvite(session, list)) {
                    popIfCurrent<bool>(context, false);
                  }
                },
                child: MarketConfirm(
                  colors: market,
                  question: l10n.flatConfirmInvite(name, list.label(l10n)),
                  explanation: l10n.marketDirectInvite(name),
                  confirm: l10n.switcherInvite,
                  cancel: l10n.cancel,
                ),
              )
            : AlertDialog(
                title: Text(l10n.flatConfirmInvite(name, list.label(l10n))),
                content: SingleChildScrollView(
                  child: Text(l10n.flatWarning(list.label(l10n))),
                ),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.of(dialog).pop(false),
                    child: Text(l10n.cancel),
                  ),
                  FilledButton(
                    onPressed: () => Navigator.of(dialog).pop(true),
                    child: Text(l10n.switcherInvite),
                  ),
                ],
              ),
      );
      if (yes != true ||
          !mounted ||
          (market != null && !_canInvite(_session.state, list)) ||
          widget.list.listId != list.listId ||
          widget.list.name != list.name ||
          !widget.list.role.manages) {
        return;
      }
    }
    setState(() => _busy = true);
    await tellRefusal(
      context,
      () => offer == null
          ? _session.inviteContact(list.listId!, person.user)
          : _session.answerOffer(offer, accept: false),
    );
    if (mounted) {
      setState(() {
        _busy = false;
        _contacts = _load();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return FutureBuilder(
      key: ValueKey(widget.list.listId),
      future: _contacts,
      builder: (context, snapshot) {
        final all = snapshot.data ?? const <ShoppingContact>[];
        final names = <String, int>{};
        for (final person in all) {
          if (person.name?.trim().toLowerCase() case final name?
              when name.isNotEmpty) {
            names[name] = (names[name] ?? 0) + 1;
          }
        }
        final choices = [
          for (final p in all)
            if (p.offer != null ||
                (p.name != null && names[p.name?.trim().toLowerCase()] == 1))
              p,
        ];
        if (activeMarketColors(context) case final market?) {
          final ready =
              !_busy && snapshot.connectionState == ConnectionState.done;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (snapshot.hasError && ready)
                MarketRetryLine(
                  message: l10n.marketContactsUnavailable,
                  retryKey: const ValueKey('list-contacts-retry'),
                  retry: () => setState(() {
                    _contacts = _load();
                  }),
                ),
              if (choices.isNotEmpty)
                MarketSectionTitle(l10n.marketShopTogether, inset: false),
              for (final person in choices)
                Padding(
                  key: ValueKey('list-contact-${person.user}'),
                  padding: const EdgeInsets.symmetric(vertical: HlSpace.s1),
                  child: MarketActionLine(
                    label: Row(
                      spacing: HlSpace.s2,
                      children: [
                        if (!MarketSign.compact(context))
                          Icon(
                            person.offer == null
                                ? Icons.person_outline
                                : Icons.check_rounded,
                            color: person.offer == null
                                ? market.detail
                                : market.success,
                          ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              HlWordWrapText(
                                person.name ?? l10n.householdMemberUnnamed,
                                style: MarketType.row.copyWith(
                                  color: market.text,
                                ),
                              ),
                              if (person.offer != null)
                                Semantics(
                                  liveRegion: true,
                                  child: Text(
                                    l10n.marketInvitePending,
                                    style: MarketType.detail.copyWith(
                                      color: market.success,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    action: choices.length == 1 && person.offer == null
                        ? MarketButton(
                            key: ValueKey('list-contact-action-${person.user}'),
                            colors: market,
                            semanticsLabel: l10n.flatInvitePerson(person.name!),
                            label: l10n.switcherInvite,
                            onPressed: ready
                                ? () => unawaited(_invite(person, person.name!))
                                : null,
                          )
                        : MarketAction(
                            key: ValueKey('list-contact-action-${person.user}'),
                            semanticsLabel: person.offer == null
                                ? l10n.flatInvitePerson(
                                    person.name ?? l10n.householdMemberUnnamed,
                                  )
                                : l10n.flatCancelOffer(
                                    person.name ?? l10n.householdMemberUnnamed,
                                  ),
                            label: person.offer == null
                                ? l10n.switcherInvite
                                : l10n.inviteRevoke,
                            onPressed: ready
                                ? () => unawaited(
                                    _invite(person, person.name ?? ''),
                                  )
                                : null,
                          ),
                  ),
                ),
              if (choices.isNotEmpty) const Divider(height: HlSpace.s4),
              ?widget.alternatives?.call(choices.isNotEmpty),
            ],
          );
        }
        if (choices.isEmpty) {
          return const SizedBox.shrink();
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            HlSectionLabel(
              l10n.flatPartners,
              padding: const EdgeInsets.only(
                top: HlSpace.s4,
                bottom: HlSpace.s2,
              ),
            ),
            for (final person in choices)
              FocusRingTile(
                key: ValueKey('list-contact-${person.user}'),
                child: ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(person.name ?? l10n.flatOffers),
                  trailing: OutlinedButton(
                    onPressed: _busy
                        ? null
                        : () => unawaited(_invite(person, person.name ?? '')),
                    child: Semantics(
                      label: person.offer == null
                          ? l10n.flatInvitePerson(
                              person.name ?? l10n.householdMemberUnnamed,
                            )
                          : l10n.flatCancelOffer(
                              person.name ?? l10n.householdMemberUnnamed,
                            ),
                      excludeSemantics: true,
                      child: Text(
                        person.offer == null
                            ? l10n.switcherInvite
                            : l10n.inviteRevoke,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
