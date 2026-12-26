import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/session/session_cubit.dart';

/// The invitation belongs to this one private list in this one signed-in
/// session. Never save a second copy of the groceries or the pantry answers.
final class FirstTrip({
  required final String userId,
  required final String householdId,
  required final String listId,
  required final Set<String> itemIds,
}) {
  var dismissed = false;

  bool matches(Session session) =>
      session is InHousehold &&
      session.userId == userId &&
      session.household.id == householdId &&
      session.household.listId == listId &&
      session.household.role == HouseholdRole.owner &&
      session.household.memberCount == 1 &&
      session.households.length == 1 &&
      !session.household.capturePaused;
}

/// This tiny vocabulary is used only to compare an example to open rows.
/// No product names are inserted into chat or sent to a service.
enum Ingredient() {
  eggs,
  bread,
  tomatoes,
  dough,
  cheese,
  basil,
  pasta,
  oil,
  salt,
  banana,
  milk,
  flour;

  String label(AppLocalizations t) => switch (this) {
    eggs => t.firstEggs,
    bread => t.firstBread,
    tomatoes => t.premiumDemoTomatoes,
    dough => t.premiumDemoDough,
    cheese => t.premiumDemoCheese,
    basil => t.firstBasil,
    pasta => t.firstPasta,
    oil => t.marketStarterOil,
    salt => t.marketStarterSalt,
    banana => t.firstBananas,
    milk => t.marketStarterMilk,
    flour => t.firstFlour,
  };

  /// Use the same names for saving and matching across a language change.
  /// Only exact aliases count. An oil or an oat drink gets an illustration,
  /// but neither can stand in for olive oil or milk in a shopping decision.
  static final _names = <String, Ingredient>{
    for (final locale in AppLocalizations.supportedLocales)
      for (final i in values)
        i.label(lookupAppLocalizations(locale)).toLowerCase(): i,
    'egg': eggs,
    'ei': eggs,
    'toast': bread,
    'toastbrot': bread,
    'tomato': tomatoes,
    'tomate': tomatoes,
    'olivenoel': oil,
    'sea salt': salt,
    'meersalz': salt,
    'banana': banana,
    'banane': banana,
  };

  static Ingredient? match(String name) => _names[name.trim().toLowerCase()];
}

enum Dinner(final List<Ingredient> ingredients) {
  toast([Ingredient.eggs, Ingredient.bread, Ingredient.tomatoes]),
  pizza([
    Ingredient.dough,
    Ingredient.tomatoes,
    Ingredient.cheese,
    Ingredient.basil,
  ]),
  pasta([
    Ingredient.pasta,
    Ingredient.tomatoes,
    Ingredient.oil,
    Ingredient.salt,
  ]),
  pancakes([
    Ingredient.banana,
    Ingredient.eggs,
    Ingredient.milk,
    Ingredient.flour,
  ]);

  String label(AppLocalizations t) => switch (this) {
    toast => t.firstToast,
    pizza => t.premiumDemoRecipe,
    pasta => t.firstTomatoPasta,
    pancakes => t.firstPancakes,
  };

  List<Ingredient> listed(Set<Ingredient> onList) =>
      ingredients.where(onList.contains).toList();

  List<Ingredient> missing(Set<Ingredient> onList, Set<Ingredient> atHome) => [
    for (final item in ingredients)
      if (!onList.contains(item) && !atHome.contains(item)) item,
  ];

  /// A tie keeps the original menu order.
  static List<Dinner> forList(Set<Ingredient> onList) => values.toList()
    ..sort((a, b) {
      final score = b.listed(onList).length.compareTo(a.listed(onList).length);
      return score == 0 ? a.index.compareTo(b.index) : score;
    });
}

/// Only built-in labels cross into the optional store offer.
typedef DinnerReceipt = ({Dinner meal, List<Ingredient> added});
