// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class AppLocalizationsDe extends AppLocalizations {
  AppLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get appTitle => 'Snacklist';

  @override
  String get suggestionsTitle => 'Vorschläge';

  @override
  String get suggestionsExisting => 'Schon auf der Liste';

  @override
  String get suggestionsSeparate => 'Separat hinzufügen';

  @override
  String get suggestionsClose => 'Vorschläge schließen';

  @override
  String get addFieldHint => 'Was brauchst du?';

  @override
  String get addButton => 'Hinzufügen';

  @override
  String get emptyList => 'Die Liste ist leer. Tippe unten ein, was fehlt.';

  @override
  String get sortingItem => 'Wird einsortiert …';

  @override
  String get recentlyUsed => 'Zuletzt verwendet';

  @override
  String get readd => 'Wieder auf die Liste';

  @override
  String itemDeleted(String name) {
    return '$name gelöscht';
  }

  @override
  String itemTicked(String name) {
    return '$name abgehakt';
  }

  @override
  String itemTickedUndo(String name) {
    return 'Abgehakt: $name';
  }

  @override
  String itemAdded(String name) {
    return '$name hinzugefügt';
  }

  @override
  String itemReadded(String name) {
    return '$name wieder auf der Liste';
  }

  @override
  String editSaidChanged(String changes) {
    return '$changes geändert';
  }

  @override
  String editSaidRemoved(String fields) {
    return '$fields entfernt';
  }

  @override
  String editSaidAnd(String first, String last) {
    return '$first und $last';
  }

  @override
  String editSaidSet(String field, String value) {
    String _temp0 = intl.Intl.selectLogic(field, {
      'name': 'Name',
      'brand': 'Marke',
      'quantity': 'Menge',
      'details': 'Eigenschaften',
      'store': 'Laden',
      'category': 'Kategorie',
      'other': '$field',
    });
    return '$_temp0 auf $value';
  }

  @override
  String editSaidField(String field) {
    String _temp0 = intl.Intl.selectLogic(field, {
      'brand': 'Marke',
      'quantity': 'Menge',
      'details': 'Eigenschaften',
      'store': 'Laden',
      'category': 'Kategorie',
      'other': '$field',
    });
    return '$_temp0';
  }

  @override
  String get editSaidPlaceFirst => 'Nach vorne gesetzt';

  @override
  String editSaidPlaceNextTo(String name) {
    return 'Neben $name gesetzt';
  }

  @override
  String editSaidList(String list) {
    return 'Auf die Liste $list verschoben';
  }

  @override
  String listTabArrived(int count, String list, String household) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Auf Liste $list im Haushalt $household, $count offen',
      one: 'Auf Liste $list im Haushalt $household, 1 offen',
      zero: 'Auf Liste $list im Haushalt $household, nichts offen',
    );
    return '$_temp0';
  }

  @override
  String alreadyOnList(String name) {
    return '$name steht schon auf der Liste';
  }

  @override
  String get dedupeMerge => 'Zusammenführen';

  @override
  String dedupeMerged(String item) {
    return 'Zusammengeführt: $item';
  }

  @override
  String mergeRefused(String name) {
    return '$name konnte nicht zusammengeführt werden';
  }

  @override
  String get dictationStart => 'Diktieren';

  @override
  String get dictationStop => 'Diktat beenden';

  @override
  String get dictationCancel => 'Diktat abbrechen';

  @override
  String get dictationSend => 'Gesprochenes hinzufügen';

  @override
  String get dictationListening => 'Ich höre zu …';

  @override
  String get dictationUnavailable =>
      'Spracheingabe ist nicht verfügbar. Erlaube Mikrofon und Spracherkennung in den Einstellungen.';

  @override
  String get dictationNoOfflineSpeech =>
      'Diktieren braucht die deutsche Offline-Spracherkennung. Lade sie in den Systemeinstellungen herunter oder tippe den Eintrag ein.';

  @override
  String get dictationOfflineSpeechDownloading =>
      'Snacklist hat Android gebeten, die deutsche Offline-Spracherkennung herunterzuladen. Versuch es noch einmal, sobald sie installiert ist, oder tippe den Eintrag ein.';

  @override
  String get dictationNothingHeard => 'Ich habe nichts gehört.';

  @override
  String get dictationNothingUnderstood =>
      'Ich habe nichts verstanden, was auf die Liste soll.';

  @override
  String get dictationSplitFailed =>
      'Keine Verbindung. Der Text steht im Feld; prüfe ihn und tippe auf der Tastatur auf Senden.';

  @override
  String dictationAdded(String items) {
    return 'Hinzugefügt: $items.';
  }

  @override
  String dictationAlreadyOnList(String items) {
    return 'Schon auf der Liste: $items.';
  }

  @override
  String get dictationTooMany =>
      'Mehr als dreißig auf einmal gehen nicht; sag den Rest bitte noch einmal.';

  @override
  String get undo => 'Rückgängig';

  @override
  String get editSheet => 'Bearbeiten';

  @override
  String get fieldName => 'Bezeichnung';

  @override
  String get editNameRequired => 'Bezeichnung fehlt';

  @override
  String get fieldBrand => 'Marke';

  @override
  String get brandNone => 'ohne Marke';

  @override
  String get itemQuantity => 'Menge';

  @override
  String get quantityMinus => 'Eins weniger';

  @override
  String get quantityPlus => 'Eins mehr';

  @override
  String get fieldProperties => 'Eigenschaften';

  @override
  String get propertiesExample => 'z. B. Bio, 1 l';

  @override
  String get noStore => 'Ohne Laden';

  @override
  String chipStore(String name) {
    return 'Laden: $name';
  }

  @override
  String chipCategory(String name) {
    return 'Kategorie: $name';
  }

  @override
  String get categoryAuto => 'Kategorie: automatisch';

  @override
  String get save => 'Speichern';

  @override
  String get cancel => 'Abbrechen';

  @override
  String get delete => 'Löschen';

  @override
  String get syncOffline => 'Offline';

  @override
  String get syncOfflineLine =>
      'Änderungen werden synchronisiert, sobald du wieder online bist.';

  @override
  String get marketOfflineHint =>
      'Sobald du online bist, gleichen wir die Liste ab.';

  @override
  String get marketSyncPaused => 'Sync pausiert';

  @override
  String get marketSyncPending => 'Auf diesem Gerät gespeichert.';

  @override
  String get marketSyncLater => 'Wir versuchen es weiter.';

  @override
  String get marketSyncShort => 'Sync folgt.';

  @override
  String get marketSavedShort => 'Lokal gespeichert.';

  @override
  String get marketRetry => 'Nochmal';

  @override
  String marketChangeFailed(String name) {
    return 'Änderung an „$name“ nicht gespeichert.';
  }

  @override
  String get syncOfflineLabel =>
      'Offline: Änderungen werden synchronisiert, sobald du wieder online bist.';

  @override
  String get syncFailing => 'Sync gestört';

  @override
  String get syncFailingWord => 'Gestört';

  @override
  String get syncFailingLine =>
      'Deine Änderungen sind auf dem Gerät gespeichert.';

  @override
  String get syncFailingLabel =>
      'Sync gestört: Deine Änderungen sind auf dem Gerät gespeichert.';

  @override
  String get syncRetrying => 'Wird erneut versucht';

  @override
  String get syncDetails => 'Details anzeigen';

  @override
  String get syncSynced => 'Synchronisiert';

  @override
  String get syncStillFailing => 'Immer noch gestört';

  @override
  String syncFailed(String name) {
    return 'Änderung abgelehnt: $name';
  }

  @override
  String get inviteMember => 'Leute einladen';

  @override
  String get inviteScreenTitle => 'Gemeinsam einkaufen';

  @override
  String get signOut => 'Abmelden';

  @override
  String get inviteTitle => 'Mitglied einladen';

  @override
  String get inviteBody =>
      'Gib diesen Code in der App ein oder teile den Link. Die Einladung gilt 7 Tage und für eine Person.';

  @override
  String get inviteCodeLabel => 'Code';

  @override
  String get inviteLinkLabel => 'Link';

  @override
  String get copy => 'Kopieren';

  @override
  String get copied => 'Kopiert';

  @override
  String get copyFailed => 'Kopieren fehlgeschlagen. Versuch es erneut.';

  @override
  String get close => 'Schließen';

  @override
  String get signInTitle => 'Anmelden';

  @override
  String get email => 'E-Mail';

  @override
  String get password => 'Passwort';

  @override
  String get signIn => 'Anmelden';

  @override
  String get signUp => 'Registrieren';

  @override
  String get sendMagicLink => 'Anmeldelink per E-Mail senden';

  @override
  String get magicLinkSent =>
      'Wir haben dir einen Anmeldelink geschickt. Öffne ihn auf diesem Gerät.';

  @override
  String get signUpCheckEmail =>
      'Bitte bestätige deine E-Mail-Adresse über den Link, den wir dir geschickt haben.';

  @override
  String get invalidEmail => 'Bitte eine gültige E-Mail-Adresse eingeben';

  @override
  String get passwordTooShort => 'Mindestens 6 Zeichen';

  @override
  String authFailed(String message) {
    return 'Anmeldung fehlgeschlagen: $message';
  }

  @override
  String get signInWithGoogle => 'Mit Google anmelden';

  @override
  String get signInWithApple => 'Mit Apple anmelden';

  @override
  String get signInCanceled => 'Anmeldung abgebrochen';

  @override
  String get continueWithEmail => 'Weiter mit E-Mail';

  @override
  String get orWithEmail => 'oder mit E-Mail';

  @override
  String get onboardingTitle => 'Willkommen bei Snacklist';

  @override
  String get onboardingBody =>
      'Snacklist teilt eine Einkaufsliste mit allen in deinem Haushalt. Erstelle einen neuen Haushalt oder nimm eine Einladung an.';

  @override
  String get householdName => 'Name des Haushalts';

  @override
  String get householdNameDefault => 'Unser Haushalt';

  @override
  String get householdNameHintFurther => 'z. B. Eltern, WG, Verein';

  @override
  String get createHousehold => 'Haushalt erstellen';

  @override
  String get inviteCode => 'Einladungscode';

  @override
  String get joinHousehold => 'Haushalt beitreten';

  @override
  String get joinTitle => 'Haushalt beitreten';

  @override
  String get invalidInvite => 'Dieser Code ist ungültig oder abgelaufen.';

  @override
  String genericError(String message) {
    return 'Etwas ist schiefgelaufen: $message';
  }

  @override
  String get loading => 'Lädt …';

  @override
  String get consentTitle => 'Zugriff erlauben?';

  @override
  String consentSignedInAs(String email) {
    return 'Angemeldet als $email';
  }

  @override
  String consentHousehold(String name) {
    return 'Haushalt: $name';
  }

  @override
  String consentWants(String client) {
    return '$client möchte:';
  }

  @override
  String consentListAccess(String client, String listsStores) {
    String _temp0 = intl.Intl.selectLogic(listsStores, {
      'on': ', Listen und Läden anlegen und umbenennen und die Reihenfolge in einem Laden festlegen',
      'other': '',
    });
    return 'Einträge deiner Einkaufsliste lesen. Kann auch Einträge hinzufügen, ändern, abhaken und löschen$_temp0. $client und sein Anbieter erhalten dabei die Inhalte eurer Liste.';
  }

  @override
  String get scopeOpenid => 'Deine Anmeldung bestätigen';

  @override
  String get scopeEmail => 'Deine E-Mail-Adresse';

  @override
  String get scopeProfile => 'Dein Name und Profil';

  @override
  String get scopePhone => 'Deine Telefonnummer';

  @override
  String get scopeOfflineAccess => 'Dauerhaft angemeldet bleiben';

  @override
  String get consentAllow => 'Erlauben';

  @override
  String get consentDeny => 'Ablehnen';

  @override
  String get consentConnectedTitle => 'Verbunden';

  @override
  String get consentDeclinedTitle => 'Nicht verbunden';

  @override
  String consentDone(String client) {
    return 'Fertig, du kannst zu $client zurückkehren.';
  }

  @override
  String get consentDoneNoClient =>
      'Fertig, du kannst zu deiner App zurückkehren.';

  @override
  String consentDeclined(String client) {
    return 'Abgelehnt, du kannst zu $client zurückkehren.';
  }

  @override
  String get consentInvalid =>
      'Diese Anfrage ist ungültig oder abgelaufen. Starte die Verbindung in deiner App neu.';

  @override
  String get consentErrorTitle => 'Verbindung abgelaufen';

  @override
  String get consentBackToList => 'Zurück zur Liste';

  @override
  String get accessTitle => 'Integrationen & Zugänge';

  @override
  String get mcpServer => 'MCP-Server';

  @override
  String get noTokens => 'Kein aktiver Zugriffsschlüssel.';

  @override
  String tokenHint(String hint) {
    return '…$hint';
  }

  @override
  String createdOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Erstellt am $dateString';
  }

  @override
  String lastUsedOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Zuletzt benutzt $dateString';
  }

  @override
  String get neverUsed => 'Noch nie benutzt';

  @override
  String get createToken => 'Zugriffsschlüssel erstellen';

  @override
  String get create => 'Erstellen';

  @override
  String get tokenName => 'Name';

  @override
  String get tokenNameHint => 'z. B. Claude oder Kurzbefehle';

  @override
  String get tokenCreated => 'Zugriffsschlüssel erstellt';

  @override
  String get tokenShownOnce =>
      'Kopiere den Zugriffsschlüssel jetzt. Er wird nicht noch einmal angezeigt.';

  @override
  String get done => 'Fertig';

  @override
  String revokeToken(String name) {
    return '$name widerrufen';
  }

  @override
  String get revokeTokenTitle => 'Zugriffsschlüssel widerrufen?';

  @override
  String get revokeTokenBody =>
      'Apps, die ihn benutzen, verlieren sofort den Zugriff.';

  @override
  String get revoke => 'Widerrufen';

  @override
  String get tooManyTokens => 'Höchstens 20 aktive Zugriffsschlüssel.';

  @override
  String get connectedApps => 'Verbundene Apps';

  @override
  String get noConnectedApps => 'Noch keine App verbunden.';

  @override
  String get siriHeader => 'Siri';

  @override
  String get siriThisIphone => 'Siri (dieses iPhone)';

  @override
  String get siriOtherIphone => 'Siri (anderes iPhone)';

  @override
  String get siriSayHint =>
      'Sag zum Beispiel: „Hey Siri, Snacklist, füge etwas hinzu“.';

  @override
  String get siriShowPhrases => 'Siri-Sätze anzeigen';

  @override
  String siriOldShortcutHint(String name) {
    return 'Den alten Kurzbefehl brauchst du nicht mehr. Seinen Zugriffsschlüssel „$name“ kannst du löschen.';
  }

  @override
  String get siriPhrasesTitle => 'Siri-Sätze';

  @override
  String get siriPhrasesEnglish => 'Auf Englisch';

  @override
  String get siriPhrasesGerman => 'Auf Deutsch';

  @override
  String siriPhrase(String phrase) {
    return '„$phrase“';
  }

  @override
  String get revokeSiriTitle => 'Siri-Zugang widerrufen?';

  @override
  String get revokeSiriBody =>
      'Siri kann auf dem iPhone dann nichts mehr hinzufügen. Beim nächsten Start von Snacklist dort wird Siri neu eingerichtet.';

  @override
  String connectedOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Verbunden am $dateString';
  }

  @override
  String get disconnect => 'Trennen';

  @override
  String disconnectApp(String name) {
    return '$name trennen';
  }

  @override
  String disconnectTitle(String name) {
    return '$name trennen?';
  }

  @override
  String get disconnectBody =>
      'Die App verliert sofort den Zugriff auf deine Liste.';

  @override
  String get categoriesHint =>
      'In dieser Reihenfolge stehen die Kategorien unter „Ohne Laden“ und bei Läden ohne eigene Reihenfolge. Tippe auf eine Kategorie, um sie umzubenennen.';

  @override
  String get categoryName => 'Name';

  @override
  String get renameCategory => 'Kategorie umbenennen';

  @override
  String get addCategory => 'Kategorie hinzufügen';

  @override
  String deleteCategory(String name) {
    return '$name löschen';
  }

  @override
  String get moveItemsTo => 'Artikel verschieben nach';

  @override
  String dragCategory(String name) {
    return '$name verschieben';
  }

  @override
  String categoryPosition(int position, int count) {
    return '$position von $count';
  }

  @override
  String categoryNameTaken(String name) {
    return 'Eine Kategorie „$name“ gibt es schon.';
  }

  @override
  String get catalogSaveFailed =>
      'Die Änderung konnte nicht gespeichert werden.';

  @override
  String get tooManyLists => 'Hier passen höchstens 50 Listen rein.';

  @override
  String get storeLayoutHint =>
      'Ordne die Kategorien so, wie du durch den Laden gehst. Tippe auf eine Kategorie, um sie umzubenennen.';

  @override
  String newItemsFrom(int count, String name) {
    return '$count neu von $name';
  }

  @override
  String newItems(int count) {
    return '$count neu';
  }

  @override
  String get newItem => 'Neu';

  @override
  String storeSectionLabel(String store, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel',
      one: '1 Artikel',
    );
    return '$store, $_temp0';
  }

  @override
  String itemsWord(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Artikel',
      one: 'Artikel',
    );
    return '$_temp0';
  }

  @override
  String get expandSection => 'Aufklappen';

  @override
  String get collapseSection => 'Zuklappen';

  @override
  String get listHint => 'Kästchen zum Abhaken · Name zum Bearbeiten';

  @override
  String get reorderNeedsConnection =>
      'Die Reihenfolge lässt sich nur mit Verbindung ändern.';

  @override
  String suggestion(String label) {
    return 'Vorschlag: $label';
  }

  @override
  String get dueSuggestions => 'Brauchen wir wieder?';

  @override
  String get account => 'Konto';

  @override
  String get accountExport => 'Meine Daten exportieren';

  @override
  String get accountExportBody => 'Alles, was über dich gespeichert ist';

  @override
  String get accountDelete => 'Konto löschen';

  @override
  String get accountDeleteTitle => 'Konto löschen?';

  @override
  String get accountDeleteWhat =>
      'Dein Konto, dein Profil, deine Zugriffsschlüssel und deine verbundenen Apps werden endgültig gelöscht. Das lässt sich nicht rückgängig machen.';

  @override
  String accountDeleteKept(String household, String names) {
    return 'Der Haushalt „$household“ bleibt für $names mit der ganzen Liste erhalten. Deine Einträge bleiben dort, aber ohne deinen Namen.';
  }

  @override
  String accountDeleteKeptUnnamed(String household) {
    return 'Der Haushalt „$household“ bleibt für die anderen Mitglieder mit der ganzen Liste erhalten. Deine Einträge bleiben dort, aber ohne deinen Namen.';
  }

  @override
  String namesAnd(String first, String last) {
    return '$first und $last';
  }

  @override
  String accountDeleteDeleted(String household) {
    return 'Du bist das letzte Mitglied. Deshalb wird der Haushalt „$household“ mit Liste, Verlauf, Kategorien und Läden gelöscht.';
  }

  @override
  String get accountDeleteNone =>
      'Du bist in keinem Haushalt, geteilte Daten gibt es nicht.';

  @override
  String get accountDeleteNoneList =>
      'Du bist auf keiner Liste, geteilte Daten gibt es nicht.';

  @override
  String get accountDeleteExportHint =>
      'Mit „Meine Daten exportieren“ unter Konto kannst du vorher eine Kopie sichern.';

  @override
  String get accountDeletePremium =>
      'Du hast Snacklist Premium. Es gehört zu deinem Konto und endet, wenn du es löschst. Hast du ein Jahresabo, rechnen Apple bzw. Google weiter ab: Kündige es vorher im App Store oder bei Google Play.';

  @override
  String accountDeleteArchived(int count, String names) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other:
          'Deine archivierten Haushalte $names werden mit deinem Konto gelöscht.',
      one: 'Dein archivierter Haushalt $names wird mit deinem Konto gelöscht.',
    );
    return '$_temp0';
  }

  @override
  String quotedName(String name) {
    return '„$name“';
  }

  @override
  String get accountDeletePremiumAck =>
      'Ich weiß: Premium endet. Ich bekomme mein Geld nicht von selbst zurück.';

  @override
  String get accountDeleteConfirmLabel => 'Zum Bestätigen LÖSCHEN eingeben';

  @override
  String get accountDeleteConfirm => 'Endgültig löschen';

  @override
  String get accountDeleteOffline =>
      'Keine Internetverbindung. Dein Konto wurde nicht gelöscht. Versuche es erneut, sobald du online bist.';

  @override
  String accountDeleteFailed(String code) {
    return 'Löschen fehlgeschlagen ($code). Dein Konto wurde nicht gelöscht.';
  }

  @override
  String get accountDeleteCanceled =>
      'Abgebrochen. Dein Konto wurde nicht gelöscht.';

  @override
  String get accountFateOffline =>
      'Keine Internetverbindung. Was mit deinem Haushalt passiert, konnte nicht geladen werden.';

  @override
  String accountFateFailed(String code) {
    return 'Was mit deinem Haushalt passiert, konnte nicht geladen werden ($code).';
  }

  @override
  String get accountDeletedNotice => 'Dein Konto wurde gelöscht.';

  @override
  String get accountDeletedApple =>
      'Falls du dich mit Apple angemeldet hattest: Entferne „Snacklist“ auf deinem iPhone unter Einstellungen › [dein Name] › Anmelden & Sicherheit › Mit Apple anmelden.';

  @override
  String get exportDone => 'Daten exportiert';

  @override
  String exportDoneAt(String path) {
    return 'Daten exportiert: $path';
  }

  @override
  String get exportOffline =>
      'Keine Internetverbindung. Deine Daten wurden nicht exportiert.';

  @override
  String exportFailed(String code) {
    return 'Export fehlgeschlagen ($code).';
  }

  @override
  String get tabList => 'Liste';

  @override
  String get tabMore => 'Mehr';

  @override
  String get addSheetHint =>
      'Antippen fügt hinzu · ↵ nimmt den ersten Vorschlag';

  @override
  String get storeAuto => 'Laden: automatisch';

  @override
  String get chipStoreShort => 'Laden';

  @override
  String get chipCategoryShort => 'Kategorie';

  @override
  String storeAutoValue(String name) {
    return 'Laden: automatisch, $name';
  }

  @override
  String categoryAutoValue(String name) {
    return 'Kategorie: automatisch, $name';
  }

  @override
  String get typeToSuggest => 'Tippe, um Vorschläge zu sehen';

  @override
  String get suggestionTyped => 'Wie getippt';

  @override
  String get suggestionHistory => 'Schon mal gekauft';

  @override
  String get suggestionPack => 'Andere Packung';

  @override
  String get suggestionVariant => 'Andere Sorte';

  @override
  String get suggestionSize => 'Andere Größe';

  @override
  String get suggestionBrand => 'Andere Marke';

  @override
  String get suggestionCatalog => 'Aus dem Katalog';

  @override
  String get suggestionDue => 'Wieder fällig';

  @override
  String get suggestionRecent => 'Zuletzt verwendet';

  @override
  String addedTo(String name, String store) {
    return 'Hinzugefügt: $name → $store';
  }

  @override
  String addedItem(String name) {
    return 'Hinzugefügt: $name';
  }

  @override
  String get clearInput => 'Eingabe leeren';

  @override
  String listItemCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel',
      one: '1 Artikel',
    );
    return '$_temp0';
  }

  @override
  String get household => 'Haushalt';

  @override
  String get marketAppTitle => 'Laden-App';

  @override
  String get marketAppsTitle => 'Laden-Apps';

  @override
  String get marketAppBenefit =>
      'An der Kasse öffnest du die App direkt aus deiner Liste.';

  @override
  String marketAppChoose(String store) {
    return 'Welche App möchtest du für „$store“ direkt aus der Liste öffnen?';
  }

  @override
  String get marketAppFind => 'Laden-App suchen';

  @override
  String marketAppConnect(String app) {
    return '$app zuordnen';
  }

  @override
  String get marketAppSelect =>
      'Welche Apps möchtest du direkt aus der Liste öffnen? Das kannst du unter „Läden“ ändern.';

  @override
  String get marketAppsConnect => 'Apps zuordnen';

  @override
  String get marketAppLater => 'Das geht auch später unter „Läden“.';

  @override
  String get marketAppNext => 'Weiter';

  @override
  String get marketAppSkip => 'Jetzt überspringen';

  @override
  String marketPhotoOpen(String item) {
    return 'Foto von $item ansehen';
  }

  @override
  String get marketPhotoHint =>
      'Mit zwei Fingern zoomen. Zum Verschieben ziehen. In Originalgröße zum Schließen nach unten wischen.';

  @override
  String get marketPhotoError => 'Foto nicht verfügbar';

  @override
  String get marketStoreHint => 'Tippe auf eine Zahl oder zieh sie.';

  @override
  String get marketStoreFirst => 'Erster Stopp';

  @override
  String marketStoreAfter(String name) {
    return 'Nach $name';
  }

  @override
  String marketStorePosition(int position, int total) {
    return 'Stopp $position von $total';
  }

  @override
  String get marketStoreOrder => 'Wohin zuerst?';

  @override
  String get marketStoreShared =>
      'Alle auf dieser Liste sehen dieselbe Reihenfolge.';

  @override
  String get marketStoreChanged =>
      'Die Liste hat sich geändert. Prüfe die Läden und versuche es erneut.';

  @override
  String get marketStoreIntro =>
      'Füge einen Laden hinzu, um deine Einkäufe nach Läden zu gruppieren.';

  @override
  String get marketStoreRename => 'Laden umbenennen';

  @override
  String get marketStoreRemove => 'Laden löschen';

  @override
  String get marketStoreAssign =>
      'Tippe auf einen Artikel in deiner Liste, um den Laden auszuwählen.';

  @override
  String marketStoreDeleteBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count offene Artikel bleiben unter „Ohne Laden“ auf der Liste.',
      one: 'Der Artikel bleibt unter „Ohne Laden“ auf der Liste.',
      zero: 'Keine offenen Artikel werden verschoben.',
    );
    return '$_temp0 Der Laufweg im Laden geht verloren.';
  }

  @override
  String get storesTitle => 'Läden';

  @override
  String get listEdit => 'Anpassen';

  @override
  String get noStoreRowHint => 'Kategorien für Artikel ohne Laden';

  @override
  String get storeAdd => 'Laden hinzufügen';

  @override
  String get deleteCategoryEverywhere => 'Sie verschwindet aus allen Läden.';

  @override
  String get storesHint =>
      'Ziehe die Läden in die Reihenfolge, in der sie auf der Liste stehen. Tippe auf einen Laden, um ihn umzubenennen und seine Kategorien zu ordnen.';

  @override
  String dragStore(String store) {
    return '$store verschieben';
  }

  @override
  String get storeNew => 'Neuer Laden';

  @override
  String get storeNewLabel => 'Neuen Laden anlegen';

  @override
  String get storeNameHint => 'Name des Ladens';

  @override
  String get storeCreateConfirm => 'Laden anlegen';

  @override
  String storeAddedAndSelected(String store) {
    return '$store angelegt und ausgewählt';
  }

  @override
  String storeAdded(String store) {
    return '$store angelegt';
  }

  @override
  String get storeSearch => 'Läden durchsuchen';

  @override
  String storeRename(String store) {
    return '$store umbenennen';
  }

  @override
  String storeDelete(String store) {
    return '$store löschen';
  }

  @override
  String storeDeleteTitle(String store) {
    return '$store löschen?';
  }

  @override
  String storeNameTaken(String name) {
    return 'Einen Laden „$name“ gibt es schon.';
  }

  @override
  String get storesNeedConnection =>
      'Läden lassen sich nur mit Verbindung anlegen, umbenennen oder löschen.';

  @override
  String get storesEmpty => 'Noch keine Läden.';

  @override
  String storeDeleteBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count offene Artikel kommen zu „Ohne Laden“.',
      one: '1 offener Artikel kommt zu „Ohne Laden“.',
      zero: 'In diesem Laden sind keine offenen Artikel.',
    );
    return '$_temp0 Sein Laufweg geht mit.';
  }

  @override
  String get settingsTitle => 'Einstellungen';

  @override
  String get appearance => 'Darstellung';

  @override
  String get marketTheme => 'Listenfarbe';

  @override
  String get marketThemeHint =>
      'Nur auf diesem Gerät. Andere sehen ihre eigene Farbe.';

  @override
  String get marketThemeError =>
      'Listenfarbe konnte nicht gespeichert werden. Versuche es erneut.';

  @override
  String get marketPickle => 'Pickle';

  @override
  String get marketBerry => 'Berry';

  @override
  String get marketLemon => 'Lemon';

  @override
  String get marketTomato => 'Tomato';

  @override
  String get themeSystem => 'System';

  @override
  String get themeLight => 'Hell';

  @override
  String get themeDark => 'Dunkel';

  @override
  String get language => 'Sprache';

  @override
  String get languageSystem => 'Wie Gerät';

  @override
  String languageSystemNow(String language) {
    return 'Gerade $language';
  }

  @override
  String languageSystemPicked(String language) {
    return 'Wie Gerät ($language)';
  }

  @override
  String get imprint => 'Impressum';

  @override
  String get privacy => 'Datenschutz';

  @override
  String get licenses => 'Lizenzen';

  @override
  String get privacyPolicy => 'Datenschutzerklärung';

  @override
  String get updatePatchTitle => 'Update bereit';

  @override
  String get updatePatchBody =>
      'Snacklist hat Verbesserungen geladen. Starte die App neu, um sie zu nutzen.';

  @override
  String get updatePatchAction => 'Neu starten';

  @override
  String get updateStoreTitle => 'Neue Version da';

  @override
  String updateStoreBody(String version) {
    return 'Version $version ist im Store. Aktualisiere, um alles Neue zu bekommen.';
  }

  @override
  String get updateStoreAction => 'Aktualisieren';

  @override
  String get updateRequiredTitle => 'Bitte aktualisiere Snacklist';

  @override
  String get updateRequiredBody =>
      'Diese Version wird nicht mehr unterstützt. Hol dir das Update im Store, um deine Listen weiter zu nutzen.';

  @override
  String get updateLater => 'Später';

  @override
  String appVersion(String version) {
    return 'Version $version';
  }

  @override
  String get categoryProduce => 'Obst & Gemüse';

  @override
  String get categoryBakery => 'Brot & Backwaren';

  @override
  String get categoryChilled => 'Kühlregal';

  @override
  String get categoryMeat => 'Fleisch/Wurst/Fisch';

  @override
  String get categoryPantry => 'Vorrat & Konserven';

  @override
  String get categorySweets => 'Süßes & Snacks';

  @override
  String get categoryDrinks => 'Getränke';

  @override
  String get categoryFrozen => 'Tiefkühl';

  @override
  String get categoryHousehold => 'Haushalt';

  @override
  String get categoryDrugstore => '👶 Drogerie';

  @override
  String get categoryPaint => 'Farben & Lacke';

  @override
  String get categoryPlumbing => 'Sanitär';

  @override
  String get categoryElectrical => 'Elektro & Leuchtmittel';

  @override
  String get categoryTools => 'Werkzeug';

  @override
  String get categoryFasteners => 'Schrauben & Befestigung';

  @override
  String get categoryBuilding => 'Holz & Baustoffe';

  @override
  String get categoryGarden => 'Garten & Pflanzen';

  @override
  String get categoryOther => 'Sonstiges';

  @override
  String get analyticsConsentTitle => 'Darf Snacklist Nutzungsdaten erfassen?';

  @override
  String get analyticsConsentBody =>
      'Snacklist (Anbieter: Peter Trost) möchte verstehen, welche Funktionen genutzt werden, Fehler finden, messen, ob sich Snacklist trägt, und neue Funktionen schrittweise freischalten. Dafür speichert Snacklist eine zufällige Kennung auf diesem Gerät und sendet damit pseudonyme Nutzungsdaten (etwa zu Einträgen, Haushalten und der Einrichtung, welche Tipps du siehst und wie du Siri, verbundene Apps und KI-Assistenten über MCP und API-Schlüssel nutzt), Fehlerberichte, die Kennung deines Haushalts und technische Angaben zu Gerät oder Browser an unseren Dienstleister PostHog (Server in der EU). Nach der Anmeldung verwendet Snacklist zusätzlich die Kennung deines Kontos (dieselbe wie beim Kauf, keine E-Mail-Adresse) als Kennung bei PostHog, damit ein Kauf demselben Konto zugeordnet wird. Listeninhalte, Namen und E-Mail-Adressen werden nie gesendet. Du kannst jederzeit unter Mehr → Nutzungsdaten widerrufen. Mehr in der';

  @override
  String get analyticsConsentPrivacyLink => 'Datenschutzerklärung';

  @override
  String get analyticsAccept => 'Erlauben';

  @override
  String get analyticsDecline => 'Nicht erlauben';

  @override
  String get analyticsSection => 'Nutzungsdaten';

  @override
  String get analyticsToggle => 'Nutzungsdaten und Fehlerberichte senden';

  @override
  String get analyticsToggleHint =>
      'Gilt für dieses Gerät. Ausschalten löscht die Kennung auf diesem Gerät.';

  @override
  String copyInstallId(String id) {
    return 'Installations-ID kopieren: $id';
  }

  @override
  String get sendTestError => 'Testfehler senden';

  @override
  String get feedbackRow => 'Feedback senden';

  @override
  String get rateApp => 'Snacklist bewerten';

  @override
  String get helpRow => 'Hilfe & Kontakt';

  @override
  String get feedbackMessage => 'Deine Nachricht';

  @override
  String get feedbackMessageHint => 'Was ist dir aufgefallen?';

  @override
  String get feedbackCategoryBug => 'Bug';

  @override
  String get feedbackCategoryIdea => 'Idee';

  @override
  String get feedbackCategoryOther => 'Sonstiges';

  @override
  String get feedbackCategories => 'Art (optional)';

  @override
  String get feedbackContact => 'Snacklist Support darf mich dazu kontaktieren';

  @override
  String get feedbackAttachedTitle => 'Wird mitgeschickt:';

  @override
  String get feedbackSend => 'Senden';

  @override
  String get feedbackRetry => 'Erneut senden';

  @override
  String get feedbackSending => 'Wird gesendet …';

  @override
  String get feedbackThanks => 'Danke!';

  @override
  String get feedbackFailed =>
      'Nicht gesendet. Prüfe die Verbindung und versuch es noch einmal.';

  @override
  String get feedbackScreenshotRefused =>
      'Das Bildschirmfoto wurde nicht angenommen. Schalte es aus, dann geht deine Nachricht ohne Bild.';

  @override
  String feedbackTooLong(int max) {
    return 'Höchstens $max Zeichen';
  }

  @override
  String feedbackCounter(int count, int max) {
    return '$count / $max';
  }

  @override
  String get feedbackClose => 'Schließen';

  @override
  String get feedbackAttachedBasics => 'App-Version, Gerät und Sprache.';

  @override
  String get feedbackScreenName => 'Bildschirmname';

  @override
  String get feedbackScreenshot => 'Bildschirmfoto';

  @override
  String get feedbackScreenshotNote =>
      'Zeigt alles, was auf dem Bildschirm war, auch Einträge und Namen aus deinem Haushalt. Verdecke vorher, was wir nicht sehen sollen.';

  @override
  String get feedbackScreenshotNoteList =>
      'Zeigt alles, was auf dem Bildschirm war, auch Einträge und Namen von deiner Liste. Verdecke vorher, was wir nicht sehen sollen.';

  @override
  String get feedbackReviewScreenshot => 'Bild prüfen';

  @override
  String get feedbackScreenshotExcluded => 'Das Bild wird nicht gesendet.';

  @override
  String get feedbackScreenshotOpenFailed =>
      'Das Bildschirmfoto ließ sich nicht öffnen. Dein Anhang bleibt unverändert.';

  @override
  String get feedbackCoverGesture =>
      'Zieh über alles, was du verdecken möchtest.';

  @override
  String get marketSupportAction => 'Support schreiben';

  @override
  String get marketSupportTeam => 'Snacklist Support';

  @override
  String get marketSupportRead => 'Vom Support gelesen';

  @override
  String get marketSupportVote => 'Mitstimmen';

  @override
  String get marketSupportVoted => 'Abgestimmt';

  @override
  String get marketReportClear => 'Suche leeren';

  @override
  String get marketScreenName => 'Name der Ansicht';

  @override
  String get feedbackScreenshotPreview => 'Vorschau des Bildschirmfotos';

  @override
  String get feedbackAddScreenshot => 'Bildschirmfoto hinzufügen';

  @override
  String get feedbackShakeTitle => 'Problem mit diesem Bildschirm melden?';

  @override
  String get feedbackShakeWithScreenshot => 'Mit Bildschirmfoto';

  @override
  String get feedbackShakeWithout => 'Ohne Bildschirmfoto';

  @override
  String get feedbackShakeOffHint =>
      'Schütteln ausschalten: Mehr › Einstellungen';

  @override
  String get feedbackAnnotateHint =>
      'Markiere, was nicht stimmt. Verdecke, was niemand sehen soll.';

  @override
  String get feedbackToolPen => 'Stift';

  @override
  String get feedbackToolRectangle => 'Rechteck';

  @override
  String get feedbackToolText => 'Text';

  @override
  String get feedbackToolCover => 'Verdecken';

  @override
  String get feedbackAnnotateTools => 'Werkzeug';

  @override
  String get feedbackAnnotateUndo => 'Rückgängig';

  @override
  String get feedbackAnnotateTextHint => 'Text eingeben';

  @override
  String get feedbackAnnotateDone => 'Fertig';

  @override
  String get settingsFeedback => 'Feedback';

  @override
  String get shakeToFeedback => 'Schütteln für Feedback';

  @override
  String get shakeToFeedbackHint =>
      'Schüttle das Handy, um ein Problem mit dem Bildschirm zu melden.';

  @override
  String get feedbackHubRow => 'Feedback & Ideen';

  @override
  String feedbackHubUnread(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Neuigkeiten',
      one: '1 Neuigkeit',
    );
    return '$_temp0';
  }

  @override
  String get feedbackWrite => 'An Snacklist Support schreiben';

  @override
  String get feedbackYourNotes => 'Deine Notizen';

  @override
  String get feedbackNoNotes =>
      'Noch keine Notizen. Was du schreibst, steht danach hier, mit Status und Antwort.';

  @override
  String get feedbackLoadFailed => 'Konnte nicht geladen werden.';

  @override
  String get feedbackStatusSent => 'Gesendet';

  @override
  String get feedbackStatusRead => 'Gelesen';

  @override
  String get feedbackStatusPlanned => 'Geplant';

  @override
  String feedbackStatusFixedIn(String version) {
    return 'Behoben in $version';
  }

  @override
  String get feedbackStatusFixed => 'Behoben';

  @override
  String get feedbackNewReply => 'Neue Antwort';

  @override
  String get feedbackNewStatus => 'Neuer Status';

  @override
  String get feedbackIdeas => 'Ideen, die wir abwägen';

  @override
  String get feedbackIdeaConsidering => 'Wird überlegt';

  @override
  String feedbackVote(String title, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Stimmen',
      one: '1 Stimme',
    );
    return '$title: +1, $_temp0';
  }

  @override
  String get feedbackIdeasNote => 'Ideen schreibt Snacklist Support.';

  @override
  String get feedbackVoteFailed =>
      'Deine Stimme ist nicht angekommen. Versuch es noch einmal.';

  @override
  String get feedbackNoteTitle => 'Deine Notiz';

  @override
  String feedbackWhen(DateTime date, DateTime time) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMd(localeName);
    final String dateString = dateDateFormat.format(date);
    final intl.DateFormat timeDateFormat = intl.DateFormat.Hm(localeName);
    final String timeString = timeDateFormat.format(time);

    return '$dateString, $timeString';
  }

  @override
  String feedbackWhenRead(String when) {
    return '$when · gelesen';
  }

  @override
  String feedbackReplyFrom(String when) {
    return 'Snacklist Support · $when';
  }

  @override
  String feedbackWhatsNew(String version) {
    return 'Was ist neu in $version';
  }

  @override
  String get feedbackNoteMissing => 'Diese Notiz gibt es nicht.';

  @override
  String get onboardingCreateHint =>
      'Eine neue Liste, zu der du danach Leute einlädst.';

  @override
  String get onboardingJoin => 'Einladung annehmen';

  @override
  String get onboardingJoinHint =>
      'Du hast einen Link oder einen Code bekommen.';

  @override
  String get householdNameInvalid =>
      'Gib einen Namen mit 1 bis 80 Zeichen ein.';

  @override
  String get storesChoice => 'Läden';

  @override
  String get onboardingStoresHint =>
      'Wähl die Läden, in denen ihr einkauft. In dieser Reihenfolge stehen sie in der Liste.';

  @override
  String get storeAddOwn => 'Eigenen Laden hinzufügen';

  @override
  String get storeHardware => 'Baumarkt';

  @override
  String get skipStores => 'Überspringen';

  @override
  String get marketSkipStoresHint =>
      'Du kannst Läden später unter Liste → Läden anlegen.';

  @override
  String get skipStoresHint =>
      'Ohne Läden starten. Du kannst sie später unter Liste → Anpassen anlegen.';

  @override
  String get householdOffline =>
      'Keine Internetverbindung. Versuche es erneut, sobald du online bist.';

  @override
  String get householdArchiveDisabled =>
      'Archivieren ist gerade nicht möglich. Dein Haushalt bleibt, wie er ist.';

  @override
  String get tooManyAttempts => 'Zu viele Versuche. Bitte später noch einmal.';

  @override
  String get inviteCheck => 'Weiter';

  @override
  String get invitePreview => 'Einladung in den Haushalt';

  @override
  String get invitePartnerBody =>
      'Teile den Link oder den Code mit den Leuten, mit denen du einkaufst. Die Einladung gilt 7 Tage und für eine Person.';

  @override
  String get later => 'Später';

  @override
  String get toTheList => 'Weiter zur Liste';

  @override
  String get startTagline => 'Eure Einkaufsliste. Live auf jedem Handy.';

  @override
  String get startWelcome =>
      'Willkommen! In zwei Minuten steht eure gemeinsame Liste, mit allem, was gerade fehlt.';

  @override
  String get startGo => 'Los geht\'s';

  @override
  String get startLogIn => 'Ich habe schon ein Konto';

  @override
  String get loginNew => 'Neu bei Snacklist? Los geht\'s';

  @override
  String get joinerAccountWhy =>
      'Ein Konto brauchst du, damit die gemeinsame Liste mit dem Haushalt synchron bleibt, zu dem du eingeladen wurdest.';

  @override
  String onboardingProgress(int step, int count) {
    return 'Schritt $step von $count';
  }

  @override
  String get onboardingBack => 'Zurück';

  @override
  String get onboardingNext => 'Weiter';

  @override
  String get onboardingSkip => 'Überspringen';

  @override
  String get onboardingExit => 'Einrichtung verlassen';

  @override
  String get onboardingExitTitle => 'Einrichtung verlassen?';

  @override
  String get onboardingExitBody =>
      'Was du bisher eingegeben hast, bleibt auf diesem Gerät gespeichert.';

  @override
  String get onboardingExitLogIn => 'Stattdessen anmelden';

  @override
  String get onboardingExitDiscard => 'Fortschritt verwerfen';

  @override
  String get onboardingExitStay => 'Weiter einrichten';

  @override
  String get whoTitle => 'Mit wem kaufst du ein?';

  @override
  String get whoBody =>
      'Wähl alles, was passt. Danach richten sich Name, Einladung und deine ersten Tipps.';

  @override
  String get kindPartner => 'Partner·in';

  @override
  String get kindFamily => 'Familie';

  @override
  String get kindFlat => 'WG';

  @override
  String get kindClub => 'Verein oder Team';

  @override
  String get kindSolo => 'Nur ich';

  @override
  String get kindOther => 'Andere';

  @override
  String get whoOtherLabel => 'Mit wem noch?';

  @override
  String get whoOtherHint => 'z. B. Nachbarn';

  @override
  String whoSeveral(String first) {
    return 'Wir starten mit „$first“. Die anderen merken wir uns für später.';
  }

  @override
  String get nameTitle => 'Wie soll euer Haushalt heißen?';

  @override
  String get nameBody =>
      'Den Namen sehen alle, die du einlädst. Du kannst ihn später ändern.';

  @override
  String get householdNameFamily => 'Unsere Familie';

  @override
  String get householdNameFlat => 'Unsere WG';

  @override
  String get householdNameClub => 'Unser Verein';

  @override
  String get householdNameSolo => 'Meine Liste';

  @override
  String get storesStepTitle => 'Wo kauft ihr ein?';

  @override
  String get needTitle => 'Was fehlt gerade?';

  @override
  String get needBody =>
      'Tipp an, was auf die Liste soll, oder schreib es unten hin.';

  @override
  String get needStaples =>
      'Milch,Brot,Eier,Butter,Käse,Bananen,Äpfel,Tomaten,Nudeln,Kaffee,Joghurt,Klopapier';

  @override
  String get needFieldLabel => 'Noch etwas?';

  @override
  String get needFieldHint => 'z. B. 2 Gurken';

  @override
  String get needAdd => 'Hinzufügen';

  @override
  String needListTitle(int count) {
    return 'Auf deiner Liste ($count)';
  }

  @override
  String needRemove(String name) {
    return '$name entfernen';
  }

  @override
  String needNext(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Weiter mit $count Artikeln',
      one: 'Weiter mit 1 Artikel',
      zero: 'Weiter',
    );
    return '$_temp0';
  }

  @override
  String get accountStepTitle => 'Konto erstellen';

  @override
  String get accountStepBody =>
      'Fast geschafft. Mit einem Konto speichern wir eure Liste, und du kannst jemanden einladen.';

  @override
  String get setupBusy => 'Wir richten euren Haushalt ein …';

  @override
  String get inviteStepPartner => 'Partner·in einladen';

  @override
  String get inviteStepFamily => 'Familie einladen';

  @override
  String get inviteStepFlat => 'Mitbewohner einladen';

  @override
  String get inviteStepClub => 'Mitglieder einladen';

  @override
  String get inviteStepOther => 'Jemanden einladen';

  @override
  String get inviteStepBody =>
      'Teile den Link mit der Person, mit der du einkaufst. Jede Einladung gilt 7 Tage und für eine Person.';

  @override
  String get inviteStepBodyClub =>
      'Schick jedem Mitglied einen eigenen Link. Alle sehen dieselbe Liste.';

  @override
  String inviteStepWaiting(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel warten schon auf der Liste.',
      one: '1 Artikel wartet schon auf der Liste.',
    );
    return '$_temp0';
  }

  @override
  String get inviteAnother => 'Weitere Einladung';

  @override
  String get inviteJoined => 'Beigetreten';

  @override
  String inviteJoinedName(String name) {
    return '$name ist beigetreten';
  }

  @override
  String inviteShareTextCodeOnly(String code) {
    return 'Komm in unseren Snacklist-Haushalt. Code: $code';
  }

  @override
  String get share => 'Teilen';

  @override
  String get copyLink => 'Link kopieren';

  @override
  String get copyCode => 'Code kopieren';

  @override
  String get linkCopied => 'Link kopiert';

  @override
  String get codeCopied => 'Code kopiert';

  @override
  String get invitesTitle => 'Einladungen';

  @override
  String get newInvite => 'Neue Einladung';

  @override
  String inviteValidUntil(DateTime date, DateTime time) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);
    final intl.DateFormat timeDateFormat = intl.DateFormat.Hm(localeName);
    final String timeString = timeDateFormat.format(time);

    return 'gültig bis $dateString, $timeString Uhr';
  }

  @override
  String get inviteRevoke => 'Widerrufen';

  @override
  String inviteRevokeLabel(String code) {
    return 'Einladung $code widerrufen';
  }

  @override
  String get retry => 'Erneut versuchen';

  @override
  String get lifetimeTitle => 'Snacklist Lifetime';

  @override
  String get lifetimeRowHint => 'Snacklist unterstützen';

  @override
  String get lifetimeBody =>
      'Ein Kauf, für dein Konto: Snacklist Lifetime unterstützt die Entwicklung von Snacklist.';

  @override
  String get lifetimeBuy => 'Weiter zum Kauf';

  @override
  String get lifetimePriceInStore =>
      'Den Preis zeigen dir der App Store oder Google Play, bevor du kaufst.';

  @override
  String get lifetimeRestore => 'Kauf wiederherstellen';

  @override
  String get lifetimePending => 'Wartet auf Bestätigung';

  @override
  String get lifetimePendingBody =>
      'Snacklist Lifetime wird freigeschaltet, sobald der Kauf bestätigt ist. Das kann etwas dauern.';

  @override
  String get lifetimeUnlocking => 'Wird freigeschaltet …';

  @override
  String get lifetimeUnlockDelayed =>
      'Dein Kauf ist angekommen, die Freischaltung dauert nur länger als sonst. Sie erscheint hier von selbst; bitte nicht noch einmal kaufen.';

  @override
  String get lifetimeBoughtTwice =>
      'Snacklist Lifetime wurde mehr als einmal gekauft. Einen der Käufe kannst du dir erstatten lassen.';

  @override
  String get lifetimeCanceled => 'Kauf abgebrochen.';

  @override
  String get lifetimeComingSoon => 'Snacklist Lifetime ist bald verfügbar.';

  @override
  String get lifetimeStoreOffline =>
      'Der Store ist gerade nicht erreichbar. Prüfe die Verbindung.';

  @override
  String get lifetimeUsedElsewhere =>
      'Dieser Kauf gehört zu einem anderen Konto oder zu einem früheren Haushalt und bleibt dort. Hier schaltet er nichts frei.';

  @override
  String get lifetimeNothingRestored => 'Kein früherer Kauf gefunden.';

  @override
  String lifetimeStoreFailed(String code) {
    return 'Der Kauf hat nicht geklappt ($code).';
  }

  @override
  String get lifetimeChecking =>
      'Wir prüfen, ob dein Haushalt Snacklist Lifetime schon hat …';

  @override
  String get lifetimeRefundLink =>
      'Doppelt gekauft? So bekommst du dein Geld zurück';

  @override
  String get refundHelpTitle => 'Kauf zurückfordern';

  @override
  String get refundHelpBody =>
      'Snacklist Premium gehört zu deinem Konto. Käufe im App Store erstattet nur Apple. Bei Google Play beantragst du die Erstattung in den ersten 48 Stunden bei Google; danach schreib uns an support@snacklist.app, wir prüfen jede Anfrage einzeln. Deine gesetzlichen Rechte bleiben unberührt.';

  @override
  String get refundHelpApple =>
      'iPhone: Öffne reportaproblem.apple.com, melde dich mit deinem Apple Account an, wähle „Rückerstattung anfordern“ und dann Snacklist Premium.';

  @override
  String get refundHelpGoogle =>
      'Android, in den ersten 48 Stunden: Öffne Google Play, tippe auf dein Profilbild, dann „Zahlungen und Abos“, „Budget und Bestellverlauf“, wähle Snacklist Premium und „Problem melden“. Danach schreib uns mit der Bestellnummer (beginnt mit „GPA.“) oder der E-Mail-Adresse deines Google-Kontos.';

  @override
  String get refundHelpReason =>
      'Schreib als Grund kurz, warum du dein Geld zurückmöchtest, zum Beispiel: „Ich habe für Snacklist Premium doppelt bezahlt.“';

  @override
  String get refundHelpAppleLink => 'Bei Apple anfragen';

  @override
  String get refundHelpGoogleLink => 'Bei Google anfragen';

  @override
  String get refundHelpFaqLink => 'Mehr in den häufigen Fragen';

  @override
  String get joinTargetUnlocked =>
      'Dieser Haushalt hat eine frühere Freischaltung. Snacklist Premium selbst gilt für dein Konto.';

  @override
  String get joinTargetUnlockedList =>
      'Diese Liste hat eine frühere Freischaltung. Snacklist Premium selbst gilt für dein Konto.';

  @override
  String get joinRefundLink =>
      'Du hast Snacklist Lifetime vor Kurzem gekauft? So forderst du den Kauf zurück';

  @override
  String get joinLifetimeRefundLink =>
      'Erstattung bei Apple oder Google anfragen';

  @override
  String get archivedTitle => 'Archivierte Haushalte';

  @override
  String get archivedEmpty => 'Du hast keinen Haushalt archiviert.';

  @override
  String get archivedUnlocked => 'Mit früherer Freischaltung';

  @override
  String archivedDeletesOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Wird am $dateString gelöscht';
  }

  @override
  String get archivedRestore => 'Wieder aktivieren';

  @override
  String archivedRestoreTitle(String household) {
    return '„$household“ wieder aktivieren?';
  }

  @override
  String archivedRestoreBody(String household) {
    return 'Du bist wieder Mitglied von „$household“. Deine anderen Haushalte bleiben.';
  }

  @override
  String get premiumTitle => 'Snacklist Premium';

  @override
  String get premiumHeroTitle => 'Vom KI-Chat bis zum Einkaufswagen';

  @override
  String get premiumHeroBody =>
      'Snacklist Premium gilt für dein Konto auf allen deinen Listen.';

  @override
  String get premiumBenefitAi =>
      'Verbinde deinen KI-Assistenten und lass ihn fehlende Zutaten auf die Liste setzen.';

  @override
  String get premiumBenefitApi =>
      'Auch eigene Automationen können eure Listen lesen und bearbeiten. Mit der Snacklist API kannst du zum Beispiel ein eigenes Skript einrichten, das jeden Montag Milch auf die Liste setzt.';

  @override
  String get premiumRequires => 'KI-Assistent nicht enthalten.';

  @override
  String get premiumContinueFree => 'Kostenlos weiter';

  @override
  String get premiumBillingTitle => 'Jahresabo';

  @override
  String get premiumDemoReplay => 'Beispiel wiederholen';

  @override
  String get premiumAccount =>
      'Premium für dein Konto. Teilen bleibt kostenlos.';

  @override
  String get premiumLearn => 'Passt mein Assistent?';

  @override
  String get premiumCheckTitle => 'Passt mein KI-Assistent?';

  @override
  String get premiumCheckBody =>
      'Dein Assistent muss Listen lesen und bearbeiten können. Frag vor dem Kauf mit dieser Nachricht nach, ob das mit deinem Tarif geht.';

  @override
  String premiumPrompt(String url) {
    return 'Kannst du meine Einkaufsliste in Snacklist lesen und bearbeiten? Such zuerst nach Snacklist in deinem App-Verzeichnis. Falls du dort nichts findest, prüfe, ob du $url als MCP-Server nutzen kannst. Wie verbinde ich dich? Sag mir auch, was du für meinen Tarif nicht prüfen kannst.';
  }

  @override
  String get premiumCopy => 'Nachricht kopieren';

  @override
  String get premiumCopied => 'Kopiert! Jetzt im KI-Chat einfügen und senden.';

  @override
  String get premiumCopyFailed =>
      'Markiere die Nachricht und kopiere sie von Hand.';

  @override
  String get premiumWho => 'Für wen gilt Premium?';

  @override
  String get premiumMore => 'Weitere Premium-Funktionen';

  @override
  String get premiumDemoChat => 'Dein KI-Chat';

  @override
  String get premiumDemoRecipe => 'Pizza Margherita';

  @override
  String get premiumDemoDough => 'Pizzateig';

  @override
  String get premiumDemoTomatoes => 'Tomaten';

  @override
  String get premiumDemoCheese => 'Mozzarella';

  @override
  String get premiumDemoIngredients =>
      'Pizzateig, Tomaten, Mozzarella, Basilikum';

  @override
  String get premiumDemoRequest =>
      'Basilikum ist da. Schreib den Rest auf die Liste.';

  @override
  String get premiumDemoDone => 'Erledigt.';

  @override
  String get premiumDemoTrip => 'Im Laden';

  @override
  String get premiumDemoPlay => 'Beispiel abspielen';

  @override
  String get premiumDemoPause => 'Beispiel pausieren';

  @override
  String get premiumDemoDescription =>
      'Für die Pizza hast du schon Basilikum. Dein KI-Assistent setzt nur Pizzateig, Tomaten und Mozzarella auf die Liste und antwortet „Erledigt.“ Im Laden hakst du die drei Zutaten ab.';

  @override
  String get premiumShortTerms => 'AGB';

  @override
  String get premiumShortEula => 'EULA';

  @override
  String get premiumShortPrivacy => 'Datenschutz';

  @override
  String get premiumShortRestore => 'Wiederherstellen';

  @override
  String get premiumDetails => 'Details';

  @override
  String get premiumRenewal =>
      'Verlängert sich jedes Jahr automatisch. Kündige im Store mindestens 24 Stunden vor Ablauf.';

  @override
  String premiumStatusRenews(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Snacklist Premium aktiv (jährlich, verlängert sich am $dateString)';
  }

  @override
  String premiumStatusEnds(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Snacklist Premium aktiv (jährlich, läuft am $dateString aus)';
  }

  @override
  String get premiumStatusLifetime => 'Snacklist Premium Lifetime';

  @override
  String premiumWithVat(String period) {
    return '$period, inkl. MwSt.';
  }

  @override
  String get premiumBetaPrivacyLink => 'Mehr dazu in der Datenschutzerklärung';

  @override
  String get premiumBetaBody =>
      'Du zahlst nichts, und nichts verlängert sich automatisch. Bevor die kostenlose Freischaltung endet, sagen wir dir mindestens 4 Wochen vorher Bescheid.';

  @override
  String get premiumStatusFree =>
      'Kostenlos freigeschaltet (Test und App-Prüfung)';

  @override
  String get premiumStatusBeta =>
      'In der Beta kostenlos freigeschaltet, bis Snacklist Premium startet';

  @override
  String get premiumStatusBetaLifetime =>
      'Snacklist Premium Lifetime, kostenlos als Dank für die Beta';

  @override
  String get premiumBetaLifetimeBody =>
      'Du zahlst nichts, und nichts verlängert sich automatisch. Es ist kein Kauf. Die Freischaltung gilt für dein Konto, solange es besteht und wir Snacklist betreiben. Löschst du das Konto, endet sie. Es gibt nichts zu erstatten, weil du nichts gezahlt hast.';

  @override
  String get premiumChecking =>
      'Wir prüfen, ob du Snacklist Premium schon hast …';

  @override
  String get premiumHouseholdOnly =>
      'Diese Freischaltung gilt für euren Haushalt. Snacklist Premium selbst gilt für dein Konto.';

  @override
  String get premiumListOnly =>
      'Diese Freischaltung gilt für diese Liste. Snacklist Premium selbst gilt für dein Konto.';

  @override
  String get premiumYearlyTitle => 'Jährlich';

  @override
  String get premiumPerYear => 'pro Jahr';

  @override
  String get premiumLifetimeTitle => 'Lifetime';

  @override
  String get premiumOneTime => 'einmalig';

  @override
  String get premiumLifetimeValue => 'Einmal zahlen, kein Abo.';

  @override
  String get premiumYearlyTerms =>
      'Snacklist Premium jährlich, Laufzeit 1 Jahr. Das Abo verlängert sich automatisch um ein Jahr, wenn du es nicht mindestens 24 Stunden vor Ende der Laufzeit kündigst. Bezahlt wird über dein Apple- bzw. Google-Konto, bei der Bestätigung des Kaufs und bei jeder Verlängerung. Verwalten und kündigen kannst du das Abo in den Abo-Einstellungen des App Store bzw. von Google Play.';

  @override
  String get premiumHousehold =>
      'Premium gilt für dein Konto auf allen deinen Listen. Andere können die Liste weiterhin kostenlos nutzen.';

  @override
  String get premiumBuyYearlyShort => 'Jährlich abschließen';

  @override
  String get premiumBuyLifetimeShort => 'Lifetime kaufen';

  @override
  String premiumBuyYearly(String price) {
    return 'Jährlich abschließen · $price';
  }

  @override
  String premiumBuyLifetime(String price) {
    return 'Lifetime kaufen · $price';
  }

  @override
  String get premiumUnavailable =>
      'Snacklist Premium ist gerade nicht verfügbar.';

  @override
  String get premiumTermsLink => 'Nutzungsbedingungen';

  @override
  String get premiumAppleEulaLink => 'Lizenzvertrag von Apple (EULA)';

  @override
  String get premiumPrivacyLink => 'Datenschutzerklärung';

  @override
  String get premiumUsedElsewhereYearly =>
      'Dein Apple- bzw. Google-Konto zahlt schon ein Jahresabo über ein anderes Konto. Dieses Jahresabo gilt für dieses andere Konto, nicht für das, mit dem du hier angemeldet bist.';

  @override
  String get premiumTwoYearly =>
      'Es laufen zwei Jahresabos. Kündigen kann jedes nur, wer es abgeschlossen hat.';

  @override
  String get premiumWeb =>
      'Snacklist Premium kaufst du in der iPhone- oder Android-App. Danach ist es auch hier für dein Konto freigeschaltet.';

  @override
  String get premiumRefundYearly =>
      'Für das Jahresabo gilt dasselbe. Eine Kündigung beendet nur die Verlängerung; das laufende Jahr wird nicht automatisch erstattet.';

  @override
  String get premiumManage => 'Abo verwalten oder kündigen';

  @override
  String get premiumManageWeb =>
      'Dein Jahresabo verwaltest du im App Store oder bei Google Play.';

  @override
  String get premiumManageApple => 'App Store';

  @override
  String get premiumManageGoogle => 'Google Play';

  @override
  String premiumBillingIssue(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Apple bzw. Google konnten dein Jahresabo nicht abbuchen. Premium läuft noch bis $dateString. Prüfe deine Zahlungsmethode im Store.';
  }

  @override
  String get premiumLifetimeWhileYearly =>
      'Es läuft schon ein Jahresabo. Es läuft nach dem Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt wird; das restliche Abojahr wird nicht automatisch erstattet. Kündigen kann nur, wer das Abo abgeschlossen hat, unter [Abos verwalten]. Snacklist kann das Abo nicht kündigen.';

  @override
  String get premiumLifetimeWhileYearlySubscriber =>
      'Du hast schon ein Jahresabo. Es läuft nach dem Einmalkauf weiter und wird weiter abgerechnet, bis es gekündigt wird; das restliche Abojahr wird nicht automatisch erstattet. Du kannst es unter [Abo verwalten] kündigen. Snacklist kann das Abo nicht kündigen.';

  @override
  String get premiumBuyAnyway => 'Trotzdem kaufen';

  @override
  String get premiumBillingContinues =>
      'Dein Jahresabo für Snacklist Premium läuft weiter und wird über dein Apple- bzw. Google-Konto abgerechnet, bis du es kündigst. Löschen oder Verlassen kündigt es nicht.';

  @override
  String get premiumBillingContinuesOther =>
      'Ein Jahresabo für diesen Haushalt läuft weiter, bis es gekündigt wird.';

  @override
  String get premiumManageSubscription => 'Abo verwalten';

  @override
  String get premiumContinueAnyway => 'Trotzdem fortfahren';

  @override
  String get integrationPremiumTitle => 'Teil von Snacklist Premium';

  @override
  String get integrationPremiumBody =>
      'KI-Assistenten gehören zu Snacklist Premium. Deine Verbindungen bleiben gespeichert und funktionieren wieder, sobald du Snacklist Premium hast.';

  @override
  String get integrationPremiumAi => 'KI-Assistenten, die MCP unterstützen';

  @override
  String get integrationPremiumBuy => 'Snacklist Premium freischalten';

  @override
  String get integrationPremiumSoon => 'Bald verfügbar.';

  @override
  String get integrationPaused => 'Pausiert: braucht Snacklist Premium';

  @override
  String get apiHeader => 'API';

  @override
  String get apiDocs => 'API-Dokumentation';

  @override
  String get noApiKeys => 'Kein aktiver API-Schlüssel.';

  @override
  String get createApiKey => 'API-Schlüssel erstellen';

  @override
  String get apiKeyNameHint => 'z. B. Home Assistant';

  @override
  String get apiScopeRead => 'Nur lesen';

  @override
  String get apiScopeReadBody =>
      'Liest die Liste, Kategorien und Läden. Ändert nichts.';

  @override
  String get apiScopeReadWrite => 'Lesen und schreiben';

  @override
  String get apiScopeReadWriteBody =>
      'Kann auch Einträge hinzufügen, ändern, abhaken und löschen, Listen und Läden anlegen und umbenennen und die Reihenfolge in einem Laden festlegen.';

  @override
  String get listKeyReadBody =>
      'Liest die Artikel und Läden dieser Liste. Ändert nichts.';

  @override
  String get listKeyReadWriteBody =>
      'Kann auch Artikel, Läden und die Reihenfolge im Laden ändern und die Liste mit den nötigen Rechten umbenennen. Neue Listen sind mit diesem Schlüssel nicht möglich.';

  @override
  String get apiKeyCreated => 'API-Schlüssel erstellt';

  @override
  String get apiKeyShownOnce =>
      'Kopiere den Schlüssel jetzt. Er wird nicht noch einmal angezeigt.';

  @override
  String get revokeApiKeyTitle => 'API-Schlüssel widerrufen?';

  @override
  String get revokeApiKeyBody =>
      'Skripte, die ihn benutzen, verlieren sofort den Zugriff.';

  @override
  String get tooManyApiKeys =>
      'Höchstens 10 aktive API-Schlüssel. Widerrufe erst einen.';

  @override
  String get apiKeySessionRequired =>
      'API-Schlüssel kannst du nur hier in der App erstellen, während du angemeldet bist.';

  @override
  String get apiDisabled => 'Die API ist noch nicht freigeschaltet.';

  @override
  String lastActiveOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Zuletzt aktiv $dateString';
  }

  @override
  String get notActiveYet => 'Noch nicht aktiv';

  @override
  String appDevice(String device) {
    return 'Freigegeben auf $device';
  }

  @override
  String appCanTitle(String name) {
    return 'Was $name darf';
  }

  @override
  String get appCanEmail => 'Deine E-Mail-Adresse sehen.';

  @override
  String get appCanProfile => 'Deinen Namen sehen.';

  @override
  String get appCanPhone => 'Deine Telefonnummer sehen.';

  @override
  String get appCanStay => 'Verbunden bleiben, bis du die Verbindung trennst.';

  @override
  String get copyEmail => 'E-Mail-Adresse kopieren';

  @override
  String get tipEditTitle => 'Artikel bearbeiten';

  @override
  String get tipEditBody =>
      'Tippe auf den Artikelnamen, um Menge, Marke, Laden und mehr zu ändern.';

  @override
  String get tipAmountsTitle => 'Menge gleich mittippen';

  @override
  String get tipAmountsBody =>
      'Schreib „2 Gurken“ oder „Milch 2 l“, und Snacklist erkennt die Menge.';

  @override
  String get tipDismiss => 'Tipp ausblenden';

  @override
  String get tooManyHouseholds =>
      'Du bist schon in 20 Haushalten. Verlasse einen, bevor du einen neuen anlegst oder beitrittst.';

  @override
  String get householdSwitch => 'Haushalt wechseln';

  @override
  String get householdsTitle => 'Deine Haushalte';

  @override
  String householdMembers(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Mitglieder',
      one: '1 Mitglied',
    );
    return '$_temp0';
  }

  @override
  String householdOpenItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count offen',
      one: '1 offen',
      zero: 'nichts offen',
    );
    return '$_temp0';
  }

  @override
  String get householdCurrent => 'Angezeigt';

  @override
  String get newHousehold => 'Neuer Haushalt';

  @override
  String get joinWithCode => 'Mit Code beitreten';

  @override
  String voiceDefaultRow(String household) {
    return 'Siri, Alexa & KI nutzen: $household';
  }

  @override
  String get voiceDefaultTitle => 'Standard für Siri, Alexa & KI';

  @override
  String get voiceDefaultBody =>
      'Was du Siri, Alexa oder einem KI-Assistenten sagst, landet in diesem Haushalt.';

  @override
  String get voiceDefaultOn =>
      'Siri, Alexa und KI-Assistenten nutzen diesen Haushalt.';

  @override
  String voiceDefaultOff(String household) {
    return 'Siri, Alexa und KI-Assistenten nutzen gerade „$household“.';
  }

  @override
  String get householdPageTitle => 'Haushalt';

  @override
  String get householdRename => 'Umbenennen';

  @override
  String get householdRenameTitle => 'Haushalt umbenennen';

  @override
  String get householdMembersTitle => 'Mitglieder';

  @override
  String householdMemberYou(String name) {
    return '$name (du)';
  }

  @override
  String get householdMemberUnnamed => 'Ohne Namen';

  @override
  String get householdMembersFailed =>
      'Die Mitglieder konnten nicht geladen werden.';

  @override
  String get leaveHousehold => 'Haushalt verlassen';

  @override
  String leaveTitle(String household) {
    return '„$household“ verlassen?';
  }

  @override
  String get leaveShared =>
      'Die anderen Mitglieder behalten die Liste. Zurück kommst du nur mit einer neuen Einladung.';

  @override
  String get leaveLast =>
      'Du bist das letzte Mitglied. Der Haushalt wird mit Liste, Verlauf, Kategorien und Läden gelöscht.';

  @override
  String leaveLifetimeEnds(String household) {
    return '„$household“ hat eine frühere Freischaltung, die zum Haushalt gehört. Du bist das letzte Mitglied: Verlässt du ihn, wird der Haushalt gelöscht. Diese frühere Freischaltung endet mit ihm. Snacklist Lifetime, das zu deinem Konto gehört, bleibt davon unberührt.';
  }

  @override
  String leaveArchiveOffer(String household) {
    return '„$household“ hat eine frühere Freischaltung, die zum Haushalt gehört. Du bist das letzte Mitglied. Archiviere den Haushalt, statt ihn zu löschen: Liste und diese frühere Freischaltung bleiben erhalten, und du kannst ihn später unter „Mehr“ wieder aktivieren. Aktivierst du ihn nicht innerhalb von 24 Monaten wieder, wird er gelöscht. Snacklist Lifetime, das zu deinem Konto gehört, bleibt davon unberührt.';
  }

  @override
  String get leaveArchive => 'Archivieren und verlassen';

  @override
  String get leaveDelete => 'Löschen und verlassen';

  @override
  String consentDefaultHousehold(String name) {
    return 'Arbeitet in deinem Standard-Haushalt „$name“. Nennst du einen anderen deiner Haushalte, auch dort.';
  }

  @override
  String get voiceDefaultMake => 'Als Standard nutzen';

  @override
  String get defaultListTitle => 'Liste für Siri, Alexa & KI';

  @override
  String defaultListRow(String list) {
    return 'Liste: $list';
  }

  @override
  String get inviteSheetTitle => 'Leute einladen';

  @override
  String inviteSheetOpen(String name) {
    return 'Leute in $name einladen';
  }

  @override
  String get invitePersonTitle => 'Für eine Person';

  @override
  String get invitePersonBody => 'Ein Link für eine Person, 7 Tage gültig.';

  @override
  String get inviteJoinPageHint =>
      'Wer Link oder Code hat, sieht vor dem Beitritt deinen Namen, den Namen des Haushalts und ein paar Zahlen dazu. Gib beides nur an Personen weiter, die du einladen willst.';

  @override
  String get inviteGroupTitle => 'Gruppenlink';

  @override
  String get inviteGroupBody =>
      'Für bis zu 50 Leute, 30 Tage gültig. Zeig den QR-Code oder teil den Link.';

  @override
  String get inviteGroupCreate => 'Gruppenlink erstellen';

  @override
  String inviteGroupUses(int count, int max) {
    return '$count von $max beigetreten';
  }

  @override
  String get inviteGroupFull =>
      'Der Link ist voll: Niemand kann mehr damit beitreten.';

  @override
  String get inviteGroupRevoked =>
      'Link widerrufen: Niemand kann mehr damit beitreten.';

  @override
  String get inviteGroupRevoke => 'Link widerrufen';

  @override
  String get inviteGroupRenew => 'Neuen Link erstellen';

  @override
  String get inviteGroupRevokeTitle => 'Gruppenlink widerrufen?';

  @override
  String get inviteGroupRevokeBody =>
      'Mit dem Link kann dann niemand mehr beitreten. Wer schon dabei ist, bleibt im Haushalt.';

  @override
  String get marketListRevokeBody =>
      'Mit diesem Link kann niemand mehr beitreten. Wer schon dabei ist, behält Zugriff auf die Liste.';

  @override
  String get inviteGroupRevokeConfirm => 'Widerrufen';

  @override
  String get inviteGroupRenewTitle => 'Neuen Link erstellen?';

  @override
  String get inviteGroupRenewBody =>
      'Der bisherige Link funktioniert dann nicht mehr. Wer schon dabei ist, bleibt im Haushalt.';

  @override
  String get inviteGroupQr => 'QR-Code des Gruppenlinks';

  @override
  String get inviteJoinsTitle => 'Wer ist beigetreten';

  @override
  String get inviteJoinsEmpty => 'Noch niemand.';

  @override
  String inviteJoinedOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.MMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'am $dateString';
  }

  @override
  String inviteShareKind(String kind, String name, String link, String code) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'partner':
          'Ich hab unsere Einkaufsliste in Snacklist angelegt. Komm dazu: $link · Code: $code',
      'family':
          'Unsere Familien-Einkaufsliste „$name“ ist jetzt in Snacklist. Komm dazu: $link · Code: $code',
      'flat':
          'Unsere WG-Einkaufsliste „$name“ ist jetzt in Snacklist. Komm dazu: $link · Code: $code',
      'club':
          'Wir planen die Einkäufe für „$name“ in Snacklist. Mach mit: $link · Code: $code',
      'solo':
          'Ich teile meine Einkaufsliste „$name“ in Snacklist mit dir: $link · Code: $code',
      'other': 'Komm in unseren Snacklist-Haushalt: $link · Code: $code',
    });
    return '$_temp0';
  }

  @override
  String get householdRoleOwner => 'Hauptadmin';

  @override
  String get householdRoleAdmin => 'Admin';

  @override
  String memberActions(String name) {
    return 'Optionen für $name';
  }

  @override
  String get memberMakeAdmin => 'Zum Admin machen';

  @override
  String get memberRemoveAdmin => 'Adminrechte entziehen';

  @override
  String get memberRemove => 'Aus dem Haushalt entfernen';

  @override
  String memberRemoveTitle(String name) {
    return '$name entfernen?';
  }

  @override
  String memberRemoveBody(String name, String household) {
    return '$name sieht die Liste von „$household“ dann nicht mehr und kommt über bisherige Einladungen oder den jetzigen Gruppenlink nicht zurück. In den nächsten 30 Tagen holt $name nur eine neue Einladung oder ein neuer Gruppenlink von einem Admin zurück.';
  }

  @override
  String get memberRemoveConfirm => 'Entfernen';

  @override
  String householdRemovedNotice(String name) {
    return 'Du wurdest aus dem Haushalt „$name“ entfernt. 30 Tage lang kommst du über alte Einladungen nicht zurück. Beitreten kannst du in dieser Zeit nur über eine neue Einladung vom Hauptadmin oder einem Admin.';
  }

  @override
  String householdGoneNotice(String name) {
    return 'Du bist nicht mehr Mitglied von „$name“.';
  }

  @override
  String get householdNotAdmin => 'Das können nur Admins.';

  @override
  String get householdCannotRemove => 'Diese Person kannst du nicht entfernen.';

  @override
  String get invitePaste => 'Einladung einfügen';

  @override
  String get invitePasteNothing =>
      'In der Zwischenablage ist kein Einladungslink und kein Code.';

  @override
  String get invitePasteWaiting =>
      'Einladung gemerkt. Melde dich an, dann trittst du bei.';

  @override
  String get householdNotOwner =>
      'Admins ernennt nur, wer den Haushalt angelegt hat.';

  @override
  String get listNotOwner => 'Admins ernennt nur, wer die Liste angelegt hat.';

  @override
  String get listsTitle => 'Listen';

  @override
  String get listMain => 'Einkaufsliste';

  @override
  String get listNew => 'Neue Liste';

  @override
  String get listNameLabel => 'Name der Liste';

  @override
  String listAdded(String name) {
    return 'Liste „$name“ angelegt';
  }

  @override
  String get listRenameTitle => 'Liste umbenennen';

  @override
  String listActions(String name) {
    return 'Aktionen für „$name“';
  }

  @override
  String get listMoveUp => 'Nach oben';

  @override
  String get listMoveDown => 'Nach unten';

  @override
  String listDeleteTitle(String name) {
    return '„$name“ löschen?';
  }

  @override
  String listDeleteBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Die $count offenen Artikel darauf werden mit gelöscht.',
      one: 'Der 1 offene Artikel darauf wird mit gelöscht.',
      zero: 'Auf der Liste ist nichts offen.',
    );
    return '$_temp0';
  }

  @override
  String get listsNeedConnection =>
      'Listen lassen sich nur mit Verbindung anlegen, umbenennen, sortieren oder löschen.';

  @override
  String onListAlready(String name, String list) {
    return '„$name“ steht schon auf „$list“.';
  }

  @override
  String get editList => 'Liste';

  @override
  String get claimMine => 'Ich bringe das';

  @override
  String get claimAmount => 'Wie viel?';

  @override
  String get claimAmountHint => 'z. B. 2';

  @override
  String claimBy(String name) {
    return '$name bringt';
  }

  @override
  String claimByAmount(String name, String amount) {
    return '$name bringt $amount';
  }

  @override
  String get claimYou => 'Du bringst';

  @override
  String claimYouAmount(String amount) {
    return 'Du bringst $amount';
  }

  @override
  String get claimSomeone => 'Jemand';

  @override
  String joinRequestSent(String name) {
    return 'Anfrage gesendet: Ein Admin von „$name“ bestätigt deinen Beitritt.';
  }

  @override
  String get joinDeclinedRecently =>
      'Deine Anfrage für diesen Haushalt wurde vor Kurzem abgelehnt. Du kannst nach 24 Stunden wieder anfragen.';

  @override
  String get joinDeclinedRecentlyList =>
      'Deine Anfrage für diese Liste wurde vor Kurzem abgelehnt. Du kannst nach 24 Stunden wieder anfragen.';

  @override
  String get joinRequestWithdraw => 'Anfrage zurückziehen';

  @override
  String get joinRequestToList => 'Zur Liste';

  @override
  String get joinRequestCreateOwn => 'Eigenen Haushalt anlegen';

  @override
  String joinApprovedNotice(String name) {
    return 'Du bist jetzt in „$name“.';
  }

  @override
  String joinDeclinedNotice(String name) {
    return 'Deine Anfrage für „$name“ wurde nicht angenommen.';
  }

  @override
  String get joinRequestPending => 'Anfrage offen';

  @override
  String joinRequestWithdrawFor(String name) {
    return 'Anfrage für „$name“ zurückziehen?';
  }

  @override
  String get joinApprovalToggle => 'Beitritte bestätigen';

  @override
  String get joinApprovalHint =>
      'Neue Leute warten, bis ein Admin sie aufnimmt.';

  @override
  String get joinRequestsTitle => 'Beitrittsanfragen';

  @override
  String joinRequestsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count offene Anfragen',
      one: '1 offene Anfrage',
    );
    return '$_temp0';
  }

  @override
  String get joinRequestsNone => 'Keine offenen Anfragen.';

  @override
  String get joinRequestsFailed => 'Anfragen konnten nicht geladen werden.';

  @override
  String get joinRequestApprove => 'Aufnehmen';

  @override
  String get joinRequestInviteFull =>
      'Die Einladung zu dieser Anfrage ist voll. Schick einen neuen Link. Sobald er geöffnet ist, kannst du aufnehmen.';

  @override
  String get joinRequestDecline => 'Ablehnen';

  @override
  String get hintInviteTitle => 'Gemeinsam einkaufen';

  @override
  String get hintInviteBody =>
      'Lade jemanden ein, um die Liste gemeinsam zu nutzen.';

  @override
  String get hintInviteAction => 'Einladen';

  @override
  String get hintStoreOrderTitle => 'Sortiert wie dein Laden';

  @override
  String get hintStoreOrderBody =>
      'Hier kannst du die Kategorien so sortieren, wie du durch den Laden gehst.';

  @override
  String get hintAddStoreTitle => 'Noch ein Laden?';

  @override
  String get hintAddStoreBody =>
      'Hier kannst du weitere Läden anlegen, bei denen du einkaufst.';

  @override
  String get hintDictationTitle => 'Sag einfach, was fehlt';

  @override
  String get hintDictationBody =>
      'Tipp aufs Mikrofon und sprich: „Milch, zwei Gurken und Klopapier“.';

  @override
  String get hintAssistantTitle => 'Noch besser mit KI & Automationen';

  @override
  String get hintAssistantBody =>
      'Lass deinen KI-Assistenten deine Liste verwalten oder nutze die API, um Automationen zu erstellen.';

  @override
  String get hintAssistantAction => 'Zugänge verwalten';

  @override
  String get hintSiriTitle => 'Mit Siri hinzufügen';

  @override
  String get hintSiriBody =>
      'Sag „Hey Siri, Snacklist, füge etwas hinzu“, wenn die Hände voll sind.';

  @override
  String get hintWidgetTitle => 'Liste auf dem Home-Bildschirm';

  @override
  String get hintWidgetBody =>
      'Füge das Snacklist-Widget hinzu, indem du den Home-Bildschirm deines Smartphones gedrückt hältst.';

  @override
  String get hintOwnHouseholdTitle => 'Deine eigene Liste';

  @override
  String get hintOwnHouseholdBody =>
      'Diesen Haushalt hat jemand anderes angelegt. Leg auch einen eigenen an, zum Beispiel nur für dich.';

  @override
  String get hintSecondHouseholdTitle => 'Noch eine Liste?';

  @override
  String get hintSecondHouseholdBody =>
      'Für den Verein oder die WG: Leg einen zweiten Haushalt an.';

  @override
  String get hintAddHouseholdAction => 'Haushalt erstellen';

  @override
  String get hintDismissedNotice => 'Alle Tipps unter Mehr → Tipps.';

  @override
  String get hintsTitle => 'Tipps';

  @override
  String get checklistTitle => 'Erste Schritte';

  @override
  String get checklistDismiss => 'Erste Schritte ausblenden';

  @override
  String checklistProgress(int done, int total) {
    return '$done von $total';
  }

  @override
  String get checklistStarted => 'Liste angelegt';

  @override
  String get checklistJoinedList => 'Liste beigetreten';

  @override
  String get checklistJoined => 'Haushalt beigetreten';

  @override
  String checklistInvite(String kind) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'partner': 'Partner·in einladen',
      'family': 'Familie einladen',
      'flat': 'Mitbewohner einladen',
      'club': 'Mitglieder einladen',
      'other': 'Jemanden einladen',
    });
    return '$_temp0';
  }

  @override
  String checklistInviteBody(String kind) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'club': 'Alle sehen dieselbe Liste und können selbst etwas draufsetzen.',
      'other': 'Sieht deine Artikel sofort und kann selbst etwas draufsetzen.',
    });
    return '$_temp0';
  }

  @override
  String get checklistShop => 'Einmal einkaufen';

  @override
  String get checklistAssistant => 'KI-Assistenten verbinden';

  @override
  String get checklistAssistantBody =>
      'Mehr → Integrationen & Zugänge. Er setzt Dinge auf eure Liste.';

  @override
  String get checklistOpen => 'Öffnen';

  @override
  String checklistDone(String step) {
    return '$step, erledigt';
  }

  @override
  String get tabHistory => 'Verlauf';

  @override
  String get historyShowByStore => 'Nach Laden anzeigen';

  @override
  String get historyShowByDate => 'Nach Datum anzeigen';

  @override
  String get tripAdd => 'Einkauf eintragen';

  @override
  String get tripAddShort => 'Eintragen';

  @override
  String get tripEdit => 'Einkauf bearbeiten';

  @override
  String tripAddAt(String store) {
    return 'Einkauf bei $store eintragen';
  }

  @override
  String get historyEmptyTitle => 'Noch keine Einkäufe';

  @override
  String get historyEmptyBody =>
      'Trag nach dem Einkauf ein, was du gekauft hast. So findet ihr später, wann ihr wo was geholt habt.';

  @override
  String get historyLoadFailed => 'Der Verlauf konnte nicht geladen werden.';

  @override
  String get historyThisWeek => 'Diese Woche';

  @override
  String get historyLastWeek => 'Letzte Woche';

  @override
  String historyDayFilter(DateTime day) {
    final intl.DateFormat dayDateFormat = intl.DateFormat.MMMMd(localeName);
    final String dayString = dayDateFormat.format(day);

    return 'Einkäufe am $dayString';
  }

  @override
  String get historyDayClear => 'Alle Einkäufe zeigen';

  @override
  String get historyDayEmpty => 'Keine Einkäufe an diesem Tag';

  @override
  String historyDayLabel(String date, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Einkäufe',
      one: '1 Einkauf',
    );
    return '$date, $_temp0';
  }

  @override
  String get historyStoreEmpty => 'Noch kein Einkauf';

  @override
  String get historyLockedTitle =>
      'Ältere Einkäufe siehst du mit Snacklist Premium';

  @override
  String historyLockedCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ältere Einkäufe',
      one: '1 älterer Einkauf',
    );
    return '$_temp0';
  }

  @override
  String historyDayLocked(String date) {
    return '$date, ältere Einkäufe mit Snacklist Premium';
  }

  @override
  String get tripStoreMissing => 'Wähle einen Laden.';

  @override
  String get tripStoreGone => 'Dieser Laden wurde gelöscht.';

  @override
  String get previousMonth => 'Vorheriger Monat';

  @override
  String get nextMonth => 'Nächster Monat';

  @override
  String get dayToday => 'Heute';

  @override
  String get dayYesterday => 'Gestern';

  @override
  String get tripStore => 'Laden';

  @override
  String get tripDay => 'Wann';

  @override
  String get tripOtherDay => 'Anderer Tag';

  @override
  String get tripItems => 'Gekauft';

  @override
  String get tripItemName => 'Artikel';

  @override
  String get tripAddItem => 'Artikel hinzufügen';

  @override
  String tripRemoveItem(String name) {
    return '$name entfernen';
  }

  @override
  String get tripDelete => 'Einkauf löschen';

  @override
  String get tripDeleteTitle => 'Einkauf löschen?';

  @override
  String get tripDeleteBody =>
      'Der Einkauf verschwindet für alle im Haushalt aus dem Verlauf.';

  @override
  String get tripDeleteFailed =>
      'Der Einkauf konnte nicht gelöscht werden. Versuch es noch mal.';

  @override
  String get tripSaveFailed =>
      'Der Einkauf konnte nicht gespeichert werden. Versuch es noch mal.';

  @override
  String tripItemCount(int count) {
    return '$count Artikel';
  }

  @override
  String tripSummaryMore(String names, int count) {
    return '$names und $count mehr';
  }

  @override
  String get priceAdd => 'Preis';

  @override
  String priceChipEmpty(String name) {
    return 'Preis für $name';
  }

  @override
  String priceChipSet(String name, String amount) {
    return 'Preis für $name: $amount, ändern';
  }

  @override
  String get priceField => 'Preis';

  @override
  String get weightField => 'Gewicht in kg';

  @override
  String get pricePerPiece => 'pro Stück';

  @override
  String get pricePerKg => 'pro kg';

  @override
  String get pricePerLitre => 'pro l';

  @override
  String get priceUnitLitre => 'l';

  @override
  String get volumeField => 'Menge in l';

  @override
  String get volumeErrorEmpty => 'Gib die Menge ein.';

  @override
  String get volumeErrorZero => 'Die Menge muss über 0 ml liegen.';

  @override
  String get volumeErrorTooLarge => 'Höchstens 50 l.';

  @override
  String get priceLine => 'Gesamt';

  @override
  String get priceBasisLabel => 'Preis gilt';

  @override
  String get priceUnitPiece => 'Stück';

  @override
  String get priceUnitKg => 'kg';

  @override
  String get priceUnitLabel => 'Einheit';

  @override
  String get priceCountLess => 'Eins weniger';

  @override
  String get priceCountMore => 'Eins mehr';

  @override
  String priceTogether(String amount) {
    return 'Zusammen $amount';
  }

  @override
  String priceUnitIs(String amount, String per) {
    return 'Das sind $amount $per';
  }

  @override
  String priceTotalAfter(String amount) {
    return 'Summe danach $amount';
  }

  @override
  String priceDearer(String amount) {
    return '$amount teurer als zuletzt';
  }

  @override
  String priceCheaper(String amount) {
    return '$amount billiger als zuletzt';
  }

  @override
  String get priceSame => 'Wie zuletzt';

  @override
  String get priceErrorEmpty => 'Gib einen Preis ein.';

  @override
  String priceErrorTooLarge(String min, String max) {
    return 'Zwischen $min und $max pro Artikel.';
  }

  @override
  String get weightErrorEmpty => 'Gib das Gewicht ein.';

  @override
  String get weightErrorZero => 'Das Gewicht muss über 0 g liegen.';

  @override
  String get weightErrorTooLarge => 'Höchstens 50 kg.';

  @override
  String get priceRemove => 'Preis entfernen';

  @override
  String get tripTotal => 'Einkaufssumme';

  @override
  String tripCounts(int priced, int open) {
    return '$priced mit Preis · $open offen';
  }

  @override
  String tripTotalLabel(String amount, int priced, int open) {
    return 'Einkaufssumme $amount, $priced mit Preis, $open offen';
  }

  @override
  String storeSubtotal(String store, String amount) {
    return 'Summe $store $amount';
  }

  @override
  String get currencyTitle => 'Währung';

  @override
  String get currencyHint =>
      'Für Preise und die Einkaufssumme, für alle im Haushalt';

  @override
  String get currencyPick => 'Währung wählen';

  @override
  String get listSwitch => 'Liste oder Haushalt wechseln';

  @override
  String get switcherHouseholds => 'Haushalte';

  @override
  String switcherBack(String page) {
    return 'Zurück: $page';
  }

  @override
  String get switcherInvite => 'Einladen';

  @override
  String switcherOpenInvites(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Einladungen offen',
      one: '1 Einladung offen',
    );
    return '$_temp0';
  }

  @override
  String get switcherOpenInvitesTitle => 'Offene Einladungen';

  @override
  String get shopAskTitle => 'Kaufst du gerade ein?';

  @override
  String get shopAskBody =>
      'Dann läuft eine Uhr mit, und am Ende siehst du, was geplant war und was dazukam.';

  @override
  String get shopAskYes => 'Ja, Einkauf starten';

  @override
  String get shopAskNo => 'Nein, nur abgehakt';

  @override
  String get shopAskMistake => 'Aus Versehen abgehakt?';

  @override
  String get shopAskTakeBack => 'Zurücknehmen';

  @override
  String get shopRunning => 'Einkauf läuft';

  @override
  String get shopPaused => 'Pausiert';

  @override
  String shopAutoPaused(String time) {
    return 'Pause · seit $time nichts abgehakt';
  }

  @override
  String get shopPause => 'Pause';

  @override
  String get shopResume => 'Weiter';

  @override
  String get shopEnd => 'Beenden';

  @override
  String shopEndAt(String time) {
    return 'Beenden um $time';
  }

  @override
  String shopClockLabel(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'seit $minutes Minuten',
      one: 'seit 1 Minute',
      zero: 'seit weniger als einer Minute',
    );
    return '$_temp0';
  }

  @override
  String get shopAutoEndedTitle => 'Einkauf automatisch beendet';

  @override
  String shopAutoEndedBody(String time) {
    return '4 Stunden lang wurde nichts abgehakt. Er endet beim letzten Abhaken um $time.';
  }

  @override
  String get shopKeepGoing => 'Doch weiter';

  @override
  String get shopShowSummary => 'Übersicht ansehen';

  @override
  String get shopSummaryTitle => 'Geplant und gekauft';

  @override
  String shopSummaryWhen(String day, String from, String to) {
    return '$day, $from bis $to';
  }

  @override
  String shopMinutes(int minutes) {
    return '$minutes Min.';
  }

  @override
  String get shopUnderAMinute => 'Unter 1 Min.';

  @override
  String shopHoursMinutes(int hours, int minutes) {
    return '$hours Std. $minutes Min.';
  }

  @override
  String shopShoppedFor(String duration) {
    return '$duration eingekauft';
  }

  @override
  String shopLede(int bought, int planned) {
    return '$bought von $planned von der Liste gekauft';
  }

  @override
  String shopLedeExtra(int count) {
    return '$count zusätzlich';
  }

  @override
  String shopLedeNoList(int count) {
    return 'Ohne Liste losgegangen · $count gekauft';
  }

  @override
  String shopAutoEndHint(String time) {
    return 'Beendet beim letzten Abhaken um $time, automatisch.';
  }

  @override
  String get shopPlannedSection => 'Beim Start auf der Liste';

  @override
  String get shopExtraSection => 'Seit dem Start dazugekommen';

  @override
  String get shopPlannedEmpty => 'Die Liste war leer.';

  @override
  String get shopExtraEmpty => 'Nichts. Alles stand auf der Liste.';

  @override
  String get shopNotBought => 'nicht gekauft';

  @override
  String get shopBought => 'gekauft';

  @override
  String shopBy(String name) {
    return 'von $name';
  }

  @override
  String get shopMarkPlanned => 'War geplant';

  @override
  String get shopMarkPlannedHint =>
      '„War geplant“ zählt einen Artikel zur Liste, wenn er abgesprochen war, aber nicht draufstand.';

  @override
  String shopPlannedPrice(String amount) {
    return 'geplant $amount';
  }

  @override
  String shopMore(String amount) {
    return '$amount mehr';
  }

  @override
  String shopLess(String amount) {
    return '$amount weniger';
  }

  @override
  String get shopAsPlanned => 'wie geplant';

  @override
  String get shopPaid => 'Bezahlt';

  @override
  String get shopPaidTotal => 'Insgesamt bezahlt';

  @override
  String shopCompared(String amount, String difference) {
    return 'Geplant $amount · $difference';
  }

  @override
  String shopComparedCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'bei $count Artikeln',
      one: 'bei 1 Artikel',
    );
    return '$_temp0';
  }

  @override
  String shopWithoutPrice(int count) {
    return '$count ohne Preis';
  }

  @override
  String shopWithoutPlan(int count) {
    return '$count ohne geplanten Preis';
  }

  @override
  String get shopTotalsNote =>
      'Bezahlt zählt nur Artikel mit Preis. Der Unterschied vergleicht nur Artikel mit geplantem und bezahltem Preis.';

  @override
  String get shopKeepShopping => 'Weiter einkaufen';

  @override
  String get shopNotSaved => 'Der Einkauf ist noch nicht gespeichert.';

  @override
  String shopTicked(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel abgehakt',
      one: '1 Artikel abgehakt',
    );
    return '$_temp0';
  }

  @override
  String get shopLockedTitle => 'Was war geplant, was kam dazu?';

  @override
  String get shopLockedBody =>
      'Snacklist Premium zeigt nach jedem Einkauf, was auf der Liste stand und was unterwegs dazukam, auch von anderen im Haushalt.';

  @override
  String get shopLockedButton => 'Snacklist Premium ansehen';

  @override
  String get shopLoadFailed => 'Die Übersicht konnte nicht geladen werden.';

  @override
  String get shopStartByHand => 'Einkauf starten';

  @override
  String get shopStartByHandHint =>
      'Die Uhr läuft ab jetzt, die Liste, wie sie jetzt ist, gilt als geplant.';

  @override
  String get shopByOther => 'von jemand anderem';

  @override
  String get shopMarkFailed =>
      '„War geplant“ konnte nicht gespeichert werden. Versuch es noch mal.';

  @override
  String get subtotalsTotal => 'Gesamt';

  @override
  String subtotalsUnpriced(int count) {
    return '$count ohne Preis';
  }

  @override
  String subtotalsPriced(int count) {
    return '$count mit Preis';
  }

  @override
  String get subtotalsAllBought => 'alles gekauft';

  @override
  String subtotalsBought(String amount) {
    return '$amount gekauft';
  }

  @override
  String subtotalsOpen(String amount) {
    return '$amount offen';
  }

  @override
  String get subtotalsJump => 'Zum Laden in der Liste';

  @override
  String moneyAtLeast(String amount) {
    return 'mind. $amount';
  }

  @override
  String moneyAtLeastSpoken(String amount) {
    return 'mindestens $amount';
  }

  @override
  String moneyEstimate(String amount) {
    return '≈ $amount';
  }

  @override
  String moneyEstimateSpoken(String amount) {
    return 'etwa $amount';
  }

  @override
  String get voiceDefaultLabel => 'Siri, Alexa & KI nutzen:';

  @override
  String voiceDefaultHouseholdName(String household) {
    return 'Haushalt: $household';
  }

  @override
  String get voiceDefaultBack => 'Siri, Alexa & KI';

  @override
  String voiceDefaultListBody(String household) {
    return 'Was du sagst, ohne eine Liste zu nennen, landet in „$household“ auf dieser Liste.';
  }

  @override
  String get jh2StartHaveAccount => 'Ich habe schon ein Konto';

  @override
  String get jh2JoinExisting => 'Bestehendem Haushalt beitreten';

  @override
  String get jh2JoinCodeHeading => 'Gib deinen Einladungscode ein';

  @override
  String get jh2JoinCodeHelp =>
      'Die 8 Zeichen aus der Einladung. Sobald alle drin sind, siehst du den Haushalt.';

  @override
  String get jh2JoinCodeJoin => 'Beitreten';

  @override
  String jh2InvitedBy(String inviter, String household) {
    return '$inviter lädt dich zu „$household“ ein';
  }

  @override
  String jh2InvitedTo(String household) {
    return 'Du bist zu „$household“ eingeladen';
  }

  @override
  String jh2InvitedByInviter(String inviter) {
    return '$inviter lädt dich in einen Haushalt ein';
  }

  @override
  String get jh2InvitedToHousehold => 'Du bist in einen Haushalt eingeladen';

  @override
  String jh2PreviewMembers(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Mitglieder',
      one: '1 Mitglied',
    );
    return '$_temp0';
  }

  @override
  String jh2PreviewOpenItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count offene Einträge',
      one: '1 offener Eintrag',
    );
    return '$_temp0';
  }

  @override
  String get jh2CodeUnavailable =>
      'Diese Einladung gilt nicht mehr. Bitte um eine neue Einladung.';

  @override
  String get jh2CodeRateLimited =>
      'Gerade zu viele Versuche. Versuch es später noch einmal.';

  @override
  String get jh2InviteSheetBody => 'Hast du schon ein Snacklist-Konto?';

  @override
  String get jh2InviteSheetCreate => 'Konto erstellen';

  @override
  String jh2JoinRequestWaiting(String name) {
    return 'Deine Anfrage liegt bei „$name“. Ein Admin sieht dort deinen Namen und lässt dich rein. Deine Liste öffnet sich von selbst, sobald das passiert.';
  }

  @override
  String get jh2JoinRequestOwnList => 'Lieber eigene Liste anlegen';

  @override
  String get inviteQrPerson => 'QR-Code dieser Einladung';

  @override
  String get openAppText => 'Snacklist funktioniert in der App besser.';

  @override
  String get openAppAction => 'Öffnen';

  @override
  String get marketOpenInApp => 'In App öffnen';

  @override
  String get justAdded => 'Gerade hinzugefügt';

  @override
  String get suggestionsLoading => 'Vorschläge laden';

  @override
  String get suggestionStale => 'älterer Vorschlag, lädt noch';

  @override
  String get yourNameTitle => 'Wie sollen wir dich nennen?';

  @override
  String get yourNameBody =>
      'Alle in deinem Haushalt und die Menschen, die du einlädst, sehen diesen Namen. Du kannst ihn später ändern.';

  @override
  String get yourNameLabel => 'Dein Name';

  @override
  String get yourNameHint => 'z. B. Lea';

  @override
  String get yourNameInvalid => 'Gib einen Namen mit 1 bis 80 Zeichen ein.';

  @override
  String get yourNameConfirm => 'Ja, das bin ich';

  @override
  String get yourNameNotNow => 'Jetzt nicht';

  @override
  String get yourNameLoadFailed => 'Dein Name konnte nicht geladen werden.';

  @override
  String get yourNameOffline =>
      'Keine Internetverbindung. Dein Name wurde nicht gespeichert.';

  @override
  String get yourNameAdd => 'Namen eintragen';

  @override
  String get yourNameEditBody =>
      'Alle in deinem Haushalt und die Menschen, die du einlädst, sehen diesen Namen';

  @override
  String get flatYourNameBody =>
      'Alle, mit denen du Listen teilst, sehen diesen Namen. Das gilt auch für alle mit deinem Einladungslink oder Code. Du kannst ihn später ändern.';

  @override
  String get flatYourNameEditBody =>
      'Alle, mit denen du Listen teilst, sehen diesen Namen. Das gilt auch für alle mit deinem Einladungslink oder Code.';

  @override
  String get yourNameSaved => 'Name gespeichert';

  @override
  String get reportEntryAlso => 'Auch: Inhalte melden';

  @override
  String get reportContent => 'Inhalt melden';

  @override
  String get reportEntryHint =>
      'Nur wir lesen die Meldung, niemand in deinem Haushalt.';

  @override
  String get reportEntryHintList =>
      'Nur wir lesen die Meldung, niemand auf deiner Liste.';

  @override
  String get reportIntro =>
      'Hier meldest du Inhalte in Snacklist, die du für rechtswidrig hältst, zum Beispiel einen Eintrag, eine Liste, einen Haushaltsnamen oder ein Foto. Für Fragen oder Fehler nutze bitte Feedback oder support@snacklist.app. Dieses Formular ist kein Notruf: Ist jemand in akuter Gefahr, ruf sofort den örtlichen Notruf an, in der EU die 112.';

  @override
  String get reportIntroList =>
      'Hier meldest du Inhalte in Snacklist, die du für rechtswidrig hältst, zum Beispiel einen Eintrag, eine Liste, einen Listennamen oder ein Foto. Für Fragen oder Fehler nutze bitte Feedback oder support@snacklist.app. Dieses Formular ist kein Notruf: Ist jemand in akuter Gefahr, ruf sofort den örtlichen Notruf an, in der EU die 112.';

  @override
  String get reportRequired => 'Pflicht';

  @override
  String get reportRecommended => 'empfohlen';

  @override
  String get reportAbout => 'Worum geht es?';

  @override
  String get reportCategoryHate => 'Beleidigung, Bedrohung oder Hetze';

  @override
  String get reportCategoryPersonalRights =>
      'Verletzung meiner Persönlichkeitsrechte oder Privatsphäre (z. B. Foto von mir)';

  @override
  String get reportCategoryIp => 'Urheber- oder Markenrecht';

  @override
  String get reportCategoryCsam => 'Darstellung sexuellen Kindesmissbrauchs';

  @override
  String get reportCategoryDanger => 'Gefahr für Leben oder Sicherheit';

  @override
  String get reportCategoryOther => 'Anderer Rechtsverstoß';

  @override
  String get reportWhere => 'Wo ist der Inhalt?';

  @override
  String get reportWhereHelp =>
      'In der App wählen wir den Eintrag, die Liste oder das Foto für dich aus – bitte prüfe die Auswahl.';

  @override
  String get reportWhereChooseHelp =>
      'Wähle den Eintrag, die Liste oder den Haushaltsnamen. Je genauer, desto schneller finden wir ihn.';

  @override
  String get reportWhereChooseHelpList =>
      'Wähle den Eintrag, die Liste oder den Listennamen. Je genauer, desto schneller finden wir ihn.';

  @override
  String get reportWhereElsewhereHelp =>
      'Beschreibe, wo er ist: Name des Haushalts und der Liste und der genaue Text des Eintrags. Je genauer, desto schneller finden wir ihn.';

  @override
  String get reportWhereElsewhereHelpList =>
      'Beschreibe, wo er ist: der Name der Liste und der genaue Text des Eintrags. Je genauer, desto schneller finden wir ihn.';

  @override
  String get reportWhereChoose => 'Auswählen';

  @override
  String get reportWhereChange => 'Ändern';

  @override
  String get reportWhy => 'Warum ist der Inhalt rechtswidrig?';

  @override
  String get reportWhyHelp =>
      'Erkläre bitte so genau wie möglich, welches Recht verletzt wird und warum. Wenn es um deine eigenen Rechte geht, sag uns, in welcher Beziehung du zum Inhalt stehst.';

  @override
  String reportCounter(int count, int max) {
    final intl.NumberFormat countNumberFormat =
        intl.NumberFormat.decimalPattern(localeName);
    final String countString = countNumberFormat.format(count);
    final intl.NumberFormat maxNumberFormat = intl.NumberFormat.decimalPattern(
      localeName,
    );
    final String maxString = maxNumberFormat.format(max);

    return '$countString / $maxString';
  }

  @override
  String get reportName => 'Dein Name';

  @override
  String get reportEmail => 'Deine E-Mail-Adresse';

  @override
  String get reportContactHelp =>
      'Wir brauchen Namen und E-Mail-Adresse, um dir den Eingang zu bestätigen und dir unsere Entscheidung mitzuteilen. Ohne sie prüfen wir die Meldung trotzdem, können dir aber nicht antworten.';

  @override
  String get reportCsamNote =>
      'Bei Darstellungen sexuellen Kindesmissbrauchs kannst du ohne Namen und E-Mail-Adresse melden.';

  @override
  String get reportCsamAdd => 'Namen und E-Mail-Adresse angeben';

  @override
  String get reportGoodFaith =>
      'Ich bin in gutem Glauben davon überzeugt, dass meine Angaben und Vorwürfe in dieser Meldung richtig und vollständig sind.';

  @override
  String get reportScreenshot => 'Screenshot anhängen (optional)';

  @override
  String get reportScreenshotHelp =>
      'Verdecke darauf, was nichts mit der Meldung zu tun hat.';

  @override
  String get reportScreenshotAttached => 'Screenshot angehängt';

  @override
  String get reportScreenshotRemove => 'Entfernen';

  @override
  String get reportPrivacyLead => 'Wie wir mit deinen Angaben umgehen:';

  @override
  String get reportPrivacyLink => 'Datenschutzerklärung, Abschnitt 10';

  @override
  String get reportSend => 'Meldung senden';

  @override
  String get reportErrorAbout => 'Wähle, worum es geht.';

  @override
  String get reportErrorWhere => 'Wähle, wo der Inhalt ist.';

  @override
  String reportErrorShort(int count) {
    return 'Mindestens 20 Zeichen (noch $count).';
  }

  @override
  String get reportErrorLong => 'Höchstens 5.000 Zeichen.';

  @override
  String get reportErrorEmail => 'Prüfe die E-Mail-Adresse.';

  @override
  String get reportErrorGoodFaith =>
      'Bitte bestätige das, um die Meldung zu senden.';

  @override
  String get reportFailedRateLimited =>
      'Deine Meldung wurde nicht gesendet, weil gerade zu viele Meldungen ankommen. Deine Angaben sind noch da. Bitte versuch es in einer Stunde noch einmal oder schick sie per E-Mail an unsere Kontaktstelle support@snacklist.app: worum es geht, wo der Inhalt ist und warum er rechtswidrig ist. Auch so bearbeiten wir deine Meldung.';

  @override
  String get reportFailedUnavailable =>
      'Die Meldung konnte gerade nicht gesendet werden. Bitte versuch es gleich noch einmal oder schreib an support@snacklist.app.';

  @override
  String get reportFailedOffline =>
      'Keine Verbindung. Deine Angaben sind noch da: Bitte versuch es gleich noch einmal.';

  @override
  String get reportFailedScreenshotTooLarge =>
      'Der Screenshot ist zu groß. Entferne ihn und sende die Meldung noch einmal.';

  @override
  String get reportPickerSearch => 'Einträge und Listen suchen';

  @override
  String get reportPickerItems => 'Einträge';

  @override
  String get reportPickerLists => 'Listen';

  @override
  String get reportPickerHousehold => 'Name des Haushalts';

  @override
  String get reportPickerListName => 'Name der Liste';

  @override
  String get reportPickerElsewhere => 'Woanders';

  @override
  String get reportKindItem => 'Eintrag';

  @override
  String get reportKindList => 'Liste';

  @override
  String get reportKindHousehold => 'Haushalt';

  @override
  String reportQuoted(String name) {
    return '„$name“';
  }

  @override
  String reportItemContext(String list, String household) {
    return 'Liste „$list“ · $household';
  }

  @override
  String get reportSentTitle => 'Meldung gesendet';

  @override
  String get reportNumber => 'Nummer';

  @override
  String get reportCopyNumber => 'Nummer kopieren';

  @override
  String get reportCopied => 'Kopiert';

  @override
  String reportThanks(String ref) {
    return 'Danke, deine Meldung ist eingegangen. Nummer: $ref. Wir prüfen sie selbst – ohne automatische Entscheidung – und melden uns, wenn du eine E-Mail-Adresse angegeben hast.';
  }

  @override
  String reportMailed(String email) {
    return 'Eine Bestätigung ist an $email unterwegs.';
  }

  @override
  String get reportNotMailed =>
      'Du hast keine E-Mail-Adresse angegeben, darum können wir dir nicht antworten. Heb die Nummer auf, wenn du nachfragen willst.';

  @override
  String get reportNotInNotes =>
      'Meldungen stehen nicht unter Deine Notizen, und niemand in deinem Haushalt sieht sie.';

  @override
  String get reportNotInNotesList =>
      'Meldungen stehen nicht unter Deine Notizen, und niemand auf deiner Liste sieht sie.';

  @override
  String get reportDone => 'Fertig';

  @override
  String storeAppOpenFailed(String app) {
    return '$app ließ sich nicht öffnen.';
  }

  @override
  String storeAppOpen(String app) {
    return '$app öffnen';
  }

  @override
  String countryName(String code) {
    String _temp0 = intl.Intl.selectLogic(code, {
      'DE': 'Deutschland',
      'AT': 'Österreich',
      'CH': 'Schweiz',
      'FR': 'Frankreich',
      'NL': 'Niederlande',
      'PL': 'Polen',
      'IT': 'Italien',
      'ES': 'Spanien',
      'BE': 'Belgien',
      'CZ': 'Tschechien',
      'DK': 'Dänemark',
      'FI': 'Finnland',
      'HR': 'Kroatien',
      'HU': 'Ungarn',
      'IE': 'Irland',
      'LU': 'Luxemburg',
      'NO': 'Norwegen',
      'PT': 'Portugal',
      'RO': 'Rumänien',
      'SE': 'Schweden',
      'SI': 'Slowenien',
      'SK': 'Slowakei',
      'other': '$code',
    });
    return '$_temp0';
  }

  @override
  String chainQuestionOne(String chain, String country) {
    return 'Ist das $chain ($country)?';
  }

  @override
  String chainQuestionOneExisting(String store, String chain, String country) {
    return 'Ist dein „$store“ die Kette $chain ($country)?';
  }

  @override
  String chainQuestionApp(String app) {
    return 'Dann kannst du $app direkt aus der Liste öffnen.';
  }

  @override
  String get chainQuestionYes => 'Ja';

  @override
  String get chainQuestionKeep => 'Nein, so lassen';

  @override
  String get chainQuestionNo => 'Nein';

  @override
  String chainQuestionWhich(String store) {
    return 'Welches $store?';
  }

  @override
  String chainQuestionWhichExisting(String store) {
    return 'Welche Kette ist dein „$store“?';
  }

  @override
  String get chainQuestionNone => 'Keins davon';

  @override
  String chainWithCountry(String chain, String country) {
    return '$chain ($country)';
  }

  @override
  String marketStoreAppHint(String app) {
    return 'Der Pfeil neben dem Laden öffnet $app.';
  }

  @override
  String get storeAppTip => 'Öffnet die App des Ladens.';

  @override
  String chainCardProgress(int index, int total) {
    return '$index / $total';
  }

  @override
  String chainCardProgressLabel(int index, int total) {
    return 'Laden $index von $total';
  }

  @override
  String chainSuggestionPick(String chain, String country) {
    return '$chain ($country) wählen';
  }

  @override
  String get storeAppCardTitle => 'App';

  @override
  String get storeAppCardOpen => 'Öffnen';

  @override
  String get storeAppCardChoose => 'Welche App soll sich öffnen?';

  @override
  String storeChainLinked(String chain, String country) {
    return 'Zugeordnet: $chain · $country';
  }

  @override
  String get storeChainChange => 'Ändern';

  @override
  String get storeChainChangeLabel => 'Kette ändern';

  @override
  String get storeChainUnlink => 'Zuordnung aufheben';

  @override
  String get storeChainUnlinkLabel => 'Zuordnung zur Kette aufheben';

  @override
  String get storeChainConnect => 'Kette zuordnen';

  @override
  String get storeChainPickerTitle => 'Kette wählen';

  @override
  String get storeChainPickerSearch => 'Kette suchen';

  @override
  String get storeChainPickerEmpty => 'Keine Kette gefunden.';

  @override
  String get migrateBody =>
      'Erkannte Läden können einen Knopf für ihre App zeigen. Die Namen bleiben, wie du sie geschrieben hast.';

  @override
  String get migrateDone => 'Zugeordnet';

  @override
  String get addMatchTickOff => 'Abhaken';

  @override
  String addMatchReadded(String item) {
    return 'Wieder auf der Liste: $item';
  }

  @override
  String addMatchOnListHint(String name) {
    return '$name ist schon auf der Liste. Name zum Bearbeiten, Kästchen zum Abhaken.';
  }

  @override
  String addMatchOnListReaderHint(String name) {
    return '$name ist schon auf der Liste. Aktivieren zum Abhaken, Aktionen zum Bearbeiten.';
  }

  @override
  String placeNextTo(String name) {
    return 'Neben $name';
  }

  @override
  String get placeFirst => 'Ganz vorne';

  @override
  String chipPlace(String place) {
    return 'Platz in der Liste: $place';
  }

  @override
  String get placeFilter => 'Artikel suchen';

  @override
  String get shopAskQuiet =>
      'Nach „Nein“ fragen wir eine Stunde lang nicht mehr, und dieser Einkauf wird nicht erkannt.';

  @override
  String get detectedOwn => 'Aus deinen Häkchen erkannt';

  @override
  String detectedOther(String name) {
    return 'Aus den Häkchen von $name erkannt';
  }

  @override
  String detectedYouAndOther(String name) {
    return 'Aus deinen Häkchen und denen von $name erkannt';
  }

  @override
  String detectedTwoOthers(String name1, String name2) {
    return 'Aus den Häkchen von $name1 und $name2 erkannt';
  }

  @override
  String get tripNoDuration => 'Abgehakt, ohne Dauer';

  @override
  String get tripNotShopping => 'Kein Einkauf';

  @override
  String get tripNotShoppingBody =>
      'Kein Einkauf? Die Häkchen bleiben, aber die Reihenfolge lernt nicht mehr daraus.';

  @override
  String get tripNotShoppingConfirm => 'Entfernen';

  @override
  String get tripRemoved => 'Entfernt';

  @override
  String get tripRemoveFailed =>
      'Der Einkauf konnte nicht entfernt werden. Versuch es noch mal.';

  @override
  String detectedCardTitle(String store) {
    return 'Einkauf bei $store erkannt';
  }

  @override
  String get detectedCardTitleNoStore => 'Einkauf erkannt';

  @override
  String get detectedCardBody =>
      'Snacklist merkt sich, in welcher Reihenfolge du abhakst, und sortiert die Liste beim nächsten Mal so. Der Einkauf steht im Verlauf, für die anderen im Haushalt ohne Uhrzeit. Abschalten kannst du das in den Einstellungen unter „Einkäufe aus meinen Häkchen erkennen“.';

  @override
  String get detectedCardView => 'Ansehen';

  @override
  String get detectedCardGotIt => 'Verstanden';

  @override
  String get settingsTrips => 'Einkäufe';

  @override
  String get detectTrips => 'Einkäufe aus meinen Häkchen erkennen';

  @override
  String get accessKeysMcpBody => 'Für KI-Assistenten';

  @override
  String get accessAssistantsBody =>
      'Du kannst Snacklist in Claude oder ChatGPT nutzen, mit Snacklist Premium und je nach Claude- oder ChatGPT-Tarif und Land.';

  @override
  String get accessClaudeLink => 'Claude';

  @override
  String get accessChatGptLink => 'ChatGPT';

  @override
  String get accessKeysApiBody => 'Für eigene Skripte und Automationen';

  @override
  String accessHousehold(String household) {
    return 'Schlüssel für „$household“';
  }

  @override
  String accessList(String list) {
    return 'Schlüssel für „$list“';
  }

  @override
  String get tooManyAccessKeys =>
      'Höchstens 20 aktive Zugriffsschlüssel. Widerrufe erst einen.';

  @override
  String get accessKeySessionRequired =>
      'Zugriffsschlüssel kannst du nur hier in der App erstellen, während du angemeldet bist.';

  @override
  String storeDoneTitle(String store) {
    return '$store ist erledigt';
  }

  @override
  String get storeDoneOpen => 'App öffnen';

  @override
  String get settingsPush => 'Benachrichtigungen & Erinnerungen';

  @override
  String get pushHouseholdAdd => 'Wenn jemand etwas hinzufügt';

  @override
  String get pushHouseholdAddHint => 'Zum Beispiel „Lea hat Milch hinzugefügt“';

  @override
  String get pushBlocked =>
      'Mitteilungen sind für Snacklist ausgeschaltet. Erlaube sie in den Einstellungen deines Geräts.';

  @override
  String get pushNameHidden => 'Meinen Namen in Mitteilungen weglassen';

  @override
  String get pushNameLoadFailed =>
      'Die Einstellung für deinen Namen in Mitteilungen konnte nicht geladen werden.';

  @override
  String get shoppingDayTitle => 'Einkaufstag-Erinnerung';

  @override
  String get shoppingDayHint =>
      'Wähle deine Einkaufstage. Am Abend davor um 19 Uhr in der Zeitzone deines Geräts schickt Snacklist dir einen Hinweis aufs Handy.';

  @override
  String get shoppingDayBlocked =>
      'Mitteilungen sind für Snacklist ausgeschaltet. Schalte sie in den Einstellungen deines Handys ein.';

  @override
  String get guideFailed =>
      'Die Anleitung konnte nicht geladen werden. Bist du online?';

  @override
  String get guidesFailed =>
      'Die Anleitungen konnten nicht geladen werden. Bist du online?';

  @override
  String get guideMissing => 'Diese Anleitung gibt es nicht mehr.';

  @override
  String get guidesAll => 'Alle Anleitungen';

  @override
  String get remindersReadFailed =>
      'Deine Einkaufserinnerungen konnten nicht geladen werden.';

  @override
  String get remindersTitle => 'Einkaufserinnerungen';

  @override
  String get remindersEmpty => 'Noch keine Erinnerung.';

  @override
  String get reminderAdd => 'Erinnerung hinzufügen';

  @override
  String get reminderNew => 'Neue Erinnerung';

  @override
  String get reminderEdit => 'Erinnerung bearbeiten';

  @override
  String get reminderShoppingDay => 'Einkaufstag';

  @override
  String get reminderWhen => 'Wann';

  @override
  String get reminderDayBefore => 'Am Tag davor';

  @override
  String get reminderOnTheDay => 'Am Einkaufstag';

  @override
  String get reminderTime => 'Uhrzeit';

  @override
  String get reminderHour => 'Stunde';

  @override
  String get reminderMinute => 'Minute';

  @override
  String reminderLineDayBefore(String time) {
    return 'Am Tag davor, $time';
  }

  @override
  String reminderLineOnTheDay(String time) {
    return 'Am Einkaufstag, $time';
  }

  @override
  String reminderNext(String when) {
    return 'Nächste: $when';
  }

  @override
  String reminderSkipsToday(String time, String when) {
    return 'Gespeichert. Heute ist $time schon vorbei, die erste Erinnerung kommt am $when.';
  }

  @override
  String get reminderDuplicate => 'Diese Erinnerung hast du schon.';

  @override
  String reminderLimit(int count) {
    return 'Das sind $count Erinnerungen, mehr geht nicht. Lösch eine, um eine neue anzulegen.';
  }

  @override
  String get flatSwitch => 'Liste wechseln';

  @override
  String get flatPrivate => 'Nur du';

  @override
  String flatPeople(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Personen',
      one: 'Eine Person',
    );
    return '$_temp0';
  }

  @override
  String get flatDefault => 'Standard für Spracheingaben';

  @override
  String get flatPin => 'Als Standardliste festlegen';

  @override
  String get flatPinHint =>
      'Für Sprachbefehle ohne Listennamen und deine Einkaufserinnerungen.';

  @override
  String get flatPaused =>
      'Nenne beim Sprachbefehl die Liste oder wähle eine Standardliste. Bis dahin pausieren deine Einkaufserinnerungen.';

  @override
  String flatListInfo(String name) {
    return '$name verwalten';
  }

  @override
  String get flatStart =>
      'Erstelle deine erste Liste oder tritt mit einem Einladungscode bei.';

  @override
  String get flatCreateHint => 'Nur du siehst die Liste, bis du sie teilst.';

  @override
  String get flatNameError => 'Wähle einen Namen mit 1 bis 60 Zeichen.';

  @override
  String get flatHint => 'Zum Beispiel Baumarkt oder Geburtstag';

  @override
  String get flatLeave => 'Liste verlassen';

  @override
  String get flatDelete => 'Liste löschen';

  @override
  String flatLast(String name) {
    return 'Du bist die letzte Person auf „$name“. Wenn du die Liste löschst, gehen alle Artikel, der Verlauf und die gelernte Reihenfolge endgültig verloren.';
  }

  @override
  String flatOwnerLeave(String name) {
    return 'Die anderen behalten „$name“. Eine andere Person übernimmt die Liste. Du brauchst eine neue Einladung, um zurückzukommen.';
  }

  @override
  String get flatShare => 'Liste teilen';

  @override
  String flatWarning(String name) {
    return 'Wer „$name“ beitritt, kann Artikel sehen und ändern. Ihr teilt auch den bisherigen Verlauf, häufige Käufe, Mengen, die Reihenfolge im Laden und alle Fotos dieser Liste. Andere Listen bleiben privat.';
  }

  @override
  String get flatPreview =>
      'Wer den Link oder Code hat, sieht vor dem Beitritt deinen Namen, den Listennamen und einige Zahlen zur Liste. Teile die Einladung nur mit der gewünschten Person.';

  @override
  String flatShareText(String name, String link, String code) {
    return 'Mach mit auf meiner Einkaufsliste „$name“.\n$link\nEinladungscode $code';
  }

  @override
  String get flatPartners => 'Ihr teilt schon eine Liste';

  @override
  String flatConfirmInvite(String person, String name) {
    return '$person zu „$name“ einladen?';
  }

  @override
  String get flatOffers => 'Einladungen';

  @override
  String flatFrom(String name) {
    return 'Einladung von $name';
  }

  @override
  String get flatJoin => 'Liste beitreten';

  @override
  String get flatJoinPreview => 'Du bist zu dieser Liste eingeladen';

  @override
  String get flatJoinHint =>
      'Nur diese Liste wird geteilt. Du behältst deine eigenen Listen.';

  @override
  String flatRemove(String person, String name) {
    return '$person verliert den Zugriff auf „$name“. Andere gemeinsame Listen bleiben unverändert.';
  }

  @override
  String get agentSelected => 'Nur ausgewählte Listen';

  @override
  String get agentCreate => 'Ausgewählte Listen + neue Listen erstellen';

  @override
  String get agentAll => 'Alle jetzigen und künftigen Listen';

  @override
  String get agentCreateHelp =>
      'Der Assistent kann die hier ausgewählten Listen sowie private Listen, die er für dich erstellt, lesen und bearbeiten. Er kann auf diesen Listen auch Läden anlegen und umbenennen. Andere Listen bleiben privat.';

  @override
  String get agentAllHelp =>
      'Der Assistent kann Listen erstellen und alle deine Listen lesen und ändern, auch Läden darauf, auch Listen, die du später erstellst oder die später mit dir geteilt werden.';

  @override
  String get agentOnlyHelp =>
      'Der Assistent kann nur die hier ausgewählten Listen lesen und bearbeiten, auch Läden auf diesen Listen anlegen und umbenennen.';

  @override
  String get agentConnect => 'KI-Assistent verbinden';

  @override
  String get agentInstructions =>
      'Kopiere die Adresse und füge sie in deinem Assistenten als MCP-Server hinzu. Melde dich bei Snacklist an und wähle deine Listen. Du brauchst dafür keinen Schlüssel.';

  @override
  String get agentPasteSetup =>
      'Kopiere den Text. Öffne deine KI-App und füge ihn in den Chat ein.';

  @override
  String get agentManualSetup => 'Klappt nicht? Manuell einrichten';

  @override
  String get agentGuideStep1Title => 'Snacklist hinzufügen';

  @override
  String get agentGuideStep1Body =>
      'Suche in den Verbindungen deiner KI-App nach Snacklist. Fehlt der Eintrag, nutze die MCP-Serveradresse unter „Erweitert“.';

  @override
  String get agentGuideStep2Title => 'Bei Snacklist anmelden';

  @override
  String get agentGuideStep2Body =>
      'Melde dich mit dem Konto an, das du für diese Liste nutzt.';

  @override
  String get agentGuideStep3Title => 'Zugriff prüfen';

  @override
  String get agentGuideStep3Body =>
      'Listen und Rechte prüfen, bevor du zustimmst.';

  @override
  String agentSetupPrompt(String url) {
    return 'Installiere das Snacklist-Plugin oder den Snacklist-Connector. Falls beides fehlt, nutze den MCP-Server unter\n$url\nHilf mir bei der Einrichtung und zeig mir dann, was du tun kannst.';
  }

  @override
  String get agentCopySetup => 'Anleitung kopieren';

  @override
  String get agentAdvanced => 'Erweitert · Schlüssel und API';

  @override
  String get agentChoose => 'Listen auswählen';

  @override
  String get agentChooseHelp => 'Wähle eine oder mehrere Listen aus.';

  @override
  String get agentCreatePrivate => 'Private Listen erstellen';

  @override
  String get agentCreateHint =>
      'Dein Assistent sieht die Listen, die er für dich anlegt. Andere neue Listen sieht er nicht.';

  @override
  String get agentReview => 'Zugriff prüfen';

  @override
  String get agentAccess => 'Listenzugriff';

  @override
  String get agentAllNow => 'Aktuelle Listen';

  @override
  String get agentFuture =>
      'Der Assistent darf private Listen anlegen. Er erhält ohne erneute Nachfrage Zugriff auf alle Listen, die du künftig erstellst oder denen du beitrittst.';

  @override
  String get agentReviewOnly =>
      'Dein Assistent darf keine Listen erstellen und sieht keine neuen Listen.';

  @override
  String get agentReviewCreate =>
      'Dein Assistent darf private Listen für dich anlegen und nutzen. Andere Listen, die du erstellst oder denen du beitrittst, sieht er nicht.';

  @override
  String get agentReviewAll =>
      'Dein Assistent darf private Listen anlegen. Er erhält Zugriff auf alle Listen, die du später erstellst oder denen du beitrittst.';

  @override
  String get agentItems =>
      'Artikel lesen, hinzufügen, ändern, abhaken und entfernen. Häufige Einkäufe und Mengen sehen.';

  @override
  String get agentManage =>
      'Läden und Laufwege verwalten. Listen umbenennen, wenn du das darfst.';

  @override
  String agentRecipient(String client) {
    return '$client und sein Anbieter erhalten die Inhalte der freigegebenen Listen.';
  }

  @override
  String get agentReconnect =>
      'Um den Zugriff zu ändern, trenne den Assistenten und verbinde ihn erneut. Deine Listen bleiben in Snacklist.';

  @override
  String get agentUnknown =>
      'Nicht alle Rechte konnten geladen werden. Du kannst die Verbindung trotzdem trennen.';

  @override
  String get agentActive => 'Premium ist aktiv';

  @override
  String get agentSetupTitle => 'KI verbinden';

  @override
  String get agentStartTitle => 'Snacklist in der KI‑App öffnen';

  @override
  String get agentStartBody =>
      'Wähle „Verbinden“ und melde dich mit diesem Konto an.';

  @override
  String get agentChooseTitle => 'Listen auswählen';

  @override
  String get agentChooseBody =>
      'Wähle deine Listen und prüfe die Rechte vor der Freigabe.';

  @override
  String agentOpen(String client) {
    return '$client öffnen';
  }

  @override
  String get agentOther => 'Ich nutze einen anderen Assistenten';

  @override
  String get agentManual => 'Andere Assistenten';

  @override
  String get agentDirectory =>
      'Suche Snacklist in deiner KI-App. Wähle „Verbinden“ und melde dich an. Für MCP nutze diese Adresse.';

  @override
  String get agentDirectoryHelp =>
      'Die Optionen hängen von App und Tarif ab. Einrichtung unter Mehr → Integrationen & Zugänge.';

  @override
  String get agentCopyAddress => 'Adresse kopieren';

  @override
  String get agentCopyFailed =>
      'Kopieren fehlgeschlagen. Markiere die Adresse und kopiere sie manuell.';

  @override
  String get agentBackToList => 'Zurück zu meiner Liste';

  @override
  String get agentDisconnectBody =>
      'Dieser Assistent verliert den Zugriff auf alle deine Listen. Deine Listen und Artikel bleiben in Snacklist.';

  @override
  String get agentMoreHint => 'Assistenten und verbundene Apps';

  @override
  String get agentRefresh => 'Verbundene Apps aktualisieren';

  @override
  String get agentReadFailed => 'Verbundene Apps konnten nicht geladen werden.';

  @override
  String get agentCreates => 'Darf private Listen erstellen';

  @override
  String get agentNoLists => 'Keine Listen freigegeben';

  @override
  String agentPartialNames(String name, int count) {
    return '$name und $count weitere';
  }

  @override
  String get agentAdvancedHint => 'Serveradresse und Zugangsschlüssel';

  @override
  String get agentNewConnection => 'Weiteren Assistenten verbinden';

  @override
  String get agentAppDetails => 'App-Zugriff';

  @override
  String get agentWhenConnected => 'Verbindungsdetails';

  @override
  String get marketPersonalSettings => 'Listenfarbe, Darstellung und Sprache';

  @override
  String get agentListHelp => 'KI-Assistenten';

  @override
  String get agentGrantTitle => 'Zugriff unbestätigt';

  @override
  String get agentGrantFailed =>
      'Wir konnten deine Freigabe nicht bestätigen. Prüfe „Integrationen & Zugänge“. Falls die App dort steht, trenne sie vor einem neuen Versuch.';

  @override
  String agentDisconnected(String client) {
    return 'Verbindung mit $client getrennt.';
  }

  @override
  String get agentDisconnectFailed =>
      'Verbindung konnte nicht sicher getrennt werden. Prüfe den Zugriff und versuche es erneut.';

  @override
  String get accessKeyReadFailed =>
      'Deine Zugangsschlüssel konnten nicht geladen werden.';

  @override
  String get accessKeyChangeFailed =>
      'Änderung nicht bestätigt. Prüfe deine Zugangsschlüssel, bevor du es erneut versuchst.';

  @override
  String flatConsent(String name) {
    return 'Nur die Liste „$name“ wird für diese Verbindung freigegeben. Neue Listen bleiben privat.';
  }

  @override
  String flatArrived(String name, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count offene Artikel',
      one: 'ein offener Artikel',
      zero: 'keine offenen Artikel',
    );
    return '$name · $_temp0';
  }

  @override
  String flatAgentDetails(String listsStores, String client) {
    String _temp0 = intl.Intl.selectLogic(listsStores, {
      'on': ' Die App kann Läden und die Reihenfolge der Artikel bearbeiten und Listen mit den nötigen Rechten umbenennen.',
      'other': '',
    });
    return 'Artikel lesen, hinzufügen, ändern, abhaken und löschen. Auch häufige Käufe, Mengen und die Reihenfolge im Laden sind sichtbar.$_temp0 $client und sein Anbieter erhalten die freigegebenen Inhalte.';
  }

  @override
  String get flatAgentEmpty =>
      'Keine Liste freigegeben. Verbinde die App erneut, um eine Liste auszuwählen.';

  @override
  String get flatFirst => 'Deine erste Liste';

  @override
  String get flatNameTitle => 'Wie soll deine Liste heißen?';

  @override
  String get flatWelcome =>
      'Halte fest, was du brauchst. Teile jede Liste nur mit den Menschen, mit denen du dafür einkaufst.';

  @override
  String flatInvitePerson(String name) {
    return '$name einladen';
  }

  @override
  String flatCancelOffer(String name) {
    return 'Einladung für $name zurückziehen';
  }

  @override
  String get flatLimit =>
      'Du hast schon 20 Listen. Verlasse eine, bevor du eine neue erstellst oder einer weiteren beitrittst.';

  @override
  String get flatLegacyEnds =>
      'Die frühere Freischaltung dieser Liste endet ebenfalls. Dein eigenes Premium bleibt bestehen.';

  @override
  String get flatDraftUnavailable =>
      'Private Listen sind für dieses Konto gerade nicht verfügbar. Dein Entwurf bleibt auf diesem Gerät. Versuche es später erneut oder verwirf den Entwurf über Schließen.';

  @override
  String get flatChooseList => 'Liste auswählen';

  @override
  String flatShareCodeOnly(String name, String code) {
    return 'Mach mit auf meiner Einkaufsliste „$name“.\nEinladungscode $code';
  }

  @override
  String flatAccountOthers(String name) {
    return 'Die anderen behalten die Liste „$name“. Deine Einträge bleiben dort ohne deinen Namen.';
  }

  @override
  String flatAccountKept(String name, String names) {
    return 'Die Liste „$name“ bleibt für $names erhalten. Deine Einträge bleiben dort ohne deinen Namen.';
  }

  @override
  String flatAccountDeleted(String name) {
    return 'Nur du nutzt „$name“. Die Liste wird mit Verlauf, Kategorien und Läden gelöscht.';
  }

  @override
  String flatRemoved(String name) {
    return 'Du wurdest aus der Liste „$name“ entfernt. Alte Einladungen gelten für dich 30 Tage lang nicht. In dieser Zeit kannst du nur mit einer neuen Einladung vom Eigentümer oder einem Admin beitreten.';
  }

  @override
  String flatDictationTarget(String list) {
    return 'Auf „$list“';
  }

  @override
  String get flatDictationUnavailable =>
      'Nichts hinzugefügt. Öffne die gewünschte Liste und versuche es noch einmal.';

  @override
  String get flatCodeHelp =>
      'Gib alle 8 Zeichen aus deiner Einladung ein, um zu sehen, was geteilt wird.';

  @override
  String get flatNoGrantTitle => 'Keine Liste verfügbar';

  @override
  String get flatNoGrant =>
      'Du kannst nur eine einzeln geteilte oder private Liste verbinden. Im Moment steht dir keine solche Liste zur Verfügung.';

  @override
  String get marketListAccess =>
      'Wer beitritt, kann Artikel sehen und ändern. Ihr teilt auch bisherige und häufige Käufe, Mengen, die Reihenfolge im Laden und Fotos. Andere Listen bleiben privat.';

  @override
  String get marketHouseholdAccess =>
      'Wer beitritt, kann alle Listen in diesem Haushalt sehen und bearbeiten.';

  @override
  String get marketInvitePending => 'Eingeladen';

  @override
  String get marketCreateInvite => 'Link und Code erstellen';

  @override
  String get marketInviteWays => 'Link, Code oder QR';

  @override
  String get marketInviteCodeWays => 'Code oder QR';

  @override
  String get marketInviteOnce => 'Für eine Person · 7 Tage gültig';

  @override
  String marketDirectInvite(String name) {
    return '$name kann die Einladung unter „Listen“ annehmen. Erst dann ist die Liste geteilt.';
  }

  @override
  String get marketJoinApproval =>
      'Bei Links, Codes und QR-Codes entscheiden Admins. Persönliche Einladungen in der App sind bereits bestätigt.';

  @override
  String get marketShopTogether => 'Aus deinen anderen Listen';

  @override
  String get marketCreateCode => 'Code erstellen';

  @override
  String get marketInviteValidity => '7 Tage gültig';

  @override
  String get marketIncomingInvite => 'Einladung';

  @override
  String get marketOffersUnavailable =>
      'Einladungen konnten nicht abgerufen werden.';

  @override
  String get marketContactsUnavailable =>
      'Die Personen aus deinen anderen Listen konnten nicht geladen werden.';

  @override
  String get marketLastDrop => 'Der letzte Tropfen?';

  @override
  String get marketRemember =>
      'Schreib Olivenöl auf die Einkaufsliste, solange die Pfanne noch heiß ist.';

  @override
  String get marketRunningLow => 'Was wird knapp?';

  @override
  String get marketPickFirst => 'Tippe etwas an oder schreib unten, was fehlt.';

  @override
  String get marketStarterOil => 'Olivenöl';

  @override
  String get marketStarterSalt => 'Salz';

  @override
  String get marketStarterMilk => 'Milch';

  @override
  String get firstHelp => 'Was hilft dir jetzt?';

  @override
  String get firstJustList => 'Mir reicht die Liste';

  @override
  String get firstDinner => 'Mit KI kochen';

  @override
  String get firstTry => 'An einem Rezept ausprobieren';

  @override
  String get firstVoice => 'Per Sprache hinzufügen';

  @override
  String get firstFullHands => 'Wenn du die Hände voll hast';

  @override
  String get firstInvite => 'Jemanden einladen';

  @override
  String get firstTogether => 'Kostenlos zusammen einkaufen';

  @override
  String get firstVoiceTitle => 'Nächstes Mal einfach sagen.';

  @override
  String get firstSpeaker => 'Alexa';

  @override
  String firstSpeakerPhrase(String item) {
    return '„Alexa, sag Snacklist, füg $item hinzu.“';
  }

  @override
  String get firstSpeakerHint =>
      'Aktiviere den Snacklist-Skill in der Alexa-App und verknüpfe dein Snacklist-Konto.';

  @override
  String firstPhoneHint(String item) {
    return 'Melde dich auf deinem iPhone bei Snacklist an. Wenn Siri nachfragt, sag „$item“.';
  }

  @override
  String get firstSetupVoice => 'Anleitung öffnen';

  @override
  String get firstBack => 'Zurück zur Liste';

  @override
  String get firstExample => 'KI-Beispiel';

  @override
  String get firstTonight => 'Was gibt’s heute?';

  @override
  String get firstChooseMeal =>
      'Such dir ein Rezept aus, nach dem du deine KI fragen würdest. Das Beispiel läuft auf deinem Gerät.';

  @override
  String get firstEggs => 'Eier';

  @override
  String get firstBread => 'Brot';

  @override
  String get firstBasil => 'Basilikum';

  @override
  String get firstPasta => 'Spaghetti';

  @override
  String get firstBananas => 'Bananen';

  @override
  String get firstFlour => 'Mehl';

  @override
  String get firstToast => 'Eier auf Toast';

  @override
  String get firstTomatoPasta => 'Spaghetti mit Tomaten';

  @override
  String get firstPancakes => 'Bananenpfannkuchen';

  @override
  String get firstOnList => 'Auf der Liste';

  @override
  String firstAlready(String items) {
    return 'Schon auf der Liste · $items';
  }

  @override
  String get firstHome => 'Was hast du schon da?';

  @override
  String get firstTap => 'Tippe an, was du zu Hause hast.';

  @override
  String firstStillNeed(String items) {
    return 'Fehlt noch · $items';
  }

  @override
  String get firstNothing => 'Du hast an alles gedacht. Nichts hinzuzufügen.';

  @override
  String get firstAnother => 'Anderes Gericht wählen';

  @override
  String firstPreview(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel ansehen',
      one: '1 Artikel ansehen',
    );
    return '$_temp0';
  }

  @override
  String get firstOnly => 'Nur was noch fehlt.';

  @override
  String firstAsk(String meal) {
    return 'Heute gibt’s $meal. Setz auf die Liste, was noch fehlt.';
  }

  @override
  String firstHave(String meal, String items) {
    return 'Heute gibt’s $meal. $items haben wir. Setz den Rest auf die Liste.';
  }

  @override
  String firstJoin(String items, String last) {
    return '$items und $last';
  }

  @override
  String get firstFree => 'Vorschau. Hinzufügen ist kostenlos.';

  @override
  String firstAdd(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel hinzufügen',
      one: '1 Artikel hinzufügen',
    );
    return '$_temp0';
  }

  @override
  String get firstLeave => 'Liste so lassen';

  @override
  String get firstChange =>
      'Deine Liste hat sich geändert. Prüfe die Zutaten noch einmal.';

  @override
  String get firstRecheck =>
      'Deine Liste hat sich geändert. Schau nach, was noch fehlt.';

  @override
  String firstAdded(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Artikel hinzugefügt',
      one: '1 Artikel hinzugefügt',
    );
    return '$_temp0';
  }

  @override
  String get firstSaved => 'Deine Liste';

  @override
  String get firstChat => 'Nächstes Mal einfach fragen.';

  @override
  String get firstConnect =>
      'Mit Snacklist Premium kann deine eigene kompatible KI fehlende Zutaten direkt aus dem Chat hinzufügen.';

  @override
  String get firstPlans => 'Premium ansehen';

  @override
  String get firstKept => 'Bereit für den Einkauf.';

  @override
  String get firstKeptInfo =>
      'Deine Liste ist kostenlos. Füge weitere Artikel hinzu oder lade jemanden ein.';

  @override
  String get marketStarterPaste => 'Zahnpasta';

  @override
  String marketFirstAdd(String item) {
    return '$item hinzufügen';
  }

  @override
  String get marketCaughtUp => 'Alles erledigt.';

  @override
  String get marketNameStores => 'Name und Läden';

  @override
  String get marketStartEmpty => 'Mit leerer Liste starten';

  @override
  String get marketLocalDraft => 'Nur auf diesem Gerät';

  @override
  String get marketLocalInfo => 'Deine Liste ist privat, bis du sie teilst.';

  @override
  String get marketSetUp => 'Deine Liste wird eingerichtet …';

  @override
  String get marketDraftDiscard => 'Entwurf verwerfen?';

  @override
  String get marketDraftDiscardBody =>
      'Wenn du mit diesem Code beitrittst, wird dein Entwurf verworfen. Deine Artikel kommen nicht auf die geteilte Liste.';

  @override
  String get marketDraftJoin => 'Verwerfen und weiter';

  @override
  String get marketAccountSave =>
      'Erstell ein Konto, um deine Liste zu behalten und auf anderen Geräten zu nutzen.';

  @override
  String get marketInviteSync =>
      'Melde dich an, damit die geteilte Liste für alle aktuell bleibt.';

  @override
  String get marketSetupPaused => 'Deine Liste ist noch auf diesem Gerät.';
}
