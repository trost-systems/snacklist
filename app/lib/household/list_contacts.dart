import 'dart:async';

import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/household/member_tiles.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Refresh when the session observes a change to this account's grants.
/// No list content is read until the recipient accepts.
class const ListOffers({required final InHousehold session, super.key})
    extends StatefulWidget {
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
    setState(() => _busy = true);
    final ok = await tellRefusal(
      context,
      () => _session.answerOffer(offer.id, accept: accept),
    );
    if (!mounted) {
      return;
    }
    setState(() {
      _busy = false;
      _offers = _session.listOffers();
    });
    if (ok && accept) {
      popIfCurrent<void>(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return FutureBuilder(
      future: _offers,
      builder: (context, snapshot) {
        final offers = snapshot.data;
        if (offers == null || offers.isEmpty) {
          return const SizedBox.shrink();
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
class const ListContacts({required final Household list, super.key})
    extends StatefulWidget {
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

  Future<void> _invite(ShoppingContact person, String name) async {
    if (_busy) {
      return;
    }
    final list = widget.list;
    final l10n = AppLocalizations.of(context);
    final offer = person.offer;
    if (offer == null) {
      final yes = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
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
      if (yes != true || !mounted || widget.list.listId != list.listId) {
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
      future: _contacts,
      builder: (context, snapshot) {
        final all = snapshot.data ?? const <ShoppingContact>[];
        final names = <String, int>{};
        for (final person in all) {
          if (person.name?.trim().toLowerCase() case final name?) {
            names[name] = (names[name] ?? 0) + 1;
          }
        }
        final choices = [
          for (final p in all)
            if (p.offer != null ||
                (p.name != null && names[p.name?.trim().toLowerCase()] == 1))
              p,
        ];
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
