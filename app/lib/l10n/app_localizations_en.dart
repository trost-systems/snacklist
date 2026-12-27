// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Snacklist';

  @override
  String get suggestionsTitle => 'Suggestions';

  @override
  String get suggestionsExisting => 'Already on your list';

  @override
  String get suggestionsSeparate => 'Add separately';

  @override
  String get suggestionsClose => 'Close suggestions';

  @override
  String get addFieldHint => 'What do you need?';

  @override
  String get addButton => 'Add';

  @override
  String get emptyList => 'Your list is empty. Type what you need below.';

  @override
  String get sortingItem => 'Sorting…';

  @override
  String get recentlyUsed => 'Recently used';

  @override
  String get readd => 'Back on the list';

  @override
  String itemDeleted(String name) {
    return '$name deleted';
  }

  @override
  String itemTicked(String name) {
    return '$name ticked off';
  }

  @override
  String itemTickedUndo(String name) {
    return 'Ticked: $name';
  }

  @override
  String itemAdded(String name) {
    return '$name added';
  }

  @override
  String itemReadded(String name) {
    return '$name back on the list';
  }

  @override
  String editSaidChanged(String changes) {
    return 'Changed $changes';
  }

  @override
  String editSaidRemoved(String fields) {
    return 'Removed $fields';
  }

  @override
  String editSaidAnd(String first, String last) {
    return '$first and $last';
  }

  @override
  String editSaidSet(String field, String value) {
    String _temp0 = intl.Intl.selectLogic(field, {
      'name': 'name',
      'brand': 'brand',
      'quantity': 'quantity',
      'details': 'details',
      'store': 'store',
      'category': 'category',
      'other': '$field',
    });
    return '$_temp0 to $value';
  }

  @override
  String editSaidField(String field) {
    String _temp0 = intl.Intl.selectLogic(field, {
      'brand': 'brand',
      'quantity': 'quantity',
      'details': 'details',
      'store': 'store',
      'category': 'category',
      'other': '$field',
    });
    return '$_temp0';
  }

  @override
  String get editSaidPlaceFirst => 'Moved to the top';

  @override
  String editSaidPlaceNextTo(String name) {
    return 'Moved next to $name';
  }

  @override
  String editSaidList(String list) {
    return 'Moved to the list $list';
  }

  @override
  String listTabArrived(int count, String list, String household) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'On list $list in household $household, $count open items',
      one: 'On list $list in household $household, 1 open item',
      zero: 'On list $list in household $household, no open items',
    );
    return '$_temp0';
  }

  @override
  String alreadyOnList(String name) {
    return '$name is already on the list';
  }

  @override
  String get dedupeMerge => 'Merge';

  @override
  String dedupeMerged(String item) {
    return 'Merged: $item';
  }

  @override
  String mergeRefused(String name) {
    return 'Couldn\'t merge $name';
  }

  @override
  String get dictationStart => 'Dictate';

  @override
  String get dictationStop => 'Stop dictation';

  @override
  String get dictationCancel => 'Cancel dictation';

  @override
  String get dictationSend => 'Add spoken items';

  @override
  String get dictationListening => 'Listening…';

  @override
  String get dictationUnavailable =>
      'Voice input isn\'t available. Allow microphone and speech recognition in Settings.';

  @override
  String get dictationNoOfflineSpeech =>
      'Dictation needs English offline speech recognition. Download it in the system settings or type the item instead.';

  @override
  String get dictationOfflineSpeechDownloading =>
      'Snacklist asked Android to download English offline speech recognition. Try again once it\'s installed, or type the item instead.';

  @override
  String get dictationNothingHeard => 'I didn\'t hear anything.';

  @override
  String get dictationNothingUnderstood =>
      'I didn\'t catch anything for the list.';

  @override
  String get dictationSplitFailed =>
      'No connection. The text is in the field; check it and tap Send on the keyboard.';

  @override
  String dictationAdded(String items) {
    return 'Added: $items.';
  }

  @override
  String dictationAlreadyOnList(String items) {
    return 'Already on the list: $items.';
  }

  @override
  String get dictationTooMany =>
      'More than thirty at once doesn\'t work; please say the rest again.';

  @override
  String get undo => 'Undo';

  @override
  String get editSheet => 'Edit';

  @override
  String get fieldName => 'Name';

  @override
  String get editNameRequired => 'Name required';

  @override
  String get fieldBrand => 'Brand';

  @override
  String get brandNone => 'no brand';

  @override
  String get itemQuantity => 'Quantity';

  @override
  String get quantityMinus => 'One less';

  @override
  String get quantityPlus => 'One more';

  @override
  String get fieldProperties => 'Details';

  @override
  String get propertiesExample => 'e.g. organic, 1 l';

  @override
  String get noStore => 'No store';

  @override
  String chipStore(String name) {
    return 'Store: $name';
  }

  @override
  String chipCategory(String name) {
    return 'Category: $name';
  }

  @override
  String get categoryAuto => 'Category: automatic';

  @override
  String get save => 'Save';

  @override
  String get cancel => 'Cancel';

  @override
  String get delete => 'Delete';

  @override
  String get syncOffline => 'Offline';

  @override
  String get syncOfflineLine =>
      'Your changes will sync once you\'re back online.';

  @override
  String get marketOfflineHint => 'We’ll sync when you’re back online.';

  @override
  String get marketSyncPaused => 'Sync paused';

  @override
  String get marketSyncPending => 'Saved on this device.';

  @override
  String get marketSyncLater => 'We’ll keep trying.';

  @override
  String get marketSyncShort => 'We’ll sync later.';

  @override
  String get marketSavedShort => 'Saved here.';

  @override
  String get marketRetry => 'Retry';

  @override
  String marketChangeFailed(String name) {
    return 'Couldn’t save changes to $name.';
  }

  @override
  String get syncOfflineLabel =>
      'Offline: Your changes will sync once you\'re back online.';

  @override
  String get syncFailing => 'Sync failing';

  @override
  String get syncFailingWord => 'Failing';

  @override
  String get syncFailingLine => 'Your changes are saved on this device.';

  @override
  String get syncFailingLabel =>
      'Sync failing: Your changes are saved on this device.';

  @override
  String get syncRetrying => 'Trying again';

  @override
  String get syncDetails => 'Show details';

  @override
  String get syncSynced => 'Synced';

  @override
  String get syncStillFailing => 'Still failing';

  @override
  String syncFailed(String name) {
    return 'Change rejected: $name';
  }

  @override
  String get inviteMember => 'Invite people';

  @override
  String get inviteScreenTitle => 'Shop together';

  @override
  String get signOut => 'Sign out';

  @override
  String get inviteTitle => 'Invite member';

  @override
  String get inviteBody =>
      'Enter this code in the app or share the link. The invite works for one person and is valid for 7 days.';

  @override
  String get inviteCodeLabel => 'Code';

  @override
  String get inviteLinkLabel => 'Link';

  @override
  String get copy => 'Copy';

  @override
  String get copied => 'Copied';

  @override
  String get copyFailed => 'Couldn’t copy. Try again.';

  @override
  String get close => 'Close';

  @override
  String get signInTitle => 'Sign in';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Sign in';

  @override
  String get signUp => 'Sign up';

  @override
  String get sendMagicLink => 'Email me a sign-in link';

  @override
  String get magicLinkSent =>
      'We sent you a sign-in link. Open it on this device.';

  @override
  String get signUpCheckEmail =>
      'Please confirm your email address with the link we sent you.';

  @override
  String get invalidEmail => 'Please enter a valid email address';

  @override
  String get passwordTooShort => 'At least 6 characters';

  @override
  String authFailed(String message) {
    return 'Sign-in failed: $message';
  }

  @override
  String get signInWithGoogle => 'Sign in with Google';

  @override
  String get signInWithApple => 'Sign in with Apple';

  @override
  String get signInCanceled => 'Sign-in canceled';

  @override
  String get continueWithEmail => 'Continue with email';

  @override
  String get orWithEmail => 'or with email';

  @override
  String get onboardingTitle => 'Welcome to Snacklist';

  @override
  String get onboardingBody =>
      'Snacklist shares one shopping list with everyone in your household. Create a new household or accept an invite.';

  @override
  String get householdName => 'Household name';

  @override
  String get householdNameDefault => 'Our household';

  @override
  String get householdNameHintFurther => 'e.g. Parents, flat, club';

  @override
  String get createHousehold => 'Create a household';

  @override
  String get inviteCode => 'Invite code';

  @override
  String get joinHousehold => 'Join household';

  @override
  String get joinTitle => 'Join a household';

  @override
  String get invalidInvite => 'This code is invalid or has expired.';

  @override
  String genericError(String message) {
    return 'Something went wrong: $message';
  }

  @override
  String get loading => 'Loading…';

  @override
  String get consentTitle => 'Allow access?';

  @override
  String consentSignedInAs(String email) {
    return 'Signed in as $email';
  }

  @override
  String consentHousehold(String name) {
    return 'Household: $name';
  }

  @override
  String consentWants(String client) {
    return '$client wants to:';
  }

  @override
  String consentListAccess(String client, String listsStores) {
    String _temp0 = intl.Intl.selectLogic(listsStores, {
      'on':
          ', create and rename lists and stores, and set the order in a store',
      'other': '',
    });
    return 'Read your shopping list. Can also add, change, tick off and remove items$_temp0. $client and its provider will receive your list contents.';
  }

  @override
  String get scopeOpenid => 'Confirm your sign-in';

  @override
  String get scopeEmail => 'Your email address';

  @override
  String get scopeProfile => 'Your name and profile';

  @override
  String get scopePhone => 'Your phone number';

  @override
  String get scopeOfflineAccess => 'Stay signed in';

  @override
  String get consentAllow => 'Allow';

  @override
  String get consentDeny => 'Deny';

  @override
  String get consentConnectedTitle => 'Connected';

  @override
  String get consentDeclinedTitle => 'Not connected';

  @override
  String consentDone(String client) {
    return 'Done, you can return to $client.';
  }

  @override
  String get consentDoneNoClient => 'Done, you can return to your app.';

  @override
  String consentDeclined(String client) {
    return 'Declined, you can return to $client.';
  }

  @override
  String get consentInvalid =>
      'This request is invalid or has expired. Start the connection again in your app.';

  @override
  String get consentErrorTitle => 'Connection expired';

  @override
  String get consentBackToList => 'Back to the list';

  @override
  String get accessTitle => 'Integrations & Access';

  @override
  String get mcpServer => 'MCP server';

  @override
  String get noTokens => 'No active access key.';

  @override
  String tokenHint(String hint) {
    return '…$hint';
  }

  @override
  String createdOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Created $dateString';
  }

  @override
  String lastUsedOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Last used $dateString';
  }

  @override
  String get neverUsed => 'Never used';

  @override
  String get createToken => 'Create access key';

  @override
  String get create => 'Create';

  @override
  String get tokenName => 'Name';

  @override
  String get tokenNameHint => 'e.g. Claude or Shortcuts';

  @override
  String get tokenCreated => 'Access key created';

  @override
  String get tokenShownOnce =>
      'Copy the access key now. It won\'t be shown again.';

  @override
  String get done => 'Done';

  @override
  String revokeToken(String name) {
    return 'Revoke $name';
  }

  @override
  String get revokeTokenTitle => 'Revoke access key?';

  @override
  String get revokeTokenBody => 'Apps using it lose access right away.';

  @override
  String get revoke => 'Revoke';

  @override
  String get tooManyTokens => 'At most 20 active access keys.';

  @override
  String get connectedApps => 'Connected apps';

  @override
  String get noConnectedApps => 'No apps connected yet.';

  @override
  String get siriHeader => 'Siri';

  @override
  String get siriThisIphone => 'Siri (this iPhone)';

  @override
  String get siriOtherIphone => 'Siri (other iPhone)';

  @override
  String get siriSayHint => 'For example, say “Hey Siri, Snacklist add”.';

  @override
  String get siriShowPhrases => 'Show Siri phrases';

  @override
  String siriOldShortcutHint(String name) {
    return 'You no longer need the old shortcut. You can delete its access key “$name”.';
  }

  @override
  String get siriPhrasesTitle => 'Siri phrases';

  @override
  String get siriPhrasesEnglish => 'In English';

  @override
  String get siriPhrasesGerman => 'In German';

  @override
  String siriPhrase(String phrase) {
    return '“$phrase”';
  }

  @override
  String get revokeSiriTitle => 'Revoke Siri access?';

  @override
  String get revokeSiriBody =>
      'Siri on that iPhone can no longer add items. Snacklist sets Siri up again the next time it starts there.';

  @override
  String connectedOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Connected $dateString';
  }

  @override
  String get disconnect => 'Disconnect';

  @override
  String disconnectApp(String name) {
    return 'Disconnect $name';
  }

  @override
  String disconnectTitle(String name) {
    return 'Disconnect $name?';
  }

  @override
  String get disconnectBody => 'The app loses access to your list right away.';

  @override
  String get categoriesHint =>
      'Items without a store, and stores without their own order, follow this order. Tap a category to rename it.';

  @override
  String get categoryName => 'Name';

  @override
  String get renameCategory => 'Rename category';

  @override
  String get addCategory => 'Add category';

  @override
  String deleteCategory(String name) {
    return 'Delete $name';
  }

  @override
  String get moveItemsTo => 'Move items to';

  @override
  String dragCategory(String name) {
    return 'Move $name';
  }

  @override
  String categoryPosition(int position, int count) {
    return '$position of $count';
  }

  @override
  String categoryNameTaken(String name) {
    return 'A category named “$name” already exists.';
  }

  @override
  String get catalogSaveFailed => 'The change could not be saved.';

  @override
  String get tooManyLists => 'A household can have up to 50 lists.';

  @override
  String get storeLayoutHint =>
      'Order the categories the way you walk through the store. Tap a category to rename it.';

  @override
  String newItemsFrom(int count, String name) {
    return '$count new from $name';
  }

  @override
  String newItems(int count) {
    return '$count new';
  }

  @override
  String get newItem => 'New';

  @override
  String storeSectionLabel(String store, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$store, $_temp0';
  }

  @override
  String itemsWord(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'items',
      one: 'item',
    );
    return '$_temp0';
  }

  @override
  String get expandSection => 'Expand';

  @override
  String get collapseSection => 'Collapse';

  @override
  String get listHint => 'Tap the box to tick off · Tap the name to edit';

  @override
  String get reorderNeedsConnection => 'Reordering needs a connection.';

  @override
  String suggestion(String label) {
    return 'Suggestion: $label';
  }

  @override
  String get dueSuggestions => 'Need these again?';

  @override
  String get account => 'Account';

  @override
  String get accountExport => 'Export my data';

  @override
  String get accountExportBody => 'Everything stored about you';

  @override
  String get accountDelete => 'Delete account';

  @override
  String get accountDeleteTitle => 'Delete account?';

  @override
  String get accountDeleteWhat =>
      'Your account, profile, access keys and connected apps will be deleted for good. This can\'t be undone.';

  @override
  String accountDeleteKept(String household, String names) {
    return 'The household “$household” stays with $names, list and all. Your items stay there, but without your name.';
  }

  @override
  String accountDeleteKeptUnnamed(String household) {
    return 'The household “$household” stays with the other members, list and all. Your items stay there, but without your name.';
  }

  @override
  String namesAnd(String first, String last) {
    return '$first and $last';
  }

  @override
  String accountDeleteDeleted(String household) {
    return 'You\'re the last member, so the household “$household” will be deleted with its list, history, categories and stores.';
  }

  @override
  String get accountDeleteNone =>
      'You\'re not in a household, so there\'s no shared data.';

  @override
  String get accountDeleteNoneList =>
      'You\'re not on a list, so there\'s no shared data.';

  @override
  String get accountDeleteExportHint =>
      'To keep a copy first, use “Export my data” under Account.';

  @override
  String get accountDeletePremium =>
      'You have Snacklist Premium. It belongs to your account and ends when you delete it. If you have a yearly subscription, Apple or Google keep billing you: cancel it first in the App Store or on Google Play.';

  @override
  String accountDeleteArchived(int count, String names) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Your archived households $names are deleted with your account.',
      one: 'Your archived household $names is deleted with your account.',
    );
    return '$_temp0';
  }

  @override
  String quotedName(String name) {
    return '“$name”';
  }

  @override
  String get accountDeletePremiumAck =>
      'I know: Premium ends. I will not get my money back on its own.';

  @override
  String get accountDeleteConfirmLabel => 'Type DELETE to confirm';

  @override
  String get accountDeleteConfirm => 'Delete for good';

  @override
  String get accountDeleteOffline =>
      'No internet connection. Your account was not deleted. Try again once you\'re online.';

  @override
  String accountDeleteFailed(String code) {
    return 'Deletion failed ($code). Your account was not deleted.';
  }

  @override
  String get accountDeleteCanceled => 'Canceled. Your account was not deleted.';

  @override
  String get accountFateOffline =>
      'No internet connection. Couldn\'t load what happens to your household.';

  @override
  String accountFateFailed(String code) {
    return 'Couldn\'t load what happens to your household ($code).';
  }

  @override
  String get accountDeletedNotice => 'Your account was deleted.';

  @override
  String get accountDeletedApple =>
      'If you signed in with Apple, remove “Snacklist” on your iPhone under Settings › [your name] › Sign-In & Security › Sign in with Apple.';

  @override
  String get exportDone => 'Data exported';

  @override
  String exportDoneAt(String path) {
    return 'Data exported: $path';
  }

  @override
  String get exportOffline =>
      'No internet connection. Your data was not exported.';

  @override
  String exportFailed(String code) {
    return 'Export failed ($code).';
  }

  @override
  String get tabList => 'List';

  @override
  String get tabMore => 'More';

  @override
  String get addSheetHint => 'Tap to add · ↵ takes the first suggestion';

  @override
  String get storeAuto => 'Store: automatic';

  @override
  String get chipStoreShort => 'Store';

  @override
  String get chipCategoryShort => 'Category';

  @override
  String storeAutoValue(String name) {
    return 'Store: automatic, $name';
  }

  @override
  String categoryAutoValue(String name) {
    return 'Category: automatic, $name';
  }

  @override
  String get typeToSuggest => 'Type to see suggestions';

  @override
  String get suggestionTyped => 'As typed';

  @override
  String get suggestionHistory => 'Bought before';

  @override
  String get suggestionPack => 'Other pack';

  @override
  String get suggestionVariant => 'Other kind';

  @override
  String get suggestionSize => 'Other size';

  @override
  String get suggestionBrand => 'Other brand';

  @override
  String get suggestionCatalog => 'From the catalog';

  @override
  String get suggestionDue => 'Due again';

  @override
  String get suggestionRecent => 'Recently used';

  @override
  String addedTo(String name, String store) {
    return 'Added: $name → $store';
  }

  @override
  String addedItem(String name) {
    return 'Added: $name';
  }

  @override
  String get clearInput => 'Clear';

  @override
  String listItemCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0';
  }

  @override
  String get household => 'Household';

  @override
  String get marketAppTitle => 'Store app';

  @override
  String get marketAppsTitle => 'Store apps';

  @override
  String get marketAppBenefit =>
      'At checkout, open the app right from your list.';

  @override
  String marketAppChoose(String store) {
    return 'Which app should your list open for “$store”?';
  }

  @override
  String get marketAppFind => 'Find a store app';

  @override
  String marketAppConnect(String app) {
    return 'Add $app shortcut';
  }

  @override
  String get marketAppSelect =>
      'Choose the apps you want to open from your list. You can change this later in Stores.';

  @override
  String get marketAppsConnect => 'Add selected shortcuts';

  @override
  String get marketAppLater => 'You can do this later in Stores.';

  @override
  String get marketAppNext => 'Next';

  @override
  String get marketAppSkip => 'Skip for now';

  @override
  String marketPhotoOpen(String item) {
    return 'View photo of $item';
  }

  @override
  String get marketPhotoHint =>
      'Pinch to zoom. Drag to pan. Swipe down to close at the original size.';

  @override
  String get marketPhotoError => 'Photo unavailable';

  @override
  String get marketStoreHint => 'Tap or drag a number to reorder.';

  @override
  String get marketStoreFirst => 'First stop';

  @override
  String marketStoreAfter(String name) {
    return 'After $name';
  }

  @override
  String marketStorePosition(int position, int total) {
    return 'Stop $position of $total';
  }

  @override
  String get marketStoreOrder => 'Which store first?';

  @override
  String get marketStoreShared => 'Everyone on this list sees the same order.';

  @override
  String get marketStoreChanged =>
      'The list has changed. Check the stores and try again.';

  @override
  String get marketStoreIntro => 'Add a store to group your groceries by stop.';

  @override
  String get marketStoreRename => 'Rename store';

  @override
  String get marketStoreRemove => 'Delete store';

  @override
  String get marketStoreAssign =>
      'Tap an item on your list to choose its store.';

  @override
  String marketStoreDeleteBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open items stay on the list under “No store”.',
      one: 'The item stays on your list under “No store”.',
      zero: 'No open items will move.',
    );
    return '$_temp0 The store’s aisle order will be lost.';
  }

  @override
  String get storesTitle => 'Stores';

  @override
  String get listEdit => 'Edit';

  @override
  String get noStoreRowHint => 'Categories for items without a store';

  @override
  String get storeAdd => 'Add store';

  @override
  String get deleteCategoryEverywhere => 'It disappears from every store.';

  @override
  String get storesHint =>
      'Drag the stores into the order you want on the list. Tap a store to rename it and order its categories.';

  @override
  String dragStore(String store) {
    return 'Move $store';
  }

  @override
  String get storeNew => 'New store';

  @override
  String get storeNewLabel => 'Add a new store';

  @override
  String get storeNameHint => 'Store name';

  @override
  String get storeCreateConfirm => 'Add store';

  @override
  String storeAddedAndSelected(String store) {
    return '$store added and selected';
  }

  @override
  String storeAdded(String store) {
    return '$store added';
  }

  @override
  String get storeSearch => 'Search stores';

  @override
  String storeRename(String store) {
    return 'Rename $store';
  }

  @override
  String storeDelete(String store) {
    return 'Delete $store';
  }

  @override
  String storeDeleteTitle(String store) {
    return 'Delete $store?';
  }

  @override
  String storeNameTaken(String name) {
    return 'A store named “$name” already exists.';
  }

  @override
  String get storesNeedConnection =>
      'Adding, renaming or deleting stores needs a connection.';

  @override
  String get storesEmpty => 'No stores yet.';

  @override
  String storeDeleteBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open items move to “No store”.',
      one: '1 open item moves to “No store”.',
      zero: 'This store has no open items.',
    );
    return '$_temp0 Its aisle order goes too.';
  }

  @override
  String get settingsTitle => 'Settings';

  @override
  String get appearance => 'Appearance';

  @override
  String get marketTheme => 'List theme';

  @override
  String get marketThemeHint =>
      'Only on this device. Others see their own colours.';

  @override
  String get marketThemeError => 'Couldn’t save your list theme. Try again.';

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
  String get themeLight => 'Light';

  @override
  String get themeDark => 'Dark';

  @override
  String get language => 'Language';

  @override
  String get languageSystem => 'Device language';

  @override
  String languageSystemNow(String language) {
    return 'Currently $language';
  }

  @override
  String languageSystemPicked(String language) {
    return 'Device language ($language)';
  }

  @override
  String get imprint => 'Imprint';

  @override
  String get privacy => 'Privacy';

  @override
  String get licenses => 'Licenses';

  @override
  String get privacyPolicy => 'Privacy policy';

  @override
  String get updatePatchTitle => 'Update ready';

  @override
  String get updatePatchBody =>
      'Snacklist has downloaded improvements. Restart the app to use them.';

  @override
  String get updatePatchAction => 'Restart';

  @override
  String get updateStoreTitle => 'New version available';

  @override
  String updateStoreBody(String version) {
    return 'Version $version is in the store. Update to get everything new.';
  }

  @override
  String get updateStoreAction => 'Update';

  @override
  String get updateRequiredTitle => 'Update Snacklist';

  @override
  String get updateRequiredBody =>
      'This version is no longer supported. Get the update from the store to keep using your lists.';

  @override
  String get updateLater => 'Later';

  @override
  String appVersion(String version) {
    return 'Version $version';
  }

  @override
  String get categoryProduce => 'Fruit & veg';

  @override
  String get categoryBakery => 'Bread & bakery';

  @override
  String get categoryChilled => 'Chilled';

  @override
  String get categoryMeat => 'Meat & fish';

  @override
  String get categoryPantry => 'Pantry';

  @override
  String get categorySweets => 'Sweets & snacks';

  @override
  String get categoryDrinks => 'Drinks';

  @override
  String get categoryFrozen => 'Frozen';

  @override
  String get categoryHousehold => 'Household';

  @override
  String get categoryDrugstore => '👶 Drugstore';

  @override
  String get categoryPaint => 'Paint & varnish';

  @override
  String get categoryPlumbing => 'Plumbing';

  @override
  String get categoryElectrical => 'Electrical & lighting';

  @override
  String get categoryTools => 'Tools';

  @override
  String get categoryFasteners => 'Screws & fixings';

  @override
  String get categoryBuilding => 'Wood & building';

  @override
  String get categoryGarden => 'Garden & plants';

  @override
  String get categoryOther => 'Other';

  @override
  String get analyticsConsentTitle => 'May Snacklist collect usage data?';

  @override
  String get analyticsConsentBody =>
      'Snacklist (run by Peter Trost) wants to see which features are used, find bugs, measure whether Snacklist pays for itself and switch new features on step by step. For that, Snacklist stores a random ID on this device and uses it to send pseudonymous usage data (for example about items, households and setup, which tips you see and how you use Siri, connected apps and AI assistants via MCP, and API keys), error reports, your household\'s ID and technical details of your device or browser to our service provider PostHog (servers in the EU). After you sign in, Snacklist also uses your account ID (the same one used for a purchase, not an e-mail address) as the ID at PostHog, so a purchase is tied to the same account. List contents, names and e-mail addresses are never sent. You can withdraw any time under More → Usage data. More in the';

  @override
  String get analyticsConsentPrivacyLink => 'privacy policy';

  @override
  String get analyticsAccept => 'Allow';

  @override
  String get analyticsDecline => 'Don\'t allow';

  @override
  String get analyticsSection => 'Usage data';

  @override
  String get analyticsToggle => 'Send usage data and error reports';

  @override
  String get analyticsToggleHint =>
      'Applies to this device. Turning it off deletes the ID on this device.';

  @override
  String copyInstallId(String id) {
    return 'Copy installation ID: $id';
  }

  @override
  String get sendTestError => 'Send a test error';

  @override
  String get feedbackRow => 'Send feedback';

  @override
  String get rateApp => 'Rate Snacklist';

  @override
  String get helpRow => 'Help & contact';

  @override
  String get feedbackMessage => 'Your message';

  @override
  String get feedbackMessageHint => 'What did you notice?';

  @override
  String get feedbackCategoryBug => 'Bug';

  @override
  String get feedbackCategoryIdea => 'Idea';

  @override
  String get feedbackCategoryOther => 'Other';

  @override
  String get feedbackCategories => 'Type (optional)';

  @override
  String get feedbackContact => 'Snacklist Support may contact me about this';

  @override
  String get feedbackAttachedTitle => 'Included:';

  @override
  String get feedbackSend => 'Send';

  @override
  String get feedbackRetry => 'Retry';

  @override
  String get feedbackSending => 'Sending…';

  @override
  String get feedbackThanks => 'Thanks!';

  @override
  String get feedbackFailed => 'Not sent. Check your connection and try again.';

  @override
  String get feedbackScreenshotRefused =>
      'The screenshot wasn\'t accepted. Switch it off to send your message without it.';

  @override
  String feedbackTooLong(int max) {
    return 'Up to $max characters';
  }

  @override
  String feedbackCounter(int count, int max) {
    return '$count / $max';
  }

  @override
  String get feedbackClose => 'Close';

  @override
  String get feedbackAttachedBasics => 'App version, device and language.';

  @override
  String get feedbackScreenName => 'Screen name';

  @override
  String get feedbackScreenshot => 'Screenshot';

  @override
  String get feedbackScreenshotNote =>
      'Shows everything that was on screen, including items and names from your household. Cover anything we shouldn\'t see first.';

  @override
  String get feedbackScreenshotNoteList =>
      'Shows everything that was on screen, including items and names from your list. Cover anything we shouldn\'t see first.';

  @override
  String get feedbackReviewScreenshot => 'Review screenshot';

  @override
  String get feedbackScreenshotExcluded => 'This screenshot won’t be sent.';

  @override
  String get feedbackScreenshotOpenFailed =>
      'Couldn’t open the screenshot. Your attachment is unchanged.';

  @override
  String get feedbackCoverGesture => 'Drag across anything you want to cover.';

  @override
  String get marketSupportAction => 'Contact support';

  @override
  String get marketSupportTeam => 'Snacklist Support';

  @override
  String get marketSupportRead => 'Read by support';

  @override
  String get marketSupportVote => 'Vote';

  @override
  String get marketSupportVoted => 'Voted';

  @override
  String get marketReportClear => 'Clear search';

  @override
  String get marketScreenName => 'Screen name';

  @override
  String get feedbackScreenshotPreview => 'Screenshot preview';

  @override
  String get feedbackAddScreenshot => 'Add screenshot';

  @override
  String get feedbackShakeTitle => 'Report a problem with this screen?';

  @override
  String get feedbackShakeWithScreenshot => 'With screenshot';

  @override
  String get feedbackShakeWithout => 'Without screenshot';

  @override
  String get feedbackShakeOffHint => 'Turn shaking off: More › Settings';

  @override
  String get feedbackAnnotateHint =>
      'Mark what\'s wrong. Cover anything nobody should see.';

  @override
  String get feedbackToolPen => 'Pen';

  @override
  String get feedbackToolRectangle => 'Rectangle';

  @override
  String get feedbackToolText => 'Text';

  @override
  String get feedbackToolCover => 'Cover';

  @override
  String get feedbackAnnotateTools => 'Tool';

  @override
  String get feedbackAnnotateUndo => 'Undo';

  @override
  String get feedbackAnnotateTextHint => 'Type here';

  @override
  String get feedbackAnnotateDone => 'Done';

  @override
  String get settingsFeedback => 'Feedback';

  @override
  String get shakeToFeedback => 'Shake to send feedback';

  @override
  String get shakeToFeedbackHint =>
      'Shake your phone to report a problem with the screen.';

  @override
  String get feedbackHubRow => 'Feedback & ideas';

  @override
  String feedbackHubUnread(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count updates',
      one: '1 update',
    );
    return '$_temp0';
  }

  @override
  String get feedbackWrite => 'Write to Snacklist Support';

  @override
  String get feedbackYourNotes => 'Your notes';

  @override
  String get feedbackNoNotes =>
      'No notes yet. What you write shows up here, with its status and the reply.';

  @override
  String get feedbackLoadFailed => 'Couldn\'t load.';

  @override
  String get feedbackStatusSent => 'Sent';

  @override
  String get feedbackStatusRead => 'Read';

  @override
  String get feedbackStatusPlanned => 'Planned';

  @override
  String feedbackStatusFixedIn(String version) {
    return 'Fixed in $version';
  }

  @override
  String get feedbackStatusFixed => 'Fixed';

  @override
  String get feedbackNewReply => 'New reply';

  @override
  String get feedbackNewStatus => 'New status';

  @override
  String get feedbackIdeas => 'Ideas being considered';

  @override
  String get feedbackIdeaConsidering => 'Being considered';

  @override
  String feedbackVote(String title, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count votes',
      one: '1 vote',
    );
    return '$title: +1, $_temp0';
  }

  @override
  String get feedbackIdeasNote => 'Snacklist Support writes the ideas.';

  @override
  String get feedbackVoteFailed => 'Your vote didn\'t go through. Try again.';

  @override
  String get feedbackNoteTitle => 'Your note';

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
    return '$when · read';
  }

  @override
  String feedbackReplyFrom(String when) {
    return 'Snacklist Support · $when';
  }

  @override
  String feedbackWhatsNew(String version) {
    return 'What\'s new in $version';
  }

  @override
  String get feedbackNoteMissing => 'This note can\'t be found.';

  @override
  String get onboardingCreateHint =>
      'Start a new list, then invite the people you shop with.';

  @override
  String get onboardingJoin => 'Join with an invite';

  @override
  String get onboardingJoinHint => 'You\'ve received a link or a code.';

  @override
  String get householdNameInvalid => 'Enter a name of 1 to 80 characters.';

  @override
  String get storesChoice => 'Stores';

  @override
  String get onboardingStoresHint =>
      'Pick the stores you shop at. Your list shows them in this order.';

  @override
  String get storeAddOwn => 'Add your own store';

  @override
  String get storeHardware => 'Hardware store';

  @override
  String get skipStores => 'Skip';

  @override
  String get marketSkipStoresHint =>
      'You can add stores later under List → Stores.';

  @override
  String get skipStoresHint =>
      'Start without stores. You can add them later under List → Edit.';

  @override
  String get householdOffline =>
      'No internet connection. Try again once you\'re online.';

  @override
  String get householdArchiveDisabled =>
      'Archiving isn\'t available right now. Your household stays as it is.';

  @override
  String get tooManyAttempts => 'Too many attempts. Please try again later.';

  @override
  String get inviteCheck => 'Continue';

  @override
  String get invitePreview => 'Household invitation';

  @override
  String get invitePartnerBody =>
      'Share the link or the code with the people you shop with. Each invite works for one person and is valid for 7 days.';

  @override
  String get later => 'Later';

  @override
  String get toTheList => 'Go to the list';

  @override
  String get startTagline => 'Your shopping list. Live on every phone.';

  @override
  String get startWelcome =>
      'Welcome! In two minutes your shared list is ready, with everything you need right now.';

  @override
  String get startGo => 'Get started';

  @override
  String get startLogIn => 'I already have an account';

  @override
  String get loginNew => 'New to Snacklist? Get started';

  @override
  String get joinerAccountWhy =>
      'You need an account so the shared list stays in sync with the household you were invited to.';

  @override
  String onboardingProgress(int step, int count) {
    return 'Step $step of $count';
  }

  @override
  String get onboardingBack => 'Back';

  @override
  String get onboardingNext => 'Continue';

  @override
  String get onboardingSkip => 'Skip';

  @override
  String get onboardingExit => 'Leave setup';

  @override
  String get onboardingExitTitle => 'Leave setup?';

  @override
  String get onboardingExitBody =>
      'What you\'ve entered so far stays saved on this device.';

  @override
  String get onboardingExitLogIn => 'Sign in instead';

  @override
  String get onboardingExitDiscard => 'Discard progress';

  @override
  String get onboardingExitStay => 'Continue setup';

  @override
  String get whoTitle => 'Who do you shop with?';

  @override
  String get whoBody =>
      'Pick all that apply. We use this for the name, the invite and your first tips.';

  @override
  String get kindPartner => 'Partner';

  @override
  String get kindFamily => 'Family';

  @override
  String get kindFlat => 'Flatmates';

  @override
  String get kindClub => 'Club or team';

  @override
  String get kindSolo => 'Just me';

  @override
  String get kindOther => 'Other';

  @override
  String get whoOtherLabel => 'Who else?';

  @override
  String get whoOtherHint => 'e.g. neighbours';

  @override
  String whoSeveral(String first) {
    return 'We\'ll start with “$first” and keep the others for later.';
  }

  @override
  String get nameTitle => 'What should your household be called?';

  @override
  String get nameBody =>
      'Everyone you invite sees this name. You can change it later.';

  @override
  String get householdNameFamily => 'Our family';

  @override
  String get householdNameFlat => 'Our flat';

  @override
  String get householdNameClub => 'Our club';

  @override
  String get householdNameSolo => 'My list';

  @override
  String get storesStepTitle => 'Where do you shop?';

  @override
  String get needTitle => 'What do you need right now?';

  @override
  String get needBody => 'Tap what should go on the list, or type it below.';

  @override
  String get needStaples =>
      'Milk,Bread,Eggs,Butter,Cheese,Bananas,Apples,Tomatoes,Pasta,Coffee,Yogurt,Toilet paper';

  @override
  String get needFieldLabel => 'Anything else?';

  @override
  String get needFieldHint => 'e.g. 2 cucumbers';

  @override
  String get needAdd => 'Add';

  @override
  String needListTitle(int count) {
    return 'On your list ($count)';
  }

  @override
  String needRemove(String name) {
    return 'Remove $name';
  }

  @override
  String needNext(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Continue with $count items',
      one: 'Continue with 1 item',
      zero: 'Continue',
    );
    return '$_temp0';
  }

  @override
  String get accountStepTitle => 'Create your account';

  @override
  String get accountStepBody =>
      'Almost done. Create an account to save your list and invite someone.';

  @override
  String get setupBusy => 'Setting up your household…';

  @override
  String get inviteStepPartner => 'Invite your partner';

  @override
  String get inviteStepFamily => 'Invite your family';

  @override
  String get inviteStepFlat => 'Invite your flatmates';

  @override
  String get inviteStepClub => 'Invite members';

  @override
  String get inviteStepOther => 'Invite someone';

  @override
  String get inviteStepBody =>
      'Share the link with the person you shop with. Each invite works for one person and is valid for 7 days.';

  @override
  String get inviteStepBodyClub =>
      'Send each member their own link. Everyone sees the same list.';

  @override
  String inviteStepWaiting(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items are already waiting on the list.',
      one: '1 item is already waiting on the list.',
    );
    return '$_temp0';
  }

  @override
  String get inviteAnother => 'Another invite';

  @override
  String get inviteJoined => 'Joined';

  @override
  String inviteJoinedName(String name) {
    return '$name joined';
  }

  @override
  String inviteShareTextCodeOnly(String code) {
    return 'Join our Snacklist household. Code: $code';
  }

  @override
  String get share => 'Share';

  @override
  String get copyLink => 'Copy link';

  @override
  String get copyCode => 'Copy code';

  @override
  String get linkCopied => 'Link copied';

  @override
  String get codeCopied => 'Code copied';

  @override
  String get invitesTitle => 'Invites';

  @override
  String get newInvite => 'New invite';

  @override
  String inviteValidUntil(DateTime date, DateTime time) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);
    final intl.DateFormat timeDateFormat = intl.DateFormat.Hm(localeName);
    final String timeString = timeDateFormat.format(time);

    return 'valid until $dateString, $timeString';
  }

  @override
  String get inviteRevoke => 'Revoke';

  @override
  String inviteRevokeLabel(String code) {
    return 'Revoke invite $code';
  }

  @override
  String get retry => 'Try again';

  @override
  String get lifetimeTitle => 'Snacklist Lifetime';

  @override
  String get lifetimeRowHint => 'Support Snacklist';

  @override
  String get lifetimeBody =>
      'One purchase for your account: Snacklist Lifetime supports the development of Snacklist.';

  @override
  String get lifetimeBuy => 'Continue to purchase';

  @override
  String get lifetimePriceInStore =>
      'The App Store or Google Play shows you the price before you buy.';

  @override
  String get lifetimeRestore => 'Restore purchase';

  @override
  String get lifetimePending => 'Waiting for approval';

  @override
  String get lifetimePendingBody =>
      'Snacklist Lifetime is unlocked as soon as the purchase is approved. This can take a while.';

  @override
  String get lifetimeUnlocking => 'Unlocking…';

  @override
  String get lifetimeUnlockDelayed =>
      'Your purchase went through; unlocking just takes longer than usual. It appears here by itself, so please don\'t buy again.';

  @override
  String get lifetimeBoughtTwice =>
      'Snacklist Lifetime was bought more than once. One of the purchases can be refunded.';

  @override
  String get lifetimeCanceled => 'Purchase canceled.';

  @override
  String get lifetimeComingSoon => 'Snacklist Lifetime is coming soon.';

  @override
  String get lifetimeStoreOffline =>
      'The store can\'t be reached right now. Check your connection.';

  @override
  String get lifetimeUsedElsewhere =>
      'This purchase belongs to another account or to an earlier household and stays there. It unlocks nothing here.';

  @override
  String get lifetimeNothingRestored => 'No earlier purchase found.';

  @override
  String lifetimeStoreFailed(String code) {
    return 'The purchase didn\'t go through ($code).';
  }

  @override
  String get lifetimeChecking =>
      'Checking whether your household has Snacklist Lifetime already…';

  @override
  String get lifetimeRefundLink =>
      'Bought it twice? How to get your money back';

  @override
  String get refundHelpTitle => 'Request a refund';

  @override
  String get refundHelpBody =>
      'Snacklist Premium belongs to your account. Only Apple refunds App Store purchases. For Google Play, ask Google within 48 hours of buying; after that, email us at support@snacklist.app and we\'ll look at your request. Your statutory rights are not affected.';

  @override
  String get refundHelpApple =>
      'iPhone: open reportaproblem.apple.com, sign in with your Apple Account, choose “Request a refund”, then Snacklist Premium.';

  @override
  String get refundHelpGoogle =>
      'Android, within 48 hours: open Google Play, tap your profile picture, then “Payments & subscriptions”, “Budget & order history”, choose Snacklist Premium and “Report a problem”. After that, email us with the order number (it starts with “GPA.”) or your Google account\'s email address.';

  @override
  String get refundHelpReason =>
      'As the reason, briefly say why you want your money back, for example: “I paid for Snacklist Premium twice.”';

  @override
  String get refundHelpAppleLink => 'Ask Apple';

  @override
  String get refundHelpGoogleLink => 'Ask Google';

  @override
  String get refundHelpFaqLink => 'More in the FAQ';

  @override
  String get joinTargetUnlocked =>
      'This household has an earlier unlock. Snacklist Premium itself applies to your account.';

  @override
  String get joinTargetUnlockedList =>
      'This list has an earlier unlock. Snacklist Premium itself applies to your account.';

  @override
  String get joinRefundLink =>
      'Bought Snacklist Lifetime recently? How to request a refund';

  @override
  String get joinLifetimeRefundLink => 'Ask Apple or Google for a refund';

  @override
  String get archivedTitle => 'Archived households';

  @override
  String get archivedEmpty => 'You haven\'t archived a household.';

  @override
  String get archivedUnlocked => 'With an earlier unlock';

  @override
  String archivedDeletesOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Will be deleted on $dateString';
  }

  @override
  String get archivedRestore => 'Restore';

  @override
  String archivedRestoreTitle(String household) {
    return 'Restore “$household”?';
  }

  @override
  String archivedRestoreBody(String household) {
    return 'You are a member of “$household” again. Your other households stay.';
  }

  @override
  String get premiumTitle => 'Snacklist Premium';

  @override
  String get premiumHeroTitle => 'From AI chat to shopping cart';

  @override
  String get premiumHeroBody =>
      'Snacklist Premium applies to your account across all your lists.';

  @override
  String get premiumBenefitAi =>
      'Connect your own AI assistant to add missing ingredients straight from chat.';

  @override
  String get premiumBenefitApi =>
      'You can also build your own automations to read and update your lists. For example, use the Snacklist API to set up a script that adds milk every Monday.';

  @override
  String get premiumRequires => 'AI assistant not included.';

  @override
  String get premiumContinueFree => 'Continue free';

  @override
  String get premiumBillingTitle => 'Yearly plan';

  @override
  String get premiumDemoReplay => 'Replay example';

  @override
  String get premiumAccount =>
      'Premium is for your account. Sharing stays free.';

  @override
  String get premiumLearn => 'Check compatibility';

  @override
  String get premiumCheckTitle => 'Can I connect my AI assistant?';

  @override
  String get premiumCheckBody =>
      'To see if your AI assistant can connect, send it this message before buying. It needs to be able to read and update lists on your plan.';

  @override
  String premiumPrompt(String url) {
    return 'Can you read and update my shopping list in Snacklist? Look for Snacklist in your app directory first. If it’s missing, check whether you can use $url as an MCP server. How do I connect you? Tell me what you can’t verify about my plan.';
  }

  @override
  String get premiumCopy => 'Copy message';

  @override
  String get premiumCopied => 'Copied! Paste it into your AI chat and send it.';

  @override
  String get premiumCopyFailed => 'Select the message and copy it manually.';

  @override
  String get premiumWho => 'Who gets Premium?';

  @override
  String get premiumMore => 'More Premium features';

  @override
  String get premiumDemoChat => 'Your AI chat';

  @override
  String get premiumDemoRecipe => 'Pizza Margherita';

  @override
  String get premiumDemoDough => 'Pizza dough';

  @override
  String get premiumDemoTomatoes => 'Tomatoes';

  @override
  String get premiumDemoCheese => 'Mozzarella';

  @override
  String get premiumDemoIngredients =>
      'Pizza dough, tomatoes, mozzarella, basil';

  @override
  String get premiumDemoRequest => 'We have basil. Add the rest to our list.';

  @override
  String get premiumDemoDone => 'Done.';

  @override
  String get premiumDemoTrip => 'At the store';

  @override
  String get premiumDemoPlay => 'Play example';

  @override
  String get premiumDemoPause => 'Pause example';

  @override
  String get premiumDemoDescription =>
      'You already have basil for the pizza. Your AI assistant adds only pizza dough, tomatoes and mozzarella to Snacklist and replies “Done.” At the store you check off those three items.';

  @override
  String get premiumShortTerms => 'Terms of Use';

  @override
  String get premiumShortEula => 'EULA';

  @override
  String get premiumShortPrivacy => 'Privacy';

  @override
  String get premiumShortRestore => 'Restore';

  @override
  String get premiumDetails => 'Details';

  @override
  String get premiumRenewal =>
      'Auto-renews yearly. Cancel in your app store at least 24 hours before the end of the term.';

  @override
  String premiumStatusRenews(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Snacklist Premium active (yearly, renews on $dateString)';
  }

  @override
  String premiumStatusEnds(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Snacklist Premium active (yearly, ends on $dateString)';
  }

  @override
  String get premiumStatusLifetime => 'Snacklist Premium Lifetime';

  @override
  String premiumWithVat(String period) {
    return '$period, incl. VAT';
  }

  @override
  String get premiumBetaPrivacyLink => 'More in the privacy policy';

  @override
  String get premiumBetaBody =>
      'You pay nothing, and nothing renews automatically. We\'ll let you know at least 4 weeks before the free unlock ends.';

  @override
  String get premiumStatusFree =>
      'Unlocked free of charge (testing and app review)';

  @override
  String get premiumStatusBeta =>
      'Free in the beta, until Snacklist Premium launches';

  @override
  String get premiumStatusBetaLifetime =>
      'Snacklist Premium Lifetime, free as a thank-you for the beta';

  @override
  String get premiumBetaLifetimeBody =>
      'You pay nothing, and nothing renews automatically. It is not a purchase. The unlock applies to your account for as long as it exists and we run Snacklist. If you delete the account, it ends. There is nothing to refund, because you paid nothing.';

  @override
  String get premiumChecking =>
      'Checking whether you already have Snacklist Premium…';

  @override
  String get premiumHouseholdOnly =>
      'This unlock applies to your household. Snacklist Premium itself applies to your account.';

  @override
  String get premiumListOnly =>
      'This unlock applies to this list. Snacklist Premium itself applies to your account.';

  @override
  String get premiumYearlyTitle => 'Yearly';

  @override
  String get premiumPerYear => 'per year';

  @override
  String get premiumLifetimeTitle => 'Lifetime';

  @override
  String get premiumOneTime => 'one-time';

  @override
  String get premiumLifetimeValue => 'Pay once, no subscription.';

  @override
  String get premiumYearlyTerms =>
      'Snacklist Premium yearly, 1 year. The plan renews automatically for another year unless you cancel it at least 24 hours before the end of the period. Your Apple or Google account is charged when you confirm the purchase and at every renewal. You can manage and cancel the plan in the App Store\'s or Google Play\'s subscription settings.';

  @override
  String get premiumHousehold =>
      'Premium applies to your account across all your lists. Everyone else can keep using the list for free.';

  @override
  String get premiumBuyYearlyShort => 'Subscribe yearly';

  @override
  String get premiumBuyLifetimeShort => 'Buy Lifetime';

  @override
  String premiumBuyYearly(String price) {
    return 'Subscribe yearly · $price';
  }

  @override
  String premiumBuyLifetime(String price) {
    return 'Buy Lifetime · $price';
  }

  @override
  String get premiumUnavailable =>
      'Snacklist Premium is not available right now.';

  @override
  String get premiumTermsLink => 'Terms of Use';

  @override
  String get premiumAppleEulaLink => 'Apple’s License Agreement (EULA)';

  @override
  String get premiumPrivacyLink => 'Privacy policy';

  @override
  String get premiumUsedElsewhereYearly =>
      'Your Apple or Google account already pays a yearly plan on another account. That yearly plan applies to that other account, not to the one you are signed in with here.';

  @override
  String get premiumTwoYearly =>
      'Two yearly plans are running. Each can only be cancelled by whoever took it out.';

  @override
  String get premiumWeb =>
      'You can buy Snacklist Premium in the iPhone or Android app. It is then unlocked here too, for your account.';

  @override
  String get premiumRefundYearly =>
      'The same goes for the yearly plan. Cancelling only stops the renewal; the current year is not refunded automatically.';

  @override
  String get premiumManage => 'Manage or cancel subscription';

  @override
  String get premiumManageWeb =>
      'You manage your yearly plan in the App Store or on Google Play.';

  @override
  String get premiumManageApple => 'App Store';

  @override
  String get premiumManageGoogle => 'Google Play';

  @override
  String premiumBillingIssue(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMMMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Apple or Google couldn\'t charge your yearly plan. Premium keeps running until $dateString. Check your payment method in the store.';
  }

  @override
  String get premiumLifetimeWhileYearly =>
      'A yearly plan is already running. It keeps running and being billed after the one-time purchase until it is cancelled; the rest of the plan year isn\'t refunded automatically. Only the person who took out the plan can cancel it, in [Manage subscriptions]. Snacklist can\'t cancel it.';

  @override
  String get premiumLifetimeWhileYearlySubscriber =>
      'You already have a yearly plan. It keeps running and being billed after the one-time purchase until it is cancelled; the rest of the plan year isn\'t refunded automatically. You can cancel it in [Manage subscription]. Snacklist can\'t cancel it.';

  @override
  String get premiumBuyAnyway => 'Buy anyway';

  @override
  String get premiumBillingContinues =>
      'Your Snacklist Premium yearly plan keeps running and is billed to your Apple or Google account until you cancel it. Deleting or leaving doesn\'t cancel it.';

  @override
  String get premiumBillingContinuesOther =>
      'A yearly plan for this household keeps running until it is cancelled.';

  @override
  String get premiumManageSubscription => 'Manage subscription';

  @override
  String get premiumContinueAnyway => 'Continue anyway';

  @override
  String get integrationPremiumTitle => 'Part of Snacklist Premium';

  @override
  String get integrationPremiumBody =>
      'AI assistants are part of Snacklist Premium. Your connections stay saved and work again as soon as you have Snacklist Premium.';

  @override
  String get integrationPremiumAi => 'AI assistants that support MCP';

  @override
  String get integrationPremiumBuy => 'Unlock Snacklist Premium';

  @override
  String get integrationPremiumSoon => 'Coming soon.';

  @override
  String get integrationPaused => 'Paused: needs Snacklist Premium';

  @override
  String get apiHeader => 'API';

  @override
  String get apiDocs => 'API documentation';

  @override
  String get noApiKeys => 'No active API key.';

  @override
  String get createApiKey => 'Create API key';

  @override
  String get apiKeyNameHint => 'e.g. Home Assistant';

  @override
  String get apiScopeRead => 'Read only';

  @override
  String get apiScopeReadBody =>
      'Reads the list, categories and stores. Changes nothing.';

  @override
  String get apiScopeReadWrite => 'Read and write';

  @override
  String get apiScopeReadWriteBody =>
      'Can also add, change, tick off and remove items, create and rename lists and stores, and set the order in a store.';

  @override
  String get listKeyReadBody =>
      'Reads the items and stores on this list. Changes nothing.';

  @override
  String get listKeyReadWriteBody =>
      'Can also edit items, stores and walking order, and rename this list with permission. This key cannot create lists.';

  @override
  String get apiKeyCreated => 'API key created';

  @override
  String get apiKeyShownOnce => 'Copy the key now. It won\'t be shown again.';

  @override
  String get revokeApiKeyTitle => 'Revoke API key?';

  @override
  String get revokeApiKeyBody => 'Scripts using it lose access right away.';

  @override
  String get tooManyApiKeys => 'At most 10 active API keys. Revoke one first.';

  @override
  String get apiKeySessionRequired =>
      'You can only create API keys here in the app while you\'re signed in.';

  @override
  String get apiDisabled => 'The API isn\'t available yet.';

  @override
  String lastActiveOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.yMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'Last active $dateString';
  }

  @override
  String get notActiveYet => 'Not active yet';

  @override
  String appDevice(String device) {
    return 'Approved on $device';
  }

  @override
  String appCanTitle(String name) {
    return 'What $name can do';
  }

  @override
  String get appCanEmail => 'See your email address.';

  @override
  String get appCanProfile => 'See your name.';

  @override
  String get appCanPhone => 'See your phone number.';

  @override
  String get appCanStay => 'Stay connected until you disconnect it.';

  @override
  String get copyEmail => 'Copy email address';

  @override
  String get tipEditTitle => 'Edit an item';

  @override
  String get tipEditBody =>
      'Tap the item name to change the quantity, brand, store and more.';

  @override
  String get tipAmountsTitle => 'Type the amount too';

  @override
  String get tipAmountsBody =>
      'Write “2 cucumbers” or “milk 2 l” and Snacklist picks up the amount.';

  @override
  String get tipDismiss => 'Hide tip';

  @override
  String get tooManyHouseholds =>
      'You are in 20 households already. Leave one before you create or join another.';

  @override
  String get householdSwitch => 'Switch household';

  @override
  String get householdsTitle => 'Your households';

  @override
  String householdMembers(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count members',
      one: '1 member',
    );
    return '$_temp0';
  }

  @override
  String householdOpenItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open',
      one: '1 open',
      zero: 'nothing open',
    );
    return '$_temp0';
  }

  @override
  String get householdCurrent => 'Shown';

  @override
  String get newHousehold => 'New household';

  @override
  String get joinWithCode => 'Join with a code';

  @override
  String voiceDefaultRow(String household) {
    return 'Siri, Alexa & AI use: $household';
  }

  @override
  String get voiceDefaultTitle => 'Default for Siri, Alexa & AI';

  @override
  String get voiceDefaultBody =>
      'What you tell Siri, Alexa or an AI assistant goes into this household.';

  @override
  String get voiceDefaultOn =>
      'Siri, Alexa and AI assistants use this household.';

  @override
  String voiceDefaultOff(String household) {
    return 'Siri, Alexa and AI assistants now use “$household”.';
  }

  @override
  String get householdPageTitle => 'Household';

  @override
  String get householdRename => 'Rename';

  @override
  String get householdRenameTitle => 'Rename household';

  @override
  String get householdMembersTitle => 'Members';

  @override
  String householdMemberYou(String name) {
    return '$name (you)';
  }

  @override
  String get householdMemberUnnamed => 'Unnamed';

  @override
  String get householdMembersFailed => 'The members could not be loaded.';

  @override
  String get leaveHousehold => 'Leave household';

  @override
  String leaveTitle(String household) {
    return 'Leave “$household”?';
  }

  @override
  String get leaveShared =>
      'The other members keep the list. You can only come back with a new invite.';

  @override
  String get leaveLast =>
      'You are the last member. The household is deleted with its list, history, categories and stores.';

  @override
  String leaveLifetimeEnds(String household) {
    return '“$household” has an earlier unlock that belongs to the household. You are the last member: if you leave, the household is deleted. That earlier unlock ends with it. Snacklist Lifetime that belongs to your account is not affected.';
  }

  @override
  String leaveArchiveOffer(String household) {
    return '“$household” has an earlier unlock that belongs to the household. You are the last member. Archive the household instead of deleting it: the list and that earlier unlock are kept, and you can bring it back under “More” later. If you don\'t bring it back within 24 months, it is deleted. Snacklist Lifetime that belongs to your account is not affected.';
  }

  @override
  String get leaveArchive => 'Archive and leave';

  @override
  String get leaveDelete => 'Delete and leave';

  @override
  String consentDefaultHousehold(String name) {
    return 'Works in your default household “$name”, and in any other of your households you name.';
  }

  @override
  String get voiceDefaultMake => 'Make default';

  @override
  String get defaultListTitle => 'List for Siri, Alexa & AI';

  @override
  String defaultListRow(String list) {
    return 'List: $list';
  }

  @override
  String get inviteSheetTitle => 'Invite people';

  @override
  String inviteSheetOpen(String name) {
    return 'Invite people to $name';
  }

  @override
  String get invitePersonTitle => 'For one person';

  @override
  String get invitePersonBody => 'A link for one person, valid for 7 days.';

  @override
  String get inviteJoinPageHint =>
      'Anyone with the link or code sees your name, the household\'s name and a few numbers about it before joining. Only share them with people you want to invite.';

  @override
  String get inviteGroupTitle => 'Group link';

  @override
  String get inviteGroupBody =>
      'For up to 50 people, valid for 30 days. Show the QR code or share the link.';

  @override
  String get inviteGroupCreate => 'Create group link';

  @override
  String inviteGroupUses(int count, int max) {
    return '$count of $max joined';
  }

  @override
  String get inviteGroupFull =>
      'This link is full: no one else can join with it.';

  @override
  String get inviteGroupRevoked =>
      'Link revoked: no one can join with it any more.';

  @override
  String get inviteGroupRevoke => 'Revoke link';

  @override
  String get inviteGroupRenew => 'Create new link';

  @override
  String get inviteGroupRevokeTitle => 'Revoke the group link?';

  @override
  String get inviteGroupRevokeBody =>
      'No one can join with the link any more. Everyone who joined stays in the household.';

  @override
  String get marketListRevokeBody =>
      'No one else can join with this link. People already on the list keep their access.';

  @override
  String get inviteGroupRevokeConfirm => 'Revoke';

  @override
  String get inviteGroupRenewTitle => 'Create a new link?';

  @override
  String get inviteGroupRenewBody =>
      'The current link stops working. Everyone who joined stays in the household.';

  @override
  String get inviteGroupQr => 'QR code of the group link';

  @override
  String get inviteJoinsTitle => 'Who joined';

  @override
  String get inviteJoinsEmpty => 'No one yet.';

  @override
  String inviteJoinedOn(DateTime date) {
    final intl.DateFormat dateDateFormat = intl.DateFormat.MMMd(localeName);
    final String dateString = dateDateFormat.format(date);

    return 'on $dateString';
  }

  @override
  String inviteShareKind(String kind, String name, String link, String code) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'partner':
          'I\'ve set up our shopping list in Snacklist. Join me: $link · Code: $code',
      'family':
          'Our family shopping list “$name” is on Snacklist now. Join us: $link · Code: $code',
      'flat':
          'Our flat\'s shopping list “$name” is on Snacklist now. Join us: $link · Code: $code',
      'club':
          'We\'re planning the shopping for “$name” in Snacklist. Join in: $link · Code: $code',
      'solo':
          'I\'m sharing my shopping list “$name” in Snacklist with you: $link · Code: $code',
      'other': 'Join our Snacklist household: $link · Code: $code',
    });
    return '$_temp0';
  }

  @override
  String get householdRoleOwner => 'Owner';

  @override
  String get householdRoleAdmin => 'Admin';

  @override
  String memberActions(String name) {
    return 'Options for $name';
  }

  @override
  String get memberMakeAdmin => 'Make admin';

  @override
  String get memberRemoveAdmin => 'Remove admin rights';

  @override
  String get memberRemove => 'Remove from household';

  @override
  String memberRemoveTitle(String name) {
    return 'Remove $name?';
  }

  @override
  String memberRemoveBody(String name, String household) {
    return '$name will no longer see the list of “$household” and can\'t come back through earlier invites or the current group link. For the next 30 days, only a new invite or a new group link from an admin brings them back.';
  }

  @override
  String get memberRemoveConfirm => 'Remove';

  @override
  String householdRemovedNotice(String name) {
    return 'You were removed from the household “$name”. For 30 days, old invites won\'t let you back in. In that time you can only rejoin through a new invite from the owner or an admin.';
  }

  @override
  String householdGoneNotice(String name) {
    return 'You\'re no longer a member of “$name”.';
  }

  @override
  String get householdNotAdmin => 'Only admins can do that.';

  @override
  String get householdCannotRemove => 'You can\'t remove this person.';

  @override
  String get invitePaste => 'Paste invite';

  @override
  String get invitePasteNothing =>
      'There\'s no invite link or code on the clipboard.';

  @override
  String get invitePasteWaiting => 'Invite saved. Sign in to join.';

  @override
  String get householdNotOwner =>
      'Only the household\'s owner can make people admins.';

  @override
  String get listNotOwner => 'Only the list\'s owner can make people admins.';

  @override
  String get listsTitle => 'Lists';

  @override
  String get listMain => 'Shopping list';

  @override
  String get listNew => 'New list';

  @override
  String get listNameLabel => 'List name';

  @override
  String listAdded(String name) {
    return 'List “$name” added';
  }

  @override
  String get listRenameTitle => 'Rename list';

  @override
  String listActions(String name) {
    return 'Actions for “$name”';
  }

  @override
  String get listMoveUp => 'Move up';

  @override
  String get listMoveDown => 'Move down';

  @override
  String listDeleteTitle(String name) {
    return 'Delete “$name”?';
  }

  @override
  String listDeleteBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'The $count open items on it will be deleted too.',
      one: 'The 1 open item on it will be deleted too.',
      zero: 'Nothing is open on this list.',
    );
    return '$_temp0';
  }

  @override
  String get listsNeedConnection =>
      'Lists can only be added, renamed, sorted or deleted with a connection.';

  @override
  String onListAlready(String name, String list) {
    return '“$name” is already on “$list”.';
  }

  @override
  String get editList => 'List';

  @override
  String get claimMine => 'I\'ll bring it';

  @override
  String get claimAmount => 'How much?';

  @override
  String get claimAmountHint => 'e.g. 2';

  @override
  String claimBy(String name) {
    return '$name\'s bringing it';
  }

  @override
  String claimByAmount(String name, String amount) {
    return '$name\'s bringing $amount';
  }

  @override
  String get claimYou => 'You\'re bringing it';

  @override
  String claimYouAmount(String amount) {
    return 'You\'re bringing $amount';
  }

  @override
  String get claimSomeone => 'Someone';

  @override
  String joinRequestSent(String name) {
    return 'Request sent. An admin of “$name” needs to approve it.';
  }

  @override
  String get joinDeclinedRecently =>
      'Your request to join this household was declined recently. You can ask again after 24 hours.';

  @override
  String get joinDeclinedRecentlyList =>
      'Your request to join this list was declined recently. You can ask again after 24 hours.';

  @override
  String get joinRequestWithdraw => 'Withdraw request';

  @override
  String get joinRequestToList => 'Go to the list';

  @override
  String get joinRequestCreateOwn => 'Create your own household';

  @override
  String joinApprovedNotice(String name) {
    return 'You\'re now in “$name”.';
  }

  @override
  String joinDeclinedNotice(String name) {
    return 'Your request to join “$name” wasn\'t accepted.';
  }

  @override
  String get joinRequestPending => 'Request pending';

  @override
  String joinRequestWithdrawFor(String name) {
    return 'Withdraw your request for “$name”?';
  }

  @override
  String get joinApprovalToggle => 'Confirm new members';

  @override
  String get joinApprovalHint => 'New people wait until an admin lets them in.';

  @override
  String get joinRequestsTitle => 'Join requests';

  @override
  String joinRequestsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open requests',
      one: '1 open request',
    );
    return '$_temp0';
  }

  @override
  String get joinRequestsNone => 'No open requests.';

  @override
  String get joinRequestsFailed => 'Couldn\'t load the requests.';

  @override
  String get joinRequestApprove => 'Approve';

  @override
  String get joinRequestInviteFull =>
      'The invite for this request is full. Send a new link. Once it\'s opened, you can let them in.';

  @override
  String get joinRequestDecline => 'Decline';

  @override
  String get hintInviteTitle => 'Shop together';

  @override
  String get hintInviteBody => 'Invite someone to use the list together.';

  @override
  String get hintInviteAction => 'Invite';

  @override
  String get hintStoreOrderTitle => 'Sorted like your store';

  @override
  String get hintStoreOrderBody =>
      'Here you can sort the categories in the order you walk through the store.';

  @override
  String get hintAddStoreTitle => 'Another store?';

  @override
  String get hintAddStoreBody => 'Here you can add more stores you shop at.';

  @override
  String get hintDictationTitle => 'Just say it';

  @override
  String get hintDictationBody =>
      'Tap the mic and say: “milk, two cucumbers and toilet paper”.';

  @override
  String get hintAssistantTitle => 'Even better with AI & automation';

  @override
  String get hintAssistantBody =>
      'Let your AI assistant manage your list, or use the API to build automations.';

  @override
  String get hintAssistantAction => 'Manage access';

  @override
  String get hintSiriTitle => 'Add with Siri';

  @override
  String get hintSiriBody =>
      'Say “Hey Siri, Snacklist add” when your hands are full.';

  @override
  String get hintWidgetTitle => 'Your list on the home screen';

  @override
  String get hintWidgetBody =>
      'Add the Snacklist widget by pressing and holding your phone\'s home screen.';

  @override
  String get hintOwnHouseholdTitle => 'A list of your own';

  @override
  String get hintOwnHouseholdBody =>
      'Someone else created this household. You can create your own too, for example just for you.';

  @override
  String get hintSecondHouseholdTitle => 'Another list?';

  @override
  String get hintSecondHouseholdBody =>
      'For your club or flat: create a second household.';

  @override
  String get hintAddHouseholdAction => 'Create a household';

  @override
  String get hintDismissedNotice => 'All tips under More → Tips.';

  @override
  String get hintsTitle => 'Tips';

  @override
  String get checklistTitle => 'First steps';

  @override
  String get checklistDismiss => 'Hide first steps';

  @override
  String checklistProgress(int done, int total) {
    return '$done of $total';
  }

  @override
  String get checklistStarted => 'List started';

  @override
  String get checklistJoinedList => 'Joined the list';

  @override
  String get checklistJoined => 'Joined the household';

  @override
  String checklistInvite(String kind) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'partner': 'Invite your partner',
      'family': 'Invite your family',
      'flat': 'Invite your flatmates',
      'club': 'Invite members',
      'other': 'Invite someone',
    });
    return '$_temp0';
  }

  @override
  String checklistInviteBody(String kind) {
    String _temp0 = intl.Intl.selectLogic(kind, {
      'club': 'Everyone sees the same list and can add to it.',
      'other': 'They see your items right away and can add their own.',
    });
    return '$_temp0';
  }

  @override
  String get checklistShop => 'Go shopping once';

  @override
  String get checklistAssistant => 'Connect an AI assistant';

  @override
  String get checklistAssistantBody =>
      'Under More → Integrations & Access. It can add things to your list.';

  @override
  String get checklistOpen => 'Open';

  @override
  String checklistDone(String step) {
    return '$step, done';
  }

  @override
  String get tabHistory => 'History';

  @override
  String get historyShowByStore => 'Show by store';

  @override
  String get historyShowByDate => 'Show by date';

  @override
  String get tripAdd => 'Log a trip';

  @override
  String get tripAddShort => 'Log';

  @override
  String get tripEdit => 'Edit trip';

  @override
  String tripAddAt(String store) {
    return 'Log a trip to $store';
  }

  @override
  String get historyEmptyTitle => 'No trips yet';

  @override
  String get historyEmptyBody =>
      'After shopping, log what you bought. Later you can look up what you got where, and when.';

  @override
  String get historyLoadFailed => 'The history couldn\'t be loaded.';

  @override
  String get historyThisWeek => 'This week';

  @override
  String get historyLastWeek => 'Last week';

  @override
  String historyDayFilter(DateTime day) {
    final intl.DateFormat dayDateFormat = intl.DateFormat.MMMMd(localeName);
    final String dayString = dayDateFormat.format(day);

    return 'Trips on $dayString';
  }

  @override
  String get historyDayClear => 'Show all trips';

  @override
  String get historyDayEmpty => 'No trips on this day';

  @override
  String historyDayLabel(String date, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count trips',
      one: '1 trip',
    );
    return '$date, $_temp0';
  }

  @override
  String get historyStoreEmpty => 'No trips yet';

  @override
  String get historyLockedTitle => 'See older trips with Snacklist Premium';

  @override
  String historyLockedCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count older trips',
      one: '1 older trip',
    );
    return '$_temp0';
  }

  @override
  String historyDayLocked(String date) {
    return '$date, older trips with Snacklist Premium';
  }

  @override
  String get tripStoreMissing => 'Pick a store.';

  @override
  String get tripStoreGone => 'This store was deleted.';

  @override
  String get previousMonth => 'Previous month';

  @override
  String get nextMonth => 'Next month';

  @override
  String get dayToday => 'Today';

  @override
  String get dayYesterday => 'Yesterday';

  @override
  String get tripStore => 'Store';

  @override
  String get tripDay => 'When';

  @override
  String get tripOtherDay => 'Other day';

  @override
  String get tripItems => 'Bought';

  @override
  String get tripItemName => 'Item';

  @override
  String get tripAddItem => 'Add item';

  @override
  String tripRemoveItem(String name) {
    return 'Remove $name';
  }

  @override
  String get tripDelete => 'Delete trip';

  @override
  String get tripDeleteTitle => 'Delete this trip?';

  @override
  String get tripDeleteBody =>
      'The trip disappears from everyone\'s history in the household.';

  @override
  String get tripDeleteFailed =>
      'The trip couldn\'t be deleted. Please try again.';

  @override
  String get tripSaveFailed => 'The trip couldn\'t be saved. Please try again.';

  @override
  String tripItemCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0';
  }

  @override
  String tripSummaryMore(String names, int count) {
    return '$names and $count more';
  }

  @override
  String get priceAdd => 'Price';

  @override
  String priceChipEmpty(String name) {
    return 'Price for $name';
  }

  @override
  String priceChipSet(String name, String amount) {
    return 'Price for $name: $amount, change';
  }

  @override
  String get priceField => 'Price';

  @override
  String get weightField => 'Weight in kg';

  @override
  String get pricePerPiece => 'per item';

  @override
  String get pricePerKg => 'per kg';

  @override
  String get pricePerLitre => 'per l';

  @override
  String get priceUnitLitre => 'l';

  @override
  String get volumeField => 'Amount in l';

  @override
  String get volumeErrorEmpty => 'Enter the amount.';

  @override
  String get volumeErrorZero => 'The amount must be over 0 ml.';

  @override
  String get volumeErrorTooLarge => 'At most 50 l.';

  @override
  String get priceLine => 'Total';

  @override
  String get priceBasisLabel => 'Price is';

  @override
  String get priceUnitPiece => 'Item';

  @override
  String get priceUnitKg => 'kg';

  @override
  String get priceUnitLabel => 'Unit';

  @override
  String get priceCountLess => 'One less';

  @override
  String get priceCountMore => 'One more';

  @override
  String priceTogether(String amount) {
    return 'Altogether $amount';
  }

  @override
  String priceUnitIs(String amount, String per) {
    return 'That is $amount $per';
  }

  @override
  String priceTotalAfter(String amount) {
    return 'New total $amount';
  }

  @override
  String priceDearer(String amount) {
    return '$amount more than last time';
  }

  @override
  String priceCheaper(String amount) {
    return '$amount less than last time';
  }

  @override
  String get priceSame => 'Same as last time';

  @override
  String get priceErrorEmpty => 'Enter a price.';

  @override
  String priceErrorTooLarge(String min, String max) {
    return 'Between $min and $max per item.';
  }

  @override
  String get weightErrorEmpty => 'Enter the weight.';

  @override
  String get weightErrorZero => 'The weight must be over 0 g.';

  @override
  String get weightErrorTooLarge => 'At most 50 kg.';

  @override
  String get priceRemove => 'Remove price';

  @override
  String get tripTotal => 'Shopping total';

  @override
  String tripCounts(int priced, int open) {
    return '$priced priced · $open open';
  }

  @override
  String tripTotalLabel(String amount, int priced, int open) {
    return 'Shopping total $amount, $priced priced, $open open';
  }

  @override
  String storeSubtotal(String store, String amount) {
    return '$store total $amount';
  }

  @override
  String get currencyTitle => 'Currency';

  @override
  String get currencyHint =>
      'For prices and the shopping total, for everyone in the household';

  @override
  String get currencyPick => 'Choose currency';

  @override
  String get listSwitch => 'Switch list or household';

  @override
  String get switcherHouseholds => 'Households';

  @override
  String switcherBack(String page) {
    return 'Back: $page';
  }

  @override
  String get switcherInvite => 'Invite';

  @override
  String switcherOpenInvites(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open invites',
      one: '1 open invite',
    );
    return '$_temp0';
  }

  @override
  String get switcherOpenInvitesTitle => 'Open invites';

  @override
  String get shopAskTitle => 'Are you shopping right now?';

  @override
  String get shopAskBody =>
      'Snacklist times your trip, and at the end you see what was planned and what you added.';

  @override
  String get shopAskYes => 'Yes, start a trip';

  @override
  String get shopAskNo => 'No, just tick it off';

  @override
  String get shopAskMistake => 'Ticked off by mistake?';

  @override
  String get shopAskTakeBack => 'Untick';

  @override
  String get shopRunning => 'Trip in progress';

  @override
  String get shopPaused => 'Paused';

  @override
  String shopAutoPaused(String time) {
    return 'Paused · nothing ticked since $time';
  }

  @override
  String get shopPause => 'Pause';

  @override
  String get shopResume => 'Resume';

  @override
  String get shopEnd => 'End';

  @override
  String shopEndAt(String time) {
    return 'End at $time';
  }

  @override
  String shopClockLabel(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'for $minutes minutes',
      one: 'for 1 minute',
      zero: 'for less than a minute',
    );
    return '$_temp0';
  }

  @override
  String get shopAutoEndedTitle => 'Trip ended automatically';

  @override
  String shopAutoEndedBody(String time) {
    return 'Nothing was ticked off for 4 hours, so the trip ended at your last tick, at $time.';
  }

  @override
  String get shopKeepGoing => 'Keep going';

  @override
  String get shopShowSummary => 'See summary';

  @override
  String get shopSummaryTitle => 'Planned and bought';

  @override
  String shopSummaryWhen(String day, String from, String to) {
    return '$day, $from to $to';
  }

  @override
  String shopMinutes(int minutes) {
    return '$minutes min';
  }

  @override
  String get shopUnderAMinute => 'under 1 min';

  @override
  String shopHoursMinutes(int hours, int minutes) {
    return '$hours h $minutes min';
  }

  @override
  String shopShoppedFor(String duration) {
    return 'Shopped for $duration';
  }

  @override
  String shopLede(int bought, int planned) {
    return 'Bought $bought of $planned from the list';
  }

  @override
  String shopLedeExtra(int count) {
    return '$count extra';
  }

  @override
  String shopLedeNoList(int count) {
    return 'No list · $count bought';
  }

  @override
  String shopAutoEndHint(String time) {
    return 'Ended at the last tick at $time, automatically.';
  }

  @override
  String get shopPlannedSection => 'On the list at the start';

  @override
  String get shopExtraSection => 'Added since the start';

  @override
  String get shopPlannedEmpty => 'The list was empty.';

  @override
  String get shopExtraEmpty => 'Nothing. Everything was on the list.';

  @override
  String get shopNotBought => 'not bought';

  @override
  String get shopBought => 'bought';

  @override
  String shopBy(String name) {
    return 'added by $name';
  }

  @override
  String get shopMarkPlanned => 'Was planned';

  @override
  String get shopMarkPlannedHint =>
      '“Was planned” counts an item as on the list when it was agreed but not written down.';

  @override
  String shopPlannedPrice(String amount) {
    return 'planned $amount';
  }

  @override
  String shopMore(String amount) {
    return '$amount more';
  }

  @override
  String shopLess(String amount) {
    return '$amount less';
  }

  @override
  String get shopAsPlanned => 'as planned';

  @override
  String get shopPaid => 'Paid';

  @override
  String get shopPaidTotal => 'Paid in total';

  @override
  String shopCompared(String amount, String difference) {
    return 'Planned $amount · $difference';
  }

  @override
  String shopComparedCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'for $count items',
      one: 'for 1 item',
    );
    return '$_temp0';
  }

  @override
  String shopWithoutPrice(int count) {
    return '$count without a price';
  }

  @override
  String shopWithoutPlan(int count) {
    return '$count without a planned price';
  }

  @override
  String get shopTotalsNote =>
      'Paid counts only items with a price. The difference compares only items with a planned and a paid price.';

  @override
  String get shopKeepShopping => 'Keep shopping';

  @override
  String get shopNotSaved => 'The trip isn\'t saved yet.';

  @override
  String shopTicked(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items ticked off',
      one: '1 item ticked off',
    );
    return '$_temp0';
  }

  @override
  String get shopLockedTitle => 'What was planned, what did you add?';

  @override
  String get shopLockedBody =>
      'After every trip, Snacklist Premium shows what was on the list and what got added along the way, also by others in the household.';

  @override
  String get shopLockedButton => 'See Snacklist Premium';

  @override
  String get shopLoadFailed => 'The summary couldn\'t be loaded.';

  @override
  String get shopStartByHand => 'Start a trip';

  @override
  String get shopStartByHandHint =>
      'The clock runs from now; the list as it is now counts as planned.';

  @override
  String get shopByOther => 'added by someone else';

  @override
  String get shopMarkFailed => '“Was planned” couldn\'t be saved. Try again.';

  @override
  String get subtotalsTotal => 'Total';

  @override
  String subtotalsUnpriced(int count) {
    return '$count without price';
  }

  @override
  String subtotalsPriced(int count) {
    return '$count with price';
  }

  @override
  String get subtotalsAllBought => 'all bought';

  @override
  String subtotalsBought(String amount) {
    return '$amount bought';
  }

  @override
  String subtotalsOpen(String amount) {
    return '$amount open';
  }

  @override
  String get subtotalsJump => 'Go to the store in the list';

  @override
  String moneyAtLeast(String amount) {
    return 'at least $amount';
  }

  @override
  String moneyAtLeastSpoken(String amount) {
    return 'at least $amount';
  }

  @override
  String moneyEstimate(String amount) {
    return '≈ $amount';
  }

  @override
  String moneyEstimateSpoken(String amount) {
    return 'about $amount';
  }

  @override
  String get voiceDefaultLabel => 'Siri, Alexa & AI add to:';

  @override
  String voiceDefaultHouseholdName(String household) {
    return 'Household: $household';
  }

  @override
  String get voiceDefaultBack => 'Siri, Alexa & AI';

  @override
  String voiceDefaultListBody(String household) {
    return 'What you say without naming a list goes onto this list in “$household”.';
  }

  @override
  String get jh2StartHaveAccount => 'I already have an account';

  @override
  String get jh2JoinExisting => 'Join existing household';

  @override
  String get jh2JoinCodeHeading => 'Enter your invite code';

  @override
  String get jh2JoinCodeHelp =>
      'The 8 characters from your invite. Once they\'re all in, you\'ll see the household.';

  @override
  String get jh2JoinCodeJoin => 'Join';

  @override
  String jh2InvitedBy(String inviter, String household) {
    return '$inviter invites you to “$household”';
  }

  @override
  String jh2InvitedTo(String household) {
    return 'You’re invited to “$household”';
  }

  @override
  String jh2InvitedByInviter(String inviter) {
    return '$inviter invites you to a household';
  }

  @override
  String get jh2InvitedToHousehold => 'You’re invited to a household';

  @override
  String jh2PreviewMembers(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count members',
      one: '1 member',
    );
    return '$_temp0';
  }

  @override
  String jh2PreviewOpenItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open items',
      one: '1 open item',
    );
    return '$_temp0';
  }

  @override
  String get jh2CodeUnavailable =>
      'This invite no longer works. Ask for a new invite.';

  @override
  String get jh2CodeRateLimited =>
      'Too many tries right now. Try again in a while.';

  @override
  String get jh2InviteSheetBody => 'Do you already have a Snacklist account?';

  @override
  String get jh2InviteSheetCreate => 'Create account';

  @override
  String jh2JoinRequestWaiting(String name) {
    return 'Your request is with “$name”. An admin sees your name there and lets you in. Your list opens by itself as soon as they do.';
  }

  @override
  String get jh2JoinRequestOwnList => 'Start my own list instead';

  @override
  String get inviteQrPerson => 'QR code for this invite';

  @override
  String get openAppText => 'Snacklist works better in the app.';

  @override
  String get openAppAction => 'Open';

  @override
  String get marketOpenInApp => 'Open in app';

  @override
  String get justAdded => 'Just added';

  @override
  String get suggestionsLoading => 'Loading suggestions';

  @override
  String get suggestionStale => 'older suggestion, still loading';

  @override
  String get yourNameTitle => 'What should we call you?';

  @override
  String get yourNameBody =>
      'Everyone in your household and anyone you invite can see this name. You can change it later.';

  @override
  String get yourNameLabel => 'Your name';

  @override
  String get yourNameHint => 'e.g. Lea';

  @override
  String get yourNameInvalid => 'Enter a name of 1 to 80 characters.';

  @override
  String get yourNameConfirm => 'Yes, that\'s me';

  @override
  String get yourNameNotNow => 'Not now';

  @override
  String get yourNameLoadFailed => 'Couldn\'t load your name.';

  @override
  String get yourNameOffline =>
      'No internet connection. Your name was not saved.';

  @override
  String get yourNameAdd => 'Add your name';

  @override
  String get yourNameEditBody =>
      'Everyone in your household and anyone you invite can see this name';

  @override
  String get flatYourNameBody =>
      'People you share lists with can see this name. So can anyone with your invite link or code. You can change it later.';

  @override
  String get flatYourNameEditBody =>
      'People you share lists with can see this name. So can anyone with your invite link or code.';

  @override
  String get yourNameSaved => 'Name saved';

  @override
  String get reportEntryAlso => 'Also: report content';

  @override
  String get reportContent => 'Report content';

  @override
  String get reportEntryHint =>
      'Only we read the report, nobody in your household.';

  @override
  String get reportEntryHintList =>
      'Only we read the report, nobody on your list.';

  @override
  String get reportIntro =>
      'Use this form to report content in Snacklist that you believe is illegal, for example an item, a list, a household name or a photo. For questions or bugs, please use feedback or support@snacklist.app. This form is not an emergency service: if someone is in immediate danger, call your local emergency number now (112 in the EU).';

  @override
  String get reportIntroList =>
      'Use this form to report content in Snacklist that you believe is illegal, for example an item, a list, a list name or a photo. For questions or bugs, please use feedback or support@snacklist.app. This form is not an emergency service: if someone is in immediate danger, call your local emergency number now (112 in the EU).';

  @override
  String get reportRequired => 'required';

  @override
  String get reportRecommended => 'recommended';

  @override
  String get reportAbout => 'What is it about?';

  @override
  String get reportCategoryHate => 'Insults, threats or hate';

  @override
  String get reportCategoryPersonalRights =>
      'Violation of my personal rights or privacy (e.g. a photo of me)';

  @override
  String get reportCategoryIp => 'Copyright or trade mark';

  @override
  String get reportCategoryCsam => 'Child sexual abuse material';

  @override
  String get reportCategoryDanger => 'Threat to life or safety';

  @override
  String get reportCategoryOther => 'Other illegal content';

  @override
  String get reportWhere => 'Where is the content?';

  @override
  String get reportWhereHelp =>
      'In the app we select the item, list or photo for you – please check it.';

  @override
  String get reportWhereChooseHelp =>
      'Choose the item, list or household name. The more exact, the faster we can find it.';

  @override
  String get reportWhereChooseHelpList =>
      'Choose the item or list name. The more exact, the faster we can find it.';

  @override
  String get reportWhereElsewhereHelp =>
      'Describe where it is: the household and list name and the exact text of the item. The more exact, the faster we can find it.';

  @override
  String get reportWhereElsewhereHelpList =>
      'Describe where it is: the list name and the exact text of the item. The more exact, the faster we can find it.';

  @override
  String get reportWhereChoose => 'Choose';

  @override
  String get reportWhereChange => 'Change';

  @override
  String get reportWhy => 'Why is this content illegal?';

  @override
  String get reportWhyHelp =>
      'Please explain as precisely as you can which right is violated and why. If it concerns your own rights, tell us how you are connected to the content.';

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
  String get reportName => 'Your name';

  @override
  String get reportEmail => 'Your e-mail address';

  @override
  String get reportContactHelp =>
      'We need your name and e-mail address to confirm receipt and tell you our decision. Without them we still review the report, but can\'t reply.';

  @override
  String get reportCsamNote =>
      'For child sexual abuse material you can report without your name and e-mail address.';

  @override
  String get reportCsamAdd => 'Add my name and e-mail address';

  @override
  String get reportGoodFaith =>
      'I believe in good faith that the information and allegations in this report are accurate and complete.';

  @override
  String get reportScreenshot => 'Attach screenshot (optional)';

  @override
  String get reportScreenshotHelp =>
      'Cover anything that has nothing to do with the report.';

  @override
  String get reportScreenshotAttached => 'Screenshot attached';

  @override
  String get reportScreenshotRemove => 'Remove';

  @override
  String get reportPrivacyLead => 'How we handle your details:';

  @override
  String get reportPrivacyLink => 'Privacy policy, section 10';

  @override
  String get reportSend => 'Send report';

  @override
  String get reportErrorAbout => 'Choose what it is about.';

  @override
  String get reportErrorWhere => 'Choose where the content is.';

  @override
  String reportErrorShort(int count) {
    return 'At least 20 characters ($count more).';
  }

  @override
  String get reportErrorLong => 'At most 5,000 characters.';

  @override
  String get reportErrorEmail => 'Check the e-mail address.';

  @override
  String get reportErrorGoodFaith => 'Please confirm this to send the report.';

  @override
  String get reportFailedRateLimited =>
      'Your report was not sent because too many reports are arriving right now. Your details are still here. Please try again in an hour or e-mail them to our point of contact support@snacklist.app: what it is about, where the content is and why it is illegal. We handle your report that way too.';

  @override
  String get reportFailedUnavailable =>
      'The report couldn\'t be sent just now. Please try again shortly or write to support@snacklist.app.';

  @override
  String get reportFailedOffline =>
      'No connection. Your details are still here: please try again shortly.';

  @override
  String get reportFailedScreenshotTooLarge =>
      'The screenshot is too large. Remove it and send the report again.';

  @override
  String get reportPickerSearch => 'Search items and lists';

  @override
  String get reportPickerItems => 'Items';

  @override
  String get reportPickerLists => 'Lists';

  @override
  String get reportPickerHousehold => 'Household name';

  @override
  String get reportPickerListName => 'List name';

  @override
  String get reportPickerElsewhere => 'Somewhere else';

  @override
  String get reportKindItem => 'Item';

  @override
  String get reportKindList => 'List';

  @override
  String get reportKindHousehold => 'Household';

  @override
  String reportQuoted(String name) {
    return '“$name”';
  }

  @override
  String reportItemContext(String list, String household) {
    return 'List “$list” · $household';
  }

  @override
  String get reportSentTitle => 'Report sent';

  @override
  String get reportNumber => 'Number';

  @override
  String get reportCopyNumber => 'Copy number';

  @override
  String get reportCopied => 'Copied';

  @override
  String reportThanks(String ref) {
    return 'Thanks, we\'ve received your report. Number: $ref. We review it ourselves – with no automated decision – and will get back to you if you gave an e-mail address.';
  }

  @override
  String reportMailed(String email) {
    return 'A confirmation is on its way to $email.';
  }

  @override
  String get reportNotMailed =>
      'You gave no e-mail address, so we can\'t reply. Keep the number if you want to ask about it.';

  @override
  String get reportNotInNotes =>
      'Reports don\'t appear under Your notes and nobody in your household sees them.';

  @override
  String get reportNotInNotesList =>
      'Reports don\'t appear under Your notes and nobody on your list sees them.';

  @override
  String get reportDone => 'Done';

  @override
  String storeAppOpenFailed(String app) {
    return 'Couldn’t open $app.';
  }

  @override
  String storeAppOpen(String app) {
    return 'Open $app';
  }

  @override
  String countryName(String code) {
    String _temp0 = intl.Intl.selectLogic(code, {
      'DE': 'Germany',
      'AT': 'Austria',
      'CH': 'Switzerland',
      'FR': 'France',
      'NL': 'Netherlands',
      'PL': 'Poland',
      'IT': 'Italy',
      'ES': 'Spain',
      'BE': 'Belgium',
      'CZ': 'Czechia',
      'DK': 'Denmark',
      'FI': 'Finland',
      'HR': 'Croatia',
      'HU': 'Hungary',
      'IE': 'Ireland',
      'LU': 'Luxembourg',
      'NO': 'Norway',
      'PT': 'Portugal',
      'RO': 'Romania',
      'SE': 'Sweden',
      'SI': 'Slovenia',
      'SK': 'Slovakia',
      'other': '$code',
    });
    return '$_temp0';
  }

  @override
  String chainQuestionOne(String chain, String country) {
    return 'Is this $chain ($country)?';
  }

  @override
  String chainQuestionOneExisting(String store, String chain, String country) {
    return 'Is your “$store” the chain $chain ($country)?';
  }

  @override
  String chainQuestionApp(String app) {
    return 'Then you can open $app right from the list.';
  }

  @override
  String get chainQuestionYes => 'Yes';

  @override
  String get chainQuestionKeep => 'No, keep it as is';

  @override
  String get chainQuestionNo => 'No';

  @override
  String chainQuestionWhich(String store) {
    return 'Which $store?';
  }

  @override
  String chainQuestionWhichExisting(String store) {
    return 'Which chain is your “$store”?';
  }

  @override
  String get chainQuestionNone => 'None of these';

  @override
  String chainWithCountry(String chain, String country) {
    return '$chain ($country)';
  }

  @override
  String marketStoreAppHint(String app) {
    return 'The arrow by the store opens $app.';
  }

  @override
  String get storeAppTip => 'Opens the store\'s app.';

  @override
  String chainCardProgress(int index, int total) {
    return '$index / $total';
  }

  @override
  String chainCardProgressLabel(int index, int total) {
    return 'Store $index of $total';
  }

  @override
  String chainSuggestionPick(String chain, String country) {
    return 'Choose $chain ($country)';
  }

  @override
  String get storeAppCardTitle => 'App';

  @override
  String get storeAppCardOpen => 'Open';

  @override
  String get storeAppCardChoose => 'Which app should open?';

  @override
  String storeChainLinked(String chain, String country) {
    return 'Matched: $chain · $country';
  }

  @override
  String get storeChainChange => 'Change';

  @override
  String get storeChainChangeLabel => 'Change chain';

  @override
  String get storeChainUnlink => 'Remove match';

  @override
  String get storeChainUnlinkLabel => 'Remove the chain match';

  @override
  String get storeChainConnect => 'Match to a chain';

  @override
  String get storeChainPickerTitle => 'Choose a chain';

  @override
  String get storeChainPickerSearch => 'Search chains';

  @override
  String get storeChainPickerEmpty => 'No chain found.';

  @override
  String get migrateBody =>
      'Recognised stores can show a button for their app. Names stay as you wrote them.';

  @override
  String get migrateDone => 'Matched';

  @override
  String get addMatchTickOff => 'Tick off';

  @override
  String addMatchReadded(String item) {
    return 'Back on the list: $item';
  }

  @override
  String addMatchOnListHint(String name) {
    return '$name is already on the list. Tap the name to edit or the box to tick off.';
  }

  @override
  String addMatchOnListReaderHint(String name) {
    return '$name is already on the list. Activate to tick off, use actions to edit.';
  }

  @override
  String placeNextTo(String name) {
    return 'Next to $name';
  }

  @override
  String get placeFirst => 'At the start';

  @override
  String chipPlace(String place) {
    return 'Place on the list: $place';
  }

  @override
  String get placeFilter => 'Search items';

  @override
  String get shopAskQuiet =>
      'If you say No, we won\'t ask again for an hour, and this shop won\'t be detected.';

  @override
  String get detectedOwn => 'Detected from your ticks';

  @override
  String detectedOther(String name) {
    return 'Detected from $name\'s ticks';
  }

  @override
  String detectedYouAndOther(String name) {
    return 'Detected from your and $name\'s ticks';
  }

  @override
  String detectedTwoOthers(String name1, String name2) {
    return 'Detected from $name1\'s and $name2\'s ticks';
  }

  @override
  String get tripNoDuration => 'Ticked, no duration';

  @override
  String get tripNotShopping => 'Not a shopping trip';

  @override
  String get tripNotShoppingBody =>
      'Not a shopping trip? The ticks stay, but the order no longer learns from it.';

  @override
  String get tripNotShoppingConfirm => 'Remove';

  @override
  String get tripRemoved => 'Removed';

  @override
  String get tripRemoveFailed =>
      'The trip couldn\'t be removed. Please try again.';

  @override
  String detectedCardTitle(String store) {
    return 'Shopping at $store detected';
  }

  @override
  String get detectedCardTitleNoStore => 'Shopping trip detected';

  @override
  String get detectedCardBody =>
      'Snacklist remembers the order you tick in and sorts the list that way next time. The trip is in History, for the others in your household without times. You can turn this off in Settings under “Detect trips from my ticks”.';

  @override
  String get detectedCardView => 'View';

  @override
  String get detectedCardGotIt => 'Got it';

  @override
  String get settingsTrips => 'Shopping trips';

  @override
  String get detectTrips => 'Detect trips from my ticks';

  @override
  String get accessKeysMcpBody => 'For AI assistants';

  @override
  String get accessAssistantsBody =>
      'Use Snacklist in Claude or ChatGPT, with Snacklist Premium and depending on your Claude or ChatGPT plan and country.';

  @override
  String get accessClaudeLink => 'Claude';

  @override
  String get accessChatGptLink => 'ChatGPT';

  @override
  String get accessKeysApiBody => 'For your own scripts and automations';

  @override
  String accessHousehold(String household) {
    return 'Keys for “$household”';
  }

  @override
  String accessList(String list) {
    return 'Keys for “$list”';
  }

  @override
  String get tooManyAccessKeys =>
      'At most 20 active access keys. Revoke one first.';

  @override
  String get accessKeySessionRequired =>
      'You can only create access keys here in the app while you\'re signed in.';

  @override
  String storeDoneTitle(String store) {
    return '$store is done';
  }

  @override
  String get storeDoneOpen => 'Open app';

  @override
  String get settingsPush => 'Notifications & Reminders';

  @override
  String get pushHouseholdAdd => 'When someone adds something';

  @override
  String get pushHouseholdAddHint => 'For example “Lea added Milk”';

  @override
  String get pushBlocked =>
      'Notifications are turned off for Snacklist. Allow them in your device\'s settings.';

  @override
  String get pushNameHidden => 'Leave my name out of notifications';

  @override
  String get pushNameLoadFailed =>
      'Couldn’t load your name preference for notifications.';

  @override
  String get shoppingDayTitle => 'Shopping-day reminder';

  @override
  String get shoppingDayHint =>
      'Pick your shopping days. The evening before, at 7 pm in your device\'s time zone, Snacklist sends a reminder to your phone.';

  @override
  String get shoppingDayBlocked =>
      'Notifications are turned off for Snacklist. Turn them on in your phone\'s settings.';

  @override
  String get guideFailed => 'The guide could not be loaded. Are you online?';

  @override
  String get guidesFailed => 'The guides could not be loaded. Are you online?';

  @override
  String get guideMissing => 'This guide no longer exists.';

  @override
  String get guidesAll => 'All guides';

  @override
  String get remindersReadFailed => 'Couldn’t load your shopping reminders.';

  @override
  String get remindersTitle => 'Shopping reminders';

  @override
  String get remindersEmpty => 'No reminders yet.';

  @override
  String get reminderAdd => 'Add reminder';

  @override
  String get reminderNew => 'New reminder';

  @override
  String get reminderEdit => 'Edit reminder';

  @override
  String get reminderShoppingDay => 'Shopping day';

  @override
  String get reminderWhen => 'When';

  @override
  String get reminderDayBefore => 'The day before';

  @override
  String get reminderOnTheDay => 'On the day';

  @override
  String get reminderTime => 'Time';

  @override
  String get reminderHour => 'Hour';

  @override
  String get reminderMinute => 'Minute';

  @override
  String reminderLineDayBefore(String time) {
    return 'The day before, $time';
  }

  @override
  String reminderLineOnTheDay(String time) {
    return 'On the day, $time';
  }

  @override
  String reminderNext(String when) {
    return 'Next: $when';
  }

  @override
  String reminderSkipsToday(String time, String when) {
    return 'Saved. $time has passed today, so the first reminder comes on $when.';
  }

  @override
  String get reminderDuplicate => 'You already have this reminder.';

  @override
  String reminderLimit(int count) {
    return 'That\'s $count reminders, the most you can have. Delete one to add another.';
  }

  @override
  String get flatSwitch => 'Switch list';

  @override
  String get flatPrivate => 'Only you';

  @override
  String flatPeople(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count people',
      one: '1 person',
    );
    return '$_temp0';
  }

  @override
  String get flatDefault => 'Voice default';

  @override
  String get flatPin => 'Set as default list';

  @override
  String get flatPinHint =>
      'For voice commands without a list name and for your shopping reminders.';

  @override
  String get flatPaused =>
      'Say the list name each time or choose a default list. Shopping reminders pause until you choose one.';

  @override
  String flatListInfo(String name) {
    return 'Manage $name';
  }

  @override
  String get flatStart =>
      'Create your first list or join one with an invite code.';

  @override
  String get flatCreateHint => 'Only you can see your list until you share it.';

  @override
  String get flatNameError => 'Choose a name with 1 to 60 characters.';

  @override
  String get flatHint => 'For example, Hardware or Birthday';

  @override
  String get flatLeave => 'Leave list';

  @override
  String get flatDelete => 'Delete list';

  @override
  String flatLast(String name) {
    return 'You’re the last person on “$name”. Deleting this list permanently removes its items, shopping history and learned order.';
  }

  @override
  String flatOwnerLeave(String name) {
    return 'The others keep “$name”. Another member will take over as owner. You’ll need a new invite to come back.';
  }

  @override
  String get flatShare => 'Share list';

  @override
  String flatWarning(String name) {
    return 'Anyone who joins “$name” can see and edit items. You’ll also share this list’s past purchases, usual items, quantities, store order and any photos on it. Your other lists stay private.';
  }

  @override
  String get flatPreview =>
      'Anyone with the code or link can see your name, the list name and some counts before joining. Only share it with the person you want to invite.';

  @override
  String flatShareText(String name, String link, String code) {
    return 'Join me on my shopping list “$name”.\n$link\nInvite code $code';
  }

  @override
  String get flatPartners => 'You already share a list';

  @override
  String flatConfirmInvite(String person, String name) {
    return 'Invite $person to “$name”?';
  }

  @override
  String get flatOffers => 'Invites';

  @override
  String flatFrom(String name) {
    return 'Invited by $name';
  }

  @override
  String get flatJoin => 'Join list';

  @override
  String get flatJoinPreview => 'You’re invited to this list';

  @override
  String get flatJoinHint =>
      'Only this list is shared. You keep your own lists.';

  @override
  String flatRemove(String person, String name) {
    return '$person will lose access to “$name”. Other lists you share stay as they are.';
  }

  @override
  String get agentSelected => 'Selected lists only';

  @override
  String get agentCreate => 'Selected lists + create new ones';

  @override
  String get agentAll => 'All current and future lists';

  @override
  String get agentCreateHelp =>
      'The assistant can read and edit the lists you select here and private lists it creates for you. It can also add and rename stores on these lists. Other lists stay private.';

  @override
  String get agentAllHelp =>
      'The assistant can create lists and read and change all your lists, including their stores, and lists you create later or that are shared with you later.';

  @override
  String get agentOnlyHelp =>
      'The assistant can only read and edit the lists you select here, including adding and renaming stores on them.';

  @override
  String get agentConnect => 'Connect an AI assistant';

  @override
  String get agentInstructions =>
      'Copy the address and add it as an MCP server in your assistant. Sign in to Snacklist and choose your lists. You don’t need a key.';

  @override
  String get agentPasteSetup =>
      'Copy this message, then open your AI app and paste it into the chat.';

  @override
  String get agentManualSetup => 'Didn’t work? Set up manually';

  @override
  String get agentGuideStep1Title => 'Add Snacklist';

  @override
  String get agentGuideStep1Body =>
      'Look for Snacklist in your AI app’s connectors. If it’s missing, use the MCP server address under Advanced.';

  @override
  String get agentGuideStep2Title => 'Sign in to Snacklist';

  @override
  String get agentGuideStep2Body =>
      'Use the same account you use for this list.';

  @override
  String get agentGuideStep3Title => 'Review access';

  @override
  String get agentGuideStep3Body =>
      'Check lists and permissions before you agree.';

  @override
  String agentSetupPrompt(String url) {
    return 'Install the Snacklist plugin or connector. If neither is available, use the MCP server at\n$url\nHelp me finish setup, then show me what you can do.';
  }

  @override
  String get agentCopySetup => 'Copy setup instructions';

  @override
  String get agentAdvanced => 'Advanced · Keys and API';

  @override
  String get agentChoose => 'Choose lists';

  @override
  String get agentChooseHelp => 'Select one or more lists.';

  @override
  String get agentCreatePrivate => 'Create private lists';

  @override
  String get agentCreateHint =>
      'Your assistant can use the lists it creates. It won’t see others you create or join later.';

  @override
  String get agentReview => 'Review access';

  @override
  String get agentAccess => 'List access';

  @override
  String get agentAllNow => 'Current lists';

  @override
  String get agentFuture =>
      'Your assistant can create private lists. It gets access to every list you create and all shared lists you join later, without asking again.';

  @override
  String get agentReviewOnly =>
      'Your assistant can’t create lists or access new ones.';

  @override
  String get agentReviewCreate =>
      'Your assistant can create and use private lists for you. It won’t see other lists you create or join.';

  @override
  String get agentReviewAll =>
      'Your assistant can create private lists. It also gets access to every list you create or join later, including shared lists.';

  @override
  String get agentItems =>
      'Read, add, edit, check off and remove items. See frequent purchases and quantities.';

  @override
  String get agentManage =>
      'Manage stores and the order you shop in. Rename lists where you have permission.';

  @override
  String agentRecipient(String client) {
    return '$client and its provider receive the contents of the lists you allow.';
  }

  @override
  String get agentReconnect =>
      'To change access, disconnect this assistant and connect again. Your lists will stay in Snacklist.';

  @override
  String get agentUnknown =>
      'Couldn’t load all permissions. You can still disconnect this assistant.';

  @override
  String get agentActive => 'Premium is active';

  @override
  String get agentSetupTitle => 'Connect your assistant';

  @override
  String get agentStartTitle => 'Open Snacklist in your AI app';

  @override
  String get agentStartBody => 'Choose Connect and sign in with this account.';

  @override
  String get agentChooseTitle => 'Pick your lists';

  @override
  String get agentChooseBody =>
      'Check what your assistant can do before you agree.';

  @override
  String agentOpen(String client) {
    return 'Open $client';
  }

  @override
  String get agentOther => 'I use another assistant';

  @override
  String get agentManual => 'Other assistants';

  @override
  String get agentDirectory =>
      'Find Snacklist in your AI app’s directory, then connect and sign in. For a custom MCP server, use this address.';

  @override
  String get agentDirectoryHelp =>
      'Available options depend on your assistant and plan. Find setup again in More → Integrations & Access.';

  @override
  String get agentCopyAddress => 'Copy server address';

  @override
  String get agentCopyFailed =>
      'Couldn’t copy the address. Select it to copy it manually.';

  @override
  String get agentBackToList => 'Back to my list';

  @override
  String get agentDisconnectBody =>
      'This assistant will lose access to all your lists. Your lists and groceries will stay in Snacklist.';

  @override
  String get agentMoreHint => 'Assistants and connected apps';

  @override
  String get agentRefresh => 'Refresh connected apps';

  @override
  String get agentReadFailed => 'Couldn’t load your connected apps.';

  @override
  String get agentCreates => 'Can create private lists';

  @override
  String get agentNoLists => 'No lists shared';

  @override
  String agentPartialNames(String name, int count) {
    return '$name and $count more';
  }

  @override
  String get agentAdvancedHint => 'Server address and access keys';

  @override
  String get agentNewConnection => 'Connect another assistant';

  @override
  String get agentAppDetails => 'App access';

  @override
  String get agentWhenConnected => 'Connection details';

  @override
  String get marketPersonalSettings => 'List colour, appearance and language';

  @override
  String get agentListHelp => 'AI assistants';

  @override
  String get agentGrantTitle => 'Access not confirmed';

  @override
  String get agentGrantFailed =>
      'We couldn’t confirm your list permissions. Check Integrations & Access. If this app is listed, disconnect it before trying again.';

  @override
  String agentDisconnected(String client) {
    return '$client disconnected.';
  }

  @override
  String get agentDisconnectFailed =>
      'Couldn’t confirm the disconnection. Check access and try again.';

  @override
  String get accessKeyReadFailed => 'Couldn’t load your access keys.';

  @override
  String get accessKeyChangeFailed =>
      'Couldn’t confirm the change. Check your access keys before trying again.';

  @override
  String flatConsent(String name) {
    return 'This connection can use only “$name”. New lists stay private.';
  }

  @override
  String flatArrived(String name, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count open items',
      one: '1 open item',
      zero: 'no open items',
    );
    return '$name · $_temp0';
  }

  @override
  String flatAgentDetails(String listsStores, String client) {
    String _temp0 = intl.Intl.selectLogic(listsStores, {
      'on': ' The app can edit stores and the walking order and rename lists where you have permission.',
      'other': '',
    });
    return 'Read, add, edit, check off and remove items. Frequent purchases, quantities and store order are visible too.$_temp0 $client and its provider receive the shared contents.';
  }

  @override
  String get flatAgentEmpty =>
      'No lists shared. Reconnect the app to choose a list.';

  @override
  String get flatFirst => 'Your first list';

  @override
  String get flatNameTitle => 'What would you like to call your list?';

  @override
  String get flatWelcome =>
      'Write down what you need. Share each list with the people you shop with.';

  @override
  String flatInvitePerson(String name) {
    return 'Invite $name';
  }

  @override
  String flatCancelOffer(String name) {
    return 'Withdraw invite for $name';
  }

  @override
  String get flatLimit =>
      'You already have 20 lists. Leave one before creating or joining another.';

  @override
  String get flatLegacyEnds =>
      'The earlier unlock for this list also ends. Your own Premium access stays with you.';

  @override
  String get flatDraftUnavailable =>
      'Private lists aren’t available for this account right now. Your draft stays on this device. Try again later, or use Close to discard it.';

  @override
  String get flatChooseList => 'Choose a list';

  @override
  String flatShareCodeOnly(String name, String code) {
    return 'Join me on my shopping list “$name”.\nInvite code $code';
  }

  @override
  String flatAccountOthers(String name) {
    return 'The other members keep “$name”. Your items stay there without your name.';
  }

  @override
  String flatAccountKept(String name, String names) {
    return '$names will keep the list “$name”. Your items stay there without your name.';
  }

  @override
  String flatAccountDeleted(String name) {
    return 'You’re the only person on “$name”. The list will be deleted along with its history, categories and stores.';
  }

  @override
  String flatRemoved(String name) {
    return 'You were removed from the list “$name”. For 30 days you can only rejoin with a new invitation from the owner or an admin.';
  }

  @override
  String flatDictationTarget(String list) {
    return 'On “$list”';
  }

  @override
  String get flatDictationUnavailable =>
      'Nothing added. Open the list you meant and try again.';

  @override
  String get flatCodeHelp =>
      'Enter all 8 characters from your invite to see what’s shared.';

  @override
  String get flatNoGrantTitle => 'No list available';

  @override
  String get flatNoGrant =>
      'This connection needs a private or individually shared list. You don’t have one available right now.';

  @override
  String get marketListAccess =>
      'Anyone who joins can see and edit items. You also share past purchases, usual items, quantities, store order and photos. Your other lists stay private.';

  @override
  String get marketHouseholdAccess =>
      'Anyone who joins can see and edit every list in this household.';

  @override
  String get marketInvitePending => 'Invited';

  @override
  String get marketCreateInvite => 'Create link and code';

  @override
  String get marketInviteWays => 'Link, code or QR';

  @override
  String get marketInviteCodeWays => 'Code or QR';

  @override
  String get marketInviteOnce => 'One person · valid for 7 days';

  @override
  String marketDirectInvite(String name) {
    return '$name gets access after accepting the invite in Lists.';
  }

  @override
  String get marketJoinApproval =>
      'Require approval for links, codes and QR scans. In-app invites are pre-approved.';

  @override
  String get marketShopTogether => 'From your other lists';

  @override
  String get marketCreateCode => 'Create code';

  @override
  String get marketInviteValidity => 'Valid for 7 days';

  @override
  String get marketIncomingInvite => 'Invite waiting';

  @override
  String get marketOffersUnavailable => 'Couldn’t check for invitations.';

  @override
  String get marketContactsUnavailable =>
      'Couldn’t load the people from your other lists.';

  @override
  String get marketLastDrop => 'Last drop of olive oil?';

  @override
  String get marketRemember =>
      'Put it on your shopping list while the pan’s still hot.';

  @override
  String get marketRunningLow => 'What’s running low?';

  @override
  String get marketPickFirst => 'Tap an item or type your own below.';

  @override
  String get marketStarterOil => 'Olive oil';

  @override
  String get marketStarterSalt => 'Salt';

  @override
  String get marketStarterMilk => 'Milk';

  @override
  String get firstHelp => 'What would help next?';

  @override
  String get firstJustList => 'Just the list, thanks';

  @override
  String get firstDinner => 'Plan dinner with AI';

  @override
  String get firstTry => 'Try a recipe example';

  @override
  String get firstVoice => 'Add by voice';

  @override
  String get firstFullHands => 'For when your hands are full';

  @override
  String get firstInvite => 'Invite someone';

  @override
  String get firstTogether => 'Shop from one list for free';

  @override
  String get firstVoiceTitle => 'Next time, just say it.';

  @override
  String get firstSpeaker => 'Alexa';

  @override
  String firstSpeakerPhrase(String item) {
    return '“Alexa, ask Snacklist to add $item.”';
  }

  @override
  String get firstSpeakerHint =>
      'Enable the Snacklist skill in the Alexa app and link your Snacklist account.';

  @override
  String firstPhoneHint(String item) {
    return 'Sign in to Snacklist on your iPhone. When Siri asks what you need, say “$item”.';
  }

  @override
  String get firstSetupVoice => 'See setup instructions';

  @override
  String get firstBack => 'Back to my list';

  @override
  String get firstExample => 'AI example';

  @override
  String get firstTonight => 'What’s for dinner?';

  @override
  String get firstChooseMeal =>
      'Pick a recipe you’d ask your AI assistant for. This example runs on your device.';

  @override
  String get firstEggs => 'Eggs';

  @override
  String get firstBread => 'Bread';

  @override
  String get firstBasil => 'Basil';

  @override
  String get firstPasta => 'Spaghetti';

  @override
  String get firstBananas => 'Bananas';

  @override
  String get firstFlour => 'Flour';

  @override
  String get firstToast => 'Eggs on toast';

  @override
  String get firstTomatoPasta => 'Tomato pasta';

  @override
  String get firstPancakes => 'Banana pancakes';

  @override
  String get firstOnList => 'On your list';

  @override
  String firstAlready(String items) {
    return 'Already on your list · $items';
  }

  @override
  String get firstHome => 'What’s already at home?';

  @override
  String get firstTap => 'Tap what you already have.';

  @override
  String firstStillNeed(String items) {
    return 'Still needed · $items';
  }

  @override
  String get firstNothing => 'You’re all set. Nothing to add.';

  @override
  String get firstAnother => 'Choose another meal';

  @override
  String firstPreview(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Preview $count items',
      one: 'Preview 1 item',
    );
    return '$_temp0';
  }

  @override
  String get firstOnly => 'Just what’s missing.';

  @override
  String firstAsk(String meal) {
    return '$meal tonight. Add what’s missing to Snacklist.';
  }

  @override
  String firstHave(String meal, String items) {
    return '$meal tonight. We have $items. Add what’s missing to Snacklist.';
  }

  @override
  String firstJoin(String items, String last) {
    return '$items and $last';
  }

  @override
  String get firstFree => 'Preview only. Free to add.';

  @override
  String firstAdd(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Add $count items to my list',
      one: 'Add 1 item to my list',
    );
    return '$_temp0';
  }

  @override
  String get firstLeave => 'Leave my list as it is';

  @override
  String get firstChange => 'Your list changed. Check the ingredients again.';

  @override
  String get firstRecheck => 'Your list changed. Check what’s still missing.';

  @override
  String firstAdded(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items added',
      one: '1 item added',
    );
    return '$_temp0';
  }

  @override
  String get firstSaved => 'Your list';

  @override
  String get firstChat => 'Next time, just ask.';

  @override
  String get firstConnect =>
      'With Snacklist Premium, your own compatible AI assistant can add missing ingredients straight from your chat.';

  @override
  String get firstPlans => 'See Premium plans';

  @override
  String get firstKept => 'Ready for your next shop.';

  @override
  String get firstKeptInfo =>
      'Your list is free. Add more items or invite someone to shop with you.';

  @override
  String get marketStarterPaste => 'Toothpaste';

  @override
  String marketFirstAdd(String item) {
    return 'Add $item';
  }

  @override
  String get marketCaughtUp => 'Nothing left to buy.';

  @override
  String get marketNameStores => 'Name and stores';

  @override
  String get marketStartEmpty => 'Start with an empty list';

  @override
  String get marketLocalDraft => 'Only on this device';

  @override
  String get marketLocalInfo =>
      'Your list starts private. Share it whenever you like.';

  @override
  String get marketSetUp => 'Setting up your list…';

  @override
  String get marketDraftDiscard => 'Leave your draft behind?';

  @override
  String get marketDraftDiscardBody =>
      'Joining with this code discards your draft. Your items won’t go on the shared list.';

  @override
  String get marketDraftJoin => 'Discard and continue';

  @override
  String get marketAccountSave =>
      'Sign up to keep your list and use it on your other devices.';

  @override
  String get marketInviteSync => 'Sign in to keep the shared list in sync.';

  @override
  String get marketSetupPaused => 'Your list is still on this device.';
}
